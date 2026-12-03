/**
 * Journey 3 Sources UI tests against production components.
 *
 *   node scripts/test-journey-3-ui.mjs --sources-only
 *   node scripts/test-journey-3-ui.mjs
 *
 * --sources-only builds and runs tests/journey-3-ui.test.ts only.
 * Default requires both tests/journey-3-ui.test.ts and
 * tests/journey-3-inventory.test.ts; a missing required entry fails clearly.
 * No fixture generation. Bundles with esbuild into a temp dir, runs node:test,
 * propagates real failures, and always cleans the temp dir.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcesEntry = path.join(root, 'tests', 'journey-3-ui.test.ts');
const inventoryEntry = path.join(root, 'tests', 'journey-3-inventory.test.ts');
const sourcesOnly = process.argv.includes('--sources-only');

const projectRequire = createRequire(import.meta.url);
const viteRequire = createRequire(projectRequire.resolve('vite/package.json'));
const esbuild = viteRequire(viteRequire.resolve('esbuild'));
const reactExternals = new Set([
  'react',
  'react-test-renderer',
  'react/jsx-runtime',
  'react/jsx-dev-runtime'
]);

const setupSource = `
const queue = new Map();
let nextTimerId = 1;

function installWindow() {
  const listeners = new Map();
  const add = (target, type, fn, options) => {
    const key = target;
    if (!listeners.has(key)) listeners.set(key, new Map());
    const byType = listeners.get(key);
    if (!byType.has(type)) byType.set(type, new Set());
    byType.get(type).add(fn);
    fn.__once = Boolean(options && options.once);
  };
  const remove = (target, type, fn) => {
    listeners.get(target)?.get(type)?.delete(fn);
  };
  const documentStub = {
    body: { appendChild() {}, removeChild() {} },
    activeElement: null,
    createElement() {
      return {
        style: {},
        dataset: {},
        async: false,
        src: '',
        addEventListener() {},
        removeEventListener() {},
        remove() {},
        appendChild() {},
        setAttribute() {},
        getBoundingClientRect() {
          return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        }
      };
    },
    addEventListener(type, fn, options) {
      add(documentStub, type, fn, options);
    },
    removeEventListener(type, fn) {
      remove(documentStub, type, fn);
    },
    __dispatch(type, event) {
      const set = listeners.get(documentStub)?.get(type);
      if (!set) return;
      for (const fn of Array.from(set)) {
        fn(event);
        if (fn.__once) set.delete(fn);
      }
    }
  };
  const windowStub = {
    innerWidth: 1280,
    innerHeight: 800,
    location: {
      href: 'http://localhost/wp-admin/admin.php?page=brasth-document-sync-for-google-docs-sources'
    },
    setTimeout(fn) {
      const id = nextTimerId;
      nextTimerId += 1;
      queue.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      queue.delete(id);
    },
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    addEventListener(type, fn, options) {
      add(windowStub, type, fn, options);
    },
    removeEventListener(type, fn) {
      remove(windowStub, type, fn);
    },
    getComputedStyle() {
      return { overflow: 'visible', overflowX: 'visible', overflowY: 'visible' };
    },
    __flushJourneyTimers() {
      const fns = Array.from(queue.values());
      queue.clear();
      fns.forEach((fn) => fn());
    },
    __resetJourneyTimers() {
      queue.clear();
    }
  };
  globalThis.window = windowStub;
  globalThis.document = documentStub;
  globalThis.__journey3Announcements = [];
  globalThis.HTMLElement = globalThis.HTMLElement || class HTMLElement {};
}

installWindow();
`;

const elementSource = `
export {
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
} from 'react';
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
export function speak(message) {
  if (!globalThis.__journey3Announcements) {
    globalThis.__journey3Announcements = [];
  }
  globalThis.__journey3Announcements.push(String(message));
}
export function setup() {}
`;

const apiFetchSource = `
export default function apiFetch(options) {
  const handler = globalThis.__journey3ApiFetch;
  if (typeof handler !== 'function') {
    return Promise.reject(new Error('journey3 apiFetch handler is not installed'));
  }
  return Promise.resolve(handler(options));
}
`;

const adminShellSource = `
export const dailyTabUrls = {
  sources: 'admin.php?page=brasth-document-sync-for-google-docs-sources',
  folders: 'admin.php?page=brasth-document-sync-for-google-docs-folders',
  activity: 'admin.php?page=brasth-document-sync-for-google-docs-logs',
  settings: 'admin.php?page=brasth-document-sync-for-google-docs',
  account: 'admin.php?page=brasth-document-sync-for-google-docs-sources&view=account'
};
`;

const formatEditedSource = `
export function formatEditedDate(iso) {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString();
}
`;

const virtualFiles = {
  'virtual:journey-setup': setupSource,
  'virtual:wordpress-element': elementSource,
  'virtual:wordpress-i18n': i18nSource,
  'virtual:wordpress-a11y': a11ySource,
  'virtual:wordpress-api-fetch': apiFetchSource,
  'virtual:admin-shell': adminShellSource,
  'virtual:format-edited-date': formatEditedSource
};

const packages = {
  '@wordpress/element': 'virtual:wordpress-element',
  '@wordpress/i18n': 'virtual:wordpress-i18n',
  '@wordpress/a11y': 'virtual:wordpress-a11y',
  '@wordpress/api-fetch': 'virtual:wordpress-api-fetch'
};

const plugin = {
  name: 'journey-3-ui-mocks',
  setup(build) {
    build.onResolve({ filter: /.*/ }, (args) => {
      if (reactExternals.has(args.path)) {
        return { path: projectRequire.resolve(args.path), external: true };
      }

      if (packages[args.path]) {
        return { path: packages[args.path], namespace: 'journey-mock' };
      }

      if (args.path === 'virtual:journey-setup') {
        return { path: args.path, namespace: 'journey-mock' };
      }

      if (
        args.path.includes('shared/ui/admin-shell') ||
        (args.path === '../shared/ui/admin-shell' || args.path === '../../shared/ui/admin-shell')
      ) {
        return { path: 'virtual:admin-shell', namespace: 'journey-mock' };
      }

      if (
        args.path.includes('add-content/use-add-content') ||
        args.path === '../add-content/use-add-content'
      ) {
        return { path: 'virtual:format-edited-date', namespace: 'journey-mock' };
      }

      return null;
    });

    build.onLoad({ filter: /.*/, namespace: 'journey-mock' }, (args) => {
      const contents = virtualFiles[args.path];

      if (!contents) {
        return { errors: [{ text: `Missing test mock ${args.path}` }] };
      }

      return { contents, loader: 'js', resolveDir: root };
    });

    build.onLoad({ filter: /journey-3-(?:ui|inventory)\.test\.ts$/ }, async (args) => {
      const source = await readFile(args.path, 'utf8');
      return {
        contents: `import 'virtual:journey-setup';\n${source}`,
        loader: 'ts',
        resolveDir: path.dirname(args.path)
      };
    });
  }
};

