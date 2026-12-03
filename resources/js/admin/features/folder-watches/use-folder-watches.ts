import { speak } from '@wordpress/a11y';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import {
  deleteFolderWatch,
  getGoogleAccount,
  getGoogleAuthUrl,
  getWorkspace,
  listFolderWatches,
  pauseFolderWatch,
  resumeFolderWatch,
  retryFolderWatch,
  scanFolderWatch,
  stopFolderWatch,
  updateFolderWatch,
  type FolderStopMembers,
  type FolderWatchRecord,
  type GoogleAccount,
  type UpdateFolderWatchPayload,
  type WorkspaceResponse
} from '../../api';
import { getAdminConfig } from '../../config';
import type { AdminNoticeState } from '../../shared/ui/admin-notice';

const emptyAccount: GoogleAccount = { connected: false, hasRequiredScope: false };

const mergeWatch = (watches: FolderWatchRecord[], next: FolderWatchRecord): FolderWatchRecord[] => {
  return watches.map((watch) => watch.id === next.id ? next : watch);
};

export const useFolderWatches = () => {
  const config = useMemo(() => getAdminConfig(), []);
  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
  const [account, setAccount] = useState<GoogleAccount>(emptyAccount);
  const [watches, setWatches] = useState<FolderWatchRecord[]>([]);
  const [notice, setNotice] = useState<AdminNoticeState | null>(null);
  const [busy, setBusy] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [sourceIntent, setSourceIntent] = useState<'folder' | 'document'>('folder');
  const requestGeneration = useRef(0);
  const stoppedWatchIds = useRef(new Set<string>());

  const refresh = async () => {
    const generation = ++requestGeneration.current;
    const [workspaceResponse, accountResponse, foldersResponse] = await Promise.all([
      getWorkspace(),
      getGoogleAccount(),
      listFolderWatches()
    ]);

    if (generation !== requestGeneration.current) {
      return;
    }

    setWorkspace(workspaceResponse);
    setAccount(accountResponse);
    setWatches(foldersResponse.folders);
  };

  useEffect(() => {
    const importing = watches.some((watch) => watch.status === 'importing');

    if (!importing) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      void listFolderWatches().then((response) => setWatches(response.folders)).catch(() => undefined);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [watches]);

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);

    try {
      await action();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : __('Action failed.', 'brasth-document-sync-for-google-docs');
      setNotice({ type: 'error', message });
      speak(message, 'assertive');
    } finally {
      setBusy(false);
    }
  };

  const applyWatch = async (action: () => Promise<FolderWatchRecord>) => {
    await runAction(async () => {
      const next = await action();
      setWatches((current) => mergeWatch(current, next));
    });
  };

  const connectGoogle = async () => {
    await runAction(async () => {
      const response = await getGoogleAuthUrl();
      window.location.assign(response.authUrl);
    });
  };

  const saveWatch = async (watchId: string, payload: UpdateFolderWatchPayload): Promise<FolderWatchRecord> => {
    setBusy(true);
    setNotice(null);

    try {
      const next = await updateFolderWatch(watchId, payload);
      setWatches((current) => mergeWatch(current, next));
      return next;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : __('Action failed.', 'brasth-document-sync-for-google-docs');
      setNotice({ type: 'error', message });
      speak(message, 'assertive');
      throw caught;
    } finally {
      setBusy(false);
    }
  };

  const stopMessage = (watch: FolderWatchRecord, members: FolderStopMembers, result: { kept: number; detached: number; skipped: number }): string => {
    const skipped = result.skipped > 0
      ? ` ${sprintf(
        /* translators: %d: member posts the stop request did not change. */
        _n('%d post was left unchanged.', '%d posts were left unchanged.', result.skipped, 'brasth-document-sync-for-google-docs'),
        result.skipped
      )}`
      : '';

    if (members === 'keep') {
      return sprintf(
        /* translators: 1: folder name, 2: posts that keep an independent Google link. The folder interval does not continue. */
        _n(
          'Stopped watching %1$s. The folder schedule stopped. %2$d post keeps its Google link and its own sync settings. Its interval or the site default applies, and that can be off.',
          'Stopped watching %1$s. The folder schedule stopped. %2$d posts keep their Google links and their own sync settings. Each post\'s interval or the site default applies, and that can be off.',
          result.kept,
          'brasth-document-sync-for-google-docs'
        ),
        watch.folderName,
        result.kept
      ) + skipped;
    }

    return sprintf(
      /* translators: 1: folder name, 2: posts whose Google link and schedule were removed. Content stays. */
      _n(
        'Stopped watching %1$s. %2$d post stays, including its content, media, and revisions. Its Google link and schedule were removed.',
        'Stopped watching %1$s. %2$d posts stay, including their content, media, and revisions. Their Google links and schedules were removed.',
        result.detached,
        'brasth-document-sync-for-google-docs'
      ),
      watch.folderName,
      result.detached
    ) + skipped;
  };

  /**
   * keep removes the folder association only. detach also removes each member's Google link and schedule.
   * Rejects after announcing the failure so the caller can leave the detail route and dialog in place.
   */
  const onStop = async (watch: FolderWatchRecord, members: FolderStopMembers): Promise<void> => {
    setBusy(true);
    setNotice(null);

    try {
      const result = await stopFolderWatch(watch.id, members);
      const message = stopMessage(watch, members, result);

      stoppedWatchIds.current.add(watch.id);
      setWatches((current) => current.filter((item) => item.id !== watch.id));
      setNotice({ type: 'success', message });
      speak(message);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : __('Could not stop watching this folder.', 'brasth-document-sync-for-google-docs');
      setNotice({ type: 'error', message });
      speak(message, 'assertive');
      throw caught instanceof Error ? caught : new Error(message);
    } finally {
      setBusy(false);
    }
  };

  return {
    account,
    onStop,
    sourceIntent,
    busy,
    config,
    connectGoogle,
    notice,
    onPause: (watchId: string) => applyWatch(() => pauseFolderWatch(watchId)),
    onRemove: (watchId: string) => runAction(async () => {
      await deleteFolderWatch(watchId);
      setWatches((current) => current.filter((watch) => watch.id !== watchId));
    }),
    onResume: (watchId: string) => applyWatch(() => resumeFolderWatch(watchId)),
    onRetry: (watchId: string) => applyWatch(() => retryFolderWatch(watchId)),
    onScan: (watchId: string) => applyWatch(() => scanFolderWatch(watchId)),
    onUpdate: (watchId: string, payload: UpdateFolderWatchPayload) => applyWatch(() => updateFolderWatch(watchId, payload)),
    saveWatch,
    openSourceModal: (intent: 'folder' | 'document' = 'folder') => {
      setSourceIntent(intent);
      setSourceModalOpen(true);
    },
    closeSourceModal: () => setSourceModalOpen(false),
    refresh,
    runAction,
    setNotice,
    wasStopped: (watchId: string) => stoppedWatchIds.current.has(watchId),
    sourceModalOpen,
    watches,
    workspace
  };
};
