import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGuest } from '../context/GuestContext';
import { useServerStatus } from '../context/ServerStatusContext';
import { useExpenses } from '../hooks/useExpenses';
import { downloadFile, exportFilename, toCSV, toJSON } from '../lib/exporters';
import { formatMoney, monthKey, monthLabel } from '../lib/format';
import { loadGuest } from '../lib/guestStore';
import {
  categoriesIn,
  defaultMonth,
  delta,
  filterExpenses,
  monthOptions,
  previousMonth,
  summarize,
  timeSeries,
} from '../lib/stats';
import CategoryBreakdown from './charts/CategoryBreakdown';
import SpendTimeline from './charts/SpendTimeline';
import ColdStartPanel from './dashboard/ColdStartPanel';
import ExportMenu from './dashboard/ExportMenu';
import GuestImport from './dashboard/GuestImport';
import Telemetry from './dashboard/Telemetry';
import Toolbar from './dashboard/Toolbar';
import ExpenseForm from './expenses/ExpenseForm';
import ExpenseList from './expenses/ExpenseList';
import AppHeader from './layout/AppHeader';
import GuestBanner from './layout/GuestBanner';
import PrintReport from './report/PrintReport';
import Button from './ui/Button';
import { Toast } from './ui/Feedback';
import Modal from './ui/Modal';

