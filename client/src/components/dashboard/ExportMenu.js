import React, { useEffect, useId, useRef, useState } from 'react';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

// The report prints whatever period is selected, so its hint names that period.
const exportItems = (periodLabel) => [
  { key: 'csv', icon: 'file', label: 'Export CSV', hint: 'Spreadsheet-ready' },
  { key: 'json', icon: 'download', label: 'Export JSON', hint: 'With totals' },
  { key: 'print', icon: 'printer', label: 'Print report', hint: periodLabel ? `${periodLabel} · print or PDF` : 'Print or save as PDF' },
];

/**
 * Export / overflow menu. In guest mode it also carries 'Reset demo', so the
 * guest banner can stay one line on phones. `exportDisabled` disables only the
 * export items (an empty list can still reset the demo).
 */
export default function ExportMenu({
  onExport,
  onResetDemo,
  periodLabel,
  disabled,
  exportDisabled = false,
  count,
  placement = 'down',
  buttonVariant = 'secondary',
  compactLabel = false,
}) {
  const items = exportItems(periodLabel);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    rootRef.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onMenuKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...rootRef.current.querySelectorAll('[role="menuitem"]:not(:disabled)')];
    const i = items.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div className={`menu menu--${placement}`} ref={rootRef}>
      <Button
        variant={buttonVariant}
        icon="download"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        disabled={disabled || (exportDisabled && !onResetDemo)}
      >
        {compactLabel ? 'Export' : `Export${count != null ? ` (${count})` : ''}`}
      </Button>
      {open && (
        <div className="menu__list" role="menu" id={menuId} onKeyDown={onMenuKey}>
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className="menu__item"
              disabled={exportDisabled}
              onClick={() => {
                setOpen(false);
                onExport(item.key);
              }}
            >
              <Icon name={item.icon} />
              <span className="menu__label">{item.label}</span>
              <span className="menu__hint">{item.hint}</span>
            </button>
          ))}
          {onResetDemo && (
            <>
              <div className="menu__sep" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="menu__item"
                onClick={() => {
                  setOpen(false);
                  onResetDemo();
                }}
              >
                <Icon name="refresh" />
                <span className="menu__label">Reset demo</span>
                <span className="menu__hint">Restore the sample data</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
