/**
 * Journey 3 daily-work contract tests.
 *
 *   node scripts/test-journey-3.mjs --api-only
 *   node scripts/test-journey-3.mjs
 *
 * --api-only bundles the production API helpers (sources, folders, workspace)
 * against a recording request mock and checks the wire shapes they send and
 * normalize; it skips PHP. Without that flag the host runner also executes
 * tests/journey-3-contracts.php with WP-CLI in the devcontainer WordPress
 * service (inside that container the command runs directly). A missing file,
 * a non-zero status, a FAIL marker, or a missing/non-zero PASS N FAIL N
 * counter fails the run.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const containerPluginRoot = '/var/www/html/wp-content/plugins/brasth-document-sync-for-google-docs';
const phpSuite = path.join('tests', 'journey-3-contracts.php');
const apiOnly = process.argv.includes('--api-only');

const projectRequire = createRequire(import.meta.url);
const viteRequire = createRequire(projectRequire.resolve('vite/package.json'));
const esbuild = viteRequire(viteRequire.resolve('esbuild'));

const clientMock = `
export const calls = [];
export let nextResponse = {};
export function respondWith(value) {
  nextResponse = value;
}
export function request(pathValue, options = {}) {
  calls.push({ path: pathValue, options });
  return Promise.resolve(nextResponse);
}
`;

const entrySource = `
export * as client from './client-mock';
export * as folders from '${path.join(root, 'resources/js/admin/api/folder-watch-api.ts').replace(/\\/g, '/')}';
export * as sources from '${path.join(root, 'resources/js/admin/api/sources-api.ts').replace(/\\/g, '/')}';
export * as workspace from '${path.join(root, 'resources/js/admin/api/workspace-api.ts').replace(/\\/g, '/')}';
export * as types from '${path.join(root, 'resources/js/admin/api/types.ts').replace(/\\/g, '/')}';
`;

const plugin = {
  name: 'journey-3-api-mocks',
  setup(build) {
    build.onResolve({ filter: /^virtual:journey-3-entry$/ }, () => ({ path: 'entry', namespace: 'journey-3' }));
    build.onResolve({ filter: /^\.\/client-mock$/ }, () => ({ path: 'client-mock', namespace: 'journey-3' }));
    build.onResolve({ filter: /^\.\/client$/ }, (args) =>
      args.importer.includes(`${path.sep}api${path.sep}`) ? { path: 'client-mock', namespace: 'journey-3' } : null
    );
    build.onLoad({ filter: /.*/, namespace: 'journey-3' }, (args) => ({
      contents: args.path === 'entry' ? entrySource : clientMock,
      loader: 'js',
      resolveDir: root
    }));
  }
};

