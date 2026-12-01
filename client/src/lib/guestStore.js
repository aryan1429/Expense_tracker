// Guest mode persistence: everything lives in this browser's localStorage.
import { readJSON, writeJSON, readString, writeString, removeKey } from './storage';
import { round2 } from './stats';

const STORE_KEY = 'et.guest.v1';
const MODE_KEY = 'et.guest.mode';

const uid = () => `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// [daysAgo, description, category, amount]
const DEMO_ROWS = [
  [0, 'Flat white + croissant', 'Food & Dining', 7.4],
  [1, 'Metro card top-up', 'Transport', 25],
  [2, 'Groceries — weekly shop', 'Food & Dining', 86.32],
  [3, 'Electricity bill', 'Utilities', 64.18],
  [4, 'Cinema tickets', 'Entertainment', 28],
  [5, 'Pharmacy', 'Health', 18.9],
  [6, 'Ramen with friends', 'Food & Dining', 34.5],
  [8, 'Running shoes', 'Shopping', 119.99],
  [9, 'Ride share home', 'Transport', 16.75],
  [11, 'Internet', 'Utilities', 49.99],
  [13, 'Streaming subscription', 'Entertainment', 15.49],
  [15, 'Groceries — weekly shop', 'Food & Dining', 72.1],
  [18, 'Rent', 'Housing', 1250],
  [21, 'Gym membership', 'Health', 39],
  [24, 'Bookstore', 'Shopping', 31.2],
  [27, 'Fuel', 'Transport', 52.4],
  [31, 'Groceries — weekly shop', 'Food & Dining', 79.65],
  [34, 'Concert tickets', 'Entertainment', 85],
  [38, 'Water bill', 'Utilities', 27.3],
  [42, 'Winter jacket', 'Shopping', 148],
  [48, 'Rent', 'Housing', 1250],
  [52, 'Dentist co-pay', 'Health', 45],
];

export function buildDemoData(now = new Date()) {
  return DEMO_ROWS.map(([daysAgo, description, category, amount], i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 9 + (i % 10), (i * 7) % 60);
    return { id: `demo_${i}`, description, category, amount, createdAt: d.toISOString(), demo: true };
  });
}

export function isGuestMode() {
  return readString(MODE_KEY) === '1';
}

export function setGuestMode(on) {
  writeString(MODE_KEY, on ? '1' : null);
}

export function loadGuest() {
  const data = readJSON(STORE_KEY, null);
  if (!data || !Array.isArray(data.expenses)) return null;
  return data.expenses;
}

export function saveGuest(expenses) {
  writeJSON(STORE_KEY, { version: 1, updatedAt: new Date().toISOString(), expenses });
}

/** Load the guest store, seeding the demo dataset on first visit. */
export function loadOrSeedGuest() {
  const existing = loadGuest();
  if (existing) return existing;
  const seeded = buildDemoData();
  saveGuest(seeded);
  return seeded;
}

export function resetGuestToDemo() {
  const seeded = buildDemoData();
  saveGuest(seeded);
  return seeded;
}

export function clearGuest() {
  removeKey(STORE_KEY);
}

export const guestOps = {
  add(list, data) {
    const item = {
      id: uid(),
      description: data.description.trim(),
      amount: round2(Number(data.amount)),
      category: data.category.trim(),
      createdAt: data.createdAt || new Date().toISOString(),
      demo: false,
    };
    return [item, ...list];
  },
  update(list, id, data) {
    return list.map((e) =>
      e.id === id
        ? {
            ...e,
            description: data.description.trim(),
            amount: round2(Number(data.amount)),
            category: data.category.trim(),
            createdAt: data.createdAt || e.createdAt,
            demo: false,
          }
        : e
    );
  },
  remove(list, id) {
    return list.filter((e) => e.id !== id);
  },
};

// ---- Guest -> account sync helpers ----

export const expenseKey = (e) =>
  `${String(e.description).trim().toLowerCase()}|${round2(Number(e.amount)).toFixed(2)}|${String(e.category).trim().toLowerCase()}`;

/**
 * Split guest items into those to upload and those already in the account.
 * Uses multiset matching so two identical coffees are both kept unless the
 * account already has two.
 */
export function planImport(guestItems, accountItems) {
  const counts = new Map();
  for (const e of accountItems) {
    const k = expenseKey(e);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const toUpload = [];
  const duplicates = [];
  for (const e of guestItems) {
    const k = expenseKey(e);
    const n = counts.get(k) || 0;
    if (n > 0) {
      counts.set(k, n - 1);
      duplicates.push(e);
    } else {
      toUpload.push(e);
    }
  }
  return { toUpload, duplicates };
}
