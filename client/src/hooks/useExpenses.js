// One data source for both modes. Components never know whether expenses live
// in localStorage (guest) or behind the API (account).
import { useCallback, useEffect, useRef, useState } from 'react';
import { expensesApi, errorMessage, isAuthError, isColdStartError } from '../lib/api';
import { guestOps, loadOrSeedGuest, resetGuestToDemo, saveGuest } from '../lib/guestStore';
import { sortNewestFirst } from '../lib/stats';

/**
 * @param {'guest'|'account'} mode
 * @param {{ onUnauthorized?: () => void, onReachable?: () => void }} options
 */
export function useExpenses(mode, { onUnauthorized, onReachable } = {}) {
  const [expenses, setExpenses] = useState(() => (mode === 'guest' ? sortNewestFirst(loadOrSeedGuest()) : []));
  const [status, setStatus] = useState(mode === 'guest' ? 'ready' : 'loading'); // loading | ready | error
  const [error, setError] = useState(null); // { kind: 'cold'|'other', message }
  const requestId = useRef(0);
  const callbacks = useRef({ onUnauthorized, onReachable });
  callbacks.current = { onUnauthorized, onReachable };

  const handleError = useCallback((err, fallback) => {
    if (isAuthError(err)) {
      callbacks.current.onUnauthorized?.();
      return { kind: 'auth', message: 'Your session expired. Please sign in again.' };
    }
    return { kind: isColdStartError(err) ? 'cold' : 'other', message: errorMessage(err, fallback) };
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (mode === 'guest') {
        setExpenses(sortNewestFirst(loadOrSeedGuest()));
        setStatus('ready');
        return;
      }
      const id = ++requestId.current;
      if (!silent) setStatus((s) => (s === 'ready' ? 'ready' : 'loading'));
      setError(null);
      try {
        const list = await expensesApi.list();
        if (id !== requestId.current) return;
        setExpenses(sortNewestFirst(list));
        setStatus('ready');
        callbacks.current.onReachable?.();
      } catch (err) {
        if (id !== requestId.current) return;
        setError(handleError(err, 'Could not load expenses.'));
        setStatus('error');
      }
    },
    [mode, handleError]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const commitGuest = useCallback((next) => {
    const sorted = sortNewestFirst(next);
    saveGuest(sorted);
    setExpenses(sorted);
  }, []);

  /** All mutators resolve to { ok: true } or { ok: false, message }. */
  const add = useCallback(
    async (data) => {
      if (mode === 'guest') {
        commitGuest(guestOps.add(expenses, data));
        return { ok: true };
      }
      try {
        await expensesApi.create(data);
        await refresh({ silent: true });
        return { ok: true };
      } catch (err) {
        return { ok: false, message: handleError(err, 'Could not save the expense.').message };
      }
    },
    [mode, expenses, commitGuest, refresh, handleError]
  );

  // The API has no update route, so in account mode an edit is "create the new
  // version, then delete the old one". The server stamps the new entry's date.
  const update = useCallback(
    async (id, data) => {
      if (mode === 'guest') {
        commitGuest(guestOps.update(expenses, id, data));
        return { ok: true };
      }
      try {
        await expensesApi.create(data);
      } catch (err) {
        return { ok: false, message: handleError(err, 'Could not save the changes.').message };
      }
      try {
        await expensesApi.remove(id);
      } catch (err) {
        await refresh({ silent: true });
        return { ok: false, message: 'Saved the new version, but the old entry could not be removed. Delete it manually.' };
      }
      await refresh({ silent: true });
      return { ok: true };
    },
    [mode, expenses, commitGuest, refresh, handleError]
  );

  const remove = useCallback(
    async (id) => {
      if (mode === 'guest') {
        commitGuest(guestOps.remove(expenses, id));
        return { ok: true };
      }
      const snapshot = expenses;
      setExpenses((list) => list.filter((e) => e.id !== id)); // optimistic
      try {
        await expensesApi.remove(id);
        return { ok: true };
      } catch (err) {
        setExpenses(snapshot);
        return { ok: false, message: handleError(err, 'Could not delete the expense.').message };
      }
    },
    [mode, expenses, commitGuest, handleError]
  );

  const resetDemo = useCallback(() => {
    if (mode !== 'guest') return;
    setExpenses(sortNewestFirst(resetGuestToDemo()));
  }, [mode]);

  return { expenses, status, error, refresh, add, update, remove, resetDemo };
}