function requiredEntries() {
  if (sourcesOnly) {
    return [{ label: 'tests/journey-3-ui.test.ts', path: sourcesEntry }];
  }

  return [
    { label: 'tests/journey-3-ui.test.ts', path: sourcesEntry },
    { label: 'tests/journey-3-inventory.test.ts', path: inventoryEntry }
  ];
}

const workDir = mkdtempSync(path.join(tmpdir(), 'journey-3-ui-'));
let exitCode = 0;

try {
  const entries = requiredEntries();
  const outfiles = [];

  for (const entry of entries) {
    if (!existsSync(entry.path)) {
      console.error(`Journey 3 UI: failed (missing required entry ${entry.label})`);
      exitCode = 1;
      break;
    }
  }

  if (exitCode === 0) {
    for (const entry of entries) {
      const outfile = path.join(workDir, `${path.basename(entry.path, '.ts')}.mjs`);

      try {
        await esbuild.build({
          absWorkingDir: root,
          entryPoints: [entry.path],
          outfile,
          bundle: true,
          platform: 'node',
          format: 'esm',
          jsx: 'transform',
          jsxFactory: 'createElement',
          jsxFragment: 'Fragment',
          sourcemap: 'inline',
          plugins: [plugin],
          logLevel: 'silent'
        });
        outfiles.push(outfile);
      } catch (error) {
        const errors = error?.errors ?? [];
        console.error(
          errors.length > 0
            ? esbuild.formatMessagesSync(errors, { kind: 'error', color: false }).join('\n')
            : error
        );
        exitCode = 1;
        break;
      }
    }
  }

  if (exitCode === 0) {
    const ui = spawnSync(process.execPath, ['--enable-source-maps', '--test', ...outfiles], {
      cwd: root,
      stdio: 'inherit'
    });

    if ((ui.status ?? 1) !== 0) {
      exitCode = 1;
    }
  }

  if (sourcesOnly) {
    console.error('Journey 3 inventory entry: skipped (--sources-only)');
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

if (exitCode !== 0) {
  process.exit(exitCode);
}
