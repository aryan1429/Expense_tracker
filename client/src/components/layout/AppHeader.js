import React from 'react';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import { StatusPill } from '../ui/Feedback';

export default function AppHeader({ mode, user, serverStatus, elapsed, theme, onToggleTheme, onSignOut, onSignIn }) {
  const initials = (user?.username || user?.email || '?').trim().slice(0, 1).toUpperCase();
  return (
    <header className="app-header no-print">
      <div className="app-header__inner">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true">
            <Icon name="wallet" size={16} />
          </span>
          <span className="brand__name">Expense Tracker</span>
        </span>

        <div className="app-header__right">
          <StatusPill
            status={mode === 'guest' ? 'guest' : serverStatus}
            elapsed={elapsed}
            className="hide-sm"
          />
          <Button variant="ghost" iconOnly icon={theme === 'dark' ? 'sun' : 'moon'} onClick={onToggleTheme}>
            {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          </Button>
          {mode === 'account' ? (
            <>
              <span className="user-chip" title={user?.email || ''}>
                <span className="user-chip__avatar" aria-hidden="true">
                  {initials}
                </span>
                <span className="user-chip__name hide-sm">{user?.username || user?.email}</span>
              </span>
              <Button variant="ghost" icon="logout" iconOnly onClick={onSignOut}>
                Sign out
              </Button>
            </>
          ) : mode === 'guest' ? null /* the guest banner carries the one sign-in prompt */ : (
            <Button variant="secondary" icon="login" onClick={onSignIn}>
              Sign in
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
