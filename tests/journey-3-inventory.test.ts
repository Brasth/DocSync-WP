/**
 * Production useFolderWatchInventory hook, driven by react-test-renderer.
 * HTTP goes through the Journey 3 runner's __journey3ApiFetch mock. No live WP/Google.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createElement, useState } from 'react';
import TestRenderer from 'react-test-renderer';

import type {
  FolderInventoryDocument,
  FolderInventoryNode,
  FolderInventoryResponse,
  FolderItemOutcome,
  FolderSelectedActionResponse,
  FolderWatchRecord,
  SourceDisplayStatus
} from '../resources/js/admin/api/types';
import { SOURCE_DISPLAY_STATUSES } from '../resources/js/admin/api/types';
import {
  useFolderWatchInventory,
  type FolderWatchInventoryState
} from '../resources/js/admin/features/folder-watches/use-folder-watch-inventory';

const act = TestRenderer.act;
const REST = 'https://example.test/wp-json/brasth-document-sync-for-google-docs/v1';
const ROOT_ID = 'j3Root0001x';
const CHILD_ID = 'j3Sub0001xx';
const WATCH_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const WATCH_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

type ApiFetchOptions = {
  url?: string;
  method?: string;
  data?: unknown;
  headers?: Record<string, string>;
};

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
};

declare global {
  // eslint-disable-next-line no-var
  var __journey3ApiFetch: ((options: ApiFetchOptions) => unknown) | undefined;
  // eslint-disable-next-line no-var
  var __journey3Announcements: string[] | undefined;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function zeroCounts(): Record<SourceDisplayStatus, number> {
  return SOURCE_DISPLAY_STATUSES.reduce((counts, status) => {
    counts[status] = 0;
    return counts;
  }, {} as Record<SourceDisplayStatus, number>);
}

function makeWatch(overrides: Partial<FolderWatchRecord> = {}): FolderWatchRecord {
  return {
    id: WATCH_A,
    ownerUserId: 7,
    folderId: ROOT_ID,
    driveId: '',
    folderName: 'Contoso',
    webViewLink: `https://drive.google.com/drive/folders/${ROOT_ID}`,
    includeSubfolders: true,
    postType: 'post',
    postStatus: 'draft',
    syncInterval: 'daily',
    layoutPreset: 'plain_blocks',
    elementorSync: false,
    elementorPreset: '',
    status: 'watching',
    pendingCount: 0,
    importedCount: 0,
    totalCount: 12,
    overflow: true,
    failed: [],
    excludedFileIds: [],
    lastScanAt: '2026-10-01T00:00:00Z',
    lastError: '',
    createdAt: '2026-10-01T00:00:00Z',
    ...overrides
  };
}

function makeNode(overrides: Partial<FolderInventoryNode> & Pick<FolderInventoryNode, 'id'>): FolderInventoryNode {
  return {
    parentId: null,
    name: 'Folder',
    depth: 0,
    documentCount: 0,
    totalDocumentCount: 0,
    syncedCount: 0,
    ...overrides
  };
}

function makeDoc(
  fileId: string,
  overrides: Partial<FolderInventoryDocument> = {}
): FolderInventoryDocument {
  return {
    fileId,
    folderId: ROOT_ID,
    folderPath: 'Contoso',
    name: `Doc ${fileId}`,
    modifiedTime: '2026-10-01T00:00:00Z',
    webViewLink: `https://docs.google.com/document/d/${fileId}/edit`,
    selectable: true,
    status: 'Error',
    reasonCode: 'permission_denied',
    postId: null,
    postTitle: null,
    postStatus: null,
    postLink: null,
    editUrl: null,
    lastSyncedAt: null,
    member: false,
    ...overrides
  };
}

function makeInventory(
  watchId: string,
  overrides: Partial<FolderInventoryResponse> = {}
): FolderInventoryResponse {
  const folders = overrides.folders ?? [
    makeNode({ id: ROOT_ID, parentId: null, name: 'Contoso', documentCount: 4, totalDocumentCount: 6 }),
    makeNode({ id: CHILD_ID, parentId: ROOT_ID, name: 'Launch', depth: 1, documentCount: 2, totalDocumentCount: 2 })
  ];
  const documents = overrides.documents ?? [];
  const byStatus = zeroCounts();
  for (const doc of documents) {
    byStatus[doc.status] += 1;
  }

  return {
    watchId,
    folderId: ROOT_ID,
    driveId: '',
    includeSubfolders: true,
    readOnly: false,
    parent: null,
    folders,
    documents,
    nextCursor: null,
    complete: true,
    overflow: false,
    capped: false,
    scannedFolderCount: folders.length,
    counts: { loaded: documents.length, byStatus },
    ...overrides,
    counts: overrides.counts ?? { loaded: documents.length, byStatus: overrides.counts?.byStatus ?? byStatus }
  };
}

function actionResponse(
  results: FolderSelectedActionResponse['results'],
  counts?: Partial<Record<FolderItemOutcome, number>>
): FolderSelectedActionResponse {
  const base: Record<FolderItemOutcome, number> = {
    ok: 0,
    skipped: 0,
    failed: 0,
    forbidden: 0,
    notFound: 0
  };
  for (const result of results) {
    base[result.outcome] += 1;
  }
  return { results, counts: { ...base, ...counts } };
}

function parseUrl(url: string): { pathname: string; params: URLSearchParams } {
  const parsed = new URL(url);
  return { pathname: parsed.pathname, params: parsed.searchParams };
}

function installAdmin() {
  window.DocSyncWPAdmin = {
    restUrl: REST,
    nonce: 'journey3-nonce',
    currentUserId: 7
  };
}

const captured: ApiFetchOptions[] = [];

function installFetch(handler: (options: ApiFetchOptions) => unknown) {
  captured.length = 0;
  globalThis.__journey3Announcements = [];
  globalThis.__journey3ApiFetch = (options) => {
    captured.push(options);
    return handler(options);
  };
}

async function flush(steps = 8) {
  for (let index = 0; index < steps; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function waitFor(predicate: () => boolean, steps = 40) {
  for (let index = 0; index < steps; index += 1) {
    if (predicate()) {
      return;
    }
    await flush(1);
  }
  throw new Error('waitFor timed out');
}

function mountInventory(initialWatch: FolderWatchRecord | null) {
  const box: { current: FolderWatchInventoryState | null } = { current: null };
  const Host = ({ watch }: { watch: FolderWatchRecord | null }) => {
    box.current = useFolderWatchInventory(watch);
    return null;
  };

  let renderer!: ReturnType<typeof TestRenderer.create>;
  act(() => {
    renderer = TestRenderer.create(createElement(Host, { watch: initialWatch }));
  });

  return {
    get current() {
      return box.current as FolderWatchInventoryState;
    },
    async setWatch(watch: FolderWatchRecord | null) {
      await act(async () => {
        renderer.update(createElement(Host, { watch }));
      });
    },
    unmount() {
      act(() => {
        renderer.unmount();
      });
    }
  };
}

/** Remount-friendly host that owns watch in React state for watch-change races. */
function mountInventoryStateful(initialWatch: FolderWatchRecord) {
  const box: {
    current: FolderWatchInventoryState | null;
    setWatch: ((watch: FolderWatchRecord) => void) | null;
  } = { current: null, setWatch: null };

  const Host = () => {
    const [watch, setWatch] = useState(initialWatch);
    box.setWatch = setWatch;
    box.current = useFolderWatchInventory(watch);
    return null;
  };

  let renderer!: ReturnType<typeof TestRenderer.create>;
  act(() => {
    renderer = TestRenderer.create(createElement(Host));
  });

  return {
    get current() {
      return box.current as FolderWatchInventoryState;
    },
    async setWatch(watch: FolderWatchRecord) {
      await act(async () => {
        box.setWatch?.(watch);
      });
      await flush();
    },
    unmount() {
      act(() => {
        renderer.unmount();
      });
    }
  };
}

