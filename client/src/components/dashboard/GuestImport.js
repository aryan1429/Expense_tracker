import React, { useMemo, useRef, useState } from 'react';
import { expensesApi, errorMessage } from '../../lib/api';
import { formatMoney } from '../../lib/format';
import { clearGuest, planImport, saveGuest } from '../../lib/guestStore';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import Modal from '../ui/Modal';

/**
 * Offered once after sign-in when this browser holds guest entries.
 * Uploads through the existing POST /api/expenses/add, one at a time, skipping
 * entries the account already has, then clears the guest store.
 */
export default function GuestImport({ guestItems, accountItems, onDone, onDismiss }) {
  const own = useMemo(() => guestItems.filter((e) => !e.demo), [guestItems]);
  const demo = useMemo(() => guestItems.filter((e) => e.demo), [guestItems]);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [phase, setPhase] = useState('confirm'); // confirm | running | done
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0, skipped: 0 });
  const [failures, setFailures] = useState([]);
  const [stopped, setStopped] = useState(false);
  const cancelled = useRef(false);

  const plan = useMemo(
    () => planImport(includeDemo ? [...own, ...demo] : own, accountItems),
    [includeDemo, own, demo, accountItems]
  );
  const total = plan.toUpload.reduce((s, e) => s + e.amount, 0);

  const run = async () => {
    setPhase('running');
    cancelled.current = false;
    const failed = [];
    const uploaded = new Set();
    setProgress({ done: 0, total: plan.toUpload.length, failed: 0, skipped: plan.duplicates.length });
    for (let i = 0; i < plan.toUpload.length; i += 1) {
      if (cancelled.current) break;
      const e = plan.toUpload[i];
      try {
        await expensesApi.create({ description: e.description, amount: e.amount, category: e.category });
        uploaded.add(e.id);
      } catch (err) {
        failed.push({ ...e, error: errorMessage(err, 'Upload failed') });
      }
      setProgress((p) => ({ ...p, done: i + 1, failed: failed.length }));
    }
    setFailures(failed);
    setStopped(cancelled.current);
    if (failed.length || cancelled.current) {
      // Keep whatever did not make it so the import can be retried later.
      const dupIds = new Set(plan.duplicates.map((d) => d.id));
      const remaining = guestItems.filter((e) => !uploaded.has(e.id) && !dupIds.has(e.id));
      saveGuest(remaining);
    } else {
      clearGuest();
    }
    setPhase('done');
    onDone?.({ imported: uploaded.size, failed: failed.length });
  };

  const discard = () => {
    clearGuest();
    onDismiss(true);
  };

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 100;

  return (
    <Modal
      open
      dismissible={phase !== 'running'}
      onClose={() => onDismiss(false)}
      title={phase === 'done' ? 'Import finished' : 'Import your guest expenses?'}
      description={
        phase === 'confirm'
          ? 'This browser has expenses from guest mode. Add them to your account so they sync everywhere.'
          : undefined
      }
      footer={
        phase === 'confirm' ? (
          <>
            <Button variant="ghost" onClick={discard}>
              Discard guest data
            </Button>
            <Button variant="secondary" onClick={() => onDismiss(false)}>
              Later
            </Button>
            <Button variant="primary" icon="upload" onClick={run} disabled={plan.toUpload.length === 0}>
              Import {plan.toUpload.length}
            </Button>
          </>
        ) : phase === 'running' ? (
          <Button variant="ghost" onClick={() => (cancelled.current = true)}>
            Stop
          </Button>
        ) : (
          <Button variant="primary" onClick={() => onDismiss(true)}>
            Done
          </Button>
        )
      }
    >
      {phase === 'confirm' && (
        <div className="stack-4">
          <dl className="kv">
            <div>
              <dt>Your guest entries</dt>
              <dd className="mono">{own.length}</dd>
            </div>
            <div>
              <dt>Already in account (skipped)</dt>
              <dd className="mono">{plan.duplicates.length}</dd>
            </div>
            <div>
              <dt>To import</dt>
              <dd className="mono">
                {plan.toUpload.length} · {formatMoney(total)}
              </dd>
            </div>
          </dl>
          {demo.length > 0 && (
            <label className="check">
              <input type="checkbox" checked={includeDemo} onChange={(e) => setIncludeDemo(e.target.checked)} />
              <span>
                Also import the <span className="mono">{demo.length}</span> demo {demo.length === 1 ? 'entry' : 'entries'}
              </span>
            </label>
          )}
          <p className="field__hint">
            Imported entries are dated today — the API records the time each entry is created.
          </p>
        </div>
      )}

      {phase !== 'confirm' && (
        <div className="stack-4">
          <div
            className="progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            aria-label="Import progress"
          >
            <span className="progress__bar" style={{ width: `${pct}%` }} />
          </div>
          <p className="mono progress__label">
            {progress.done}/{progress.total} processed
            {progress.skipped > 0 && ` · ${progress.skipped} skipped as duplicates`}
            {progress.failed > 0 && ` · ${progress.failed} failed`}
          </p>
          {phase === 'done' && stopped && failures.length === 0 && (
            <div className="notice notice--warning">
              <Icon name="alert" />
              <div className="notice__text">Import stopped. Entries not uploaded yet stay in this browser.</div>
            </div>
          )}
          {phase === 'done' && !stopped && failures.length === 0 && (
            <div className="notice notice--success">
              <Icon name="check" />
              <div className="notice__text">All set. Guest data was cleared from this browser.</div>
            </div>
          )}
          {phase === 'done' && failures.length > 0 && (
            <div className="notice notice--danger" role="alert">
              <Icon name="alert" />
              <div className="notice__text">
                {failures.length} {failures.length === 1 ? 'entry' : 'entries'} could not be uploaded ({failures[0].error}). They
                stay in this browser and you'll be offered the import again next time.
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
