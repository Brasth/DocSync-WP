import { speak } from '@wordpress/a11y';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import {
  getFolderInventory,
  runFolderItemsAction,
  type DisplayStatusCounts,
  type FolderInventoryDocument,
  type FolderInventoryNode,
  type FolderInventoryResponse,
  type FolderItemOutcome,
  type FolderSelectedAction,
  type FolderSelectedActionResult,
  type FolderWatchRecord
} from '../../api';

const PAGE_SIZE = 25;
/** Server maximum per selected-ID request. */
const ACTION_BATCH = 50;

/** Hierarchy view of one folder, or a flat status view across the whole watch. */
export type InventoryView =
  | { kind: 'folder'; folderId: string }
  | { kind: 'status'; status: 'Error' | 'Changed' | 'Excluded' };

export type InventoryActionSummary = {
  action: FolderSelectedAction;
  counts: Record<FolderItemOutcome, number>;
};

type Overview = {
  folders: FolderInventoryNode[];
  byStatus: DisplayStatusCounts | null;
  loaded: number;
  complete: boolean;
  overflow: boolean;
  readOnly: boolean;
};

const emptyOverview: Overview = { folders: [], byStatus: null, loaded: 0, complete: true, overflow: false, readOnly: false };

const errorMessage = (caught: unknown, fallback: string): string => {
  if (caught instanceof Error && caught.message) {
    return caught.message;
  }

  if (
    caught !== null
    && typeof caught === 'object'
    && 'message' in caught
    && typeof (caught as { message: unknown }).message === 'string'
    && (caught as { message: string }).message
  ) {
    return (caught as { message: string }).message;
  }

  return fallback;
};

const zeroCounts = (): Record<FolderItemOutcome, number> => ({ ok: 0, skipped: 0, failed: 0, forbidden: 0, notFound: 0 });

const sameView = (left: InventoryView | null, right: InventoryView | null): boolean => {
  if (!left || !right || left.kind !== right.kind) {
    return false;
  }

  return left.kind === 'folder'
    ? left.folderId === (right as { folderId: string }).folderId
    : left.status === (right as { status: string }).status;
};

/**
 * Bounded, read-only inventory for one watch. The overview (folder tree and whole-watch
 * counts) and the current view page are separate reads; "Load more" follows the
 * server cursor. Selection holds explicit loaded file IDs only.
 */