function isInventory(options: ApiFetchOptions, watchId: string): boolean {
  const url = String(options.url ?? '');
  return url.includes(`/folders/${watchId}/inventory`);
}

function isItemsAction(options: ApiFetchOptions, watchId: string): boolean {
  const url = String(options.url ?? '');
  return /\/items\/(retry|sync|exclude)/.test(url) && url.includes(`/folders/${watchId}/`);
}

function actionBodies(): { action: string; selectedIds: string[] }[] {
  return captured
    .filter((options) => String(options.method ?? 'GET').toUpperCase() === 'POST' && /\/items\//.test(String(options.url ?? '')))
    .map((options) => {
      const { pathname } = parseUrl(String(options.url));
      const action = pathname.split('/').pop() ?? '';
      const data = (options.data ?? {}) as { selectedIds?: string[] };
      return { action, selectedIds: [...(data.selectedIds ?? [])] };
    });
}

beforeEach(() => {
  installAdmin();
  captured.length = 0;
  globalThis.__journey3Announcements = [];
  delete globalThis.__journey3ApiFetch;
});

describe('useFolderWatchInventory', () => {
  it('loads a partial overflow inventory, selects only loaded IDs, and reports mixed action outcomes honestly', async () => {
    const loaded = [
      makeDoc('j3Fail001xx', { status: 'Error' }),
      makeDoc('j3Ok00001xx', { status: 'Changed', reasonCode: null }),
      makeDoc('j3Forb001xx', { status: 'Linked', reasonCode: null, postId: 9, member: false }),
      makeDoc('j3Gone001xx', { status: 'Error', reasonCode: 'not_found' })
    ];
    const overview = makeInventory(WATCH_A, {
      documents: [loaded[0]],
      overflow: true,
      complete: false,
      capped: true,
      counts: {
        loaded: 4,
        byStatus: { ...zeroCounts(), Error: 2, Changed: 1, Linked: 1 }
      }
    });
    const afterAction = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: loaded,
      overflow: true,
      complete: false,
      nextCursor: 'page-2',
      counts: overview.counts
    });

    installFetch((options) => {
      const method = String(options.method ?? 'GET').toUpperCase();
      if (method === 'GET' && isInventory(options, WATCH_A)) {
        const { params } = parseUrl(String(options.url));
        if (params.get('limit') === '1' && !params.get('parent') && !params.get('status') && !params.get('cursor')) {
          return overview;
        }
        // Initial page and post-action reload share the same loaded rows for this scenario.
        return afterAction;
      }
      if (method === 'POST' && isItemsAction(options, WATCH_A)) {
        return actionResponse([
          { fileId: 'j3Ok00001xx', outcome: 'ok' },
          { fileId: 'j3Fail001xx', outcome: 'failed', reasonCode: 'permission_denied' },
          { fileId: 'j3Forb001xx', outcome: 'forbidden', reasonCode: 'not_owner' },
          { fileId: 'j3Gone001xx', outcome: 'notFound' }
        ]);
      }
      throw new Error(`unexpected request ${method} ${options.url}`);
    });

    const host = mountInventory(makeWatch());
    await waitFor(() => host.current.loading === false && host.current.documents.length === 4);

    assert.equal(host.current.overview.overflow, true);
    assert.equal(host.current.overview.complete, false);
    assert.equal(host.current.overview.loaded, 4);
    assert.equal(host.current.nextCursor, 'page-2');
    assert.equal(host.current.viewComplete, false);

    const selected = loaded.map((doc) => doc.fileId);
    await act(async () => {
      host.current.setLoadedSelection(selected);
    });
    assert.deepEqual(host.current.selected, selected);

    // No unloaded select-all: only the four loaded IDs are selectable through the hook API.
    assert.equal(host.current.selected.includes('j3UnloadedX'), false);

    await act(async () => {
      await host.current.runAction('retry');
    });
    await flush();

    const posts = actionBodies();
    assert.equal(posts.length, 1);
    assert.equal(posts[0].action, 'retry');
    assert.deepEqual(posts[0].selectedIds, selected);

    assert.deepEqual(host.current.summary?.counts, {
      ok: 1,
      skipped: 0,
      failed: 1,
      forbidden: 1,
      notFound: 1
    });
    assert.equal(host.current.outcomes.j3Ok00001xx?.outcome, 'ok');
    assert.equal(host.current.outcomes.j3Fail001xx?.outcome, 'failed');
    assert.equal(host.current.outcomes.j3Forb001xx?.outcome, 'forbidden');
    assert.equal(host.current.outcomes.j3Gone001xx?.outcome, 'notFound');
    // Successful IDs deselect; retryable failed IDs remain selected.
    assert.deepEqual(host.current.selected, ['j3Fail001xx']);

    host.unmount();
  });

  it('ignores a late root loadMore page after the view changes', async () => {
    const rootPage1 = [
      makeDoc('j3RootA01xx'),
      makeDoc('j3RootA02xx')
    ];
    const rootPage2 = [
      makeDoc('j3RootB01xx', { name: 'LATE-ROOT-PAGE' }),
      makeDoc('j3RootB02xx', { name: 'LATE-ROOT-PAGE-2' })
    ];
    const errorPage = [
      makeDoc('j3Err0001xx', { status: 'Error' }),
      makeDoc('j3Err0002xx', { status: 'Error' })
    ];
    const overview = makeInventory(WATCH_A, {
      documents: [rootPage1[0]],
      overflow: true,
      complete: false,
      counts: { loaded: 10, byStatus: { ...zeroCounts(), Error: 10 } }
    });
    const root = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: rootPage1,
      nextCursor: 'root-cursor-2',
      complete: false,
      overflow: true,
      counts: overview.counts
    });
    const errors = makeInventory(WATCH_A, {
      parent: null,
      documents: errorPage,
      nextCursor: 'error-cursor-2',
      complete: false,
      overflow: true,
      counts: { loaded: 2, byStatus: { ...zeroCounts(), Error: 2 } }
    });
    const latePage = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: rootPage2,
      nextCursor: 'root-cursor-3',
      complete: false,
      overflow: true,
      counts: overview.counts
    });

    const loadMoreGate = deferred<FolderInventoryResponse>();
    let statusResolved = false;

    installFetch((options) => {
      const method = String(options.method ?? 'GET').toUpperCase();
      assert.equal(method, 'GET');
      assert.ok(isInventory(options, WATCH_A));
      const { params } = parseUrl(String(options.url));

      if (params.get('limit') === '1' && !params.get('parent') && !params.get('status') && !params.get('cursor')) {
        return overview;
      }
      if (params.get('cursor') === 'root-cursor-2') {
        return loadMoreGate.promise;
      }
      if (params.get('status') === 'Error') {
        statusResolved = true;
        return errors;
      }
      if (params.get('parent') === ROOT_ID || (!params.get('status') && !params.get('cursor'))) {
        return root;
      }
      throw new Error(`unexpected inventory query ${String(options.url)}`);
    });

    const host = mountInventory(makeWatch());
    await waitFor(() => host.current.loading === false && host.current.documents.length === 2);
    assert.equal(host.current.nextCursor, 'root-cursor-2');

    let loadMoreDone = false;
    await act(async () => {
      void host.current.loadMore().then(() => {
        loadMoreDone = true;
      });
    });
    await flush(2);

    await act(async () => {
      host.current.openView({ kind: 'status', status: 'Error' });
    });
    await waitFor(() => statusResolved && host.current.loading === false);
    assert.deepEqual(
      host.current.documents.map((doc) => doc.fileId),
      ['j3Err0001xx', 'j3Err0002xx']
    );
    assert.equal(host.current.nextCursor, 'error-cursor-2');
    assert.equal(host.current.viewComplete, false);
    assert.equal(host.current.view?.kind, 'status');

    await act(async () => {
      loadMoreGate.resolve(latePage);
      await Promise.resolve();
    });
    await flush();
    await waitFor(() => loadMoreDone);

    // Desired: stale root page must not append into the Error view or rewrite its cursor.
    assert.deepEqual(
      host.current.documents.map((doc) => doc.fileId),
      ['j3Err0001xx', 'j3Err0002xx']
    );
    assert.equal(host.current.documents.some((doc) => doc.name.startsWith('LATE-ROOT-PAGE')), false);
    assert.equal(host.current.nextCursor, 'error-cursor-2');
    assert.equal(host.current.viewComplete, false);

    host.unmount();
  });

  it('ignores a late loadMore response after the watch identity changes', async () => {
    const watchA = makeWatch({ id: WATCH_A });
    const watchB = makeWatch({ id: WATCH_B, folderId: 'j3RootB001x', folderName: 'Other' });
    const rootB = 'j3RootB001x';

    const overviewA = makeInventory(WATCH_A, {
      documents: [makeDoc('j3A0000001')],
      overflow: true,
      complete: false,
      counts: { loaded: 3, byStatus: { ...zeroCounts(), Error: 3 } }
    });
    const pageA1 = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: [makeDoc('j3A0000001'), makeDoc('j3A0000002')],
      nextCursor: 'a-cursor-2',
      complete: false,
      overflow: true,
      counts: overviewA.counts
    });
    const pageA2 = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: [makeDoc('j3A-LATE-01', { name: 'POLLUTE-A' })],
      nextCursor: null,
      complete: true,
      overflow: true,
      counts: overviewA.counts
    });

    const overviewB = makeInventory(WATCH_B, {
      folderId: rootB,
      folders: [makeNode({ id: rootB, parentId: null, name: 'Other', documentCount: 1, totalDocumentCount: 1 })],
      documents: [makeDoc('j3B0000001', { folderId: rootB, folderPath: 'Other', status: 'Synced', reasonCode: null })],
      overflow: false,
      complete: true,
      counts: { loaded: 1, byStatus: { ...zeroCounts(), Synced: 1 } }
    });
    const pageB = makeInventory(WATCH_B, {
      folderId: rootB,
      parent: rootB,
      folders: overviewB.folders,
      documents: [makeDoc('j3B0000001', { folderId: rootB, folderPath: 'Other', status: 'Synced', reasonCode: null })],
      nextCursor: null,
      complete: true,
      overflow: false,
      counts: overviewB.counts
    });

    const lateA = deferred<FolderInventoryResponse>();

    installFetch((options) => {
      const method = String(options.method ?? 'GET').toUpperCase();
      assert.equal(method, 'GET');
      const url = String(options.url ?? '');
      const { params } = parseUrl(url);

      if (isInventory(options, WATCH_A)) {
        if (params.get('cursor') === 'a-cursor-2') {
          return lateA.promise;
        }
        if (params.get('limit') === '1' && !params.get('parent') && !params.get('cursor')) {
          return overviewA;
        }
        return pageA1;
      }

      if (isInventory(options, WATCH_B)) {
        if (params.get('limit') === '1' && !params.get('parent') && !params.get('cursor')) {
          return overviewB;
        }
        return pageB;
      }

      throw new Error(`unexpected request ${url}`);
    });

    const host = mountInventoryStateful(watchA);
    await waitFor(() => host.current.loading === false && host.current.documents[0]?.fileId === 'j3A0000001');

    let loadMoreDone = false;
    await act(async () => {
      void host.current.loadMore().then(() => {
        loadMoreDone = true;
      });
    });
    await flush(2);

    await host.setWatch(watchB);
    await waitFor(() => host.current.loading === false && host.current.documents[0]?.fileId === 'j3B0000001');
    assert.equal(host.current.overview.loaded, 1);
    assert.deepEqual(
      host.current.documents.map((doc) => doc.fileId),
      ['j3B0000001']
    );

    await act(async () => {
      lateA.resolve(pageA2);
      await Promise.resolve();
    });
    await flush();
    await waitFor(() => loadMoreDone);

    assert.deepEqual(
      host.current.documents.map((doc) => doc.fileId),
      ['j3B0000001']
    );
    assert.equal(host.current.documents.some((doc) => doc.name === 'POLLUTE-A'), false);
    assert.equal(host.current.nextCursor, null);
    assert.equal(host.current.viewComplete, true);

    host.unmount();
  });

  it('keeps first-batch action outcomes when a later batch transport fails', async () => {
    const docs: FolderInventoryDocument[] = Array.from({ length: 51 }, (_, index) => {
      const n = String(index + 1).padStart(2, '0');
      return makeDoc(`j3Batch${n}x`, {
        status: index < 40 ? 'Error' : 'Changed',
        reasonCode: index < 40 ? 'permission_denied' : null
      });
    });

    const overview = makeInventory(WATCH_A, {
      documents: docs.slice(0, 1),
      overflow: true,
      complete: false,
      capped: true,
      counts: { loaded: 51, byStatus: { ...zeroCounts(), Error: 40, Changed: 11 } }
    });
    const page1 = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: docs.slice(0, 25),
      nextCursor: 'batch-p2',
      complete: false,
      overflow: true,
      counts: overview.counts
    });
    const page2 = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: docs.slice(25, 50),
      nextCursor: 'batch-p3',
      complete: false,
      overflow: true,
      counts: overview.counts
    });
    const page3 = makeInventory(WATCH_A, {
      parent: ROOT_ID,
      documents: docs.slice(50),
      nextCursor: null,
      complete: true,
      overflow: true,
      counts: overview.counts
    });

    const firstBatchIds = docs.slice(0, 50).map((doc) => doc.fileId);
    const secondBatchIds = docs.slice(50).map((doc) => doc.fileId);
    const firstResults = firstBatchIds.map((fileId, index) => ({
      fileId,
      outcome: (index % 10 === 0 ? 'failed' : 'ok') as FolderItemOutcome,
      ...(index % 10 === 0 ? { reasonCode: 'permission_denied' as const } : {})
    }));
    const firstCounts = {
      ok: firstResults.filter((result) => result.outcome === 'ok').length,
      skipped: 0,
      failed: firstResults.filter((result) => result.outcome === 'failed').length,
      forbidden: 0,
      notFound: 0
    };

    let actionPosts = 0;
    installFetch((options) => {
      const method = String(options.method ?? 'GET').toUpperCase();
      if (method === 'GET' && isInventory(options, WATCH_A)) {
        const { params } = parseUrl(String(options.url));
        if (params.get('limit') === '1' && !params.get('parent') && !params.get('cursor') && !params.get('status')) {
          return overview;
        }
        if (params.get('cursor') === 'batch-p2') {
          return page2;
        }
        if (params.get('cursor') === 'batch-p3') {
          return page3;
        }
        return page1;
      }

      if (method === 'POST' && isItemsAction(options, WATCH_A)) {
        actionPosts += 1;
        const selectedIds = ((options.data as { selectedIds?: string[] } | undefined)?.selectedIds) ?? [];
        if (actionPosts === 1) {
          assert.deepEqual(selectedIds, firstBatchIds);
          return actionResponse(firstResults, firstCounts);
        }
        if (actionPosts === 2) {
          assert.deepEqual(selectedIds, secondBatchIds);
          return Promise.reject({ code: 'fetch_error', message: 'transport failed' });
        }
        throw new Error('unexpected third action batch');
      }

      throw new Error(`unexpected request ${method} ${options.url}`);
    });

    const host = mountInventory(makeWatch());
    await waitFor(() => host.current.loading === false && host.current.documents.length === 25);

    await act(async () => {
      await host.current.loadMore();
    });
    await waitFor(() => host.current.documents.length === 50 && host.current.loadingMore === false);

    await act(async () => {
      await host.current.loadMore();
    });
    await waitFor(() => host.current.documents.length === 51 && host.current.loadingMore === false);

    const allIds = docs.map((doc) => doc.fileId);
    await act(async () => {
      host.current.setLoadedSelection(allIds);
    });
    assert.equal(host.current.selected.length, 51);

    await act(async () => {
      await host.current.runAction('retry');
    });
    await flush();

    assert.equal(actionPosts, 2);

    const failedFromFirst = firstResults.filter((result) => result.outcome === 'failed').map((result) => result.fileId);
    const unresolved = [...failedFromFirst, ...secondBatchIds];

    // Desired contract once runAction is fixed: keep known first-batch outcomes/counts,
    // leave only unresolved/failed IDs selected, and do not claim nothing changed.
    assert.equal(host.current.summary?.counts.ok, firstCounts.ok);
    assert.equal(host.current.summary?.counts.failed, firstCounts.failed);
    for (const result of firstResults) {
      assert.equal(host.current.outcomes[result.fileId]?.outcome, result.outcome);
    }
    assert.deepEqual([...host.current.selected].sort(), [...unresolved].sort());
    assert.equal(
      host.current.error?.includes('Nothing else was changed'),
      false,
      `error must not claim nothing changed after a partial batch success; got: ${host.current.error}`
    );
    assert.ok(host.current.error, 'transport failure must still surface an error');

    host.unmount();
  });

  it('surfaces readOnly from inventory and reports server forbidden outcomes without inventing success', async () => {
    const docs = [
      makeDoc('j3Ro00001xx', { status: 'Error' }),
      makeDoc('j3Ro00002xx', { status: 'Changed', reasonCode: null })
    ];
    const overview = makeInventory(WATCH_A, {
      readOnly: true,
      documents: docs.slice(0, 1),
      overflow: false,
      complete: true,
      counts: { loaded: 2, byStatus: { ...zeroCounts(), Error: 1, Changed: 1 } }
    });
    const page = makeInventory(WATCH_A, {
      readOnly: true,
      parent: ROOT_ID,
      documents: docs,
      nextCursor: null,
      complete: true,
      overflow: false,
      counts: overview.counts
    });

    installFetch((options) => {
      const method = String(options.method ?? 'GET').toUpperCase();
      if (method === 'GET' && isInventory(options, WATCH_A)) {
        const { params } = parseUrl(String(options.url));
        if (params.get('limit') === '1' && !params.get('parent') && !params.get('cursor')) {
          return overview;
        }
        return page;
      }
      if (method === 'POST' && isItemsAction(options, WATCH_A)) {
        // Server enforces owner/read policy; hook currently has no local readOnly guard.
        return actionResponse([
          { fileId: 'j3Ro00001xx', outcome: 'forbidden', reasonCode: 'not_owner' },
          { fileId: 'j3Ro00002xx', outcome: 'forbidden', reasonCode: 'not_owner' }
        ]);
      }
      throw new Error(`unexpected request ${method} ${options.url}`);
    });

    const host = mountInventory(makeWatch());
    await waitFor(() => host.current.loading === false && host.current.overview.readOnly === true);

    assert.equal(host.current.overview.readOnly, true);
    assert.equal(host.current.documents.length, 2);

    // Hook-level contract today: runAction is not locally blocked by readOnly.
    // Panel owner hides mutate controls; server outcomes must stay truthful.
    await act(async () => {
      host.current.setLoadedSelection(docs.map((doc) => doc.fileId));
    });
    await act(async () => {
      await host.current.runAction('exclude');
    });
    await flush();

    const posts = actionBodies();
    assert.equal(posts.length, 1);
    assert.equal(posts[0].action, 'exclude');
    assert.deepEqual(host.current.summary?.counts, {
      ok: 0,
      skipped: 0,
      failed: 0,
      forbidden: 2,
      notFound: 0
    });
    assert.equal(host.current.outcomes.j3Ro00001xx?.outcome, 'forbidden');
    assert.equal(host.current.outcomes.j3Ro00002xx?.outcome, 'forbidden');
    assert.equal(host.current.summary?.counts.ok, 0);

    host.unmount();
  });
});
