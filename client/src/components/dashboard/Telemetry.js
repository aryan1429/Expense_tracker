import React from 'react';
import { categoryColor } from '../../lib/categories';
import { formatMoney, formatPercent, monthLabel } from '../../lib/format';
import Icon from '../ui/Icon';
import { Skeleton } from '../ui/Feedback';

function Tile({ label, value, foot, children, numeric = true }) {
  return (
    <div className="tile">
      <p className="tile__label">{label}</p>
      <p className={`tile__value ${numeric ? 'mono' : 'tile__value--text'}`} title={numeric ? undefined : value}>
        {value}
      </p>
      {(foot || children) && <div className="tile__foot">{foot || children}</div>}
    </div>
  );
}

function DeltaLine({ change, prevLabel, prevShort }) {
  if (change == null) return <span className="muted">No data for {prevLabel}</span>;
  if (Math.abs(change) < 0.0005) return <span className="muted">Flat vs {prevLabel}</span>;
  const up = change > 0;
  // Long copy on wide tiles; "↑ 25.9% vs Oct" on phones so it never splits.
  return (
    <span className={`delta ${up ? 'delta--up' : 'delta--down'}`}>
      <Icon name={up ? 'arrowUp' : 'arrowDown'} size={14} />
      <span className="mono">{formatPercent(Math.abs(change))}</span>
      <span className="delta__long">
        {up ? 'more' : 'less'} than {prevLabel}
      </span>
      <span className="delta__short">vs {prevShort}</span>
    </span>
  );
}

export default function Telemetry({ summary, month, change, prevMonth, monthToDate, loading }) {
  if (loading) {
    return (
      <section className="telemetry" aria-label="Summary" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div className="tile" key={i}>
            <Skeleton width="45%" height={12} />
            <Skeleton width="70%" height={28} />
            <Skeleton width="55%" height={12} />
          </div>
        ))}
      </section>
    );
  }

  const isAll = month === 'all';
  const periodName = isAll ? 'All time' : monthLabel(month, 'short');
  const prevShort = prevMonth ? monthLabel(prevMonth, 'short') : '';
  // Running month: compare against the same days of last month.
  const prevMonthName = prevMonth ? new Date(`${prevMonth}-01T12:00:00`).toLocaleDateString('en-US', { month: 'short' }) : '';
  const prevLabel = prevMonth && monthToDate ? `${prevMonthName} 1–${new Date().getDate()}` : prevShort;
  const prevTiny = prevMonth && monthToDate ? prevLabel : prevMonthName;

  return (
    <section className="telemetry" aria-label="Summary">
      <Tile
        label={`Total · ${periodName}`}
        value={formatMoney(summary.total)}
        foot={isAll ? <span className="muted">Across all recorded entries</span> : <DeltaLine change={change} prevLabel={prevLabel} prevShort={prevTiny} />}
      />
      <Tile
        label="Avg / day"
        value={formatMoney(summary.avgPerDay)}
        foot={
          <span className="muted">
            over <span className="mono">{summary.days}</span> {summary.days === 1 ? 'day' : 'days'}
          </span>
        }
      />
      <Tile
        label="Top category"
        numeric={false}
        value={summary.top ? summary.top.name : '—'}
        foot={
          summary.top ? (
            <span className="muted top-cat">
              <span className="top-cat__amount">
                <span className="dot" style={{ background: categoryColor(summary.top.name) }} aria-hidden="true" />
                <span className="mono">{formatMoney(summary.top.amount)}</span>
              </span>
              {/* Own line on narrow tiles; the "·" separator is CSS-only, drawn when inline. */}
              <span className="top-cat__share">
                <span className="mono">{formatPercent(summary.top.share)}</span> of spend
              </span>
            </span>
          ) : (
            <span className="muted">Nothing recorded</span>
          )
        }
      />
      <Tile
        label="Entries"
        value={String(summary.count)}
        foot={
          <span className="muted">
            {summary.categories.length} {summary.categories.length === 1 ? 'category' : 'categories'}
          </span>
        }
      />
    </section>
  );
}
