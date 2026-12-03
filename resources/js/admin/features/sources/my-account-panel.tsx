import { Fragment, createElement, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { disconnectGoogleAccount, type GoogleAccount } from '../../api';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { formatDayTime, parseTimestamp } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  account: GoogleAccount;
  busy: boolean;
  /** Site OAuth client is configured; only then can anyone connect. */
  siteReady: boolean;
  onConnect: () => void;
  onChanged: () => Promise<void>;
  runAction: (action: () => Promise<void>) => Promise<void>;
};

const unknown = (): string => __('Unknown', TEXT_DOMAIN);

const connectionLabel = (account: GoogleAccount): string => {
  if (account.connectionState === 'reconnect_required') {
    return __('Needs reconnect', TEXT_DOMAIN);
  }

  return account.connected ? __('Connected', TEXT_DOMAIN) : __('Not connected', TEXT_DOMAIN);
};

/**
 * Operator-safe account view for anyone who can use the plugin: only the viewer's own
 * Google connection, never site OAuth credentials. Missing fields read "Unknown".
 */
export const MyAccountPanel = ({ account, busy, siteReady, onConnect, onChanged, runAction }: Props): JSX.Element => {
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const connectedAt = parseTimestamp(account.connectedAt);
  const expiresAt = account.expiresAt && account.expiresAt > 0 ? new Date(account.expiresAt * 1000) : null;
  const needsReconnect = account.connectionState === 'reconnect_required' || (account.connected && !account.hasRequiredScope);
  const scopes = account.scope ? account.scope.split(/\s+/).filter(Boolean) : [];

  return (
    <Fragment>
      <section aria-labelledby="dsd-account-title" className="dsd-card dsd-account">
        <h2 className="dsd-account__title" id="dsd-account-title">{__('My account', TEXT_DOMAIN)}</h2>
        <dl className="dsd-account__list">
          <dt>{__('Google account', TEXT_DOMAIN)}</dt>
          <dd>{account.googleAccountEmail || unknown()}</dd>
          <dt>{__('Connection', TEXT_DOMAIN)}</dt>
          <dd>{connectionLabel(account)}</dd>
          <dt>{__('Drive read access', TEXT_DOMAIN)}</dt>
          <dd>{account.connected ? (account.hasRequiredScope ? __('Granted', TEXT_DOMAIN) : __('Missing', TEXT_DOMAIN)) : unknown()}</dd>
          <dt>{__('Connected', TEXT_DOMAIN)}</dt>
          <dd className="dsd-num">{connectedAt ? formatDayTime(connectedAt) : unknown()}</dd>
          <dt>{__('Access token expires', TEXT_DOMAIN)}</dt>
          <dd className="dsd-num">{expiresAt ? formatDayTime(expiresAt) : unknown()}</dd>
          <dt>{__('Granted scopes', TEXT_DOMAIN)}</dt>
          <dd>{scopes.length > 0 ? scopes.join(', ') : unknown()}</dd>
        </dl>
        <div className="dsd-account__actions">
          {!account.connected || needsReconnect ? (
            <button className="dsd-btn dsd-btn--primary" disabled={busy || !siteReady} onClick={onConnect} type="button">
              {account.connected || account.connectionState === 'reconnect_required' ? __('Reconnect Google', TEXT_DOMAIN) : __('Connect Google', TEXT_DOMAIN)}
            </button>
          ) : null}
          {account.connected ? (
            <button className="dsd-btn" disabled={busy} onClick={() => setDisconnectOpen(true)} type="button">{__('Disconnect', TEXT_DOMAIN)}</button>
          ) : null}
        </div>
        {!siteReady ? (
          <p className="dsd-meta">{__('An administrator must finish the site\'s Google setup before you can connect.', TEXT_DOMAIN)}</p>
        ) : null}
      </section>
      <ConfirmDialog
        busy={busy}
        confirmLabel={__('Disconnect', TEXT_DOMAIN)}
        description={__('Existing linked posts stay linked, but this user cannot browse or sync Google Docs until they reconnect.', TEXT_DOMAIN)}
        open={disconnectOpen}
        title={__('Disconnect Google account?', TEXT_DOMAIN)}
        variant="danger"
        onConfirm={() => runAction(async () => {
          await disconnectGoogleAccount();
          setDisconnectOpen(false);
          await onChanged();
        })}
        onOpenChange={setDisconnectOpen}
      />
    </Fragment>
  );
};
