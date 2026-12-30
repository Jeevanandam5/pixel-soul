import { GLYPHS, RAMP_SIZE, STREAKS } from './glyphAtlas.js';
import { PHASE1_END, clamp, fallEase, hash, lerp, smoothstep } from './timeline.js';

/** A glyph for something in motion: changes several times a second. */
export const movingGlyph = (i, t) =>
  3 + ((hash(i, Math.floor(t * 15 + (i % 17) / 17)) * (GLYPHS.length - 3)) | 0);

/** Same idea for settled cells, kept inside the picture's own ramp. */
export const flickerGlyph = (i, step) => 4 + ((hash(i, step) * (RAMP_SIZE - 4)) | 0);

/**
 * Draws the characters that are in the air. Only `cells.airShare` of them are
 * shown, which caps the cost of dense pictures without looking any emptier.
 * @param settled how many entries of `cells.order` have landed
 * @param put (glyph, viewX, viewY, alpha) => void
 * @param putStreak (variant, viewX, viewY, alpha) => void, head at (x, y)
 * @param toView (col, row) => [x, y]; `rowHeight` is in view pixels
 */
export function drawFalling(cells, t, settled, maxFlight, put, putStreak, toView, rowHeight) {
  const { order, delay, flight, bright, seed, cols, airShare } = cells;
  for (let k = settled; k < order.length; k++) {
    const i = order[k];
    const land = delay[i];
    if (land - maxFlight > t) break; // sorted: nothing later has started
    const p = 1 - (land - t) / flight[i];
    if (p <= 0 || hash(i, 9) > airShare) continue;
    const [x, y] = toView(i % cols, (i / cols) | 0);
    const from = -rowHeight * (1 + 16 * hash(i, 5));
    const glow = lerp(0.3 + 0.55 * seed[i], bright[i], p * p) * Math.min(1, p * 6);
    const at = lerp(from, y, fallEase(p));
    if (seed[i] < 0.4 && p < 0.9) {
      putStreak((hash(i, Math.floor(t * 12)) * STREAKS) | 0, x, at, glow);
    } else {
      put(movingGlyph(i, t), x, at, glow);
    }
  }
}

const DROPS = 46;
const TRAIL = 9;

/**
 * Faint rain that only shows over dark areas. Stronger while the picture is
 * still assembling, barely there in the living loop.
 */
export function drawRain(cells, t, put, toView) {
  const { cols, rows, bright } = cells;
  const opening = 1 - smoothstep(PHASE1_END - 1.6, PHASE1_END + 0.4, t);
  const strength = lerp(0.2, 0.5, opening) * smoothstep(0, 0.5, t);
  for (let d = 0; d < DROPS; d++) {
    if (hash(d, 31) > lerp(0.5, 1, opening)) continue;
    const speed = rows * lerp(0.2, 0.42, hash(d, 21)); // rows per second
    const span = rows + TRAIL + 6;
    const travel = t * speed - hash(d, 22) * span * 0.6; // drops enter one after another
    if (travel < 0) continue;
    const pass = Math.floor(travel / span);
    const col = (hash(d, 40 + pass) * cols) | 0;
    const head = Math.floor(travel - pass * span);
    for (let n = 0; n < TRAIL; n++) {
      const r = head - n;
      if (r < 0 || r >= rows) continue;
      const dark = clamp(1 - bright[r * cols + col] * 2.2);
      const a = strength * dark * (1 - n / TRAIL) ** 1.6;
      if (a < 0.02) continue;
      const [x, y] = toView(col, r);
      put(n === 0 ? movingGlyph(d, t) : 3 + ((hash(d * 7 + r, pass) * (GLYPHS.length - 3)) | 0), x, y, a);
    }
  }
}
