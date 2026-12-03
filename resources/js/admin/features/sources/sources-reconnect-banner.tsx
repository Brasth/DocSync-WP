import { createElement } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { dailyTabUrls } from '../../shared/ui/admin-shell';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  /** Unknown when Google no longer returns the account; never invented. */
  email: string;
  /** Docs whose Google sync owner is the viewer. */
  pausedCount: number;
  capped: boolean;
  busy: boolean;
  onReconnect: () => void;
};

/**
 * Disconnected board for the viewer's own connection only. Other owners' sources keep
 * their state. There is no recorded sign-out time, so none is shown, and the copy does
 * not promise an automatic catch-up.
 */
export const SourcesReconnectBanner = ({ email, pausedCount, capped, busy, onReconnect }: Props): JSX.Element => {
  const count = `${pausedCount.toLocaleString()}${capped ? '+' : ''}`;

  return (
    <section className="dsd-reconnect" role="alert">
      <span aria-hidden="true" className="dsd-reconnect__icon">
        <svg fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="20"><path d="M18.4 5.6a9 9 0 11-12.8 0" /><path d="M12 2v10" /></svg>
      </span>
      <div className="dsd-reconnect__copy">
        <strong className="dsd-reconnect__title">{__('Your Google connection expired', TEXT_DOMAIN)}</strong>
        <div className="dsd-reconnect__body">
          {__('Google signed out', TEXT_DOMAIN)}{' '}
          <strong>{email || __('your Google account', TEXT_DOMAIN)}</strong>
          {'. '}
          {sprintf(
            /* translators: %s: number of the viewer's paused Docs. */
            _n('Your %s Doc is paused; nothing in WordPress has changed. Reconnect to sync it again.', 'Your %s Docs are paused; nothing in WordPress has changed. Reconnect to sync them again.', pausedCount, TEXT_DOMAIN),
            count
          )}
        </div>
      </div>
      <div className="dsd-reconnect__actions">
        <button className="dsd-btn dsd-btn--primary" disabled={busy} onClick={onReconnect} type="button">{__('Reconnect Google', TEXT_DOMAIN)}</button>
        <a href={dailyTabUrls.activity}>{__('Why did this happen?', TEXT_DOMAIN)}</a>
      </div>
    </section>
  );
};
