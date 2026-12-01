// Google OAuth via the backend's popup flow (unchanged contract):
//   GET /api/google-auth-check  -> { configured }
//   window.open(/api/auth/google?prompt=...) -> popup posts { token, user } | { canceled } to the opener
import React, { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../../lib/api';
import { readString, removeKey, writeString } from '../../lib/storage';

const POPUP_W = 500;
const POPUP_H = 640;
const POPUP_TIMEOUT_MS = 120000;

function trustedOrigin(origin) {
  const client = process.env.REACT_APP_CLIENT_URL;
  let api = null;
  try {
    api = new URL(API_BASE_URL).origin;
  } catch {
    /* ignore */
  }
  return origin === window.location.origin || origin === api || (client && origin === client.replace(/\/+$/, ''));
}

export default function GoogleAuth({ label = 'Continue with Google', onError }) {
  const [loading, setLoading] = useState(false);
  const cleanupRef = useRef(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const start = () => {
    if (loading) return;
    setLoading(true);
    onError?.('');

    // After a sign-out we always want the account chooser.
    const forceSelection = readString('forceAccountSelection') === 'true';
    removeKey('forceAccountSelection');
    writeString('googleAuthInProgress', String(Date.now()));

    const unique = Math.random().toString(36).slice(2, 12);
    const prompt = forceSelection ? 'consent' : 'select_account';
    const url = `${API_BASE_URL}/api/auth/google?prompt=${prompt}&unique=${unique}`;
    const left = Math.max(0, window.screenX + (window.outerWidth - POPUP_W) / 2);
    const top = Math.max(0, window.screenY + (window.outerHeight - POPUP_H) / 2);

    // Open synchronously inside the click handler so popup blockers allow it.
    const popup = window.open(
      url,
      `GoogleAuth_${unique}`,
      `width=${POPUP_W},height=${POPUP_H},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`
    );
    if (!popup) {
      setLoading(false);
      removeKey('googleAuthInProgress');
      onError?.('Your browser blocked the Google sign-in popup. Allow popups for this site and try again.');
      return;
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.removeEventListener('message', onMessage);
      clearInterval(poll);
      clearTimeout(timeout);
      removeKey('googleAuthInProgress');
      setLoading(false);
      cleanupRef.current = null;
    };

    function onMessage(event) {
      if (!trustedOrigin(event.origin) || !event.data || typeof event.data !== 'object') return;
      if (typeof event.data.token === 'string') {
        writeString('token', event.data.token);
        if (event.data.user) writeString('user', JSON.stringify(event.data.user));
        finish();
        window.location.reload();
      } else if (event.data.canceled) {
        finish();
      }
    }

    // COOP on Google's pages can make popup.closed report true while the flow is
    // still running, so a "closed" popup only resets the button; the message
    // listener (and AuthContext's global one) stay up until the timeout.
    const poll = setInterval(() => {
      let closed = false;
      try {
        closed = popup.closed;
      } catch {
        closed = true;
      }
      if (closed) {
        clearInterval(poll);
        setLoading(false);
      }
    }, 1000);
    const timeout = setTimeout(() => {
      try {
        popup.close();
      } catch {
        /* ignore */
      }
      finish();
    }, POPUP_TIMEOUT_MS);

    window.addEventListener('message', onMessage);
    cleanupRef.current = finish;
  };

  return (
    <button type="button" className="btn btn--secondary btn--md btn--block google-btn" onClick={start} aria-busy={loading || undefined}>
      {loading ? (
        <span className="spinner" aria-hidden="true" />
      ) : (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
      )}
      <span className="btn__label">{loading ? 'Waiting for Google…' : label}</span>
    </button>
  );
}
