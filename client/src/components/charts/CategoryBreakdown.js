import React from 'react';
import { categoryColor } from '../../lib/categories';
import { formatMoney, formatPercent } from '../../lib/format';
import { Skeleton, StateBlock } from '../ui/Feedback';

const MAX_ROWS = 7; // beyond this, fold into "Other categories"

function fold(categories) {
  if (categories.length <= MAX_ROWS) return categories;
  const head = categories.slice(0, MAX_ROWS - 1);
  const tail = categories.slice(MAX_ROWS - 1);
  const amount = tail.reduce((s, c) => s + c.amount, 0);
  const share = tail.reduce((s, c) => s + c.share, 0);
  return [...head, { name: `${tail.length} other categories`, amount, share, folded: true }];
}

/**
 * Ranked horizontal bars. Each bar carries its category's identity color and a
 * direct label + value, so identity never depends on color alone.
 */
export default function CategoryBreakdown({ categories, loading, onSelect, selected }) {
  if (loading) {
    return (
      <div className="breakdown" aria-busy="true">
        {[80, 62, 45, 30, 18].map((w) => (
          <div className="breakdown__row" key={w}>
            <Skeleton width="30%" height={12} />
            <Skeleton width={`${w}%`} height={8} />
          </div>
        ))}
      </div>
    );
  }
  if (!categories.length) {
    return (
      <StateBlock icon="wallet" title="No spending in this view">
        Add an expense or widen the filters to see the breakdown.
      </StateBlock>
    );
  }

  const rows = fold(categories);
  const max = rows[0].amount || 1;

  return (
    <ol className="breakdown" aria-label="Spending by category">
      {rows.map((c) => {
        const interactive = !c.folded && onSelect;
        const isSelected = selected === c.name;
        const content = (
          <>
            <span className="breakdown__head">
              <span className="breakdown__name">
                <span
                  className="dot"
                  style={{ background: c.folded ? 'var(--cat-other)' : categoryColor(c.name) }}
                  aria-hidden="true"
                />
                {c.name}
              </span>
              <span className="breakdown__value mono">
                {formatMoney(c.amount)}
                <span className="breakdown__share">{formatPercent(c.share)}</span>
              </span>
            </span>
            <span className="breakdown__track" aria-hidden="true">
              <span
                className="breakdown__bar"
                style={{
                  width: `${Math.max(2, (c.amount / max) * 100)}%`,
                  background: c.folded ? 'var(--cat-other)' : categoryColor(c.name),
                }}
              />
            </span>
          </>
        );
        return (
          <li key={c.name} className={`breakdown__row ${isSelected ? 'is-selected' : ''}`}>
            {interactive ? (
              <button
                type="button"
                className="breakdown__btn"
                aria-pressed={isSelected}
                title={isSelected ? 'Show all categories' : `Filter to ${c.name}`}
                onClick={() => onSelect(isSelected ? 'all' : c.name)}
              >
                {content}
              </button>
            ) : (
              <div className="breakdown__btn">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
