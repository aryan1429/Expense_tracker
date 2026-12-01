// Thin API layer over the existing Express backend. The contract is unchanged:
//   GET    /api/expenses          -> Expense[] (newest first)
//   POST   /api/expenses/add      -> { message }   body { description, amount, category }
//   DELETE /api/expenses/:id      -> 'Expense deleted.'
//   GET    /api/google-auth-check -> { configured }  (unauthenticated, used as warm-up ping;
//          /api/test-direct is registered before cors() on the server, so browsers block it)
// Authorization is set globally on axios by AuthContext.
import axios from 'axios';

const RAW_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Accept either the bare origin or a value that already ends in /api/expenses.
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '').replace(/\/api\/expenses$/, '');
const EXPENSES_URL = `${API_BASE_URL}/api/expenses`;

// Render's free tier can take ~30-60 s to wake; give real requests room for that.
const REQUEST_TIMEOUT_MS = 70000;
const PING_TIMEOUT_MS = 10000;

/** True when the failure looks like a sleeping / unreachable backend rather than a real API error. */
export function isColdStartError(error) {
  if (!error) return false;
  if (axios.isCancel?.(error)) return false;
  if (!error.response) return true; // network error, CORS during spin-up, or timeout
  return [502, 503, 504].includes(error.response.status);
}

export function isAuthError(error) {
  return error?.response?.status === 401;
}

export function errorMessage(error, fallback = 'Something went wrong.') {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.length < 200) return data;
  if (data?.error) return data.error;
  if (data?.message) return data.message;
  if (Array.isArray(data?.errors) && data.errors.length) return data.errors.map((e) => e.msg).join(', ');
  if (isColdStartError(error)) return 'The server is not responding yet.';
  return fallback;
}

export function normalizeExpense(raw) {
  return {
    id: raw._id || raw.id,
    description: String(raw.description ?? ''),
    amount: Number(raw.amount) || 0,
    category: String(raw.category ?? 'Other'),
    createdAt: raw.createdAt || raw.date || new Date().toISOString(),
    demo: Boolean(raw.demo),
  };
}

export const expensesApi = {
  async list({ signal } = {}) {
    const res = await axios.get(EXPENSES_URL, { timeout: REQUEST_TIMEOUT_MS, signal });
    return Array.isArray(res.data) ? res.data.map(normalizeExpense) : [];
  },
  async create({ description, amount, category }) {
    const res = await axios.post(
      `${EXPENSES_URL}/add`,
      { description, amount: Number(amount), category },
      { timeout: REQUEST_TIMEOUT_MS }
    );
    return res.data;
  },
  async remove(id) {
    const res = await axios.delete(`${EXPENSES_URL}/${encodeURIComponent(id)}`, { timeout: REQUEST_TIMEOUT_MS });
    return res.data;
  },
};

/**
 * Unauthenticated warm-up ping (plain fetch: no Authorization header, so no CORS preflight).
 * Resolves true when the API answers within PING_TIMEOUT_MS.
 */
export async function pingServer({ signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(`${API_BASE_URL}/api/google-auth-check`, { signal: controller.signal, cache: 'no-store' });
    // Any HTTP answer means the dyno is awake; only network errors/timeouts mean it is still asleep.
    return res.status > 0;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
