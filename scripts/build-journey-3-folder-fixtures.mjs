/**
 * Journey 3 Folders visual fixtures: bundle real FoldersApp + folders-entry.css.
 *
 *   node scripts/build-journey-3-folder-fixtures.mjs
 *
 * Writes plans/.../reports/visual-fixtures/{folders,folder-detail,phone-folder}.html
 * plus folder-candidate.js / folder-candidate.css. Test-only adapters; no live WP/Google.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(
  root,
  'plans/261011-0123-journey-3-daily-work-ui/reports/visual-fixtures'
);

const projectRequire = createRequire(import.meta.url);
const viteRequire = createRequire(projectRequire.resolve('vite/package.json'));
const esbuild = viteRequire(viteRequire.resolve('esbuild'));

const PLUGIN_SLUG = 'brasth-document-sync-for-google-docs';
const REST_NS = `${PLUGIN_SLUG}/v1`;
const FIXTURE_VERSION = '1.1.3';
const PLUGIN_URL = `/wp-content/plugins/${PLUGIN_SLUG}`;
const FOLDERS_PAGE = `page=${PLUGIN_SLUG}-folders`;
const FIXTURE_WATCH_ID = 'fixture-id';

/** Frozen scene clock (ms). Relative strings use diffs from this instant. */
const NOW_MS = Date.parse('2026-10-11T17:00:00.000Z');

const boards = [
  {
    file: 'folders.html',
    slug: 'folders',
    title: 'Journey 3 fixture · folders',
    width: 1280,
    height: 900,
    phone: false,
    watch: ''
  },
  {
    file: 'folder-detail.html',
    slug: 'folder-detail',
    title: 'Journey 3 fixture · folder-detail',
    width: 1280,
    height: 900,
    phone: false,
    watch: FIXTURE_WATCH_ID
  },
  {
    file: 'phone-folder.html',
    slug: 'phone-folder',
    title: 'Journey 3 fixture · phone-folder',
    width: 390,
    height: 844,
    phone: true,
    watch: FIXTURE_WATCH_ID
  },
  {
    file: 'folder-settings.html',
    slug: 'folder-settings',
    title: 'Journey 3 fixture · folder-settings',
    width: 1280,
    height: 1100,
    phone: false,
    watch: FIXTURE_WATCH_ID,
    settings: true
  }
];

const elementSource = `
import * as React from 'react';
import { createPortal as reactCreatePortal } from 'react-dom';
import { createRoot as reactCreateRoot, flushSync as reactFlushSync } from 'react-dom/client';
import { renderToString as reactRenderToString } from 'react-dom/server';

export const {
  Children,
  Component,
  Fragment,
  PureComponent,
  StrictMode,
  Suspense,
  cloneElement,
  createContext,
  createElement,
  createRef,
  forwardRef,
  isValidElement,
  memo,
  startTransition,
  useCallback,
  useContext,
  useDebugValue,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition
} = React;

export const createRoot = reactCreateRoot;
export const createPortal = reactCreatePortal;
export const flushSync = reactFlushSync;
export const renderToString = reactRenderToString;

export function RawHTML({ children }) {
  return createElement('div', {
    dangerouslySetInnerHTML: { __html: children == null ? '' : String(children) }
  });
}

export function createInterpolateElement(text, conversion) {
  return typeof text === 'string' ? text : createElement(Fragment, null, text);
}

export function isEmptyElement(element) {
  if (element == null || element === false) {
    return true;
  }
  if (typeof element === 'string' || typeof element === 'number') {
    return String(element).length === 0;
  }
  return false;
}

export const Platform = {
  OS: 'web',
  select(spec) {
    return spec && (spec.web ?? spec.default);
  }
};
`;

const i18nSource = `
export function __(text) {
  return text;
}

export function _x(text) {
  return text;
}

export function _n(single, plural, count) {
  return Number(count) === 1 ? single : plural;
}

export function _nx(single, plural, count) {
  return Number(count) === 1 ? single : plural;
}

export function sprintf(format, ...args) {
  let auto = 0;
  return String(format).replace(/%(\\d+)\\$([sd])|%([sd])/g, (_match, index, indexedType, autoType) => {
    const type = indexedType || autoType;
    const value = indexedType ? args[Number(index) - 1] : args[auto++];
    if (type === 'd') {
      return String(Number.parseInt(String(value), 10));
    }
    return String(value);
  });
}

export function isRTL() {
  return false;
}
`;

