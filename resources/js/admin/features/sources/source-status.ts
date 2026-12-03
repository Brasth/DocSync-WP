import { __, _n, sprintf } from '@wordpress/i18n';

import type { SourceDisplayStatus, SourceReasonCode, SourceRecord } from '../../api';
import { isSourceDisplayStatus } from '../../api/types';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

export const logsUrl = (postId: number): string => {
  return `admin.php?page=brasth-document-sync-for-google-docs-logs&post_id=${encodeURIComponent(String(postId))}`;
};

/** The post sync box on the edit screen holds each source's schedule and layout settings. */
export const syncSettingsUrl = (editUrl: string): string => `${editUrl}#docsync-wp-post-sync`;

export const folderDetailUrl = (watchId: string): string => {
  return `admin.php?page=brasth-document-sync-for-google-docs-folders&watch=${encodeURIComponent(watchId)}`;
};

/** Server display state, or the same mapping from stored fields for older responses. */
export const sourceDisplayStatus = (source: SourceRecord): SourceDisplayStatus => {
  if (isSourceDisplayStatus(source.displayStatus)) {
    return source.displayStatus;
  }

  if (source.syncStatus === 'syncing') {
    return 'Syncing';
  }

  if (source.syncStatus === 'error' || source.syncError) {
    return 'Error';
  }

  if ((source.syncStatus === 'synced' || source.syncStatus === 'skipped') && source.lastSyncedAt) {
    return 'Synced';
  }

  return 'Linked';
};

/** Shown wherever an action is locked because the row's sync is queued or running. */
export const syncLockMessage = (): string => __('Locked while this sync runs. It finishes on its own; no need to stay.', TEXT_DOMAIN);

/** A sync that WordPress has accepted but not started yet. */
export const isQueuedSource = (source: SourceRecord): boolean => source.syncStatus === 'syncing' && source.syncStep === 'queued';

export const displayStatusLabel = (status: SourceDisplayStatus): string => {
  switch (status) {
    case 'Synced':
      return __('Synced', TEXT_DOMAIN);
    case 'Syncing':
      return __('Syncing', TEXT_DOMAIN);
    case 'Changed':
      return __('Changed', TEXT_DOMAIN);
    case 'Error':
      return __('Error', TEXT_DOMAIN);
    case 'Paused':
      return __('Paused', TEXT_DOMAIN);
    case 'Excluded':
      return __('Excluded', TEXT_DOMAIN);
    default:
      return __('Linked', TEXT_DOMAIN);
  }
};

export const pillModifier = (status: SourceDisplayStatus): string => `dsd-pill--${status.toLowerCase()}`;

/** Desktop banner sentence after "<title> can't sync —". Never raw exception text. */
export const reasonSentence = (reason: SourceReasonCode | null | undefined): string => {
  switch (reason) {
    case 'permission_denied':
      return __('Google won\'t let your account download the Doc.', TEXT_DOMAIN);
    case 'auth_required':
      return __('your Google connection needs to be reconnected.', TEXT_DOMAIN);
    case 'owner_disconnected':
      return __('the Google account that syncs it needs to reconnect.', TEXT_DOMAIN);
    case 'not_found':
      return __('Google can\'t find the Doc anymore.', TEXT_DOMAIN);
    case 'quota':
      return __('Google storage quota is full.', TEXT_DOMAIN);
    case 'transient':
      return __('Google didn\'t respond in time.', TEXT_DOMAIN);
    case 'too_large':
      return __('the Doc is too large to export.', TEXT_DOMAIN);
    case 'conversion_failed':
      return __('Google couldn\'t convert the Doc.', TEXT_DOMAIN);
    case 'wordpress_update_failed':
      return __('WordPress couldn\'t save the update.', TEXT_DOMAIN);
    case 'stalled':
      return __('the last sync stopped before it finished.', TEXT_DOMAIN);
    default:
      return __('the last sync failed.', TEXT_DOMAIN);
  }
};