async function runApiChecks(workDir) {
  const outfile = path.join(workDir, 'journey-3-api.mjs');

  await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['virtual:journey-3-entry'],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
    plugins: [plugin]
  });

  const api = await import(pathToFileURL(outfile).href);
  const { calls, respondWith } = api.client;
  let passed = 0;
  const check = async (label, fn) => {
    calls.length = 0;
    await fn();
    passed += 1;
    console.log(`ok - ${label}`);
  };

  await check('listSources sends scope only when set', async () => {
    await api.sources.listSources({ scope: 'mine', postType: 'post' });
    await api.sources.listSources({});
    assert.match(calls[0].path, /^sources\?/);
    assert.match(calls[0].path, /scope=mine/);
    assert.match(calls[0].path, /post_type=post/);
    assert.doesNotMatch(calls[1].path, /scope=/);
  });

  await check('listContentInScope keeps kind and adds scope', async () => {
    await api.sources.listContentInScope('accessible', { kind: 'google', perPage: 20 });
    const url = new URL(calls[0].path, 'https://example.test/');
    assert.equal(url.pathname, '/content');
    assert.equal(url.searchParams.get('scope'), 'accessible');
    assert.equal(url.searchParams.get('kind'), 'google');
    assert.equal(url.searchParams.get('perPage'), '20');
  });

  await check('getFolderInventory builds a bounded GET', async () => {
    await api.folders.getFolderInventory('abc-123', { parent: 'f1', cursor: 'o50', limit: 50, status: 'Error' });
    const url = new URL(calls[0].path, 'https://example.test/');
    assert.equal(url.pathname, '/folders/abc-123/inventory');
    assert.deepEqual(Object.fromEntries(url.searchParams), { parent: 'f1', cursor: 'o50', limit: '50', status: 'Error' });
    assert.equal(calls[0].options.method, undefined);
  });

  await check('runFolderItemsAction posts only explicit selectedIds', async () => {
    for (const action of ['retry', 'sync', 'exclude']) {
      await api.folders.runFolderItemsAction('abc-123', action, ['d1', 'd2']);
    }
    assert.deepEqual(calls.map((call) => call.path), ['folders/abc-123/items/retry', 'folders/abc-123/items/sync', 'folders/abc-123/items/exclude']);
    calls.forEach((call) => {
      assert.equal(call.options.method, 'POST');
      assert.deepEqual(call.options.data, { selectedIds: ['d1', 'd2'] });
    });
  });

  await check('stopFolderWatch sends members on DELETE; legacy delete unchanged', async () => {
    await api.folders.stopFolderWatch('abc-123', 'detach');
    await api.folders.deleteFolderWatch('abc-123');
    assert.equal(calls[0].path, 'folders/abc-123?members=detach');
    assert.equal(calls[0].options.method, 'DELETE');
    assert.equal(calls[1].path, 'folders/abc-123');
  });

  await check('workspace normalizer keeps healthy and fills additive counts', async () => {
    respondWith({ sourceSummary: { total: 4, healthy: 2, synced: 1, byStatus: { Synced: 1, Error: 2, bogus: 9 }, mine: 3, others: 1, capped: true } });
    const workspace = await api.workspace.getWorkspace();
    assert.equal(workspace.sourceSummary.healthy, 2);
    assert.equal(workspace.sourceSummary.synced, 1);
    assert.deepEqual(Object.keys(workspace.sourceSummary.byStatus), ['Synced', 'Syncing', 'Changed', 'Error', 'Linked', 'Paused', 'Excluded']);
    assert.equal(workspace.sourceSummary.byStatus.Error, 2);
    assert.equal(workspace.sourceSummary.capped, true);
    assert.deepEqual(workspace.folderWatches.watches, { total: 0, importing: 0, watching: 0, paused: 0, error: 0 });
    assert.deepEqual(workspace.folderWatches.documents, { imported: 0, pending: 0, failed: 0, excluded: 0 });
  });

  await check('older workspace payload still normalizes', async () => {
    respondWith({ sourceSummary: { total: 1, attention: 1, syncing: 0, healthy: 0, activated: true, truncated: false } });
    const workspace = await api.workspace.getWorkspace();
    assert.equal(workspace.sourceSummary.synced, 0);
    assert.equal(workspace.sourceSummary.capped, false);
    assert.equal(api.types.isSourceDisplayStatus('Paused'), true);
    assert.equal(api.types.isSourceDisplayStatus('healthy'), false);
  });

  console.log(`API helpers: PASS ${passed} FAIL 0`);
}

function phpFailure(output, status) {
  const failMarkers = output.match(/^(?:FAIL|FAILED)\b/gm)?.length ?? 0;
  const counter = output.match(/\bPASS\s+(\d+)\s+FAIL\s+(\d+)\b/);
  const failCount = counter ? Number(counter[2]) : 0;

  return status !== 0 || failMarkers > 0 || failCount > 0 || !counter;
}

function runningInsideWordPressContainer() {
  if (root === containerPluginRoot) {
    return true;
  }

  return existsSync('/.dockerenv') && existsSync('/usr/local/bin/wp') && Boolean(process.env.WORDPRESS_DB_HOST);
}

function runPhpSuite() {
  if (!existsSync(path.join(root, phpSuite))) {
    console.error(`PHP ${phpSuite}: failed (missing file)`);
    return false;
  }

  const insideContainer = runningInsideWordPressContainer();
  let command = 'wp';
  let args = ['--allow-root', 'eval-file', path.join(root, phpSuite)];

  if (!insideContainer) {
    const composeFile = path.join(root, '.devcontainer', 'docker-compose.yml');
    const plugin = spawnSync('docker', ['compose', 'version'], { encoding: 'utf8' });
    const wpArgs = ['exec', '-T', 'wordpress', 'wp', '--allow-root', 'eval-file', `${containerPluginRoot}/${phpSuite.replace(/\\/g, '/')}`];

    command = (plugin.status ?? 1) === 0 ? 'docker' : 'docker-compose';
    args = command === 'docker' ? ['compose', '-f', composeFile, ...wpArgs] : ['-f', composeFile, ...wpArgs];
  }

  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8' });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;

  process.stdout.write(output);

  const failed = result.error != null || phpFailure(output, result.status ?? 1);
  console.error(`PHP ${phpSuite}: ${failed ? 'failed' : 'passed'} (exit ${result.status ?? 1})`);

  return !failed;
}

const workDir = mkdtempSync(path.join(tmpdir(), 'journey-3-api-'));
let exitCode = 0;

try {
  try {
    await runApiChecks(workDir);
  } catch (error) {
    const errors = error?.errors ?? [];
    console.error(errors.length > 0 ? esbuild.formatMessagesSync(errors, { kind: 'error', color: false }).join('\n') : error);
    exitCode = 1;
  }

  if (apiOnly) {
    console.error(`PHP ${phpSuite}: skipped (--api-only)`);
  } else if (!runPhpSuite()) {
    exitCode = 1;
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

if (exitCode !== 0) {
  process.exit(exitCode);
}
