/**
 * Zero-tolerance pixel comparison of baseline and candidate captures.
 *
 *   node scripts/compare-journey-captures.mjs [--only slug,slug]
 *
 * Crops each pair to the plugin content area defined by the parity contract
 * (desktop: x=160 onward; phone: y=46 onward), compares raw RGB with no
 * tolerance, and writes a diff image plus results.json. Exits 1 when any
 * board differs. No dependencies: PNG decode/encode uses node:zlib.
 *
 * Owner-approved differences live in reports/parity/approved-differences.json:
 *   { "<slug>": [{ "item": "1", "reason": "...", "x": 0, "y": 0, "width": 10, "height": 10 }] }
 * Rectangles use cropped coordinates. Pixels inside them are reported as
 * approved, not hidden; any differing pixel outside them still fails the board.
 */
import { deflateSync, inflateSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boards } from './capture-journey-boards.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'plans/261203-2111-journey-3-close-out/reports/parity');

const approvedFile = path.join(outRoot, 'approved-differences.json');
const approved = existsSync(approvedFile) ? JSON.parse(readFileSync(approvedFile, 'utf8')) : {};

// A mistyped slug or malformed rectangle would silently approve nothing, so fail early.
for (const [slug, regions] of Object.entries(approved)) {
  if (!boards.some((board) => board.slug === slug)) {
    throw new Error(`approved-differences.json: unknown board "${slug}"`);
  }
  for (const region of regions) {
    const sized = ['x', 'y', 'width', 'height'].every((key) => Number.isInteger(region[key]) && region[key] >= 0);
    if (!sized || !region.item || !region.reason) {
      throw new Error(`approved-differences.json: "${slug}" needs item, reason and integer x, y, width, height`);
    }
  }
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** Decode an 8-bit, non-interlaced RGB or RGBA PNG to RGBA bytes. */
export const decodePng = (buffer) => {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Not a PNG file');
  }
  let offset = 8;
  let header = null;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12]
      };
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    offset += 12 + length;
  }
  if (!header || header.bitDepth !== 8 || header.interlace !== 0 || ![2, 6].includes(header.colorType)) {
    throw new Error('Unsupported PNG format (need 8-bit non-interlaced RGB or RGBA)');
  }
  const channels = header.colorType === 6 ? 4 : 3;
  const stride = header.width * channels;
  const raw = inflateSync(Buffer.concat(idat));
  const pixels = Buffer.alloc(header.width * header.height * 4);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < header.height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? line[x - channels] : 0;
      const up = previous[x];
      const upLeft = x >= channels ? previous[x - channels] : 0;
      let add = 0;
      if (filter === 1) {
        add = left;
      } else if (filter === 2) {
        add = up;
      } else if (filter === 3) {
        add = (left + up) >> 1;
      } else if (filter === 4) {
        const estimate = left + up - upLeft;
        const dLeft = Math.abs(estimate - left);
        const dUp = Math.abs(estimate - up);
        const dUpLeft = Math.abs(estimate - upLeft);
        add = dLeft <= dUp && dLeft <= dUpLeft ? left : dUp <= dUpLeft ? up : upLeft;
      }
      line[x] = (line[x] + add) & 255;
    }
    for (let x = 0; x < header.width; x += 1) {
      const target = (y * header.width + x) * 4;
      pixels[target] = line[x * channels];
      pixels[target + 1] = line[x * channels + 1];
      pixels[target + 2] = line[x * channels + 2];
      pixels[target + 3] = channels === 4 ? line[x * channels + 3] : 255;
    }
    previous = line;
  }
  return { width: header.width, height: header.height, pixels };
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

export const encodePng = (width, height, rgba) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

/** Content crop per the parity contract: WordPress chrome is outside the plugin. */
const cropFor = (board) =>
  board.width <= 600
    ? { x: 0, y: 46, width: board.width, height: board.height - 46 }
    : { x: 160, y: 0, width: board.width - 160, height: board.height };

