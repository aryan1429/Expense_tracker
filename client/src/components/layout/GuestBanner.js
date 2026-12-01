import React from 'react';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

/**
 * Guest-mode strip. The only sign-in prompt while it shows (the header hides its
 * own button). Collapses to one line on phones; "Reset demo" lives in the
 * Export menu.
 */
export default function GuestBanner({ demoCount, onSignIn }) {
  return (
    <div className="guest-banner no-print" role="region" aria-label="Guest mode">
      <div className="guest-banner__inner">
        <Icon name="user" />
        <p className="guest-banner__text guest-banner__text--full">
          <strong>You're in guest mode — sign in to sync.</strong>{' '}
          <span className="guest-banner__sub">
            Data is saved only in this browser.
            {demoCount > 0 && (
              <>
                {' '}
                <span className="tag tag--guest">Demo data</span> {demoCount} sample{' '}
                {demoCount === 1 ? 'entry is' : 'entries are'} included.
              </>
            )}
          </span>
        </p>
        <p className="guest-banner__text guest-banner__text--short">
          <strong>Guest</strong>
          <span className="guest-banner__sub"> · {demoCount > 0 ? 'demo data' : 'saved in this browser'}</span>
        </p>
        <Button size="sm" variant="primary" icon="login" onClick={onSignIn} className="guest-banner__cta">
          <span className="guest-banner__cta-full">Sign in to sync</span>
          <span className="guest-banner__cta-short">Sync</span>
        </Button>
      </div>
    </div>
  );
}
