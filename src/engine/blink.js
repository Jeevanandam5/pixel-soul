import {
  BLINK_LENGTH, BLINK_MAX_GAP, BLINK_MIN_GAP, FIRST_BLINK, hash, lerp, smoothstep,
} from './timeline.js';

const starts = [FIRST_BLINK];

/** Blink start times are a fixed random sequence, so any moment can be redrawn. */
function blinkBefore(t) {
  while (starts[starts.length - 1] <= t) {
    const n = starts.length;
    starts.push(starts[n - 1] + lerp(BLINK_MIN_GAP, BLINK_MAX_GAP, hash(n, 97)));
  }
  let k = starts.length - 1;
  while (k >= 0 && starts[k] > t) k--;
  return k < 0 ? null : starts[k];
}

/** 0 = eyes open, 1 = fully closed. */
export function lidClosure(t) {
  const start = blinkBefore(t);
  if (start === null) return 0;
  const p = (t - start) / BLINK_LENGTH;
  if (p >= 1) return 0;
  // Lids close faster than they open.
  return p < 0.36 ? smoothstep(0, 0.36, p) : 1 - smoothstep(0.52, 1, p);
}

/**
 * Applies the lids to both eyes.
 * @param stamp (cell, glyph, brightness) => void
 */
export function paintLids(cells, closure, stamp) {
  for (const eye of cells.eyes) {
    for (let k = 0; k < eye.index.length; k++) {
      const i = eye.index[k];
      // The lid's edge travels from the top (0) to the bottom (1) of the eye.
      const cover = closure >= 1 ? 1 : smoothstep(eye.lid[k] - 0.12, eye.lid[k] + 0.12, closure * 1.24 - 0.12);
      const glyph = cover > 0.5 ? eye.glyph[k] : cells.glyph[i];
      stamp(i, glyph, lerp(cells.bright[i], eye.bright[k], cover));
    }
  }
}
