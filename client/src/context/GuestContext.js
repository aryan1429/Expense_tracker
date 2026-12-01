import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { isGuestMode, setGuestMode } from '../lib/guestStore';

const GuestContext = createContext(null);

export function GuestProvider({ children }) {
  const [isGuest, setIsGuest] = useState(() => isGuestMode());

  const enterGuest = useCallback(() => {
    setGuestMode(true);
    setIsGuest(true);
  }, []);

  // Leaves guest mode but keeps the guest data so it can be imported after sign-in.
  const exitGuest = useCallback(() => {
    setGuestMode(false);
    setIsGuest(false);
  }, []);

  const value = useMemo(() => ({ isGuest, enterGuest, exitGuest }), [isGuest, enterGuest, exitGuest]);
  return <GuestContext.Provider value={value}>{children}</GuestContext.Provider>;
}

export function useGuest() {
  const ctx = useContext(GuestContext);
  if (!ctx) throw new Error('useGuest must be used within GuestProvider');
  return ctx;
}