export const compareBoard = (board) => {
  const baselineFile = path.join(outRoot, 'baseline', `${board.slug}.png`);
  const candidateFile = path.join(outRoot, 'candidate', `${board.slug}.png`);
  if (!existsSync(baselineFile) || !existsSync(candidateFile)) {
    return { slug: board.slug, status: 'MISSING' };
  }
  const baseline = decodePng(readFileSync(baselineFile));
  const candidate = decodePng(readFileSync(candidateFile));
  const crop = cropFor(board);
  if (
    baseline.width < crop.x + crop.width ||
    candidate.width < crop.x + crop.width ||
    baseline.height < crop.y + crop.height ||
    candidate.height < crop.y + crop.height
  ) {
    return {
      slug: board.slug,
      status: 'SIZE_MISMATCH',
      baseline: `${baseline.width}x${baseline.height}`,
      candidate: `${candidate.width}x${candidate.height}`
    };
  }

  const regions = approved[board.slug] || [];
  const isApproved = (x, y) =>
    regions.some((region) => x >= region.x && x < region.x + region.width && y >= region.y && y < region.y + region.height);

  const diff = Buffer.alloc(crop.width * crop.height * 4);
  let differing = 0;
  let approvedPixels = 0;
  let maxDelta = 0;
  let top = crop.height;
  let bottom = -1;
  let left = crop.width;
  let right = -1;
  const rowCounts = new Array(crop.height).fill(0);
  for (let y = 0; y < crop.height; y += 1) {
    for (let x = 0; x < crop.width; x += 1) {
      const a = ((y + crop.y) * baseline.width + x + crop.x) * 4;
      const b = ((y + crop.y) * candidate.width + x + crop.x) * 4;
      const delta = Math.max(
        Math.abs(baseline.pixels[a] - candidate.pixels[b]),
        Math.abs(baseline.pixels[a + 1] - candidate.pixels[b + 1]),
        Math.abs(baseline.pixels[a + 2] - candidate.pixels[b + 2])
      );
      const target = (y * crop.width + x) * 4;
      if (delta > 0 && isApproved(x, y)) {
        // Approved difference: shown in amber so it stays visible in the diff image.
        approvedPixels += 1;
        diff[target] = 217;
        diff[target + 1] = 119;
        diff[target + 2] = 6;
      } else if (delta > 0) {
        differing += 1;
        rowCounts[y] += 1;
        maxDelta = Math.max(maxDelta, delta);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
        diff[target] = 220;
        diff[target + 1] = 38;
        diff[target + 2] = 38;
      } else {
        // Faded baseline as context for the red difference pixels.
        diff[target] = 255 - ((255 - baseline.pixels[a]) >> 2);
        diff[target + 1] = 255 - ((255 - baseline.pixels[a + 1]) >> 2);
        diff[target + 2] = 255 - ((255 - baseline.pixels[a + 2]) >> 2);
      }
      diff[target + 3] = 255;
    }
  }
  mkdirSync(path.join(outRoot, 'diff'), { recursive: true });
  writeFileSync(path.join(outRoot, 'diff', `${board.slug}.png`), encodePng(crop.width, crop.height, diff));

  // Vertical bands of differing rows, to locate the affected regions quickly.
  const bands = [];
  let start = -1;
  for (let y = 0; y <= crop.height; y += 1) {
    const on = y < crop.height && rowCounts[y] > 0;
    if (on && start < 0) {
      start = y;
    } else if (!on && start >= 0) {
      bands.push([start, y - 1]);
      start = -1;
    }
  }

  return {
    slug: board.slug,
    status: differing === 0 ? 'PASS' : 'FAIL',
    crop,
    differingPixels: differing,
    approvedPixels,
    approvedItems: [...new Set(regions.map((region) => region.item))],
    totalPixels: crop.width * crop.height,
    maxChannelDelta: maxDelta,
    bounds: differing ? { top, bottom, left, right } : null,
    bands
  };
};

const main = () => {
  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',') : null;
  const results = boards.filter((board) => !only || only.includes(board.slug)).map(compareBoard);
  for (const result of results) {
    const detail =
      result.status === 'FAIL' || result.status === 'PASS'
        ? `${result.differingPixels} px differ (max delta ${result.maxChannelDelta}), ${result.bands.length} bands` +
          (result.approvedPixels ? `, ${result.approvedPixels} px approved (items ${result.approvedItems.join(', ')})` : '')
        : JSON.stringify(result);
    console.log(`${result.status.padEnd(13)} ${result.slug.padEnd(22)} ${detail}`);
  }
  if (!only) {
    writeFileSync(path.join(outRoot, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
  }
  process.exit(results.every((result) => result.status === 'PASS') ? 0 : 1);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