const a11ySource = `
export function speak() {}
export function setup() {}
`;

const apiFetchSource = `
export default function apiFetch(options) {
  const handler = globalThis.__journey3FixtureApiFetch;
  if (typeof handler !== 'function') {
    return Promise.reject(new Error('journey3 fixture apiFetch handler is not installed'));
  }
  return Promise.resolve(handler(options));
}
`;

const urlSource = `
function toQuery(value) {
  if (value === undefined || value === null || value === false) {
    return null;
  }
  if (value === true) {
    return '';
  }
  return String(value);
}

export function addQueryArgs(url, args = {}) {
  const base = String(url || '');
  const hasProtocol = /^[a-z]+:\\/\\//i.test(base);
  const parsed = new URL(base, 'http://fixture.local');
  Object.entries(args || {}).forEach(([key, value]) => {
    const encoded = toQuery(value);
    if (encoded === null) {
      parsed.searchParams.delete(key);
      return;
    }
    parsed.searchParams.set(key, encoded);
  });
  if (hasProtocol) {
    return parsed.toString();
  }
  return \`\${parsed.pathname}\${parsed.search}\${parsed.hash}\`;
}

export function getQueryArg(url, key) {
  try {
    return new URL(String(url), 'http://fixture.local').searchParams.get(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export function isURL(value) {
  try {
    const parsed = new URL(String(value));
    return Boolean(parsed.protocol && parsed.host);
  } catch {
    return false;
  }
}
`;

const closedModalSource = `
export function DocSourceModal() {
  return null;
}
export default function ClosedModal() {
  return null;
}
`;

const virtualFiles = {
  'virtual:wordpress-element': elementSource,
  'virtual:wordpress-i18n': i18nSource,
  'virtual:wordpress-a11y': a11ySource,
  'virtual:wordpress-api-fetch': apiFetchSource,
  'virtual:wordpress-url': urlSource,
  'virtual:closed-modal': closedModalSource
};

const packages = {
  '@wordpress/element': 'virtual:wordpress-element',
  '@wordpress/i18n': 'virtual:wordpress-i18n',
  '@wordpress/a11y': 'virtual:wordpress-a11y',
  '@wordpress/api-fetch': 'virtual:wordpress-api-fetch',
  '@wordpress/url': 'virtual:wordpress-url'
};

