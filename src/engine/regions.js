import { pickGlyph } from './glyphAtlas.js';
import {
  COLUMN_JITTER, FALL_MAX, FALL_MIN, PHASE1_END, ROW_JITTER, clamp, hash, lerp, smoothstep,
} from './timeline.js';

const AIRBORNE_BUDGET = 3200; // drawn at once; more would drop frames

export const REGION = { BACKDROP: 0, FACE: 1, BODY: 2, LEFT_EYE: 3, RIGHT_EYE: 4 };

/** Marks are stored in photo pixels; the grid needs cell coordinates. */
function toGrid(cells, p) {
  const { crop, cols, rows } = cells;
  return { x: ((p.x - crop.x) / crop.w) * cols, y: ((p.y - crop.y) / crop.h) * rows };
}

/**
 * Labels cells, fades the background, picks final glyphs and brightness, and
 * plans the fall. `marks` may be null (setup was skipped).
 */
export function tagRegions(cells, marks) {
  const { cols, rows, count, crop, tone, backdrop, region, fade } = cells;
  const unitX = cols / crop.w; // photo pixels → cells
  const unitY = rows / crop.h;

  const face = marks?.faceCentre
    ? { ...toGrid(cells, marks.faceCentre), r: marks.faceRadius }
    : null;
  cells.face = face
    ? { x: face.x / cols, y: face.y / rows, rx: (face.r * unitX) / cols, ry: (face.r * unitY) / rows }
    : null;

  // Vignette: an oval around the face that opens downward to keep shoulders.
  const vx = face ? face.x : cols / 2;
  const vy = face ? face.y : rows * 0.46;
  const reach = face ? face.r : Math.min(crop.w * 0.42, crop.h * 0.34);
  const rx = Math.max(reach * unitX * 1.75, cols * 0.3);
  const up = Math.max(reach * unitY * 1.8, rows * 0.2);
  const down = Math.max(reach * unitY * 3.4, rows * 0.42);

  for (let i = 0; i < count; i++) {
    const c = (i % cols) + 0.5;
    const r = ((i / cols) | 0) + 0.5;
    const dy = (r - vy) / (r < vy ? up : down);
    // Shoulders are wider than the head, so the oval widens below the face.
    const widen = 1 + 0.5 * smoothstep(0.1, 0.8, r < vy ? 0 : dy);
    const dx = (c - vx) / (rx * widen);
    const d = Math.sqrt(dx * dx + dy * dy);

    let inFace = 0;
    let core = 0; // never treated as background
    if (face) {
      const fx = (c - face.x) / (face.r * unitX);
      const fy = (r - face.y) / (face.r * unitY);
      const fd = Math.sqrt(fx * fx + fy * fy);
      inFace = 1 - smoothstep(0.7, 1, fd);
      core = 1 - smoothstep(0.5, 0.8, fd);
    }
    region[i] = inFace > 0.1 ? REGION.FACE : r > vy + down * 0.3 ? REGION.BODY : REGION.BACKDROP;

    const away = Math.max(smoothstep(0.62, 1.35, d), backdrop[i] * 0.94 * (1 - core));
    const keep = 1 - clamp(fade * 1.15) * away;
    cells.keep[i] = keep;
    const picked = pickGlyph(clamp(tone[i] * keep), hash(i, 13));
    cells.glyph[i] = picked.glyph;
    cells.bright[i] = picked.bright;
  }

  cells.eyes = [];
  if (marks?.leftEye && marks?.rightEye) tagEyes(cells, marks);
  planFall(cells);
  return cells;
}

