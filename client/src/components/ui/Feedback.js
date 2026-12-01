import React, { useEffect } from 'react';
import Icon from './Icon';

export function Skeleton({ width = '100%', height = 14, radius, className = '' }) {
  return <span className={`skeleton ${className}`} style={{ width, height, borderRadius: radius }} aria-hidden="true" />;
}

const STATUS_LABELS = {
  checking: 'Connecting',
  online: 'API online',
  waking: 'Waking server',
  offline: 'API offline',
  guest: 'Local only',
};

/** Connection state: dot + text label (never color alone). */
export function StatusPill({ status, elapsed, className = '' }) {
  return (
    <span className={`status-pill status-pill--${status} ${className}`} role="status" aria-live="polite">
      <span className="status-pill__dot" aria-hidden="true" />
      <span>{STATUS_LABELS[status] || status}</span>
      {status === 'waking' && elapsed > 0 && <span className="status-pill__time mono">{elapsed}s</span>}
    </span>
  );
}

/** Single transient message. tone: success | danger | neutral */
export function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onDismiss, toast.tone === 'danger' ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  return (
    <div className="toast-region no-print" role="status" aria-live="polite">
      {toast && (
        <div className={`toast toast--${toast.tone || 'neutral'}`} key={toast.id}>
          <Icon name={toast.tone === 'danger' ? 'alert' : 'check'} />
          <span className="toast__msg">{toast.message}</span>
          <button type="button" className="btn btn--ghost btn--icon btn--sm" onClick={onDismiss}>
            <Icon name="x" size={16} />
            <span className="sr-only">Dismiss</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Empty / error / info block used inside panels. */
export function StateBlock({ icon = 'wallet', tone = 'neutral', title, children, actions }) {
  return (
    <div className={`state-block state-block--${tone}`}>
      <span className="state-block__icon" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <div className="state-block__text">
        <p className="state-block__title">{title}</p>
        {children && <p className="state-block__body">{children}</p>}
      </div>
      {actions && <div className="state-block__actions">{actions}</div>}
    </div>
  );
}
