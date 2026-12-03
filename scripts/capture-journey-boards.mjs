/**
 * Capture design boards and product fixtures in one Chrome build, one run.
 *
 *   node scripts/capture-journey-boards.mjs [--only slug,slug]
 *
 * Both sides are served from a local static server and screenshotted by the
 * same headless Chrome with the same viewport, device scale factor, locale,
 * timezone and reduced-motion setting, so font rendering is identical.
 * Run on the host (needs Google Chrome). Output goes to the close-out plan's
 * reports/parity/{baseline,candidate} folders plus environment.json.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const journeyReports = path.join(root, 'plans/261011-0123-journey-3-daily-work-ui/reports');
const outRoot = path.join(root, 'plans/261203-2111-journey-3-close-out/reports/parity');

const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LOCALE = 'en-US';
const TIMEZONE = 'UTC';

export const boards = [
  { slug: 'main', file: 'Main.dc.html', width: 1280, height: 916 },
  { slug: 'folders', file: 'Folders.dc.html', width: 1280, height: 900 },
  { slug: 'folder-detail', file: 'Folder-Detail.dc.html', width: 1280, height: 900 },
  { slug: 'folder-settings', file: 'Folder-Settings.dc.html', width: 1280, height: 1100 },
  { slug: 'sources-empty', file: 'Sources-Empty.dc.html', width: 1280, height: 900 },
  { slug: 'sources-loading', file: 'Sources-Loading.dc.html', width: 1280, height: 900 },
  { slug: 'sources-disconnected', file: 'Sources-Disconnected.dc.html', width: 1280, height: 900 },
  { slug: 'sources-editor', file: 'Sources-Editor.dc.html', width: 1280, height: 900 },
  { slug: 'sources-syncing', file: 'Sources-Syncing.dc.html', width: 1280, height: 900 },
  { slug: 'phone-sources', file: 'Phone-Sources.dc.html', width: 390, height: 844 },
  { slug: 'phone-folder', file: 'Phone-Folder.dc.html', width: 390, height: 844 }
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2'
};

const PLUGIN_IMAGES_URL = '/wp-content/plugins/brasth-document-sync-for-google-docs/resources/images/';
const pluginImages = path.join(root, 'resources/images');

/** Fixtures request the plugin's own images by their WordPress URL. */
const resolveFile = (urlPath) => {
  if (urlPath.startsWith(PLUGIN_IMAGES_URL)) {
    const file = path.join(pluginImages, path.basename(urlPath));
    return file.startsWith(pluginImages) ? file : null;
  }
  const file = path.normalize(path.join(journeyReports, urlPath));
  return file.startsWith(journeyReports) ? file : null;
};

/** Serve the Journey 3 reports folder read-only; refuse paths outside it. */
const startServer = () =>
  new Promise((resolve) => {
    const server = createServer((request, response) => {
      const urlPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const filePath = resolveFile(urlPath);
      if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
        response.writeHead(404).end('not found');
        return;
      }
      response.writeHead(200, {
        'content-type': MIME[path.extname(filePath)] || 'application/octet-stream',
        'cache-control': 'no-store'
      });
      response.end(readFileSync(filePath));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

const screenshot = (url, outFile, board) =>
  new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--force-device-scale-factor=1',
      '--force-prefers-reduced-motion',
      '--force-color-profile=srgb',
      `--lang=${LOCALE}`,
      `--window-size=${board.width},${board.height}`,
      '--virtual-time-budget=8000',
      '--run-all-compositor-stages-before-draw',
      `--user-data-dir=${path.join(outRoot, '.chrome-profile')}`,
      `--screenshot=${outFile}`,
      url
    ];
    const child = spawn(CHROME, args, { env: { ...process.env, TZ: TIMEZONE }, stdio: 'ignore' });
    const timer = setTimeout(() => child.kill('SIGTERM'), 60000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (existsSync(outFile)) {
        resolve();
      } else {
        reject(new Error(`Chrome produced no screenshot for ${url} (exit ${code})`));
      }
    });
  });

const main = async () => {
  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',') : null;
  const selected = boards.filter((board) => !only || only.includes(board.slug));

  for (const side of ['baseline', 'candidate']) {
    mkdirSync(path.join(outRoot, side), { recursive: true });
  }

  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    for (const board of selected) {
      await screenshot(
        `${base}/design-baseline/${board.slug}/${board.file}`,
        path.join(outRoot, 'baseline', `${board.slug}.png`),
        board
      );
      await screenshot(
        `${base}/visual-fixtures/${board.slug}.html`,
        path.join(outRoot, 'candidate', `${board.slug}.png`),
        board
      );
      console.log(`captured ${board.slug}`);
    }
  } finally {
    server.close();
  }

  const environment = {
    capturedAt: new Date().toISOString(),
    chrome: execFileSync(CHROME, ['--version']).toString().trim(),
    os: execFileSync('sw_vers', ['-productVersion']).toString().trim(),
    deviceScaleFactor: 1,
    locale: LOCALE,
    timezone: TIMEZONE,
    prefersReducedMotion: true,
    note: 'Baseline and candidate were captured by the same Chrome process configuration in one run.',
    boards: selected.map(({ slug, width, height }) => ({ slug, width, height }))
  };
  writeFileSync(path.join(outRoot, 'environment.json'), `${JSON.stringify(environment, null, 2)}\n`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