/** Finds the cells of both eyes and what each looks like behind a closed lid. */
function tagEyes(cells, marks) {
  const { cols, rows, crop, tone, region, rgb } = cells;
  const [a, b] = marks.leftEye.x <= marks.rightEye.x
    ? [marks.leftEye, marks.rightEye]
    : [marks.rightEye, marks.leftEye];
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / span;
  const uy = (b.y - a.y) / span;
  const cellW = crop.w / cols;
  const cellH = crop.h / rows;
  const halfW = Math.max(span * 0.3, cellW * 2);
  const halfH = Math.max(span * 0.17, cellH * 1.6);

  /** Average of a small patch at (u, v) eye units from the eye centre. */
  const skin = (eye, u, v) => {
    const px = eye.x + ux * u - uy * v;
    const py = eye.y + uy * u + ux * v;
    const cx = Math.round((px - crop.x) / cellW - 0.5);
    const cy = Math.round((py - crop.y) / cellH - 0.5);
    const sum = [0, 0, 0, 0];
    let n = 0;
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const i = y * cols + x;
        sum[0] += tone[i];
        for (let k = 0; k < 3; k++) sum[k + 1] += rgb[i * 4 + k];
        n++;
      }
    }
    return n ? sum.map((s) => s / n) : null;
  };

  [a, b].forEach((eye, side) => {
    const index = [];
    const lid = [];
    const lidGlyph = [];
    const lidBright = [];
    const lidRgb = [];
    const lidTone = [];
    const reachX = Math.ceil((halfW + halfH) / cellW);
    const reachY = Math.ceil((halfW + halfH) / cellH);
    const ex = Math.floor((eye.x - crop.x) / cellW);
    const ey = Math.floor((eye.y - crop.y) / cellH);
    for (let y = Math.max(0, ey - reachY); y <= Math.min(rows - 1, ey + reachY); y++) {
      for (let x = Math.max(0, ex - reachX); x <= Math.min(cols - 1, ex + reachX); x++) {
        const px = crop.x + (x + 0.5) * cellW - eye.x;
        const py = crop.y + (y + 0.5) * cellH - eye.y;
        const u = (px * ux + py * uy) / halfW;
        const v = (py * ux - px * uy) / halfH;
        if (u * u + v * v > 1) continue;
        const half = Math.sqrt(1 - u * u);
        const along = clamp((v + half) / (2 * half + 1e-6)); // 0 top lid, 1 bottom lid
        const below = skin(eye, u * halfW, halfH * 1.75);
        const above = skin(eye, u * halfW, -halfH * 1.2);
        if (!below || !above) continue;
        // Skin under the eye leads; the upper sample may already touch the brow.
        const mix = below.map((s, k) => lerp(Math.max(above[k], s * 0.8), s, 0.4 + 0.6 * along));
        // A lash line along the lower edge makes the closed eye read as closed.
        const lash = smoothstep(0.62, 0.8, along) * (1 - smoothstep(0.86, 1, along));
        const level = clamp(mix[0] * lerp(0.96, 0.82, along) * (1 - lash * 0.6));
        const i = y * cols + x;
        index.push(i);
        lid.push(along);
        const picked = pickGlyph(level, hash(i, 13));
        lidGlyph.push(picked.glyph);
        lidBright.push(picked.bright);
        lidTone.push(level);
        lidRgb.push(mix[1], mix[2], mix[3]);
        region[i] = side === 0 ? REGION.LEFT_EYE : REGION.RIGHT_EYE;
      }
    }
    cells.eyes.push({
      index: Uint32Array.from(index),
      lid: Float32Array.from(lid),
      glyph: Uint8Array.from(lidGlyph),
      bright: Float32Array.from(lidBright),
      rgb: Uint8ClampedArray.from(lidRgb),
      tone: Float32Array.from(lidTone),
    });
  });
}

/**
 * Gives every visible cell a landing time. Rows land top to bottom; time is
 * shared between empty and busy rows by how much they hold, so a photo with a
 * dark top does not open on a long black pause.
 */
function planFall(cells) {
  const { cols, rows, count, bright, delay, flight, seed } = cells;
  const mass = new Float32Array(rows);
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (bright[i] > 0) {
      const m = 0.25 + bright[i];
      mass[(i / cols) | 0] += m;
      total += m;
    }
  }
  const progress = new Float32Array(rows);
  let sum = 0;
  let first = -1;
  let lastRow = 0;
  for (let r = 0; r < rows; r++) {
    if (mass[r] > 0) {
      if (first < 0) first = r;
      lastRow = r;
    }
  }
  for (let r = 0; r < rows; r++) {
    const byRow = clamp((r - first) / Math.max(1, lastRow - first));
    progress[r] = lerp(byRow, sum / (total || 1), 0.45);
    sum += mass[r];
  }

  const window = PHASE1_END - FALL_MIN - ROW_JITTER - COLUMN_JITTER;
  const landing = [];
  for (let i = 0; i < count; i++) {
    const r = (i / cols) | 0;
    const p = progress[r];
    flight[i] = lerp(FALL_MIN, FALL_MAX, p) * (0.85 + 0.15 * hash(i, 3));
    delay[i] = FALL_MIN + p * window + seed[i] * ROW_JITTER + hash(i % cols, 11) * COLUMN_JITTER;
    if (bright[i] > 0) landing.push(i);
  }
  landing.sort((a, b) => delay[a] - delay[b]);
  cells.order = Uint32Array.from(landing); // visible cells by landing time

  // Share of airborne characters to draw at the busiest moment.
  let peak = 0;
  for (let a = 0, b = 0; b < landing.length; b++) {
    const span = (FALL_MIN + FALL_MAX) / 2;
    while (delay[landing[b]] - delay[landing[a]] > span) a++;
    peak = Math.max(peak, b - a + 1);
  }
  cells.airShare = Math.min(1, AIRBORNE_BUDGET / (peak || 1));
}