const runtimePrelude = `
(function journey3FolderFixturePrelude() {
  if (globalThis.__journey3FolderPrelude) {
    return;
  }
  globalThis.__journey3FolderPrelude = true;

  var NOW_MS = ${NOW_MS};
  var RealDate = Date;
  function FrozenDate(...args) {
    if (args.length === 0) {
      return new RealDate(NOW_MS);
    }
    return new RealDate(...args);
  }
  FrozenDate.prototype = RealDate.prototype;
  FrozenDate.now = function () { return NOW_MS; };
  FrozenDate.parse = RealDate.parse.bind(RealDate);
  FrozenDate.UTC = RealDate.UTC.bind(RealDate);
  globalThis.Date = FrozenDate;

  globalThis.fetch = function (input, init) {
    var url = String(typeof input === 'string' ? input : input && input.url ? input.url : input);
    var method = String((init && init.method) || 'GET').toUpperCase();
    return Promise.reject(new Error('journey3 fixture blocked fetch ' + method + ' ' + url));
  };

  function FixtureXHR() {}
  FixtureXHR.prototype.open = function (method, url) {
    var m = String(method || 'GET').toUpperCase();
    throw new Error('journey3 fixture blocked XHR ' + m + ' ' + String(url));
  };
  FixtureXHR.prototype.send = function () {
    throw new Error('journey3 fixture blocked XHR send');
  };
  FixtureXHR.prototype.setRequestHeader = function () {};
  FixtureXHR.prototype.abort = function () {};
  FixtureXHR.prototype.getResponseHeader = function () { return null; };
  FixtureXHR.prototype.getAllResponseHeaders = function () { return ''; };
  FixtureXHR.prototype.addEventListener = function () {};
  FixtureXHR.prototype.removeEventListener = function () {};
  globalThis.XMLHttpRequest = FixtureXHR;

  globalThis.DocSyncWPAdmin = {
    restUrl: '/wp-json/${REST_NS}/',
    nonce: 'fixture-test-nonce',
    pluginUrl: ${JSON.stringify(PLUGIN_URL)},
    version: ${JSON.stringify(FIXTURE_VERSION)},
    currentUserId: 1,
    clientId: 'fixture-test-client-only.apps.googleusercontent.com',
    connectionMode: 'self_managed',
    enabledPostTypes: ['post', 'page'],
    availablePostTypes: [
      { name: 'post', label: 'Post' },
      { name: 'page', label: 'Page' }
    ],
    defaultExportFormat: 'html_zip',
    defaultLayoutPreset: 'clean_article',
    availableLayoutPresets: [
      { id: 'clean_article', label: 'Clean Article', description: 'Fixture preset' }
    ],
    availableElementorLayoutPresets: [],
    elementorSyncEnabled: false,
    elementorAvailable: false,
    canUploadFiles: true,
    syncInterval: 'hourly',
    hasClientId: true,
    hasClientSecret: false,
    hasRequiredSettings: true,
    createSyncedDraftUrl: 'edit.php',
    docSourceModalStyleUrls: [],
    driveBrowserScriptUrl: '',
    driveBrowserStyleUrls: []
  };

  // The settings board draws a site that scans daily and can output Elementor layouts.
  if (globalThis.__JOURNEY3_BOARD__ === 'folder-settings') {
    Object.assign(globalThis.DocSyncWPAdmin, {
      syncInterval: 'daily',
      elementorSyncEnabled: true,
      elementorAvailable: true,
      availableLayoutPresets: [
        { id: 'clean_article', label: 'Clean Article', description: 'Fixture preset' },
        { id: 'documentation', label: 'Documentation', description: 'Fixture preset' },
        { id: 'plain_blocks', label: 'Plain Blocks', description: 'Fixture preset' },
        { id: 'seo_article', label: 'SEO Article', description: 'Fixture preset' }
      ]
    });
  }
})();
`;

