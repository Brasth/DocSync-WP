import { speak } from '@wordpress/a11y';
import { useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import type { SourceRecord } from '../api';
import type { SourceToast } from '../features/sources/source-toast-stack';
import { logsUrl } from '../features/sources/source-status';
import type { AdminNoticeState } from '../shared/ui/admin-notice';

type SetSources = (value: SourceRecord[] | ((current: SourceRecord[]) => SourceRecord[])) => void;
type SetNotice = (value: AdminNoticeState | null) => void;

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';
const MAX_TOASTS = 3;
const LARGE_DOC_STEPS = ['large_doc_fallback', 'large_doc_partial_import'];

const sourceTitle = (source: SourceRecord): string => {
  /* translators: %d: post ID. */
  return source.postTitle || sprintf(__('Post %d', TEXT_DOMAIN), source.postId);
};

/**
 * Tracks background syncs. With `toasts` on, results are shown as corner toasts
 * (the Sources screen); otherwise as the page notice.
 */
export const useSourceSyncProgress = (setSources: SetSources, setNotice: SetNotice, options: { toasts?: boolean } = {}) => {
  const [trackedSourceIds, setTrackedSourceIds] = useState<number[]>([]);
  const [toasts, setToasts] = useState<SourceToast[]>([]);
  const largeDocAnnounced = useRef<Set<number>>(new Set());

  const pushToast = (toast: SourceToast, politeness: 'polite' | 'assertive' = 'polite') => {
    setToasts((current) => [...current.filter((item) => item.id !== toast.id), toast].slice(-MAX_TOASTS));
    speak(`${toast.title}. ${toast.message}`, politeness);
  };

  const dismissToast = (id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  };

  const mergeSources = (updates: SourceRecord[]) => {
    if (updates.length === 0) {
      return;
    }

    setSources((current) => current.map((source) => updates.find((update) => update.postId === source.postId) ?? source));
  };

  const trackSourceIds = (postIds: number[]) => {
    const nextIds = postIds.filter((postId) => postId > 0);

    if (nextIds.length === 0) {
      return;
    }

    setTrackedSourceIds((current) => Array.from(new Set([...current, ...nextIds])));
  };

  const stopTrackingSource = (postId: number) => {
    setTrackedSourceIds((current) => current.filter((trackedPostId) => trackedPostId !== postId));
  };

  const handleSourceStatus = (source: SourceRecord) => {
    mergeSources([source]);

    // Say once per sync that a large Doc is being imported in parts.
    if (options.toasts && LARGE_DOC_STEPS.includes(source.syncStep) && !largeDocAnnounced.current.has(source.postId)) {
      largeDocAnnounced.current.add(source.postId);
      pushToast({
        id: `large-${source.postId}`,
        tone: 'info',
        /* translators: %s: post title. */
        title: sprintf(__('%s is large', TEXT_DOMAIN), sourceTitle(source)),
        message: __('It syncs in parts. You can leave this page; we\'ll tell you when it\'s done.', TEXT_DOMAIN)
      });
    }
  };

  const handleSourceTerminal = (source: SourceRecord, announce = true) => {
    const isError = source.syncStatus === 'error';
    const message = isError
      ? source.syncError || __('Google Doc sync failed.', 'brasth-document-sync-for-google-docs')
      : source.syncMessage || sprintf(__('Source %d sync complete.', 'brasth-document-sync-for-google-docs'), source.postId);

    mergeSources([source]);
    stopTrackingSource(source.postId);
    largeDocAnnounced.current.delete(source.postId);

    if (announce && options.toasts) {
      dismissToast(`large-${source.postId}`);
      pushToast(isError ? {
        id: `result-${source.postId}`,
        tone: 'error',
        /* translators: %s: post title. */
        title: sprintf(__('%s couldn\'t sync', TEXT_DOMAIN), sourceTitle(source)),
        message: __('Your WordPress content is untouched.', TEXT_DOMAIN),
        link: { label: __('Details', TEXT_DOMAIN), href: logsUrl(source.postId) }
      } : {
        id: `result-${source.postId}`,
        tone: 'success',
        /* translators: %s: post title. */
        title: sprintf(__('%s synced', TEXT_DOMAIN), sourceTitle(source)),
        message: source.syncStatus === 'skipped'
          ? __('The Doc has not changed since the last sync.', TEXT_DOMAIN)
          : __('The post now matches the Doc.', TEXT_DOMAIN),
        link: source.editUrl ? { label: __('Edit post', TEXT_DOMAIN), href: source.editUrl } : undefined
      }, isError ? 'assertive' : 'polite');

      return;
    }

    if (announce) {
      setNotice({ type: isError ? 'error' : 'success', message });
      speak(message, isError ? 'assertive' : 'polite');
    }
  };

  const handleSourcePollingError = (_postId: number, message: string) => {
    setNotice({ type: 'warning', message });
    speak(message);
  };

  const handleSourcePollingTimeout = (postId: number) => {
    const message = __('Still syncing. Refresh sources to check again later.', 'brasth-document-sync-for-google-docs');

    stopTrackingSource(postId);
    // Nothing will report this sync's result any more, so the promise in the large-Doc toast goes with it.
    largeDocAnnounced.current.delete(postId);
    dismissToast(`large-${postId}`);
    setNotice({ type: 'warning', message });
    speak(message);
  };

  return {
    dismissToast,
    handleSourcePollingError,
    handleSourcePollingTimeout,
    handleSourceStatus,
    handleSourceTerminal,
    mergeSources,
    toasts,
    trackSourceIds,
    trackedSourceIds
  };
};
