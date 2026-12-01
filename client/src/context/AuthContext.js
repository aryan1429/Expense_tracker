// client/src/context/AuthContext.js
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL, errorMessage, isAuthError } from '../lib/api';
import { readJSON, readString, writeJSON, writeString, removeKey } from '../lib/storage';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

const AUTH_TIMEOUT_MS = 70000; // allow for a Render cold start

function setAuthHeader(token) {
  if (token) axios.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete axios.defaults.headers.common.Authorization;
}

function apiOrigin() {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return null;
  }
}

// Google OAuth popup -> opener message. Only trust our own origin or the API origin.
if (typeof window !== 'undefined') {
  window.addEventListener('message', (event) => {
    const trusted = event.origin === window.location.origin || event.origin === apiOrigin();
    if (!trusted || !event.data || typeof event.data !== 'object') return;
    if (typeof event.data.token === 'string' && event.data.user) {
      writeString('token', event.data.token);
      writeJSON('user', event.data.user);
      window.location.reload();
    }
  });
}

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => readString('token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(readString('token')));
  // True when we restored a cached session because the API could not be reached.
  const [offlineSession, setOfflineSession] = useState(false);

  // Header must be set before any child effect fires a request.
  setAuthHeader(token);

  const clearSession = useCallback(() => {
    removeKey('token');
    removeKey('user');
    setAuthHeader(null);
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    // Force the Google account chooser on the next Google sign-in.
    writeString('forceAccountSelection', 'true');
    removeKey('googleAuthInProgress');
    try {
      sessionStorage.clear();
    } catch {
      /* ignore */
    }
    clearSession();
    // Hard navigation guarantees all in-memory state is dropped.
    window.location.href = '/';
  }, [clearSession]);

  // Validate the stored token on start. A sleeping backend must not sign the user out.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    const check = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/auth/me`, { timeout: AUTH_TIMEOUT_MS });
        if (cancelled) return;
        setUser(res.data.user);
        writeJSON('user', res.data.user);
        setOfflineSession(false);
      } catch (error) {
        if (cancelled) return;
        if (isAuthError(error) || error?.response?.status === 404) {
          clearSession();
        } else {
          // Cold start / network: keep the session using the cached profile.
          const cached = readJSON('user', null);
          if (cached) {
            setUser(cached);
            setOfflineSession(true);
          } else {
            clearSession();
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

  const startSession = useCallback((newToken, userData) => {
    writeString('token', newToken);
    writeJSON('user', userData);
    setAuthHeader(newToken);
    setUser(userData);
    setOfflineSession(false);
    setToken(newToken);
  }, []);

  const login = useCallback(
    async (email, password) => {
      try {
        const res = await axios.post(
          `${API_BASE_URL}/api/auth/login`,
          { email, password },
          { timeout: AUTH_TIMEOUT_MS }
        );
        startSession(res.data.token, res.data.user);
        return { success: true };
      } catch (error) {
        return { success: false, message: errorMessage(error, 'Sign-in failed.') };
      }
    },
    [startSession]
  );

  const register = useCallback(
    async (username, email, password) => {
      try {
        const res = await axios.post(
          `${API_BASE_URL}/api/auth/register`,
          { username, email, password },
          { timeout: AUTH_TIMEOUT_MS }
        );
        startSession(res.data.token, res.data.user);
        return { success: true };
      } catch (error) {
        return { success: false, message: errorMessage(error, 'Registration failed.') };
      }
    },
    [startSession]
  );

  const value = useMemo(
    () => ({
      user,
      login,
      register,
      logout,
      loading,
      offlineSession,
      isAuthenticated: Boolean(user),
    }),
    [user, login, register, logout, loading, offlineSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
