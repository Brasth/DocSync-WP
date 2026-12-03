import { createElement } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import type { FolderSelectedAction } from '../../api';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

type Props = {
  count: number;
  busy: boolean;
  phone: boolean;
  onAction: (action: FolderSelectedAction) => void;
  onClear: () => void;
};

/**
 * Selection toolbar, absolutely anchored as on the boards. Desktop offers Retry, Sync
 * now, and Exclude; the phone board offers Retry and Exclude. None of them asks for
 * confirmation; Exclude only skips Docs and can be undone with Include.
 */
export const FolderWatchSelectionBar = ({ count, busy, phone, onAction, onClear }: Props): JSX.Element | null => {
  if (count === 0) {
    return null;
  }

  return (
    <div aria-label={__('Selection actions', TEXT_DOMAIN)} className={phone ? 'dsd-selbar dsd-selbar--phone' : 'dsd-selbar'} role="toolbar">
      <span aria-live="polite" className="dsd-num dsd-selbar__count">
        {sprintf(
          /* translators: %d: selected Docs. */
          _n('%d selected', '%d selected', count, TEXT_DOMAIN),
          count
        )}
      </span>
      <button className="dsd-selbar__btn" disabled={busy} onClick={() => onAction('retry')} type="button">{__('Retry', TEXT_DOMAIN)}</button>
      {!phone ? (
        <button className="dsd-selbar__btn" disabled={busy} onClick={() => onAction('sync')} type="button">{__('Sync now', TEXT_DOMAIN)}</button>
      ) : null}
      <button className="dsd-selbar__btn" disabled={busy} onClick={() => onAction('exclude')} type="button">{__('Exclude', TEXT_DOMAIN)}</button>
      <button aria-label={__('Clear selection', TEXT_DOMAIN)} className="dsd-selbar__clear" disabled={busy} onClick={onClear} type="button">×</button>
    </div>
  );
};
