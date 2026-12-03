import { createElement } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import type { FolderWatchRecord } from '../../api';
import { ExternalIcon, RowMenu, type RowMenuItem, SyncIcon } from '../sources/source-row-menu';
import { sourcesForWatchUrl } from './folder-watch-labels';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const GearIcon = (): JSX.Element => (
  <svg aria-hidden="true" fill="none" height="15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="15"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
);

const PostsIcon = (): JSX.Element => (
  <svg aria-hidden="true" fill="none" height="15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="15"><path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z" /><path d="M14 3v5h5M8 13h8M8 17h6" /></svg>
);

export const PauseIcon = ({ size = 15 }: { size?: number }): JSX.Element => (
  <svg aria-hidden="true" fill="currentColor" height={size} viewBox="0 0 24 24" width={size}><rect height="14" width="4" x="6" y="5" /><rect height="14" width="4" x="14" y="5" /></svg>
);

export const PlayIcon = ({ size = 16 }: { size?: number }): JSX.Element => (
  <svg aria-hidden="true" fill="currentColor" height={size} viewBox="0 0 24 24" width={size}><path d="M7 5l12 7-12 7z" /></svg>
);

const TrashIcon = (): JSX.Element => (
  <svg aria-hidden="true" fill="none" height="15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="15"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
);

/** Exactly: Manage Docs & settings, View its N posts, Open in Google Drive, Pause or Resume scanning, Stop watching…. */
export const folderWatchMenuItems = (
  watch: FolderWatchRecord,
  handlers: { onManage: () => void; onPause: () => void; onResume: () => void; onStop: () => void }
): RowMenuItem[] => {
  const paused = watch.status === 'paused';

  return [
    { kind: 'item', key: 'manage', label: __('Manage Docs & settings', TEXT_DOMAIN), icon: <GearIcon />, onSelect: handlers.onManage },
    {
      kind: 'item',
      key: 'posts',
      label: sprintf(
        /* translators: %d: number of posts the folder created. */
        _n('View its %d post', 'View its %d posts', watch.importedCount, TEXT_DOMAIN),
        watch.importedCount
      ),
      icon: <PostsIcon />,
      href: sourcesForWatchUrl(watch.id)
    },
    ...(watch.webViewLink
      ? [{ kind: 'item' as const, key: 'drive', label: __('Open in Google Drive', TEXT_DOMAIN), icon: <ExternalIcon />, href: watch.webViewLink, external: true }]
      : []),
    { kind: 'divider', key: 'divider' },
    paused
      ? { kind: 'item', key: 'resume', label: __('Resume scanning', TEXT_DOMAIN), icon: <PlayIcon size={15} />, onSelect: handlers.onResume }
      : { kind: 'item', key: 'pause', label: __('Pause scanning', TEXT_DOMAIN), icon: <PauseIcon />, onSelect: handlers.onPause },
    { kind: 'item', key: 'stop', label: __('Stop watching…', TEXT_DOMAIN), icon: <TrashIcon />, danger: true, onSelect: handlers.onStop }
  ];
};

type Props = {
  busy: boolean;
  watch: FolderWatchRecord;
  onManage: () => void;
  onPause: () => void;
  onResume: () => void;
  onScan: () => void;
  onStop: () => void;
};

export const FolderWatchRowActions = ({ busy, watch, onManage, onPause, onResume, onScan, onStop }: Props): JSX.Element => {
  const paused = watch.status === 'paused';

  return (
    <div className="dsd-actions">
      {paused ? (
        <button aria-label={__('Resume', TEXT_DOMAIN)} className="dsd-ic" disabled={busy} onClick={onResume} type="button"><PlayIcon /></button>
      ) : (
        <button aria-label={__('Scan now', TEXT_DOMAIN)} className="dsd-ic" disabled={busy} onClick={onScan} type="button"><SyncIcon /></button>
      )}
      <RowMenu
        disabled={busy}
        items={folderWatchMenuItems(watch, { onManage, onPause, onResume, onStop })}
        /* translators: %s: Drive folder name. */
        label={sprintf(__('%s actions', TEXT_DOMAIN), watch.folderName)}
        menuClassName="dsd-menu--folder"
      />
    </div>
  );
};
