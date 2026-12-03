import { createElement, Fragment } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { dailyTabUrls } from '../../shared/ui/admin-shell';
import { formatDayTime, parseTimestamp } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  /** Unknown when Google no longer returns the account; never invented. */
  email: string;
  /** When Google rejected the refresh token; the time is left out when it was not recorded. */
  signedOutAt?: string;
  /** Docs whose Google sync owner is the viewer. */
  pausedCount: number;
  capped: boolean;
  busy: boolean;
  onReconnect: () => void;
};

/**
 * Disconnected board for the viewer's own connection only. Other owners' sources keep
 * their state. The sign-out time is shown only when it was recorded. Scheduled sync
 * picks the paused Docs up again after a reconnect, which is the catch-up the copy names.
 */
export const SourcesReconnectBanner = ({ email, signedOutAt = '', pausedCount, capped, busy, onReconnect }: Props): JSX.Element => {
  const count = `${pausedCount.toLocaleString()}${capped ? '+' : ''}`;
  const signedOut = parseTimestamp(signedOutAt);
  const paused = sprintf(
    /* translators: %s: number of the viewer's paused Docs. */
    _n('Your %s Doc is paused; nothing in WordPress has changed. Reconnect and it\'ll catch up automatically.', 'Your %s Docs are paused; nothing in WordPress has changed. Reconnect and they\'ll catch up automatically.', pausedCount, TEXT_DOMAIN),
    count
  );

  return (
    <section className="dsd-reconnect" role="alert">
      <span aria-hidden="true" className="dsd-reconnect__icon">
        <svg fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="20"><path d="M18.4 5.6a9 9 0 11-12.8 0" /><path d="M12 2v10" /></svg>
      </span>
      <div className="dsd-reconnect__copy">
        <strong className="dsd-reconnect__title">{__('Your Google connection expired', TEXT_DOMAIN)}</strong>
        <div className="dsd-reconnect__body">
          {`${__('Google signed out', TEXT_DOMAIN)} `}
          <strong>{email || __('your Google account', TEXT_DOMAIN)}</strong>
          {signedOut ? (
            <Fragment>
              {/* translators: joins the account and the sign-out time: "signed out name@example.com on Oct 10, 3:12 AM". */}
              {` ${__('on', TEXT_DOMAIN)} `}
              <span className="dsd-num">{formatDayTime(signedOut)}</span>
            </Fragment>
          ) : null}
          {`. ${paused}`}
        </div>
      </div>
      <div className="dsd-reconnect__actions">
        <button className="dsd-btn dsd-btn--primary" disabled={busy} onClick={onReconnect} type="button">{__('Reconnect Google', TEXT_DOMAIN)}</button>
        <a href={dailyTabUrls.activity}>{__('Why did this happen?', TEXT_DOMAIN)}</a>
      </div>
    </section>
  );
};
