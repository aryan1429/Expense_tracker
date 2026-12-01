// Backend warm-up: ping the API on load so a sleeping Render instance starts
// waking while the user is still reading the sign-in screen.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { pingServer } from '../lib/api';

const ServerStatusContext = createContext(null);

const SLOW_AFTER_MS = 2500;   // show "waking up" if the first ping takes longer than this
const RETRY_EVERY_MS = 4000;
const GIVE_UP_AFTER_MS = 100000;

/** status: 'checking' | 'online' | 'waking' | 'offline' */
export function ServerStatusProvider({ children }) {
  const [status, setStatus] = useState('checking');
  const [elapsed, setElapsed] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    const controller = new AbortController();
    let done = false;
    let retryTimer;
    startedAt.current = Date.now();
    setElapsed(0);
    setStatus('checking');

    const slowTimer = setTimeout(() => {
      if (!done) setStatus('waking');
    }, SLOW_AFTER_MS);
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);

    const run = async () => {
      let ok = false;
      try {
        ok = await pingServer({ signal: controller.signal });
      } catch {
        ok = false;
      }
      if (controller.signal.aborted) return;
      if (ok) {
        done = true;
        setStatus('online');
        clearInterval(tick);
        return;
      }
      if (Date.now() - startedAt.current > GIVE_UP_AFTER_MS) {
        done = true;
        setStatus('offline');
        clearInterval(tick);
        return;
      }
      setStatus('waking');
      retryTimer = setTimeout(run, RETRY_EVERY_MS);
    };
    run();

    return () => {
      controller.abort();
      clearTimeout(slowTimer);
      clearTimeout(retryTimer);
      clearInterval(tick);
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const markOnline = useCallback(() => setStatus('online'), []);

  const value = useMemo(() => ({ status, elapsed, retry, markOnline }), [status, elapsed, retry, markOnline]);
  return <ServerStatusContext.Provider value={value}>{children}</ServerStatusContext.Provider>;
}

export function useServerStatus() {
  const ctx = useContext(ServerStatusContext);
  if (!ctx) throw new Error('useServerStatus must be used within ServerStatusProvider');
  return ctx;
}
