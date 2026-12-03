/**
 * Journey 3 Sources visual fixtures: bundle real SourcesApp + production CSS.
 *
 *   node scripts/build-journey-3-source-fixtures.mjs
 *
 * Writes plans/.../reports/visual-fixtures/{six boards}.html plus
 * source-candidate.js / source-candidate.css. Test-only adapters; no live WP/Google.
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

/** Frozen scene clock (ms). Relative strings use diffs from this instant. */
const NOW_MS = Date.parse('2026-10-11T08:30:00.000Z');

const boards = [
  {
    slug: 'main',
    title: 'Journey 3 fixture · main',
    width: 1280,
    height: 916,
    phone: false,
    canManage: true,
    roleLabel: 'Administrator'
  },
  {
    slug: 'sources-empty',
    title: 'Journey 3 fixture · sources-empty',
    width: 1280,
    height: 900,
    phone: false,
    canManage: true,
    roleLabel: 'Administrator'
  },
  {
    slug: 'sources-loading',
    title: 'Journey 3 fixture · sources-loading',
    width: 1280,
    height: 900,
    phone: false,
    canManage: true,
    roleLabel: 'Administrator'
  },
  {
    slug: 'sources-disconnected',
    title: 'Journey 3 fixture · sources-disconnected',
    width: 1280,
    height: 900,
    phone: false,
    canManage: true,
    roleLabel: 'Administrator'
  },
  {
    slug: 'sources-editor',
    title: 'Journey 3 fixture · sources-editor',
    width: 1280,
    height: 900,
    phone: false,
    canManage: false,
    roleLabel: 'Editor'
  },
  {
    slug: 'sources-syncing',
    title: 'Journey 3 fixture · sources-syncing',
    width: 1280,
    height: 900,
    phone: false,
    canManage: true,
    roleLabel: 'Administrator'
  },
  {
    slug: 'phone-sources',
    title: 'Journey 3 fixture · phone-sources',
    width: 390,
    height: 844,
    phone: true,
    canManage: true,
    roleLabel: 'Administrator'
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

const browserEntrySource = `
import { createElement, Fragment, createRoot } from '@wordpress/element';
import { SourcesApp } from ${JSON.stringify(path.join(root, 'resources/js/admin/app/sources-app.tsx'))};
import ${JSON.stringify(path.join(root, 'resources/css/sources-entry.css'))};

const NOW_MS = ${NOW_MS};
const REST_NS = ${JSON.stringify(REST_NS)};
const PLUGIN_URL = ${JSON.stringify(PLUGIN_URL)};
const FIXTURE_VERSION = ${JSON.stringify(FIXTURE_VERSION)};
const WATCH_ID = 'fw-client-folder-a';

const hoursAgoIso = (hours) => new Date(NOW_MS - hours * 3600 * 1000).toISOString();
const daysAgoLocalStamp = (days, hour, minute) => {
  const d = new Date(NOW_MS);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const baseSource = (overrides = {}) => ({
  postId: 11,
  postType: 'post',
  postStatus: 'draft',
  postTitle: 'Untitled',
  editUrl: '#',
  googleFileId: 'gdoc-11',
  googleDocUrl: '#',
  googleTitle: 'Untitled Doc',
  googleModifiedTime: hoursAgoIso(20),
  googleVersion: '1',
  lastHash: 'fixture-hash',
  lastSyncedAt: '',
  syncOwnerUserId: 1,
  exportFormat: 'html_zip',
  syncStatus: 'synced',
  syncError: '',
  syncProgress: 0,
  syncStep: '',
  syncMessage: '',
  syncStartedAt: '',
  syncUpdatedAt: '',
  syncErrorCode: '',
  folderWatchId: null,
  displayStatus: 'Synced',
  reasonCode: null,
  ownerId: 1,
  readOnly: false,
  ...overrides
});

const mainSources = () => [
  baseSource({
    postId: 101,
    postType: 'page',
    postStatus: 'publish',
    postTitle: 'Pricing page',
    editUrl: '#',
    googleFileId: 'gdoc-pricing',
    googleDocUrl: '#',
    googleTitle: 'Pricing sheet',
    lastSyncedAt: hoursAgoIso(16),
    syncStatus: 'error',
    syncError: 'fixture',
    syncErrorCode: 'docsync_wp_drive_download_blocked',
    displayStatus: 'Error',
    reasonCode: 'permission_denied'
  }),
  baseSource({
    postId: 102,
    postType: 'post',
    postStatus: 'draft',
    postTitle: 'Onboarding guide',
    editUrl: '#',
    googleFileId: 'gdoc-onboarding',
    googleDocUrl: '#',
    googleTitle: 'Onboarding guide',
    lastSyncedAt: hoursAgoIso(40),
    syncStatus: 'syncing',
    syncProgress: 42,
    syncStep: 'export',
    syncMessage: 'Exporting',
    syncStartedAt: hoursAgoIso(1),
    syncUpdatedAt: hoursAgoIso(0.1),
    displayStatus: 'Syncing',
    folderWatchId: WATCH_ID
  }),
  baseSource({
    postId: 103,
    postType: 'post',
    postStatus: 'publish',
    postTitle: 'Spring product update',
    editUrl: '#',
    googleFileId: 'gdoc-spring',
    googleDocUrl: '#',
    googleTitle: 'Spring product update',
    lastSyncedAt: hoursAgoIso(2),
    syncStatus: 'synced',
    displayStatus: 'Synced'
  }),
  baseSource({
    postId: 104,
    postType: 'page',
    postStatus: 'publish',
    postTitle: 'Help center: Billing',
    editUrl: '#',
    googleFileId: 'gdoc-billing',
    googleDocUrl: '#',
    googleTitle: 'Billing FAQ',
    lastSyncedAt: hoursAgoIso(30),
    syncStatus: 'synced',
    displayStatus: 'Synced'
  }),
  baseSource({
    postId: 105,
    postType: 'page',
    postStatus: 'draft',
    postTitle: 'About us',
    editUrl: '#',
    googleFileId: 'gdoc-about',
    googleDocUrl: '#',
    googleTitle: 'About us',
    lastSyncedAt: '',
    syncStatus: 'linked',
    displayStatus: 'Linked'
  })
];

const editorMine = () => [
  baseSource({
    postId: 201,
    postType: 'post',
    postStatus: 'draft',
    postTitle: 'Case study: Q3',
    googleFileId: 'gdoc-case',
    googleTitle: 'Case study: Q3',
    lastSyncedAt: hoursAgoIso(200),
    syncStatus: 'synced',
    displayStatus: 'Changed',
    syncOwnerUserId: 1,
    ownerId: 1
  }),
  baseSource({
    postId: 202,
    postType: 'post',
    postStatus: 'publish',
    postTitle: 'Team retreat recap',
    googleFileId: 'gdoc-retreat',
    googleTitle: 'Team retreat recap',
    lastSyncedAt: hoursAgoIso(2),
    syncStatus: 'synced',
    displayStatus: 'Synced',
    syncOwnerUserId: 1,
    ownerId: 1
  }),
  baseSource({
    postId: 203,
    postType: 'post',
    postStatus: 'publish',
    postTitle: 'Brand voice notes',
    googleFileId: 'gdoc-brand',
    googleTitle: 'Brand voice notes',
    lastSyncedAt: hoursAgoIso(30),
    syncStatus: 'synced',
    displayStatus: 'Synced',
    syncOwnerUserId: 1,
    ownerId: 1
  })
];

const editorAccessible = () => [
  baseSource({
    postId: 101,
    postType: 'page',
    postStatus: 'publish',
    postTitle: 'Pricing page',
    googleFileId: 'gdoc-pricing',
    googleTitle: 'Pricing sheet',
    lastSyncedAt: hoursAgoIso(16),
    syncStatus: 'error',
    syncError: 'fixture',
    displayStatus: 'Error',
    syncOwnerUserId: 7,
    syncOwnerDisplayName: '[Administrator]',
    ownerId: 7,
    readOnly: true
  }),
  baseSource({
    postId: 103,
    postType: 'post',
    postStatus: 'publish',
    postTitle: 'Spring product update',
    googleFileId: 'gdoc-spring',
    googleTitle: 'Spring product update',
    lastSyncedAt: hoursAgoIso(2),
    syncStatus: 'synced',
    displayStatus: 'Synced',
    syncOwnerUserId: 9,
    syncOwnerDisplayName: 'shawn',
    ownerId: 9,
    readOnly: true
  })
];

// Sources syncing board, before the fixture starts its two syncs.
const syncingSources = () => [
  baseSource({
    postId: 201,
    postType: 'page',
    postStatus: 'publish',
    postTitle: 'Product handbook',
    googleFileId: 'gdoc-handbook',
    googleTitle: 'Product handbook',
    lastSyncedAt: hoursAgoIso(26)
  }),
  baseSource({
    postId: 202,
    postTitle: 'Launch checklist',
    googleFileId: 'gdoc-launch',
    googleTitle: 'Launch checklist',
    syncStatus: 'syncing',
    syncStep: 'queued',
    syncMessage: 'Sync queued.',
    displayStatus: 'Syncing'
  }),
  baseSource({
    postId: 203,
    postType: 'page',
    postStatus: 'publish',
    postTitle: 'Help center: Billing',
    googleFileId: 'gdoc-billing',
    googleTitle: 'Billing FAQ',
    lastSyncedAt: hoursAgoIso(2),
    remoteModifiedTime: hoursAgoIso(1 / 3),
    displayStatus: 'Changed'
  }),
  baseSource({
    postId: 204,
    postStatus: 'publish',
    postTitle: 'Spring product update',
    googleFileId: 'gdoc-spring-update',
    googleTitle: 'Spring product update',
    lastSyncedAt: hoursAgoIso(3)
  })
];

const emptyCounts = () => ({
  Synced: 0, Syncing: 0, Changed: 0, Error: 0, Linked: 0, Paused: 0, Excluded: 0
});

const summaryFor = (kind, sources) => {
  const byStatus = emptyCounts();
  sources.forEach((source) => {
    const key = source.displayStatus && byStatus[source.displayStatus] !== undefined
      ? source.displayStatus
      : 'Linked';
    byStatus[key] += 1;
  });
  const total = sources.length;
  const synced = byStatus.Synced;
  const syncing = byStatus.Syncing;
  const attention = byStatus.Error;
  const healthy = synced;
  const mine = sources.filter((source) => source.syncOwnerUserId === 1).length;
  const others = total - mine;

  if (kind === 'syncing') {
    // The board's counts cover Docs beyond the four rows it draws.
    return {
      total: 6, attention: 0, syncing: 2, healthy: 3, activated: true, truncated: false,
      synced: 3, byStatus: { ...emptyCounts(), Synced: 3, Syncing: 2, Changed: 1 }, mine: 6, others: 0, capped: false
    };
  }

  if (kind === 'empty') {
    return {
      total: 0, attention: 0, syncing: 0, healthy: 0, activated: false, truncated: false,
      synced: 0, byStatus: emptyCounts(), mine: 0, others: 0, capped: false
    };
  }

  if (kind === 'disconnected') {
    const paused = { ...emptyCounts(), Paused: mine, Syncing: 0 };
    return {
      total, attention: 0, syncing: 0, healthy: 0, activated: true, truncated: false,
      synced: 0, byStatus: paused, mine, others, capped: false, mineLastSyncedAt: '2026-10-10 02:00:00'
    };
  }

  if (kind === 'editor') {
    return {
      total: editorMine().length + editorAccessible().length,
      attention: 0,
      syncing: 0,
      healthy: editorMine().filter((s) => s.displayStatus === 'Synced').length,
      activated: true,
      truncated: false,
      synced: editorMine().filter((s) => s.displayStatus === 'Synced').length,
      byStatus: {
        ...emptyCounts(),
        Synced: editorMine().filter((s) => s.displayStatus === 'Synced').length,
        Linked: editorMine().filter((s) => s.displayStatus === 'Linked').length
      },
      mine: editorMine().length,
      others: 12,
      capped: false
    };
  }

  return {
    total, attention, syncing, healthy, activated: true, truncated: false,
    synced, byStatus, mine, others, capped: false
  };
};

const workspaceFor = (board, sources) => {
  const kind = board === 'sources-empty' ? 'empty'
    : board === 'sources-disconnected' ? 'disconnected'
      : board === 'sources-editor' ? 'editor'
        : board === 'sources-syncing' ? 'syncing'
          : 'main';
  const canManage = board !== 'sources-editor';

  return {
    canManageSettings: canManage,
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
    sourceSummary: summaryFor(kind, sources),
    folderWatches: {
      importing: 0,
      watching: board === 'sources-empty' ? 0 : 1,
      attention: 0,
      imported: board === 'sources-empty' ? 0 : 1,
      truncated: false,
      watches: { total: board === 'sources-empty' ? 0 : 1, importing: 0, watching: board === 'sources-empty' ? 0 : 1, paused: 0, error: 0 },
      documents: { imported: board === 'sources-empty' ? 0 : 1, pending: 0, failed: 0, excluded: 0 }
    },
    cronHealth: {
      wpCronDisabled: false,
      lastRunAt: board === 'sources-empty' || board === 'sources-loading' ? '' : '2026-10-11 08:02:00',
      nextRunAt: board === 'sources-empty' || board === 'sources-loading' ? '' : '2026-10-11T09:00:00+00:00',
      stalled: false
    }
  };
};

const accountFor = (board) => {
  if (board === 'sources-disconnected') {
    return {
      connected: true,
      googleAccountEmail: 'shawn@brasth.com',
      hasRequiredScope: true,
      connectionState: 'reconnect_required',
      signedOutAt: '2026-10-10 03:12:00',
      connectedAt: '2026-09-01T12:00:00.000Z',
      expiresAt: Math.floor(NOW_MS / 1000) - 3600
    };
  }

  if (board === 'sources-editor') {
    return {
      connected: true,
      googleAccountEmail: '[editor@contoso.com]',
      hasRequiredScope: true,
      connectionState: 'connected',
      connectedAt: '2026-09-15T12:00:00.000Z',
      expiresAt: Math.floor(NOW_MS / 1000) + 3600
    };
  }

  if (board === 'sources-empty') {
    return {
      connected: true,
      googleAccountEmail: 'shawn@brasth.com',
      hasRequiredScope: true,
      connectionState: 'connected',
      connectedAt: '2026-09-01T12:00:00.000Z',
      expiresAt: Math.floor(NOW_MS / 1000) + 3600
    };
  }

  return {
    connected: true,
    googleAccountEmail: 'shawn@brasth.com',
    hasRequiredScope: true,
    connectionState: 'connected',
    connectedAt: '2026-09-01T12:00:00.000Z',
    expiresAt: Math.floor(NOW_MS / 1000) + 3600
  };
};

const folderWatchesFor = (board) => {
  if (board === 'sources-empty' || board === 'sources-editor' || board === 'sources-syncing') {
    return { folders: [] };
  }

  return {
    folders: [{
      id: WATCH_ID,
      ownerUserId: 1,
      folderId: 'drive-folder-a',
      driveId: '',
      folderName: 'Client folder A',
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
      importedCount: 1,
      totalCount: 1,
      overflow: false,
      failed: [],
      excludedFileIds: [],
      lastScanAt: hoursAgoIso(3),
      nextScanAt: hoursAgoIso(-1),
      ownerDisplayName: 'Administrator',
      lastError: '',
      createdAt: hoursAgoIso(240)
    }]
  };
};

const toContentItem = (source, readOnly = false) => ({
  postId: source.postId,
  title: source.postTitle,
  postType: source.postType,
  postStatus: source.postStatus,
  editUrl: source.editUrl || '#',
  viewUrl: null,
  modifiedAt: source.lastSyncedAt || source.googleModifiedTime || hoursAgoIso(1),
  ownerId: source.ownerId ?? source.syncOwnerUserId,
  readOnly: readOnly || Boolean(source.readOnly),
  provenance: {
    kind: 'google',
    googleFileId: source.googleFileId,
    googleDocUrl: source.googleDocUrl || '#',
    source: { ...source, readOnly: readOnly || Boolean(source.readOnly) },
    importedFrom: null
  }
});

const sourcesForBoard = (board) => {
  if (board === 'sources-empty' || board === 'sources-loading') {
    return [];
  }
  if (board === 'sources-editor') {
    return editorMine();
  }
  if (board === 'sources-syncing') {
    return syncingSources();
  }
  if (board === 'sources-disconnected') {
    return mainSources().map((source) => ({
      ...source,
      folderWatchId: null,
      lastSyncedAt: source.postId === 102 ? hoursAgoIso(72) : source.lastSyncedAt,
      displayStatus: source.syncOwnerUserId === 1 ? 'Paused' : source.displayStatus,
      syncStatus: source.syncOwnerUserId === 1 && source.syncStatus !== 'syncing' ? 'synced' : source.syncStatus,
      syncProgress: 0
    }));
  }
  return mainSources();
};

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
    search = String(raw).includes('?') ? \`?\${String(raw).split('?')[1]}\` : '';
  }
  const marker = \`/wp-json/\${REST_NS}/\`;
  let route = pathname;
  const at = pathname.indexOf(marker);
  if (at >= 0) {
    route = pathname.slice(at + marker.length);
  } else if (pathname.startsWith(\`/\${REST_NS}/\`)) {
    route = pathname.slice(REST_NS.length + 2);
  } else if (pathname.startsWith('/')) {
    route = pathname.replace(/^\\//, '');
  }
  route = route.replace(/^\\//, '').replace(/\\/$/, '');
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return { method, route, params, raw: String(raw) };
};

const installDateFreeze = () => {
  const RealDate = Date;
  function FrozenDate(...args) {
    if (args.length === 0) {
      return new RealDate(NOW_MS);
    }
    return new RealDate(...args);
  }
  FrozenDate.prototype = RealDate.prototype;
  FrozenDate.now = () => NOW_MS;
  FrozenDate.parse = RealDate.parse.bind(RealDate);
  FrozenDate.UTC = RealDate.UTC.bind(RealDate);
  globalThis.Date = FrozenDate;
};

const installNetworkGuards = () => {
  const blocked = (label) => Promise.reject(new Error(\`journey3 fixture blocked \${label}\`));

  globalThis.fetch = (input, init = {}) => {
    const url = String(typeof input === 'string' ? input : input && input.url ? input.url : input);
    const method = String(init.method || 'GET').toUpperCase();
    return blocked(\`fetch \${method} \${url}\`);
  };

  const XHR = globalThis.XMLHttpRequest;
  if (XHR) {
    globalThis.XMLHttpRequest = function FixtureXHR() {
      const xhr = new XHR();
      xhr.open = function (method, url) {
        const m = String(method || 'GET').toUpperCase();
        throw new Error(\`journey3 fixture blocked XHR \${m} \${String(url)}\`);
      };
      return xhr;
    };
  }
};

const installAdminConfig = () => {
  globalThis.DocSyncWPAdmin = {
    restUrl: \`/wp-json/\${REST_NS}/\`,
    nonce: 'fixture-test-nonce',
    pluginUrl: PLUGIN_URL,
    version: FIXTURE_VERSION,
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
};

const installApi = (board) => {
  const hang = board === 'sources-loading' ? new Promise(() => {}) : null;
  const sources = sourcesForBoard(board).map((source) => {
    if (board !== 'sources-disconnected') {
      return source;
    }
    return {
      ...source,
      displayStatus: 'Paused',
      syncProgress: 0
    };
  });
  const sourceById = new Map(sources.map((source) => [source.postId, source]));
  if (board === 'sources-editor') {
    editorAccessible().forEach((source) => sourceById.set(source.postId, source));
  }

  const patchSource = (postId, changes) => {
    const next = { ...sourceById.get(postId), ...changes };
    sourceById.set(postId, next);
    sources[sources.findIndex((source) => source.postId === postId)] = next;
    return { ...next };
  };

  globalThis.__journey3FixtureApiFetch = (options = {}) => {
    const { method, route, params } = parseEndpoint(options);

    const syncMatch = board === 'sources-syncing' && method === 'POST' ? /^sources\\/(\\d+)\\/sync$/.exec(route) : null;
    if (syncMatch) {
      // A large Doc starts importing in parts; any other Doc is queued and finishes at the next poll.
      const postId = Number(syncMatch[1]);
      const source = patchSource(postId, postId === 201
        ? { syncStatus: 'syncing', displayStatus: 'Syncing', syncStep: 'large_doc_partial_import', syncProgress: 38, syncMessage: 'Imported part of the large Doc.' }
        : { syncStatus: 'syncing', displayStatus: 'Syncing', syncStep: 'queued', syncProgress: 0, syncMessage: 'Sync queued.' });
      return Promise.resolve({ postId, status: 'queued', changed: false, queued: true, source });
    }

    if (method !== 'GET') {
      return Promise.reject(new Error('journey3 fixture: POST/DELETE blocked (test-only)'));
    }

    if (hang && (route === 'workspace' || route.startsWith('workspace?'))) {
      return hang;
    }

    if (route === 'workspace') {
      const summarySources = board === 'sources-disconnected' ? mainSources() : sourcesForBoard(board);
      return Promise.resolve(workspaceFor(board, summarySources));
    }

    if (route === 'oauth/google/account') {
      return Promise.resolve(accountFor(board));
    }

    if (route === 'folders') {
      return Promise.resolve(folderWatchesFor(board));
    }

    if (route === 'content') {
      const kind = params.get('kind') || 'all';
      const scope = params.get('scope') || '';
      const perPage = Number(params.get('perPage') || params.get('per_page') || 20);

      if (kind === 'oneTime') {
        return Promise.resolve({ items: [], page: 1, perPage, hasMore: false, truncated: false });
      }

      if (board === 'sources-empty' || board === 'sources-loading') {
        return Promise.resolve({ items: [], page: 1, perPage, hasMore: false, truncated: false });
      }

      if (board === 'sources-editor') {
        const list = scope === 'accessible' ? editorAccessible() : editorMine();
        const items = list.map((source) => toContentItem(source, scope === 'accessible' || source.readOnly));
        return Promise.resolve({ items, page: 1, perPage, hasMore: false, truncated: false });
      }

      const items = sources.map((source) => toContentItem(source));
      return Promise.resolve({ items, page: 1, perPage, hasMore: false, truncated: false });
    }

    if (route === 'sources' || route.startsWith('sources?')) {
      return Promise.resolve({ sources, page: 1, perPage: 100, hasMore: false, has_more: false });
    }

    const sourceMatch = /^sources\\/(\\d+)(?:\\/(sync|content))?$/.exec(route);
    if (sourceMatch) {
      const postId = Number(sourceMatch[1]);
      const source = sourceById.get(postId);
      if (!source) {
        return Promise.reject(new Error('journey3 fixture: unknown source'));
      }
      if (board === 'sources-syncing' && source.syncStep === 'queued' && postId !== 202) {
        return Promise.resolve(patchSource(postId, {
          syncStatus: 'synced', displayStatus: 'Synced', syncStep: 'synced', syncProgress: 100, syncMessage: '', lastSyncedAt: new Date(NOW_MS).toISOString()
        }));
      }
      return Promise.resolve({ ...source });
    }

    if (route === 'oauth/google/url') {
      return Promise.resolve({ authUrl: '#' });
    }

    return Promise.reject(new Error(\`journey3 fixture: unhandled GET \${route}\`));
  };
};

const board = document.documentElement.dataset.fixtureBoard
  || document.body.dataset.fixtureBoard
  || globalThis.__JOURNEY3_BOARD__
  || 'main';

installDateFreeze();
installNetworkGuards();
installAdminConfig();
installApi(board);

const rootElement = document.getElementById('docsync-wp-admin-root');
if (!rootElement) {
  throw new Error('journey3 fixture: missing #docsync-wp-admin-root');
}

createRoot(rootElement).render(createElement(Fragment, null, createElement(SourcesApp)));

if (board === 'main') {
  const openFirstRowMenu = () => {
    const trigger = document.querySelector('button[aria-label="More actions"]');
    if (trigger) {
      trigger.click();
      // The board shows a pointer-opened menu: no keyboard focus ring on the first item.
      setTimeout(() => document.activeElement && document.activeElement.blur(), 50);
      return;
    }
    setTimeout(openFirstRowMenu, 20);
  };
  openFirstRowMenu();
}

if (board === 'sources-syncing') {
  // Sync the last row to completion, start the large Doc, then hover its locked Sync button.
  const syncButtons = () => Array.from(document.querySelectorAll('button[aria-label="Sync now"]'));
  const when = (ready, then) => {
    const tick = () => (ready() ? then() : setTimeout(tick, 20));
    tick();
  };
  when(() => syncButtons().length === 4, () => {
    syncButtons()[3].click();
    when(() => document.querySelector('.dsd-toast--success') && !syncButtons()[0].disabled, () => {
      syncButtons()[0].click();
      when(() => document.querySelector('.dsd-toast--info'), () => {
        const lock = document.querySelector('.dsd-lock');
        lock.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        document.activeElement && document.activeElement.blur();
      });
    });
  });
}
`;

function fixturePlugin() {
  return {
    name: 'journey-3-source-fixtures',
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

        if (
          args.path.includes('/add-content/add-content-dialog')
          || args.path.includes('/link-existing-matches-dialog')
          || args.path.includes('LinkExistingMatchesDialog')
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
  const can = board.canManage ? '1' : '0';
  const chromeClass = board.phone ? 'j3-fixture-chrome j3-fixture-chrome--phone' : 'j3-fixture-chrome j3-fixture-chrome--desktop';
  const shellClass = board.phone ? 'j3-fixture-shell j3-fixture-shell--phone' : 'j3-fixture-shell j3-fixture-shell--desktop';
  const labelStyle = board.phone
    ? 'position:absolute;left:8px;top:8px;z-index:2;font:11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#9ca3af;pointer-events:none;'
    : 'position:absolute;left:8px;bottom:8px;z-index:2;font:11px/1.2 ui-sans-serif,system-ui,sans-serif;color:#9ca3af;pointer-events:none;';

  // Editor board starts on My Docs (default scope=mine). Parent may click Everyone's.
  const search = board.slug === 'sources-editor'
    ? `page=${PLUGIN_SLUG}-sources`
    : `page=${PLUGIN_SLUG}-sources`;

  return `<!DOCTYPE html>
<html lang="en" data-fixture-board="${board.slug}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${board.width}, height=${board.height}, initial-scale=1">
<title>${board.title}</title>
<link rel="stylesheet" href="./source-candidate.css">
<style>
/* Fixture chrome + capture-only rules. Not product UI. */
html, body { margin: 0; padding: 0; background: #f0f0f1; }
body { min-width: ${board.width}px; min-height: ${board.height}px; position: relative; }
.${shellClass.replace(/ /g, '.')} { display: flex; width: ${board.width}px; height: ${board.height}px; box-sizing: border-box; }
.j3-fixture-shell--desktop { flex-direction: row; }
.j3-fixture-shell--phone { flex-direction: column; }
.j3-fixture-chrome--desktop { flex: none; width: 160px; height: 100%; background: #f0f0f1; }
.j3-fixture-chrome--phone { flex: none; width: 100%; height: 46px; background: #f0f0f1; }
.j3-fixture-plugin { flex: 1 1 auto; min-width: 0; min-height: 0; position: relative; background: #f0f0f1; box-sizing: border-box; padding: ${board.phone ? '10px 12px 0 10px' : '10px 20px 0 22px'}; }
.j3-fixture-label { ${labelStyle} }
/* External WP core a11y utility (wp-admin). Production healthyNote uses screen-reader-text. */
.screen-reader-text { border: 0; clip: rect(1px, 1px, 1px, 1px); clip-path: inset(50%); height: 1px; margin: -1px; overflow: hidden; padding: 0; position: absolute; width: 1px; word-wrap: normal !important; }
/* Capture contract: disable animations in the fixture page only. */
*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent; }
</style>
</head>
<body data-fixture-board="${board.slug}">
  <div class="${shellClass}">
    <div class="${chromeClass}" aria-hidden="true"></div>
    <div class="j3-fixture-plugin">
      <div id="docsync-wp-admin-root" data-can-manage-settings="${can}" data-role-label="${board.roleLabel}"></div>
    </div>
  </div>
  <div class="j3-fixture-label">TEST FIXTURE</div>
  <script>
    window.__JOURNEY3_BOARD__ = ${JSON.stringify(board.slug)};
    if (window.history && window.history.replaceState) {
      var url = new URL(window.location.href);
      url.search = ${JSON.stringify(`?${search}`)};
      window.history.replaceState(window.history.state, '', url.toString());
    }
  </script>
  <script src="./source-candidate.js"></script>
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
      sourcefile: 'journey-3-source-fixture-entry.jsx',
      loader: 'jsx'
    },
    outfile: path.join(outDir, 'source-candidate.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: ['es2020'],
    jsx: 'transform',
    jsxFactory: 'createElement',
    jsxFragment: 'Fragment',
    loader: {
      '.js': 'jsx',
      '.jsx': 'jsx',
      '.ts': 'ts',
      '.tsx': 'tsx',
      '.css': 'css',
      '.png': 'file',
      '.svg': 'file',
      '.woff': 'file',
      '.woff2': 'file'
    },
    plugins: [fixturePlugin()],
    logLevel: 'silent',
    write: true,
    metafile: true
  });

  for (const board of boards) {
    writeFileSync(path.join(outDir, `${board.slug}.html`), htmlFor(board), 'utf8');
  }

  const jsPath = path.join(outDir, 'source-candidate.js');
  const cssPath = path.join(outDir, 'source-candidate.css');
  const jsBytes = readFileSync(jsPath).byteLength;
  const cssBytes = readFileSync(cssPath).byteLength;
  const outputs = Object.keys(result.metafile?.outputs || {});

  console.log(JSON.stringify({
    ok: true,
    outDir,
    boards: boards.map((board) => board.slug),
    bytes: { js: jsBytes, css: cssBytes },
    outputs
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.errors
    ? esbuild.formatMessagesSync(error.errors, { kind: 'error', color: false }).join('\\n')
    : error);
  process.exit(1);
});
