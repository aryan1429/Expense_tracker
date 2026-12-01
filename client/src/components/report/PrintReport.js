import React from 'react';
import { formatDate, formatMoney, formatPercent, monthLabel } from '../../lib/format';

/**
 * Print-only monthly report. Hidden on screen; @media print hides the app
 * chrome and shows this instead. Triggered with window.print().
 */
export default function PrintReport({ expenses, summary, month, filters, mode, owner }) {
  const scope = [
    filters.category !== 'all' ? `Category: ${filters.category}` : null,
    filters.query.trim() ? `Search: “${filters.query.trim()}”` : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'All categories';
  const max = summary.categories[0]?.amount || 1;

  return (
    <article className="print-report" aria-hidden="true">
      <header className="pr-head">
        <div>
          <p className="pr-eyebrow">Expense report</p>
          <h1 className="pr-title">{month === 'all' ? 'All time' : monthLabel(month)}</h1>
          <p className="pr-scope">{scope}</p>
        </div>
        <div className="pr-meta">
          <p>{mode === 'guest' ? 'Guest mode (local data)' : owner || 'Account'}</p>
          <p>Generated {new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>
        </div>
      </header>

      <section className="pr-stats">
        <div>
          <p className="pr-label">Total</p>
          <p className="pr-value">{formatMoney(summary.total)}</p>
        </div>
        <div>
          <p className="pr-label">Avg / day</p>
          <p className="pr-value">{formatMoney(summary.avgPerDay)}</p>
        </div>
        <div>
          <p className="pr-label">Top category</p>
          <p className="pr-value pr-value--text">{summary.top?.name || '—'}</p>
        </div>
        <div>
          <p className="pr-label">Entries</p>
          <p className="pr-value">{summary.count}</p>
        </div>
      </section>

      <section>
        <h2 className="pr-h2">By category</h2>
        <table className="pr-table">
          <thead>
            <tr>
              <th>Category</th>
              <th className="pr-bar-col">Share</th>
              <th className="num">%</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {summary.categories.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td className="pr-bar-col">
                  <span className="pr-bar" style={{ width: `${(c.amount / max) * 100}%` }} />
                </td>
                <td className="num">{formatPercent(c.share)}</td>
                <td className="num">{formatMoney(c.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="pr-h2">Itemised</h2>
        <table className="pr-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}>
                <td className="nowrap">{formatDate(e.createdAt, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td>
                  {e.description}
                  {e.demo ? ' (demo)' : ''}
                </td>
                <td>{e.category}</td>
                <td className="num">{formatMoney(e.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Total</td>
              <td className="num">{formatMoney(summary.total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </article>
  );
}
