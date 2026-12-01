// client/src/App.js
import React, { useEffect } from 'react';
import AuthScreen from './components/auth/AuthScreen';
import Workspace from './components/Workspace';
import { Skeleton } from './components/ui/Feedback';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GuestProvider, useGuest } from './context/GuestContext';
import { ServerStatusProvider } from './context/ServerStatusContext';
import { useTheme } from './hooks/useTheme';

function Splash() {
  return (
    <div className="splash" aria-busy="true" aria-label="Loading">
      <Skeleton width={160} height={18} />
      <Skeleton width={240} height={12} />
    </div>
  );
}

function Root() {
  const { theme, toggle } = useTheme();
  const { isAuthenticated, loading } = useAuth();
  const { isGuest, exitGuest } = useGuest();

  // A real session always wins over guest mode.
  useEffect(() => {
    if (isAuthenticated && isGuest) exitGuest();
  }, [isAuthenticated, isGuest, exitGuest]);

  if (loading) return <Splash />;
  if (isAuthenticated) return <Workspace key="account" mode="account" theme={theme} onToggleTheme={toggle} />;
  if (isGuest) return <Workspace key="guest" mode="guest" theme={theme} onToggleTheme={toggle} />;
  return <AuthScreen theme={theme} onToggleTheme={toggle} />;
}

export default function App() {
  return (
    <ServerStatusProvider>
      <AuthProvider>
        <GuestProvider>
          <Root />
        </GuestProvider>
      </AuthProvider>
    </ServerStatusProvider>
  );
}
