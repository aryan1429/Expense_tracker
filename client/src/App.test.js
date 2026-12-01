// Unit tests for the pure data layer (stats, exports, guest import planning).
import { toCSV, toJSON } from './lib/exporters';
import { buildDemoData, planImport, guestOps } from './lib/guestStore';
import { byCategory, defaultMonth, filterExpenses, previousMonth, summarize, timeSeries } from './lib/stats';

const e = (id, description, amount, category, createdAt) => ({ id, description, amount, category, createdAt });

const sample = [
  e('1', 'Coffee', 4.5, 'Food & Dining', '2026-11-03T10:00:00'),
  e('2', 'Coffee', 4.5, 'Food & Dining', '2026-11-04T10:00:00'),
  e('3', 'Rent', 1200, 'Housing', '2026-11-01T10:00:00'),
  e('4', 'Bus', 2.75, 'Transport', '2026-10-30T10:00:00'),
];

test('filters by month, category and query', () => {
  expect(filterExpenses(sample, { month: '2026-11' })).toHaveLength(3);
  expect(filterExpenses(sample, { category: 'Housing' })).toHaveLength(1);
  expect(filterExpenses(sample, { query: 'cof' })).toHaveLength(2);
});

test('summarizes totals, top category and average per day', () => {
  const nov = filterExpenses(sample, { month: '2026-11' });
  const s = summarize(nov, '2026-11', new Date('2026-12-02T12:00:00'));
  expect(s.total).toBe(1209);
  expect(s.count).toBe(3);
  expect(s.top.name).toBe('Housing');
  expect(s.days).toBe(30);
  expect(s.avgPerDay).toBeCloseTo(40.3, 1);
  expect(byCategory(nov)[1]).toMatchObject({ name: 'Food & Dining', amount: 9 });
});

test('daily series covers every day of the month', () => {
  const series = timeSeries(filterExpenses(sample, { month: '2026-11' }), '2026-11');
  expect(series).toHaveLength(30);
  expect(series[0].amount).toBe(1200);
});

test('monthly series flags the running month as month to date', () => {
  const series = timeSeries(sample, 'all', new Date('2026-11-20T12:00:00'));
  expect(series.map((d) => d.partial)).toEqual([false, true]);
});

test('guest demo early in a month opens on the last full month', () => {
  const now = new Date('2026-12-02T12:00:00');
  const pick = defaultMonth(buildDemoData(now), 'guest', now);
  expect(pick).toEqual({ month: '2026-11', lastFull: true });
  expect(defaultMonth(buildDemoData(now), 'account', now).month).toBe('2026-12');
  expect(defaultMonth([], 'guest', now)).toEqual({ month: '2026-12', lastFull: false });
});

test('previousMonth wraps the year', () => {
  expect(previousMonth('2026-01')).toBe('2025-12');
  expect(previousMonth('all')).toBeNull();
});

test('CSV escapes quotes, commas and formula prefixes', () => {
  const csv = toCSV([e('x', '=HYPERLINK("a"), b', 3, 'Other', '2026-11-03T10:00:00Z')]);
  const [header, row] = csv.trim().split('\r\n');
  expect(header).toBe('date,description,category,amount');
  expect(row).toBe('2026-11-03,"\'=HYPERLINK(""a""), b",Other,3.00');
});

test('JSON export carries totals and metadata', () => {
  const json = JSON.parse(toJSON(sample, { period: 'all' }));
  expect(json.count).toBe(4);
  expect(json.total).toBe(1211.75);
  expect(json.period).toBe('all');
});

test('import plan skips entries the account already has (multiset)', () => {
  const account = [{ description: 'coffee ', amount: 4.5, category: 'food & dining' }];
  const { toUpload, duplicates } = planImport(sample, account);
  expect(duplicates).toHaveLength(1);
  expect(toUpload).toHaveLength(3);
});

test('guest ops add, update and remove', () => {
  let list = buildDemoData(new Date('2026-12-02T12:00:00'));
  expect(list.every((x) => x.demo)).toBe(true);
  list = guestOps.add(list, { description: ' Tea ', amount: '3.333', category: 'Food & Dining' });
  expect(list[0]).toMatchObject({ description: 'Tea', amount: 3.33, demo: false });
  list = guestOps.update(list, list[0].id, { description: 'Green tea', amount: 4, category: 'Food & Dining' });
  expect(list[0].description).toBe('Green tea');
  const n = list.length;
  list = guestOps.remove(list, list[0].id);
  expect(list).toHaveLength(n - 1);
});
