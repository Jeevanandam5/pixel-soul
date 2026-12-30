// Every timing constant of the experience lives here. Times are in seconds.

export const PHASE1_END = 5; // last character has landed
export const REVEAL_END = 7; // hold ends, camera starts to move
export const ZOOM_END = 10.4; // camera has arrived, living loop starts
export const FACE_ZOOM = 1.3; // default camera zoom on the face

export const LOOP_EXPORT = 5; // seconds of living loop added to exports
export const TOTAL_EXPORT = ZOOM_END + LOOP_EXPORT;

export const FALL_MIN = 0.75; // flight time of a character landing at the top
export const FALL_MAX = 1.45; // flight time of a character landing at the bottom
export const ROW_JITTER = 0.55; // random landing jitter inside a row
export const COLUMN_JITTER = 0.4; // landing jitter shared by a column (makes streams)
export const LOCK_GLOW = 0.32; // how long a character glows after it locks

export const CAPTION_IN = PHASE1_END; // caption fades in once the face is complete
export const CAPTION_FADE = 0.9;

export const BLINK_LENGTH = 0.18;
export const BLINK_MIN_GAP = 3;
export const BLINK_MAX_GAP = 6;
export const FIRST_BLINK = ZOOM_END + 0.9;

export const BREATH_PERIOD = 4.4;
export const FLICKER_STEP = 0.11; // how often the flickering set of glyphs changes
export const FLICKER_SHARE = 0.01; // share of cells flickering at once

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

/** Cheap deterministic hash → [0, 1). Same inputs always give the same frame. */
export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 1013, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 0 before the camera moves, 1 once it has arrived. */
export function zoomProgress(t) {
  // Blending sine and smoothstep gives a slow start and a long, soft landing.
  const p = clamp((t - REVEAL_END) / (ZOOM_END - REVEAL_END));
  return lerp(easeInOutSine(p), smoothstep(0, 1, p), 0.5);
}

/** 0 → 1 ramp that fades the living-loop motion in without a jump. */
export const livingAmount = (t) => smoothstep(ZOOM_END, ZOOM_END + 1.4, t);

/** Position of a falling character along its path (0 = above frame, 1 = landed). */
export const fallEase = (p) => 1 - Math.pow(1 - p, 2.4);
