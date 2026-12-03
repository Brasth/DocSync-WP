import { createElement, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { SourceDisplayStatus, SourceRecord } from '../../api';
import { SyncIcon } from './source-row-menu';
import { displayStatusLabel, formatRelative, isQueuedSource, pillModifier, sourceDisplayStatus, syncLockMessage } from './source-status';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

export const progressValue = (source: SourceRecord): number => Math.max(0, Math.min(100, Math.round(source.syncProgress || 0)));

export const StatusPillView = ({ status, label }: { status: SourceDisplayStatus; label?: string }): JSX.Element => (
  <span className={`dsd-pill ${pillModifier(status)}`}><span className="dsd-dot" />{label ?? displayStatusLabel(status)}</span>
);

/** "20 min ago", "just now", "yesterday", "Oct 8": relative time that reads inside a sentence. */
const inlineRelative = (value?: string | null): string | null => {
  const relative = formatRelative(value);

  if (relative === __('Just now', TEXT_DOMAIN)) {
    return __('just now', TEXT_DOMAIN);
  }

  return relative === __('Yesterday', TEXT_DOMAIN) ? __('yesterday', TEXT_DOMAIN) : relative;
};

type CellProps = {
  source: SourceRecord;
  /** Omitted for rows the viewer cannot sync. */
  onSync?: (postId: number) => void;
  busy?: boolean;
};

/**
 * Status column for a Google row. Syncing shows the stored progress and step message,
 * Queued says what it is waiting for, and Changed says when the Doc was edited.
 */
export const SourceStatusCell = ({ source, onSync, busy = false }: CellProps): JSX.Element => {
  const status = sourceDisplayStatus(source);

  if (status === 'Syncing' && isQueuedSource(source)) {
    return (
      <td>
        <StatusPillView label={__('Queued', TEXT_DOMAIN)} status={status} />
        <div className="dsd-meta dsd-status-note">{__('Waiting for WordPress to start it, usually under a minute.', TEXT_DOMAIN)}</div>
      </td>
    );
  }

  if (status === 'Syncing') {
    const progress = progressValue(source);

    return (
      <td>
        <StatusPillView status={status} />
        <div className="dsd-progress-row">
          {/* translators: %d: sync progress percentage. */}
          <div aria-label={sprintf(__('Progress %d%%', TEXT_DOMAIN), progress)} className="dsd-progress-track" role="img"><span style={{ width: `${progress}%` }} /></div>
          <span aria-hidden="true" className="dsd-num dsd-meta">{`${progress}%`}</span>
        </div>
        {source.syncMessage ? <div className="dsd-num dsd-meta dsd-progress-detail">{source.syncMessage}</div> : null}
      </td>
    );
  }

  if (status === 'Changed') {
    const edited = inlineRelative(source.remoteModifiedTime);
    const note = edited
      /* translators: %s: relative time such as "20 min ago". */
      ? sprintf(__('Doc edited %s', TEXT_DOMAIN), edited)
      : __('Doc edited since the last sync', TEXT_DOMAIN);

    return (
      <td>
        <StatusPillView status={status} />
        <div className="dsd-meta dsd-status-note">
          {/* One text node, so the browser shapes the line as a single run. */}
          {onSync ? `${note} · ` : note}
          {onSync ? (
            <button className="dsd-link" disabled={busy} onClick={() => onSync(source.postId)} type="button">{__('Sync', TEXT_DOMAIN)}</button>
          ) : null}
        </div>
      </td>
    );
  }

  return <td><StatusPillView status={status} /></td>;
};

type SyncButtonProps = {
  locked: boolean;
  busy: boolean;
  onSync: () => void;
  tipId: string;
};

/**
 * Sync now. While the row's sync is queued or running the button stays focusable but
 * does nothing, and hovering or focusing it explains why.
 */
export const SyncNowButton = ({ locked, busy, onSync, tipId }: SyncButtonProps): JSX.Element => {
  const [tipOpen, setTipOpen] = useState(false);

  // The wrapper is always there, so locking the row does not remount a focused button.
  if (!locked) {
    return (
      <span className="dsd-lock">
        <button aria-label={__('Sync now', TEXT_DOMAIN)} className="dsd-ic" disabled={busy} onClick={onSync} type="button">
          <SyncIcon />
        </button>
      </span>
    );
  }

  return (
    <span
      className="dsd-lock"
      onBlur={() => setTipOpen(false)}
      onFocus={() => setTipOpen(true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setTipOpen(false);
        }
      }}
      onMouseEnter={() => setTipOpen(true)}
      onMouseLeave={() => setTipOpen(false)}
    >
      <button aria-describedby={tipId} aria-disabled="true" aria-label={__('Sync now', TEXT_DOMAIN)} className="dsd-ic is-locked" type="button">
        <SyncIcon />
      </button>
      <span className={tipOpen ? 'dsd-tip' : 'dsd-tip screen-reader-text'} id={tipId} role="tooltip">{syncLockMessage()}</span>
    </span>
  );
};
