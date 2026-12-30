import { CELL_ASPECT } from './glyphAtlas.js';
import { clamp, hash, smoothstep } from './timeline.js';

/** Wider pictures get more columns so characters keep a similar size. */
const COLUMN_SCALE = [
  [1.2, 1.7],
  [0.8, 1.15],
  [0, 1],
];

export function gridSize(crop, detail) {
  const aspect = crop.w / crop.h;
  const cols = Math.round(detail * COLUMN_SCALE.find(([min]) => aspect > min)[1]);
  return { cols, rows: Math.max(8, Math.round((cols / aspect) * CELL_ASPECT)) };
}

/** Shrinks in halves so fine detail is averaged, not skipped, on every browser. */
function sampleGrid(bitmap, crop, cols, rows) {
  let src = bitmap;
  let { x, y, w, h } = crop;
  let tw = w;
  let th = h;
  while (tw > cols * 2 || th > rows * 2) {
    tw = Math.max(cols, Math.ceil(tw / 2));
    th = Math.max(rows, Math.ceil(th / 2));
    const step = document.createElement('canvas');
    step.width = tw;
    step.height = th;
    const sctx = step.getContext('2d');
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(src, x, y, w, h, 0, 0, tw, th);
    src = step;
    x = y = 0;
    w = tw;
    h = th;
  }
  const out = document.createElement('canvas');
  out.width = cols;
  out.height = rows;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cols, rows);
  ctx.drawImage(src, x, y, w, h, 0, 0, cols, rows);
  return ctx.getImageData(0, 0, cols, rows).data;
}

/** Three box passes ≈ gaussian. Radii are in cells. */
export function blurField(src, cols, rows, rx, ry) {
  let a = Float32Array.from(src);
  let b = new Float32Array(a.length);
  const pass = (from, to, n, m, stepN, stepM, r) => {
    const size = r * 2 + 1;
    for (let j = 0; j < m; j++) {
      const base = j * stepM;
      const at = (i) => from[base + clamp(i, 0, n - 1) * stepN];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        to[base + i * stepN] = sum / size;
        sum += at(i + r + 1) - at(i - r);
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    if (rx > 0) {
      pass(a, b, cols, rows, 1, cols, rx);
      [a, b] = [b, a];
    }
    if (ry > 0) {
      pass(a, b, rows, cols, cols, 1, ry);
      [a, b] = [b, a];
    }
  }
  return a;
}

/** Darkest and brightest useful tones, ignoring the outer 1% on each side. */
function levels(lum) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < lum.length; i++) hist[(lum[i] * 255) | 0]++;
  const cut = lum.length * 0.01;
  let lo = 0;
  let hi = 255;
  for (let sum = 0; lo < 255 && (sum += hist[lo]) < cut; ) lo++;
  for (let sum = 0; hi > 0 && (sum += hist[hi]) < cut; ) hi--;
  // A nearly flat picture is stretched only so far, or noise would take over.
  if (hi - lo < 40) {
    const mid = (hi + lo) / 2;
    return [(mid - 20) / 255, (mid + 20) / 255];
  }
  return [lo / 255, hi / 255];
}

let last = null; // most recent sample, so tone sliders do not re-read the photo

/**
 * Turns the cropped photo into a grid of cells.
 * @param {CanvasImageSource} bitmap
 * @param {{x:number,y:number,w:number,h:number}} crop in bitmap pixels
 * @param {{detail:number, contrast:number, fade:number}} settings
 */
