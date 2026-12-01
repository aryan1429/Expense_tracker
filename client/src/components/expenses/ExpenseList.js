import React, { useState } from 'react';
import { categoryColor } from '../../lib/categories';
import { formatDayHeading, formatMoney } from '../../lib/format';
import { groupByDay } from '../../lib/stats';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import { Skeleton, StateBlock } from '../ui/Feedback';

const PAGE = 40;

function Row({ expense, showDemo, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const del = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    const ok = await onDelete(expense);
    if (!ok) {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <li className={`expense-row ${confirming ? 'is-confirming' : ''}`}>
      <span className="dot dot--lg" style={{ background: categoryColor(expense.category) }} aria-hidden="true" />
      <div className="expense-row__main">
        <p className="expense-row__desc">{expense.description}</p>
        <p className="expense-row__meta">
          <span>{expense.category}</span>
          {showDemo && expense.demo && <span className="tag tag--muted">Demo</span>}
        </p>
      </div>
      <span className="expense-row__amount mono">{formatMoney(expense.amount)}</span>
      <div className="expense-row__actions" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setConfirming(false)}>
        {confirming ? (
          <>
            <Button size="sm" variant="danger" onClick={del} loading={busy}>
              Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" iconOnly icon="pencil" onClick={() => onEdit(expense)}>
              {`Edit ${expense.description}`}
            </Button>
            <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={del}>
              {`Delete ${expense.description}`}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/**
 * `demoMixed`: the store mixes demo and user entries, so demo rows carry a tag.
 * An all-demo list gets a single note in the panel header instead.
 */
export default function ExpenseList({ expenses, loading, onEdit, onDelete, onAdd, hasAny, demoMixed = false }) {
  const [limit, setLimit] = useState(PAGE);

  if (loading) {
    return (
      <div className="expense-list" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="expense-row" key={i}>
            <Skeleton width={10} height={10} radius={999} />
            <div className="expense-row__main">
              <Skeleton width={`${50 + ((i * 13) % 35)}%`} height={13} />
              <Skeleton width="28%" height={11} />
            </div>
            <Skeleton width={64} height={14} />
          </div>
        ))}
      </div>
    );
  }

  if (!expenses.length) {
    return hasAny ? (
      <StateBlock icon="search" title="Nothing matches these filters">
        Try another month, category or search term.
      </StateBlock>
    ) : (
      <StateBlock
        icon="wallet"
        title="No expenses yet"
        actions={
          <Button variant="primary" icon="plus" onClick={onAdd}>
            Add your first expense
          </Button>
        }
      >
        Log what you spend and the dashboard fills in as you go.
      </StateBlock>
    );
  }

  const groups = groupByDay(expenses.slice(0, limit));

  return (
    <div className="expense-list">
      {groups.map((g) => (
        <section key={g.day} className="day-group" aria-label={formatDayHeading(g.iso)}>
          <header className="day-group__head">
            <span>{formatDayHeading(g.iso)}</span>
            <span className="mono">{formatMoney(g.total)}</span>
          </header>
          <ul className="day-group__list">
            {g.items.map((e) => (
              <Row key={e.id} expense={e} showDemo={demoMixed} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </ul>
        </section>
      ))}
      {expenses.length > limit && (
        <div className="expense-list__more">
          <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>
            <Icon name="chevronDown" /> Show {Math.min(PAGE, expenses.length - limit)} more
          </Button>
        </div>
      )}
    </div>
  );
}
