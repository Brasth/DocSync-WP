import { __, sprintf } from '@wordpress/i18n';

import type { FolderWatchRecord } from '../../api';

export const foldersScreenUrl = 'admin.php?page=brasth-document-sync-for-google-docs-folders';

export const sourcesForWatchUrl = (watchId: string): string => {
  return `admin.php?page=brasth-document-sync-for-google-docs-sources&folder_watch_id=${encodeURIComponent(watchId)}`;
};

export const intervalLabel = (interval: string): string => {
  if (interval === 'hourly') {
    return __('Hourly', 'brasth-document-sync-for-google-docs');
  }

  if (interval === 'twicedaily') {
    return __('Twice daily', 'brasth-document-sync-for-google-docs');
  }

  if (interval === 'daily') {
    return __('Daily', 'brasth-document-sync-for-google-docs');
  }

  if (interval === 'weekly') {
    return __('Weekly', 'brasth-document-sync-for-google-docs');
  }

  if (interval === 'off') {
    return __('Off', 'brasth-document-sync-for-google-docs');
  }

  return __('Site default', 'brasth-document-sync-for-google-docs');
};

export const watchScheduleLabel = (watch: FolderWatchRecord): string => {
  return intervalLabel(watch.effectiveInterval || watch.syncInterval);
};

export const watchStatusLabel = (status: string): string => {
  if (status === 'importing') {
    return 'syncing';
  }

  if (status === 'watching') {
    return 'synced';
  }

  if (status === 'error') {
    return 'error';
  }

  if (status === 'paused') {
    return 'linked';
  }

  return status;
};

export const watchDetailUrl = (watchId: string): string => `${foldersScreenUrl}&watch=${encodeURIComponent(watchId)}`;

/** Board pill for a watch: Importing, Watching, Paused (never failed), or Error. */
export const watchPill = (status: FolderWatchRecord['status']): { modifier: string; label: string } => {
  if (status === 'importing') {
    return { modifier: 'dsd-pill--syncing', label: __('Importing', 'brasth-document-sync-for-google-docs') };
  }

  if (status === 'paused') {
    return { modifier: 'dsd-pill--paused', label: __('Paused', 'brasth-document-sync-for-google-docs') };
  }

  if (status === 'error') {
    return { modifier: 'dsd-pill--error', label: __('Error', 'brasth-document-sync-for-google-docs') };
  }

  return { modifier: 'dsd-pill--synced', label: __('Watching', 'brasth-document-sync-for-google-docs') };
};

const KNOWN_CREATES: Record<string, { draft: string; publish: string }> = {
  post: {
    draft: __('Post drafts', 'brasth-document-sync-for-google-docs'),
    publish: __('Published posts', 'brasth-document-sync-for-google-docs')
  },
  page: {
    draft: __('Page drafts', 'brasth-document-sync-for-google-docs'),
    publish: __('Published pages', 'brasth-document-sync-for-google-docs')
  }
};

/** "Post drafts", "Published pages", or the post type label for custom types. */
export const watchCreatesLabel = (postType: string, postStatus: string, typeLabel = ''): string => {
  const status = postStatus === 'publish' ? 'publish' : 'draft';
  const known = KNOWN_CREATES[postType];

  if (known) {
    return known[status];
  }

  const label = typeLabel || postType;

  return status === 'publish'
    /* translators: %s: post type label. */
    ? sprintf(__('Published: %s', 'brasth-document-sync-for-google-docs'), label)
    /* translators: %s: post type label. */
    : sprintf(__('%s drafts', 'brasth-document-sync-for-google-docs'), label);
};
