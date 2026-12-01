import React, { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useGuest } from '../../context/GuestContext';
import { useServerStatus } from '../../context/ServerStatusContext';
import { formatMoney, monthLabel } from '../../lib/format';
import { buildDemoData, loadGuest } from '../../lib/guestStore';
import { defaultMonth, filterExpenses, summarize } from '../../lib/stats';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import { StatusPill } from '../ui/Feedback';
import GoogleAuth from './GoogleAuth';

function Field({ id, label, hint, ...input }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input id={id} name={id} className="input" {...input} />
      {hint && <p className="field__hint">{hint}</p>}
    </div>
  );
}

function SignInForm({ onError }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    onError('');
    const res = await login(form.email.trim(), form.password);
    if (!res.success) {
      onError(res.message);
      setBusy(false);
    }
  };

  return (
    <form className="stack-4" onSubmit={submit} noValidate={false}>
      <Field id="email" label="Email" type="email" autoComplete="email" required value={form.email} onChange={change} />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={form.password}
        onChange={change}
      />
      <Button type="submit" variant="primary" className="btn--block" loading={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}

function RegisterForm({ onError }) {
  const { register } = useAuth();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    onError('');
    if (form.password.length < 6) return onError('Password must be at least 6 characters.');
    if (form.password !== form.confirmPassword) return onError('Passwords do not match.');
    setBusy(true);
    const res = await register(form.username.trim(), form.email.trim(), form.password);
    if (!res.success) {
      onError(res.message);
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="stack-4" onSubmit={submit}>
      <Field id="username" label="Name" autoComplete="username" required value={form.username} onChange={change} />
      <Field id="email" label="Email" type="email" autoComplete="email" required value={form.email} onChange={change} />
      <div className="field-row">
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
          value={form.password}
          onChange={change}
        />
        <Field
          id="confirmPassword"
          label="Confirm"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={change}
        />
      </div>
      <Button type="submit" variant="primary" className="btn--block" loading={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}

function ServerNotice() {
  const { status, elapsed, retry } = useServerStatus();
  if (status === 'online' || status === 'checking') return null;
  return (
    <div className={`notice notice--${status === 'offline' ? 'danger' : 'warning'}`} role="status">
      <Icon name={status === 'offline' ? 'alert' : 'server'} />
      <div className="notice__text">
        {status === 'waking' ? (
          <>
            <strong>Waking up the server…</strong> The API runs on a free tier that sleeps when idle; the first
            request can take up to a minute. You can start in guest mode meanwhile.
          </>
        ) : (
          <>
            <strong>The server is not responding.</strong> Sign-in needs the API. Retry, or try the app in guest mode.
          </>
        )}
      </div>
      {status === 'offline' ? (
        <Button size="sm" icon="refresh" onClick={retry}>
          Retry
        </Button>
      ) : (
        <span className="mono notice__time" aria-hidden="true">
          {elapsed}s
        </span>
      )}
    </div>
  );
}

/**
 * The pitch card shows exactly what "Try as guest" opens on: the stored guest
 * demo (or a fresh demo seed), the same default month and the same summary
 * function as the dashboard. No hand-written numbers.
 */
function guestPreview(now = new Date()) {
  const stored = loadGuest();
  const data = stored && stored.length && stored.every((e) => e.demo) ? stored : buildDemoData(now);
  const { month } = defaultMonth(data, 'guest', now);
  const s = summarize(filterExpenses(data, { month }), month, now);
  return [
    { label: `Total · ${monthLabel(month, 'short')}`, value: formatMoney(s.total), numeric: true },
    { label: 'Avg / day', value: formatMoney(s.avgPerDay), numeric: true },
    { label: 'Top category', value: s.top ? s.top.name : '—', numeric: false },
    { label: 'Entries', value: String(s.count), numeric: true },
  ];
}

export default function AuthScreen({ theme, onToggleTheme }) {
  const [tab, setTab] = useState('signin');
  const [error, setError] = useState('');
  const { enterGuest } = useGuest();
  const { status, elapsed } = useServerStatus();
  const pendingGuest = (loadGuest() || []).filter((e) => !e.demo).length;
  const preview = useMemo(() => guestPreview(), []);

  return (
    <div className="auth">
      <div className="auth__topbar">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true">
            <Icon name="wallet" size={16} />
          </span>
          Expense Tracker
        </span>
        <div className="row-2">
          <StatusPill status={status} elapsed={elapsed} />
          <Button variant="ghost" iconOnly icon={theme === 'dark' ? 'sun' : 'moon'} onClick={onToggleTheme}>
            {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          </Button>
        </div>
      </div>

      <main className="auth__grid">
        <section className="auth__pitch" aria-labelledby="pitch-title">
          <p className="eyebrow">Personal finance, measured</p>
          <h1 id="pitch-title" className="display">
            Know where every
            <br />
            dollar went.
          </h1>
          <p className="lede">
            Log expenses in seconds, see monthly telemetry at a glance, and export clean CSV, JSON or a printable report.
          </p>
          <dl className="pitch-telemetry" aria-label="Guest demo dashboard numbers">
            {preview.map((row) => (
              <div key={row.label} className="pitch-telemetry__row">
                <dt>{row.label}</dt>
                <dd className={row.numeric ? 'mono' : 'pitch-telemetry__text'}>{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="auth__card panel" aria-labelledby="auth-title">
          <h2 id="auth-title" className="sr-only">
            {tab === 'signin' ? 'Sign in' : 'Create account'}
          </h2>
          <div className="segmented" role="tablist" aria-label="Account">
            {[
              ['signin', 'Sign in'],
              ['register', 'Create account'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className="segmented__item"
                onClick={() => {
                  setTab(key);
                  setError('');
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <ServerNotice />

          {pendingGuest > 0 && (
            <div className="notice notice--accent">
              <Icon name="upload" />
              <div className="notice__text">
                You have <strong className="mono">{pendingGuest}</strong> guest {pendingGuest === 1 ? 'entry' : 'entries'} on
                this device. Sign in and we'll offer to import them.
              </div>
            </div>
          )}

          {error && (
            <div className="notice notice--danger" role="alert">
              <Icon name="alert" />
              <div className="notice__text">{error}</div>
            </div>
          )}

          {tab === 'signin' ? <SignInForm onError={setError} /> : <RegisterForm onError={setError} />}

          <div className="divider">
            <span>or</span>
          </div>

          <GoogleAuth label={tab === 'signin' ? 'Sign in with Google' : 'Sign up with Google'} onError={setError} />

          <div className="guest-cta">
            <div>
              <p className="guest-cta__title">No account yet?</p>
              <p className="guest-cta__body">Explore the full app with demo data. Everything stays in this browser.</p>
            </div>
            <Button variant="ghost" icon="user" onClick={enterGuest} className="guest-cta__btn">
              Try as guest
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