const browserEntrySource = `
import { createElement, Fragment, createRoot } from '@wordpress/element';
import { FoldersApp } from ${JSON.stringify(path.join(root, 'resources/js/admin/app/folders-app.tsx'))};
import ${JSON.stringify(path.join(root, 'resources/css/folders-entry.css'))};

const NOW_MS = ${NOW_MS};
const REST_NS = ${JSON.stringify(REST_NS)};
const FIXTURE_WATCH_ID = ${JSON.stringify(FIXTURE_WATCH_ID)};
const STATUS_KEYS = ['Synced', 'Syncing', 'Changed', 'Error', 'Linked', 'Paused', 'Excluded'];

const hoursAgoIso = (hours) => new Date(NOW_MS - hours * 3600 * 1000).toISOString();
const todayAt = (hour, minute) => {
  const date = new Date(NOW_MS);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};
const onDay = (month, day) => {
  const date = new Date(NOW_MS);
  date.setMonth(month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
};

const emptyCounts = () => {
  const counts = {};
  STATUS_KEYS.forEach((status) => {
    counts[status] = 0;
  });
  return counts;
};

const tree = [
  { id: 'contoso', parentId: null, name: 'Contoso', depth: 0 },
  { id: 'launch', parentId: 'contoso', name: 'Launch', depth: 1, modifiedTime: onDay(10, 6) },
  { id: 'stories', parentId: 'contoso', name: 'Stories', depth: 1, modifiedTime: onDay(10, 3) },
  { id: 'archive', parentId: 'contoso', name: 'Archive', depth: 1, modifiedTime: onDay(8, 12), excluded: true }
];

const linkedPost = (postId, postStatus, name, modifiedTime) => ({
  postId,
  postTitle: name,
  postStatus,
  postLink: '#',
  editUrl: '#',
  lastSyncedAt: modifiedTime,
  member: true,
  reasonCode: null
});

const makeDoc = (fields) => ({
  fileId: fields.fileId,
  folderId: fields.folderId,
  folderPath: fields.folderPath,
  name: fields.name,
  modifiedTime: fields.modifiedTime,
  webViewLink: '#',
  selectable: true,
  status: fields.status,
  reasonCode: fields.reasonCode ?? null,
  postId: fields.postId ?? null,
  postTitle: fields.postTitle ?? null,
  postStatus: fields.postStatus ?? null,
  postLink: fields.postLink ?? null,
  editUrl: fields.editUrl ?? null,
  lastSyncedAt: fields.lastSyncedAt ?? null,
  member: Boolean(fields.member)
});

const rootDoc = (fileId, name, status, month, day, post) => makeDoc({
  fileId,
  folderId: 'contoso',
  folderPath: 'Contoso',
  name,
  status,
  modifiedTime: onDay(month, day),
  reasonCode: status === 'Error' ? 'permission_denied' : null,
  ...(post || {})
});

const childDoc = (folderId, folderName, fileId, name, postId, month, day) => {
  const modifiedTime = onDay(month, day);
  return makeDoc({
    fileId,
    folderId,
    folderPath: 'Contoso / ' + folderName,
    name,
    status: 'Synced',
    modifiedTime,
    ...linkedPost(postId, 'publish', name, modifiedTime)
  });
};

const allDocs = [
  rootDoc('onboarding-guide', 'Onboarding guide', 'Synced', 10, 8, linkedPost(201, 'draft', 'Onboarding guide', onDay(10, 8))),
  rootDoc('brand-voice-notes', 'Brand voice notes', 'Changed', 10, 7, linkedPost(202, 'publish', 'Brand voice notes', onDay(10, 7))),
  rootDoc('pricing-sheet', 'Pricing sheet', 'Error', 10, 6),
  rootDoc('internal-draft', 'Internal draft — do not publish', 'Excluded', 10, 5),
  rootDoc('partner-contract', 'Partner contract', 'Error', 10, 4),
  rootDoc('faq', 'FAQ', 'Synced', 10, 1, linkedPost(203, 'publish', 'FAQ', onDay(10, 1))),
  rootDoc('meeting-notes', 'Meeting notes', 'Excluded', 9, 29),
  childDoc('launch', 'Launch', 'launch-overview', 'Launch overview', 211, 10, 6),
  childDoc('launch', 'Launch', 'launch-timeline', 'Launch timeline', 212, 10, 6),
  childDoc('launch', 'Launch', 'launch-checklist', 'Launch checklist', 213, 10, 5),
  childDoc('stories', 'Stories', 'story-customer', 'Customer story', 221, 10, 3),
  childDoc('stories', 'Stories', 'story-product', 'Product story', 222, 10, 2)
];

const descendantIds = (folderId) => {
  const ids = new Set([folderId]);
  let grew = true;
  while (grew) {
    grew = false;
    tree.forEach((node) => {
      if (node.parentId && ids.has(node.parentId) && !ids.has(node.id)) {
        ids.add(node.id);
        grew = true;
      }
    });
  }
  return ids;
};

const inventoryFolders = tree.map((node) => {
  const direct = allDocs.filter((doc) => doc.folderId === node.id);
  const total = allDocs.filter((doc) => descendantIds(node.id).has(doc.folderId));
  return {
    ...node,
    documentCount: direct.length,
    totalDocumentCount: total.length,
    syncedCount: total.filter((doc) => doc.status === 'Synced').length,
    postCount: total.filter((doc) => doc.postId).length,
    modifiedTime: node.modifiedTime ?? null,
    excluded: node.excluded === true
  };
});

const inventoryCounts = () => {
  const byStatus = emptyCounts();
  allDocs.forEach((doc) => {
    if (byStatus[doc.status] !== undefined) {
      byStatus[doc.status] += 1;
    }
  });
  return { loaded: allDocs.length, byStatus };
};

const baseWatch = (overrides) => ({
  ownerUserId: 1,
  driveId: '',
  webViewLink: '#',
  includeSubfolders: false,
  postType: 'post',
  postStatus: 'draft',
  syncInterval: 'hourly',
  layoutPreset: 'clean_article',
  elementorSync: false,
  elementorPreset: '',
  effectiveInterval: 'hourly',
  status: 'watching',
  pendingCount: 0,
  importedCount: 0,
  totalCount: 0,
  overflow: false,
  failed: [],
  excludedFileIds: [],
  lastScanAt: hoursAgoIso(3),
  nextScanAt: todayAt(9, 15),
  ownerDisplayName: 'Administrator',
  lastError: '',
  createdAt: hoursAgoIso(240),
  ...overrides
});

const watches = [
  baseWatch({
    id: 'fixture-folder-a',
    folderId: 'drive-folder-a',
    folderName: 'Client folder A',
    parentPath: [{ id: 'clients', name: 'Clients' }, { id: 'acme', name: 'Acme' }],
    includeSubfolders: true,
    syncInterval: 'hourly',
    effectiveInterval: 'hourly',
    status: 'importing',
    pendingCount: 4,
    importedCount: 12,
    totalCount: 16,
    lastScanAt: hoursAgoIso(1),
    nextScanAt: todayAt(9, 15)
  }),
  baseWatch({
    id: 'fixture-folder-b',
    folderId: 'drive-folder-b',
    folderName: 'Client folder B',
    parentPath: [{ id: 'clients', name: 'Clients' }, { id: 'northwind', name: 'Northwind' }],
    postType: 'page',
    syncInterval: 'daily',
    effectiveInterval: 'daily',
    status: 'paused',
    importedCount: 8,
    totalCount: 8,
    lastScanAt: hoursAgoIso(30),
    nextScanAt: todayAt(18, 2)
  }),
  baseWatch({
    id: FIXTURE_WATCH_ID,
    folderId: 'contoso',
    folderName: 'Client folder C',
    // The Folders board draws "Clients / Contoso" under the row; the detail boards override this.
    parentPath: [{ id: 'clients', name: 'Clients' }, { id: 'contoso-parent', name: 'Contoso' }],
    excludedFolderIds: ['archive'],
    includeSubfolders: true,
    syncInterval: 'site',
    effectiveInterval: 'site',
    status: 'error',
    importedCount: 5,
    totalCount: 7,
    failed: [
      { fileId: 'pricing-sheet', name: 'Pricing sheet', code: 'docsync_wp_drive_download_blocked', message: 'No download access' },
      { fileId: 'partner-contract', name: 'Partner contract', code: 'docsync_wp_drive_download_blocked', message: 'No download access' }
    ],
    excludedFileIds: ['internal-draft', 'meeting-notes'],
    lastScanAt: todayAt(18, 2),
    nextScanAt: todayAt(18, 2)
  })
];

const workspace = () => ({
  canManageSettings: true,
  siteConnectionReady: true,
  availablePostTypes: [
    { name: 'post', label: 'Post' },
    { name: 'page', label: 'Page' }
  ],
  enabledPostTypes: ['post', 'page'],
  creatablePostTypes: ['post', 'page'],
  defaultPostStatus: 'draft',
  defaultExportFormat: 'html_zip',
  defaultLayoutPreset: 'clean_article',
  availableLayoutPresets: [
    { id: 'clean_article', label: 'Clean Article', description: 'Fixture preset' },
    { id: 'plain_blocks', label: 'Plain Blocks', description: 'Fixture preset' }
  ],
  elementorSyncEnabled: false,
  elementorAvailable: false,
  availableElementorLayoutPresets: [],
  sourceSummary: {
    total: 0,
    attention: 0,
    syncing: 0,
    healthy: 0,
    activated: true,
    truncated: false,
    synced: 0,
    byStatus: emptyCounts(),
    mine: 0,
    others: 0,
    capped: false
  },
  folderWatches: {
    importing: 1,
    watching: 0,
    attention: 1,
    imported: 25,
    truncated: false,
    watches: { total: 3, importing: 1, watching: 0, paused: 1, error: 1 },
    documents: { imported: 25, pending: 4, failed: 2, excluded: 2 }
  },
  cronHealth: {
    wpCronDisabled: false,
    lastRunAt: hoursAgoIso(2),
    stalled: false
  }
});

const account = () => ({
  connected: true,
  googleAccountEmail: 'shawn@brasth.com',
  hasRequiredScope: true,
  connectionState: 'connected',
  connectedAt: '2026-09-01T12:00:00.000Z',
  expiresAt: Math.floor(NOW_MS / 1000) + 3600
});

const parseEndpoint = (options = {}) => {
  const method = String(options.method || 'GET').toUpperCase();
  const raw = options.url || options.path || '';
  let pathname = '';
  let search = '';
  try {
    const parsed = new URL(String(raw), 'http://fixture.local');
    pathname = parsed.pathname;
    search = parsed.search;
  } catch {
    pathname = String(raw).split('?')[0];
    search = String(raw).includes('?') ? '?' + String(raw).split('?')[1] : '';
  }
  const marker = '/wp-json/' + REST_NS + '/';
  let route = pathname;
  const at = pathname.indexOf(marker);
  if (at >= 0) {
    route = pathname.slice(at + marker.length);
  } else if (pathname.startsWith('/' + REST_NS + '/')) {
    route = pathname.slice(REST_NS.length + 2);
  } else if (pathname.startsWith('/')) {
    route = pathname.replace(/^\\//, '');
  }
  route = route.replace(/^\\//, '').replace(/\\/$/, '');
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return { method, route, params };
};

const inventoryResponse = (watchId, params) => {
  const watch = watches.find((item) => item.id === watchId);
  if (!watch) {
    return Promise.reject(new Error('journey3 fixture: unknown folder watch'));
  }

  const parent = params.get('parent');
  const status = params.get('status');
  const limit = Number(params.get('limit') || 25);
  let matched = allDocs;
  if (watchId !== FIXTURE_WATCH_ID) {
    matched = [];
  } else if (status) {
    matched = allDocs.filter((doc) => doc.status === status);
  } else if (parent) {
    matched = allDocs.filter((doc) => doc.folderId === parent);
  } else {
    matched = [];
  }

  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : matched.length;
  const documents = matched.slice(0, safeLimit);
  const nextCursor = matched.length > documents.length ? 'fixture-next' : null;

  return Promise.resolve({
    watchId,
    folderId: watch.folderId,
    driveId: watch.driveId,
    includeSubfolders: watch.includeSubfolders,
    readOnly: false,
    parent: parent || null,
    folders: watchId === FIXTURE_WATCH_ID ? inventoryFolders : [],
    documents,
    nextCursor,
    complete: nextCursor === null,
    overflow: false,
    capped: false,
    scannedFolderCount: watchId === FIXTURE_WATCH_ID ? inventoryFolders.length : 0,
    counts: watchId === FIXTURE_WATCH_ID ? inventoryCounts() : { loaded: 0, byStatus: emptyCounts() }
  });
};

const installApi = () => {
  globalThis.__journey3FixtureApiFetch = (options = {}) => {
    const { method, route, params } = parseEndpoint(options);

    if (method !== 'GET') {
      return Promise.reject(new Error('journey3 fixture: ' + method + ' blocked (test-only)'));
    }

    if (route === 'workspace') {
      return Promise.resolve(workspace());
    }

    if (route === 'oauth/google/account') {
      return Promise.resolve(account());
    }

    if (route === 'folders') {
      const board = globalThis.__JOURNEY3_BOARD__;
      const detailBoard = board === 'folder-detail' || board === 'phone-folder';
      return Promise.resolve({
        folders: watches.map((watch) => {
          if (detailBoard && watch.id === FIXTURE_WATCH_ID) {
            return {
              ...watch,
              syncInterval: 'daily',
              effectiveInterval: 'daily',
              parentPath: [{ id: 'clients', name: 'Clients' }]
            };
          }
          return watch;
        })
      });
    }

    if (route === 'oauth/google/url') {
      return Promise.resolve({ authUrl: '#' });
    }

    const inventoryMatch = new RegExp('^folders/([^/]+)/inventory$').exec(route);
    if (inventoryMatch) {
      return inventoryResponse(decodeURIComponent(inventoryMatch[1]), params);
    }

    const watchMatch = new RegExp('^folders/([^/]+)$').exec(route);
    if (watchMatch) {
      const watch = watches.find((item) => item.id === decodeURIComponent(watchMatch[1]));
      if (!watch) {
        return Promise.reject(new Error('journey3 fixture: unknown folder watch'));
      }
      const board = globalThis.__JOURNEY3_BOARD__;
      if (
        watch.id === FIXTURE_WATCH_ID
        && (board === 'folder-detail' || board === 'phone-folder')
      ) {
        return Promise.resolve({
          ...watch,
          syncInterval: 'daily',
          effectiveInterval: 'daily',
          parentPath: [{ id: 'clients', name: 'Clients' }]
        });
      }
      return Promise.resolve({ ...watch });
    }

    return Promise.reject(new Error('journey3 fixture: unhandled GET ' + route));
  };
};

installApi();

const rootElement = document.getElementById('docsync-wp-admin-root');
if (!rootElement) {
  throw new Error('journey3 fixture: missing #docsync-wp-admin-root');
}

createRoot(rootElement).render(createElement(Fragment, null, createElement(FoldersApp)));

// Board states that need a pointer: two selected rows on the detail board, an open row menu on the list.
const whenReady = (selector, action, tries = 200) => {
  const found = document.querySelector(selector);
  if (found) {
    action(found);
  } else if (tries > 0) {
    setTimeout(() => whenReady(selector, action, tries - 1), 20);
  }
};

if (['folder-detail', 'phone-folder'].includes(globalThis.__JOURNEY3_BOARD__)) {
  ['Select Pricing sheet', 'Select Partner contract'].forEach((label) => {
    whenReady('input[aria-label="' + label + '"]', (input) => {
      input.click();
      input.blur();
    });
  });
}

if (globalThis.__JOURNEY3_BOARD__ === 'folder-settings') {
  // The dialog focuses its first control on open; the board draws no focus ring.
  whenReady('.dsd-drawer', () => {
    setTimeout(() => document.activeElement && document.activeElement.blur(), 50);
  });
}

if (globalThis.__JOURNEY3_BOARD__ === 'folders') {
  whenReady('button[aria-label="More actions"], button[aria-haspopup="menu"]', (trigger) => {
    trigger.click();
    setTimeout(() => document.activeElement && document.activeElement.blur(), 50);
  });
}
`;

