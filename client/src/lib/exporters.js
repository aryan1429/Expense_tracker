import { toDateInput } from './format';
import { round2 } from './stats';

const CSV_COLUMNS = ['date', 'description', 'category', 'amount'];

function csvCell(value) {
  let s = value == null ? '' : String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toRows(expenses) {
  return expenses.map((e) => ({
    date: toDateInput(e.createdAt), // local calendar date, matches the UI
    description: e.description,
    category: e.category,
    amount: round2(e.amount).toFixed(2),
  }));
}

export function toCSV(expenses) {
  const rows = toRows(expenses);
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of rows) lines.push(CSV_COLUMNS.map((c) => csvCell(r[c])).join(','));
  return lines.join('\r\n') + '\r\n';
}

export function toJSON(expenses, meta = {}) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      ...meta,
      count: expenses.length,
      total: round2(expenses.reduce((s, e) => s + e.amount, 0)),
      expenses: expenses.map((e) => ({
        date: e.createdAt,
        description: e.description,
        category: e.category,
        amount: round2(e.amount),
      })),
    },
    null,
    2
  );
}

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFilename(scope, ext) {
  const stamp = toDateInput(new Date()); // local calendar date, not UTC
  const safe = String(scope || 'all').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  return `expenses-${safe}-${stamp}.${ext}`;
}
