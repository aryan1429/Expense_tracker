import React from 'react';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

/** Shown while the account's data cannot be loaded because the API is asleep or unreachable. */
export default function ColdStartPanel({ serverStatus, elapsed, error, onRetry }) {
  const waking = serverStatus === 'waking' || serverStatus === 'checking';
  const isCold = !error || error.kind === 'cold';

  if (!isCold) {
    return (
      <div className="cold panel" role="alert">
        <span className="cold__icon cold__icon--danger" aria-hidden="true">
          <Icon name="alert" size={22} />
        </span>
        <div className="cold__text">
          <h2 className="cold__title">Couldn't load your expenses</h2>
          <p className="muted">{error.message}</p>
        </div>
        <div className="cold__actions">
          <Button variant="primary" icon="refresh" onClick={onRetry}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="cold panel" role="status" aria-live="polite">
      <span className={`cold__icon ${waking ? 'cold__icon--pulse' : 'cold__icon--danger'}`} aria-hidden="true">
        <Icon name="server" size={22} />
      </span>
      <div className="cold__text">
        <h2 className="cold__title">{waking ? 'Waking up the server…' : 'The server is not responding'}</h2>
        <p className="muted">
          {waking
            ? 'The API runs on a free tier that sleeps after a period of inactivity. The first request usually takes 30–60 seconds; your data loads automatically once it is up.'
            : 'It may be restarting or temporarily down. Your data is safe on the server — retry in a moment.'}
        </p>
        {waking && (
          <div className="cold__meter" aria-hidden="true">
            <span className="cold__meter-bar" style={{ width: `${Math.min(100, (elapsed / 60) * 100)}%` }} />
          </div>
        )}
        {waking && <p className="mono cold__elapsed">{elapsed}s elapsed</p>}
      </div>
      <div className="cold__actions">
        <Button variant="primary" icon="refresh" onClick={onRetry}>
          Retry now
        </Button>
      </div>
    </div>
  );
}