function fixturePlugin() {
  return {
    name: 'journey-3-folder-fixtures',
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (packages[args.path]) {
          return { path: packages[args.path], namespace: 'journey-fixture' };
        }

        if (
          args.path.endsWith('/doc-source-modal/doc-source-modal')
          || args.path.endsWith('/doc-source-modal/doc-source-modal.tsx')
          || args.path.includes('/features/doc-source-modal/doc-source-modal')
        ) {
          return { path: 'virtual:closed-modal', namespace: 'journey-fixture' };
        }

        return null;
      });

      build.onLoad({ filter: /.*/, namespace: 'journey-fixture' }, (args) => {
        const contents = virtualFiles[args.path];
        if (!contents) {
          return { errors: [{ text: `Missing fixture virtual module ${args.path}` }] };
        }
        return { contents, loader: 'js', resolveDir: root };
      });
    }
  };
}

function htmlFor(board) {
  const chromeClass = board.phone ? 'j3-fixture-chrome j3-fixture-chrome--phone' : 'j3-fixture-chrome j3-fixture-chrome--desktop';
  const shellClass = board.phone ? 'j3-fixture-shell j3-fixture-shell--phone' : 'j3-fixture-shell j3-fixture-shell--desktop';
  const search = board.watch
    ? `?${FOLDERS_PAGE}&watch=${encodeURIComponent(board.watch)}${board.settings ? '&settings=1' : ''}`
    : `?${FOLDERS_PAGE}`;
  const labelStyle = board.phone
    ? 'position:absolute;left:8px;top:8px;z-index:2;font:11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#9ca3af;pointer-events:none;'
    : `position:absolute;left:8px;top:${board.height + 8}px;z-index:2;font:11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#9ca3af;pointer-events:none;`;

  return `<!DOCTYPE html>
<html lang="en" data-fixture-board="${board.slug}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${board.width}, height=${board.height}, initial-scale=1">
<title>${board.title}</title>
<link rel="stylesheet" href="./folder-candidate.css">
<style>
/* Fixture chrome only. Production responsive rules stay in folder-candidate.css. */
html, body { margin: 0; padding: 0; background: #f0f0f1; }
body { min-width: ${board.width}px; min-height: ${board.height}px; position: relative; }
.${shellClass.replace(/ /g, '.')} { display: flex; width: ${board.width}px; height: ${board.height}px; box-sizing: border-box; }
.j3-fixture-shell--desktop { flex-direction: row; }
.j3-fixture-shell--phone { flex-direction: column; }
.j3-fixture-chrome--desktop { flex: none; width: 160px; height: 100%; background: #f0f0f1; }
.j3-fixture-chrome--phone { flex: none; width: 100%; height: 46px; background: #f0f0f1; }
.j3-fixture-plugin { flex: 1 1 auto; min-width: 0; min-height: 0; position: relative; background: #f0f0f1; box-sizing: border-box; padding: 10px 20px 0 22px; }
@media (max-width: 782px) {
  .j3-fixture-plugin { padding: 10px 12px 0 10px; }
}
.j3-fixture-label { ${labelStyle} }
.screen-reader-text { border: 0; clip: rect(1px, 1px, 1px, 1px); clip-path: inset(50%); height: 1px; margin: -1px; overflow: hidden; padding: 0; position: absolute; width: 1px; word-wrap: normal !important; }
*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent; }
</style>
</head>
<body data-fixture-board="${board.slug}">
  <div class="${shellClass}">
    <div class="${chromeClass}" aria-hidden="true"></div>
    <div class="j3-fixture-plugin">
      <div id="docsync-wp-admin-root" data-can-manage-settings="1" data-role-label="Administrator"></div>
    </div>
  </div>
  <div class="j3-fixture-label">TEST FIXTURE</div>
  <script>
    window.__JOURNEY3_BOARD__ = ${JSON.stringify(board.slug)};
    if (window.history && window.history.replaceState) {
      var url = new URL(window.location.href);
      url.search = ${JSON.stringify(search)};
      window.history.replaceState(window.history.state, '', url.toString());
    }
  </script>
  <script src="./folder-candidate.js"></script>
</body>
</html>
`;
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  const result = await esbuild.build({
    absWorkingDir: root,
    stdin: {
      contents: browserEntrySource,
      resolveDir: root,
      sourcefile: 'journey-3-folder-fixture-entry.jsx',
      loader: 'jsx'
    },
    outfile: path.join(outDir, 'folder-candidate.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: ['es2020'],
    jsx: 'transform',
    jsxFactory: 'createElement',
    jsxFragment: 'Fragment',
    banner: { js: runtimePrelude },
    loader: {
      '.js': 'jsx',
      '.jsx': 'jsx',
      '.ts': 'ts',
      '.tsx': 'tsx',
      '.css': 'css',
      '.png': 'dataurl',
      '.svg': 'dataurl',
      '.woff': 'dataurl',
      '.woff2': 'dataurl'
    },
    plugins: [fixturePlugin()],
    logLevel: 'silent',
    write: true,
    metafile: true
  });

  for (const board of boards) {
    writeFileSync(path.join(outDir, board.file), htmlFor(board), 'utf8');
  }

  const jsPath = path.join(outDir, 'folder-candidate.js');
  const cssPath = path.join(outDir, 'folder-candidate.css');
  const jsBytes = readFileSync(jsPath).byteLength;
  const cssBytes = readFileSync(cssPath).byteLength;
  const outputs = Object.keys(result.metafile?.outputs || {});
  const ownedOutputs = outputs.filter((output) => !output.endsWith('folder-candidate.js') && !output.endsWith('folder-candidate.css'));

  console.log(JSON.stringify({
    ok: ownedOutputs.length === 0,
    outDir,
    boards: boards.map((board) => board.file),
    watch: FIXTURE_WATCH_ID,
    bytes: { js: jsBytes, css: cssBytes },
    outputs,
    extraOutputs: ownedOutputs
  }, null, 2));

  if (ownedOutputs.length > 0) {
    throw new Error(`fixture build wrote files outside folder-candidate.js/css: ${ownedOutputs.join(', ')}`);
  }
}

main().catch((error) => {
  console.error(error?.errors
    ? esbuild.formatMessagesSync(error.errors, { kind: 'error', color: false }).join('\n')
    : error);
  process.exit(1);
});