/** Phone banner clause after "<title> can't sync:". */
export const reasonShort = (reason: SourceReasonCode | null | undefined): string => {
  switch (reason) {
    case 'permission_denied':
      return __('Google blocked the download.', TEXT_DOMAIN);
    case 'auth_required':
    case 'owner_disconnected':
      return __('Google needs to be reconnected.', TEXT_DOMAIN);
    case 'not_found':
      return __('the Doc is gone.', TEXT_DOMAIN);
    case 'quota':
      return __('Google storage is full.', TEXT_DOMAIN);
    case 'transient':
      return __('Google timed out.', TEXT_DOMAIN);
    case 'too_large':
      return __('the Doc is too large.', TEXT_DOMAIN);
    case 'conversion_failed':
      return __('Google couldn\'t convert it.', TEXT_DOMAIN);
    case 'wordpress_update_failed':
      return __('WordPress couldn\'t save it.', TEXT_DOMAIN);
    case 'stalled':
      return __('the sync stopped.', TEXT_DOMAIN);
    default:
      return __('the last sync failed.', TEXT_DOMAIN);
  }
};

/** Short row reason, used beside folder inventory rows. */
export const reasonLabel = (reason: string | null | undefined): string => {
  switch (reason) {
    case 'permission_denied':
      return __('no download access', TEXT_DOMAIN);
    case 'auth_required':
      return __('reconnect Google', TEXT_DOMAIN);
    case 'owner_disconnected':
      return __('owner must reconnect', TEXT_DOMAIN);
    case 'not_found':
      return __('Doc not found', TEXT_DOMAIN);
    case 'quota':
      return __('Google quota reached', TEXT_DOMAIN);
    case 'transient':
      return __('Google timed out', TEXT_DOMAIN);
    case 'too_large':
      return __('Doc too large', TEXT_DOMAIN);
    case 'conversion_failed':
      return __('conversion failed', TEXT_DOMAIN);
    case 'wordpress_update_failed':
      return __('WordPress save failed', TEXT_DOMAIN);
    case 'stalled':
      return __('sync stalled', TEXT_DOMAIN);
    case 'already_queued':
      return __('already queued', TEXT_DOMAIN);
    case 'already_excluded':
      return __('already excluded', TEXT_DOMAIN);
    case 'excluded':
      return __('excluded', TEXT_DOMAIN);
    case 'not_failed':
      return __('nothing to retry', TEXT_DOMAIN);
    case 'not_owner':
      return __('not your folder', TEXT_DOMAIN);
    default:
      return __('unknown reason', TEXT_DOMAIN);
  }
};

export const postStatusLabel = (status: string): string => {
  switch (status) {
    case 'publish':
      return __('Published', TEXT_DOMAIN);
    case 'draft':
      return __('Draft', TEXT_DOMAIN);
    case 'pending':
      return __('Pending', TEXT_DOMAIN);
    case 'private':
      return __('Private', TEXT_DOMAIN);
    case 'future':
      return __('Scheduled', TEXT_DOMAIN);
    default:
      return status;
  }
};

/** Parses the stored `Y-m-d H:i:s` UTC form as well as ISO-8601. */
export const parseTimestamp = (value?: string | null): Date | null => {
  if (!value) {
    return null;
  }

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
};

const sameDay = (left: Date, right: Date): boolean => {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
};

export const formatClock = (date: Date): string => date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export const formatMonthDay = (date: Date): string => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** "8:02 AM" today, otherwise "Oct 10, 2:00 AM". */
export const formatDayTime = (date: Date, now = new Date()): string => {
  return sameDay(date, now)
    ? formatClock(date)
    : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** "16 h ago", "Yesterday", "Oct 8"; null when the time is unknown. */
export const formatRelative = (value?: string | null, now = new Date()): string | null => {
  const date = parseTimestamp(value);

  if (!date) {
    return null;
  }

  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));

  if (minutes < 1) {
    return __('Just now', TEXT_DOMAIN);
  }

  if (minutes < 60) {
    /* translators: %d: minutes since the last sync. */
    return sprintf(_n('%d min ago', '%d min ago', minutes, TEXT_DOMAIN), minutes);
  }

  const hours = Math.floor(minutes / 60);
  const yesterday = new Date(now);

  yesterday.setDate(now.getDate() - 1);

  if (hours < 24) {
    /* translators: %d: hours since the last sync. */
    return sprintf(_n('%d h ago', '%d h ago', hours, TEXT_DOMAIN), hours);
  }

  if (sameDay(date, yesterday)) {
    return __('Yesterday', TEXT_DOMAIN);
  }

  return formatMonthDay(date);
};

/** Board counts never show more than the server counted; a capped scan gets "+". */
export const formatCount = (value: number, capped: boolean): string => `${value.toLocaleString()}${capped ? '+' : ''}`;