export function processImage(bitmap, crop, settings) {
  const { cols, rows } = gridSize(crop, settings.detail);
  const key = [crop.x, crop.y, crop.w, crop.h, cols, rows].join();
  if (last?.bitmap !== bitmap || last.key !== key) {
    last = { bitmap, key, rgb: sampleGrid(bitmap, crop, cols, rows) };
  }
  const { rgb } = last;
  const count = cols * rows;

  const lum = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    lum[i] = (rgb[i * 4] * 0.299 + rgb[i * 4 + 1] * 0.587 + rgb[i * 4 + 2] * 0.114) / 255;
  }
  const [lo, hi] = levels(lum);
  for (let i = 0; i < count; i++) lum[i] = clamp((lum[i] - lo) / (hi - lo));

  // Fine sharpening for eyes and hair, wide local contrast for facial form.
  const fine = blurField(lum, cols, rows, 1, 1);
  const wide = blurField(lum, cols, rows, Math.round(cols / 14), Math.round(cols / 24));

  // Pull very dark or very bright photos toward a readable mid-tone.
  let mean = 0;
  for (let i = 0; i < count; i++) mean += lum[i];
  mean = clamp(mean / count, 0.05, 0.95);
  const gamma = clamp(Math.log(0.36) / Math.log(mean), 0.75, 1.6);

  const { contrast } = settings;
  const tone = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let v = lum[i] + (lum[i] - fine[i]) * 0.7 + (lum[i] - wide[i]) * 0.08;
    v = Math.pow(clamp(v), gamma);
    v = Math.max(0, (v - 0.45) * contrast + 0.45);
    // Soft shoulder: bright skin keeps its shape instead of clipping to white.
    v = v < 0.6 ? v : 0.6 + 0.4 * (1 - Math.exp((0.6 - v) / 0.4));
    tone[i] = Math.pow(v, 1.12);
  }

  const cells = {
    cols,
    rows,
    count,
    photo: bitmap,
    crop,
    keep: new Float32Array(count),
    fade: settings.fade,
    rgb,
    lum,
    tone,
    x: new Uint16Array(count),
    y: new Uint16Array(count),
    glyph: new Uint8Array(count),
    bright: new Float32Array(count),
    region: new Uint8Array(count),
    delay: new Float32Array(count),
    flight: new Float32Array(count),
    seed: new Float32Array(count),
    backdrop: findBackdrop(rgb, cols, rows),
  };
  for (let i = 0; i < count; i++) {
    cells.x[i] = i % cols;
    cells.y[i] = (i / cols) | 0;
    cells.seed[i] = hash(i, 7);
  }
  return cells;
}

/**
 * Soft mask (0-1) of plain background: grows inward from the top and side
 * edges while colour changes slowly and stays close to where it started.
 */
function findBackdrop(rgb, cols, rows) {
  const count = cols * rows;
  const mask = new Float32Array(count);
  const origin = new Int32Array(count).fill(-1);
  const queue = new Int32Array(count);
  let tail = 0;
  const seed = (i) => {
    if (origin[i] < 0) {
      origin[i] = i;
      queue[tail++] = i;
    }
  };
  for (let c = 0; c < cols; c++) seed(c);
  // The lower sides usually belong to shoulders, so only the upper part seeds.
  for (let r = 0; r < rows * 0.55; r++) {
    seed(r * cols);
    seed(r * cols + cols - 1);
  }
  const dist = (a, b) => {
    const dr = rgb[a * 4] - rgb[b * 4];
    const dg = rgb[a * 4 + 1] - rgb[b * 4 + 1];
    const db = rgb[a * 4 + 2] - rgb[b * 4 + 2];
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
  };
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    mask[i] = 1;
    const c = i % cols;
    const visit = (n) => {
      if (origin[n] < 0 && dist(i, n) < 9 && dist(origin[i], n) < 34) {
        origin[n] = origin[i];
        queue[tail++] = n;
      }
    };
    if (c > 0) visit(i - 1);
    if (c < cols - 1) visit(i + 1);
    if (i >= cols) visit(i - cols);
    if (i < count - cols) visit(i + cols);
  }
  // Grow slightly past the edge it stopped at, or a bright rim would be left.
  const soft = blurField(mask, cols, rows, 2, 1);
  for (let i = 0; i < count; i++) soft[i] = smoothstep(0.04, 0.55, soft[i]);
  return soft;
}