export const useFolderWatchInventory = (watch: FolderWatchRecord | null) => {
  const [overview, setOverview] = useState<Overview>(emptyOverview);
  const [view, setView] = useState<InventoryView | null>(null);
  const [documents, setDocuments] = useState<FolderInventoryDocument[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [viewComplete, setViewComplete] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, FolderSelectedActionResult>>({});
  const [summary, setSummary] = useState<InventoryActionSummary | null>(null);
  const [acting, setActing] = useState(false);
  /** Bumped on each primary load, watch change, and unmount so stale pages/actions cannot apply. */
  const generation = useRef(0);
  const watchIdRef = useRef<string | null>(null);
  const viewRef = useRef<InventoryView | null>(null);

  watchIdRef.current = watch?.id ?? null;
  viewRef.current = view;

  const queryFor = (target: InventoryView) => target.kind === 'folder'
    ? { parent: target.folderId || undefined, limit: PAGE_SIZE }
    : { status: target.status, limit: PAGE_SIZE };

  const applyOverview = (response: FolderInventoryResponse) => {
    setOverview({
      folders: response.folders,
      byStatus: response.counts.byStatus,
      loaded: response.counts.loaded,
      complete: !response.overflow,
      overflow: response.overflow,
      readOnly: response.readOnly
    });
  };

  const load = async (target: InventoryView, withOverview: boolean) => {
    if (!watch) {
      return;
    }

    const current = ++generation.current;
    const requestWatchId = watch.id;

    setLoading(true);
    setLoadingMore(false);
    setError(null);

    try {
      const overviewResponse = withOverview ? await getFolderInventory(watch.id, { limit: 1 }) : null;
      let resolved = target;

      // The root folder is the node without a parent; its hierarchy view lists direct children.
      if (withOverview && overviewResponse && target.kind === 'folder' && target.folderId === '') {
        const root = overviewResponse.folders.find((node) => node.parentId === null);
        resolved = { kind: 'folder', folderId: root?.id ?? '' };
      }

      const page = await getFolderInventory(watch.id, queryFor(resolved));

      if (current !== generation.current || watchIdRef.current !== requestWatchId) {
        return;
      }

      if (overviewResponse) {
        applyOverview(overviewResponse);
      }

      setView(resolved);
      setDocuments(page.documents);
      setNextCursor(page.nextCursor);
      setViewComplete(page.complete);
    } catch (caught) {
      if (current === generation.current && watchIdRef.current === requestWatchId) {
        setError(errorMessage(caught, __('Could not load the Docs in this folder.', 'brasth-document-sync-for-google-docs')));
        setDocuments([]);
        setNextCursor(null);
      }
    } finally {
      if (current === generation.current && watchIdRef.current === requestWatchId) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setOverview(emptyOverview);
    setSelected([]);
    setOutcomes({});
    setSummary(null);
    setLoadingMore(false);
    setActing(false);
    setError(null);
    void load({ kind: 'folder', folderId: '' }, true);
  }, [watch?.id, watch?.includeSubfolders]);

  useEffect(() => () => {
    generation.current += 1;
  }, []);

  const openView = (target: InventoryView) => {
    setSelected([]);
    void load(target, false);
  };

  const loadMore = async () => {
    if (!watch || !view || !nextCursor) {
      return;
    }

    const current = generation.current;
    const requestWatchId = watch.id;
    const requestView = view;
    const requestCursor = nextCursor;

    setLoadingMore(true);

    try {
      const page = await getFolderInventory(requestWatchId, { ...queryFor(requestView), cursor: requestCursor });

      if (
        current !== generation.current
        || watchIdRef.current !== requestWatchId
        || !sameView(viewRef.current, requestView)
      ) {
        return;
      }

      setDocuments((currentDocs) => [
        ...currentDocs,
        ...page.documents.filter((doc) => !currentDocs.some((item) => item.fileId === doc.fileId))
      ]);
      setNextCursor(page.nextCursor);
      setViewComplete(page.complete);
    } catch (caught) {
      if (
        current === generation.current
        && watchIdRef.current === requestWatchId
        && sameView(viewRef.current, requestView)
      ) {
        setError(errorMessage(caught, __('Could not load more Docs.', 'brasth-document-sync-for-google-docs')));
      }
    } finally {
      if (
        current === generation.current
        && watchIdRef.current === requestWatchId
        && sameView(viewRef.current, requestView)
      ) {
        setLoadingMore(false);
      }
    }
  };

  const toggle = (fileId: string) => {
    setSelected((current) => current.includes(fileId) ? current.filter((id) => id !== fileId) : [...current, fileId]);
  };

  /** Only rows already loaded on screen can be selected; there is no select-all across unloaded Docs. */
  const setLoadedSelection = (fileIds: string[]) => setSelected(fileIds);

  const runAction = async (action: FolderSelectedAction, fileIds: string[] = selected) => {
    if (!watch || fileIds.length === 0) {
      return;
    }

    const startedWatchId = watch.id;
    const startedGeneration = generation.current;
    const counts = zeroCounts();
    const confirmed = new Map<string, FolderSelectedActionResult>();
    let transportFailed = false;

    const actionStillOnWatch = () => watchIdRef.current === startedWatchId;
    const selectionStillCurrent = () => actionStillOnWatch() && generation.current === startedGeneration;

    setActing(true);
    setError(null);

    try {
      for (let index = 0; index < fileIds.length; index += ACTION_BATCH) {
        if (!actionStillOnWatch()) {
          break;
        }

        const batchIds = fileIds.slice(index, index + ACTION_BATCH);

        try {
          const response = await runFolderItemsAction(startedWatchId, action, batchIds);

          if (!actionStillOnWatch()) {
            break;
          }

          response.results.forEach((result) => {
            confirmed.set(result.fileId, result);
          });

          (Object.keys(counts) as FolderItemOutcome[]).forEach((outcome) => {
            counts[outcome] += response.counts[outcome] ?? 0;
          });

          const publishedCounts = { ...counts };
          setOutcomes((current) => ({
            ...current,
            ...Object.fromEntries(response.results.map((result) => [result.fileId, result]))
          }));
          setSummary({ action, counts: publishedCounts });

          if (selectionStillCurrent()) {
            const failedIds = [...confirmed.values()]
              .filter((result) => result.outcome === 'failed')
              .map((result) => result.fileId);
            const unconfirmed = fileIds.filter((fileId) => !confirmed.has(fileId));
            setSelected([...failedIds, ...unconfirmed]);
          }
        } catch (caught) {
          transportFailed = true;

          if (!actionStillOnWatch()) {
            break;
          }

          if (confirmed.size > 0) {
            const detail = errorMessage(caught, '');
            const known = confirmed.size;
            const remaining = fileIds.length - known;
            setError(
              detail
                ? sprintf(
                  /* translators: 1: Docs with a known result, 2: Docs still unconfirmed, 3: transport error detail. */
                  __('%1$d Docs finished with a known result; %2$d remain unconfirmed. %3$s', 'brasth-document-sync-for-google-docs'),
                  known,
                  remaining,
                  detail
                )
                : sprintf(
                  /* translators: 1: Docs with a known result, 2: Docs still unconfirmed. */
                  __('%1$d Docs finished with a known result; %2$d remain unconfirmed.', 'brasth-document-sync-for-google-docs'),
                  known,
                  remaining
                )
            );
          } else if (selectionStillCurrent()) {
            setError(errorMessage(caught, __('That action did not finish. Nothing else was changed.', 'brasth-document-sync-for-google-docs')));
          }

          break;
        }
      }

      if (!actionStillOnWatch() || transportFailed || confirmed.size === 0) {
        return;
      }

      const retryable = [...confirmed.values()]
        .filter((result) => result.outcome === 'failed')
        .map((result) => result.fileId);

      if (selectionStillCurrent()) {
        setSelected(retryable);
      }

      speak(sprintf(
        /* translators: 1: succeeded, 2: skipped, 3: failed item counts. */
        __('%1$d done, %2$d skipped, %3$d failed.', 'brasth-document-sync-for-google-docs'),
        counts.ok,
        counts.skipped,
        counts.failed + counts.forbidden + counts.notFound
      ));

      if (selectionStillCurrent() && viewRef.current) {
        await load(viewRef.current, true);
      }
    } finally {
      if (actionStillOnWatch()) {
        setActing(false);
      }
    }
  };

  return {
    acting,
    clearSelection: () => setSelected([]),
    documents,
    error,
    loadMore,
    loading,
    loadingMore,
    nextCursor,
    openView,
    outcomes,
    overview,
    reload: () => view ? load(view, true) : Promise.resolve(),
    runAction,
    selected,
    setLoadedSelection,
    summary,
    toggle,
    view,
    viewComplete
  };
};

export type FolderWatchInventoryState = ReturnType<typeof useFolderWatchInventory>;
