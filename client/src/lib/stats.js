import { monthKey } from './format';

export function filterExpenses(expenses, { month = 'all', category = 'all', query = '' } = {}) {
  const q = query.trim().toLowerCase();
  return expenses.filter((e) => {
    if (month !== 'all' && monthKey(e.createdAt) !== month) return false;
    if (category !== 'all' && e.category !== category) return false;
    if (q && !`${e.description} ${e.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Month keys present in the data plus the current month, newest first. */
export function monthOptions(expenses, now = new Date()) {
  const set = new Set(expenses.map((e) => monthKey(e.createdAt)));
  set.add(monthKey(now));
  return [...set].sort().reverse();
}

export function categoriesIn(expenses) {
  return [...new Set(expenses.map((e) => e.category))].sort((a, b) => a.localeCompare(b));
}

export function previousMonth(key) {
  if (!key || key === 'all') return null;
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return monthKey(d);
}

function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** Number of days the average is spread over for the selected period. */
export function periodDays(expenses, month, now = new Date()) {
  if (month && month !== 'all') {
    if (month === monthKey(now)) return now.getDate();
    return daysInMonth(month);
  }
  if (!expenses.length) return 1;
  const times = expenses.map((e) => new Date(e.createdAt).getTime()).filter(Number.isFinite);
  const span = (Math.max(...times) - Math.min(...times)) / 86400000;
  return Math.max(1, Math.floor(span) + 1);
}

export function byCategory(expenses) {
  const map = new Map();
  for (const e of expenses) map.set(e.category, (map.get(e.category) || 0) + e.amount);
  const total = [...map.values()].reduce((a, b) => a + b, 0);
  return [...map.entries()]
    .map(([name, amount]) => ({ name, amount: round2(amount), share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** Daily totals for a month (every day present), or monthly totals for 'all'. */
export function timeSeries(expenses, month, now = new Date()) {
  if (month && month !== 'all') {
    const n = daysInMonth(month);
    const buckets = Array.from({ length: n }, (_, i) => ({ key: i + 1, label: String(i + 1), amount: 0 }));
    for (const e of expenses) {
      const d = new Date(e.createdAt).getDate();
      if (buckets[d - 1]) buckets[d - 1].amount += e.amount;
    }
    return buckets.map((b) => ({ ...b, amount: round2(b.amount) }));
  }
  const map = new Map();
  for (const e of expenses) {
    const k = monthKey(e.createdAt);
    map.set(k, (map.get(k) || 0) + e.amount);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, amount]) => {
      const [y, m] = key.split('-').map(Number);
      return {
        key,
        // "Oct '26", not "Oct 26" (which reads as a day of the month).
        label: `${new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' })} '${String(y).slice(-2)}`,
        title: new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        amount: round2(amount),
        // The running month is incomplete: drawn as month-to-date, not as a full bar.
        partial: key === monthKey(now),
      };
    });
}

/**
 * Month the dashboard opens on: the current month, or the latest month with
 * data when this one is empty. A guest demo early in a month (fewer than five
 * entries so far) opens on the last full month so the demo reads well;
 * `lastFull` marks that fallback so the UI can say so.
 */
export function defaultMonth(expenses, mode, now = new Date()) {
  const current = monthKey(now);
  if (!expenses.length) return { month: current, lastFull: false };
  const inCurrent = expenses.filter((e) => monthKey(e.createdAt) === current).length;
  if (!inCurrent) return { month: monthKey(sortNewestFirst(expenses)[0].createdAt), lastFull: false };
  const prev = previousMonth(current);
  if (mode === 'guest' && inCurrent < 5 && expenses.some((e) => monthKey(e.createdAt) === prev)) {
    return { month: prev, lastFull: true };
  }
  return { month: current, lastFull: false };
}

export function summarize(expenses, month, now = new Date()) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const cats = byCategory(expenses);
  const days = periodDays(expenses, month, now);
  return {
    total: round2(total),
    count: expenses.length,
    avgPerDay: round2(total / days),
    days,
    top: cats[0] || null,
    categories: cats,
  };
}

/** Relative change; null when there is no baseline. */
export function delta(current, previous) {
  if (!previous) return null;
  return (current - previous) / previous;
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Group a (date-sorted) list into [{ day, items, total }]. */
export function groupByDay(expenses) {
  const groups = [];
  let current = null;
  for (const e of expenses) {
    const day = new Date(e.createdAt).toDateString();
    if (!current || current.day !== day) {
      current = { day, iso: e.createdAt, items: [], total: 0 };
      groups.push(current);
    }
    current.items.push(e);
    current.total = round2(current.total + e.amount);
  }
  return groups;
}

export function sortNewestFirst(expenses) {
  return [...expenses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