/** The signed-in or guest application shell. */
export default function Workspace({ mode, theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const { exitGuest } = useGuest();
  const server = useServerStatus();
  const { retry: retryServer, markOnline } = server;

  const { expenses, status, error, refresh, add, update, remove, resetDemo } = useExpenses(mode, {
    onUnauthorized: logout,
    onReachable: markOnline,
  });

  const [filters, setFilters] = useState({ month: monthKey(new Date()), category: 'all', query: '' });
  const [formState, setFormState] = useState({ open: false, expense: null });
  const [toast, setToast] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importOffer, setImportOffer] = useState(null);
  const pickedDefaultMonth = useRef(false);
  // Month auto-picked as "last full month" (guest demo); labelled while it is shown.
  const [lastFullMonth, setLastFullMonth] = useState(null);

  // The two-column chart column turns sticky only while it fits under the header,
  // so a tall column (many categories, short viewport) is never cut off.
  const chartsCleanup = useRef(null);
  const chartsRef = useCallback((el) => {
    chartsCleanup.current?.();
    chartsCleanup.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      el.toggleAttribute('data-sticky', el.offsetHeight + 60 + 32 <= window.innerHeight);
    };
    const ro = new ResizeObserver(check);
    ro.observe(el);
    window.addEventListener('resize', check);
    chartsCleanup.current = () => {
      ro.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);

  const notify = useCallback((message, tone = 'success') => setToast({ id: Date.now(), message, tone }), []);
  const dismissToast = useCallback(() => setToast(null), []);

  // ---- Data lifecycle -------------------------------------------------------
  const loading = status === 'loading';
  const failed = status === 'error';

  // A cold-start failure kicks the warm-up loop; when the API answers, reload.
  // Capped so a backend that pings fine but keeps failing the real request cannot loop.
  const autoRetries = useRef(0);
  useEffect(() => {
    if (status === 'ready') autoRetries.current = 0;
  }, [status]);

  useEffect(() => {
    if (mode === 'account' && failed && error?.kind === 'cold' && autoRetries.current < 3) retryServer();
  }, [mode, failed, error, retryServer]);

  useEffect(() => {
    if (mode !== 'account' || !failed || error?.kind !== 'cold' || server.status !== 'online') return;
    if (autoRetries.current >= 3) return;
    autoRetries.current += 1;
    refresh();
  }, [mode, failed, error, server.status, refresh]);

  // Land on the current month, the latest month with data, or (guest demo early
  // in a month) the last full month. Same rule the sign-in preview uses.
  useEffect(() => {
    if (status !== 'ready' || pickedDefaultMonth.current) return;
    pickedDefaultMonth.current = true;
    const pick = defaultMonth(expenses, mode);
    if (pick.month !== monthKey(new Date())) setFilters((f) => ({ ...f, month: pick.month }));
    setLastFullMonth(pick.lastFull ? pick.month : null);
  }, [status, expenses, mode]);

  // Offer the guest -> account import once the account list is loaded.
  useEffect(() => {
    if (mode !== 'account' || status !== 'ready' || importOffer !== null) return;
    const guestItems = loadGuest() || [];
    setImportOffer(guestItems.some((e) => !e.demo) ? guestItems : false);
  }, [mode, status, importOffer]);

  // ---- Derived data ---------------------------------------------------------
  const months = useMemo(() => monthOptions(expenses), [expenses]);
  const categories = useMemo(() => categoriesIn(expenses), [expenses]);
  const visible = useMemo(() => filterExpenses(expenses, filters), [expenses, filters]);
  const summary = useMemo(() => summarize(visible, filters.month), [visible, filters.month]);
  const prevKey = previousMonth(filters.month);
  // For the running month compare like with like: month-to-date vs the same days last month.
  const isCurrentMonth = filters.month === monthKey(new Date());
  const prevTotal = useMemo(() => {
    if (!prevKey) return 0;
    const cutoff = isCurrentMonth ? new Date().getDate() : 31;
    return filterExpenses(expenses, { ...filters, month: prevKey })
      .filter((e) => new Date(e.createdAt).getDate() <= cutoff)
      .reduce((s, e) => s + e.amount, 0);
  }, [expenses, filters, prevKey, isCurrentMonth]);
  const series = useMemo(() => timeSeries(visible, filters.month), [visible, filters.month]);
  const peak = useMemo(() => series.reduce((m, d) => Math.max(m, d.amount), 0), [series]);
  const demoCount = useMemo(() => expenses.filter((e) => e.demo).length, [expenses]);

  // ---- Actions --------------------------------------------------------------
  const openAdd = () => setFormState({ open: true, expense: null });
  const openEdit = useCallback((expense) => setFormState({ open: true, expense }), []);
  const closeForm = () => setFormState((s) => ({ ...s, open: false }));

  const submitForm = async (payload) => {
    const res = formState.expense ? await update(formState.expense.id, payload) : await add(payload);
    if (res.ok) {
      // Make sure the saved entry is visible: jump to its month if another is selected.
      const savedMonth = monthKey(payload.createdAt || new Date());
      setFilters((f) => (f.month === 'all' || f.month === savedMonth ? f : { ...f, month: savedMonth }));
      closeForm();
      notify(formState.expense ? 'Expense updated' : 'Expense added');
    }
    return res;
  };

  const handleDelete = useCallback(
    async (expense) => {
      const res = await remove(expense.id);
      if (res.ok) notify(`Deleted “${expense.description}”`);
      else notify(res.message, 'danger');
      return res.ok;
    },
    [remove, notify]
  );

  const handleExport = (kind) => {
    const scope = filters.month === 'all' ? 'all-time' : filters.month;
    if (kind === 'csv') {
      downloadFile(exportFilename(scope, 'csv'), toCSV(visible), 'text/csv;charset=utf-8');
      notify(`Exported ${visible.length} rows as CSV`);
    } else if (kind === 'json') {
      const meta = { period: filters.month, category: filters.category, query: filters.query || null, source: mode };
      downloadFile(exportFilename(scope, 'json'), toJSON(visible, meta), 'application/json');
      notify(`Exported ${visible.length} entries as JSON`);
    } else if (kind === 'print') {
      const prevTitle = document.title;
      document.title = `Expense report — ${monthLabel(filters.month)}`;
      const restore = () => {
        document.title = prevTitle;
        window.removeEventListener('afterprint', restore);
      };
      window.addEventListener('afterprint', restore);
      window.print();
    }
  };

  const periodName = filters.month === 'all' ? 'All time' : monthLabel(filters.month, 'short');
  const menuProps = {
    onExport: handleExport,
    periodLabel: periodName,
    onResetDemo: mode === 'guest' ? () => setConfirmReset(true) : undefined,
  };

  const signIn = () => exitGuest();

  const showCold = mode === 'account' && (failed || (loading && (server.status === 'waking' || server.status === 'offline')));
  const ownerLabel = user ? `${user.username || ''}${user.email ? ` · ${user.email}` : ''}` : '';

  return (
    <div className={`app ${mode === 'guest' ? 'app--guest' : ''}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppHeader
        mode={mode}
        user={user}
        serverStatus={server.status}
        elapsed={server.elapsed}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onSignOut={logout}
        onSignIn={signIn}
      />
      {mode === 'guest' && <GuestBanner demoCount={demoCount} onSignIn={signIn} />}

      <main id="main" className="workspace no-print">
        <div className="workspace__title">
          <div>
            <p className="eyebrow">
              {mode === 'guest' ? 'Guest workspace' : `Signed in as ${user?.username || user?.email || ''}`}
              {lastFullMonth && filters.month === lastFullMonth ? ' · last full month' : ''}
            </p>
            <h1 className="h1">{filters.month === 'all' ? 'All time' : monthLabel(filters.month)}</h1>
          </div>
        </div>

        <Toolbar
          filters={filters}
          onChange={setFilters}
          months={months}
          categories={categories}
          onAdd={openAdd}
          menuProps={menuProps}
          exportCount={visible.length}
          disabled={loading || failed}
        />

        {showCold && (
          <ColdStartPanel
            serverStatus={server.status}
            elapsed={server.elapsed}
            error={failed ? error : null}
            onRetry={() => {
              autoRetries.current = 0;
              retryServer();
              refresh();
            }}
          />
        )}

        {!failed && (
          <>
            <Telemetry
              summary={summary}
              month={filters.month}
              change={delta(summary.total, prevTotal)}
              prevMonth={prevKey}
              monthToDate={isCurrentMonth}
              loading={loading}
            />

            <div className="workspace__grid">
              <div className="workspace__charts" ref={chartsRef}>
                <section className="panel" aria-labelledby="h-breakdown">
                  <header className="panel__head">
                    <h2 id="h-breakdown" className="panel__title">
                      By category
                    </h2>
                    <span className="panel__meta">Tap a row to filter</span>
                  </header>
                  <CategoryBreakdown
                    categories={summary.categories}
                    loading={loading}
                    selected={filters.category}
                    onSelect={(category) => setFilters((f) => ({ ...f, category }))}
                  />
                </section>

                <section className="panel" aria-labelledby="h-timeline">
                  <header className="panel__head">
                    <h2 id="h-timeline" className="panel__title">
                      {filters.month === 'all' ? 'Monthly spend' : 'Daily spend'}
                    </h2>
                    <span className="panel__meta">
                      Peak <span className="mono">{formatMoney(peak)}</span>
                    </span>
                  </header>
                  <SpendTimeline series={series} month={filters.month} theme={theme} loading={loading} />
                </section>
              </div>

              <section className="panel panel--list" aria-labelledby="h-list">
                <header className="panel__head">
                  <h2 id="h-list" className="panel__title">
                    Expenses
                  </h2>
                  <span className="panel__meta">
                    <span className="mono">
                      {visible.length}
                      {visible.length !== expenses.length ? ` of ${expenses.length}` : ''}
                    </span>
                    {/* One note for an all-demo list instead of a tag on every row. */}
                    {demoCount > 0 && demoCount === expenses.length ? ' · demo' : ''}
                  </span>
                </header>
                <ExpenseList
                  expenses={visible}
                  hasAny={expenses.length > 0}
                  demoMixed={demoCount > 0 && demoCount < expenses.length}
                  loading={loading}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onAdd={openAdd}
                />
              </section>
            </div>
          </>
        )}
      </main>

      <nav className="bottom-bar no-print" aria-label="Quick actions">
        <ExportMenu
          {...menuProps}
          disabled={loading || failed}
          exportDisabled={visible.length === 0}
          placement="up"
          compactLabel
        />
        <Button variant="primary" icon="plus" onClick={openAdd} disabled={loading || failed} className="bottom-bar__add">
          Add expense
        </Button>
      </nav>

      <PrintReport
        expenses={visible}
        summary={summary}
        month={filters.month}
        filters={filters}
        mode={mode}
        owner={ownerLabel}
      />

      <ExpenseForm open={formState.open} expense={formState.expense} mode={mode} onClose={closeForm} onSubmit={submitForm} />

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset guest data?"
        description="This replaces everything stored in guest mode with the original demo dataset."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              icon="refresh"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
                pickedDefaultMonth.current = false;
                setFilters({ month: monthKey(new Date()), category: 'all', query: '' });
                notify('Demo data restored');
              }}
            >
              Reset to demo
            </Button>
          </>
        }
      >
        <p className="muted">Entries you added as a guest will be removed from this browser.</p>
      </Modal>

      {importOffer && (
        <GuestImport
          guestItems={importOffer}
          accountItems={expenses}
          onDone={({ imported }) => {
            if (imported) refresh({ silent: true });
          }}
          onDismiss={() => setImportOffer(false)}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
