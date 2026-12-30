// Pre-rendered glyph sprites. Each glyph is drawn once per size; frames only
// copy rectangles out of the atlas.

/** Sparse → dense. The order is refined by the ink each glyph really has. */
export const RAMP = ' .:-=+*?!|#%X08@';
/** Extra glyphs that only appear while characters fall or flicker. */
const EXTRA = 'ABEFHKLMNRSTZ1234567$&<>/';

export const GLYPHS = RAMP + EXTRA;
export const RAMP_SIZE = RAMP.length;
/** Character cell width ÷ height. */
export const CELL_ASPECT = 0.6;

const FONT = '800 {s}px "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';

let fontPromise;
/** Resolves when the bundled fonts are usable by canvas (never rejects). */
export function loadFonts() {
  fontPromise ??= Promise.all([
    document.fonts.load(FONT.replace('{s}', 16), GLYPHS),
    document.fonts.load('800 40px Poppins', 'Aa0'),
    document.fonts.load('600 40px Poppins', 'Aa0'),
    document.fonts.load('40px "Great Vibes"', 'Aa'),
  ]).catch(() => {});
  return fontPromise;
}

function drawGlyphs(ctx, cw, ch) {
  // The advance of JetBrains Mono is 0.6 em, so one em fills one cell. A little
  // extra size gives denser ink; every glyph is clipped to its own cell.
  const size = Math.min(ch, cw / CELL_ASPECT) * 1.12;
  ctx.font = FONT.replace('{s}', size.toFixed(2));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const capHeight = ctx.measureText('X').actualBoundingBoxAscent;
  // Capitals fill most of the cell height, which keeps gaps between rows thin.
  const stretch = (ch * 0.88) / capHeight;
  const baseline = (ch * 0.94) / stretch;
  for (let g = 1; g < GLYPHS.length; g++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(g * cw, 0, cw, ch);
    ctx.clip();
    ctx.scale(1, stretch);
    ctx.fillText(GLYPHS[g], g * cw + cw / 2, baseline);
    ctx.restore();
  }
}

/** @returns {{canvas: HTMLCanvasElement, cw: number, ch: number}} */
export function createAtlas(cw, ch) {
  const canvas = document.createElement('canvas');
  canvas.width = GLYPHS.length * cw;
  canvas.height = ch;
  drawGlyphs(canvas.getContext('2d'), cw, ch);
  return { canvas, cw, ch };
}

let inkCache;
/** Ramp glyphs from sparse to dense, with the ink each one really has. */
function measureInk() {
  if (inkCache) return inkCache;
  const cw = 24;
  const ch = 40;
  const { canvas } = createAtlas(cw, ch);
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, ch);
  const ink = [];
  for (let g = 0; g < RAMP_SIZE; g++) {
    let sum = 0;
    for (let y = 0; y < ch; y++) {
      for (let x = g * cw; x < (g + 1) * cw; x++) sum += data[(y * canvas.width + x) * 4 + 3];
    }
    ink.push({ glyph: g, cover: sum / (255 * cw * ch) });
  }
  ink.sort((a, b) => a.cover - b.cover);
  inkCache = ink;
  return ink;
}

/**
 * Picks a glyph and opacity whose ink × opacity equals the wanted tone, so the
 * picture keeps its real tones whatever font the device ends up using.
 * `noise` (0-1) varies the glyph between neighbours of the same tone.
 */
export function pickGlyph(tone, noise) {
  if (tone < 0.035) return { glyph: 0, bright: 0 };
  const ink = measureInk();
  const max = ink[ink.length - 1].cover;
  // Denser than strictly needed and dimmed to match: dark areas become quiet
  // texture instead of bright dots.
  const wanted = (Math.pow(tone, 0.7) + (noise - 0.3) * 0.3 * Math.min(1, tone * 4)) * max;
  let k = 1;
  while (k < ink.length - 1 && ink[k].cover < wanted) k++;
  return { glyph: ink[k].glyph, bright: Math.min(1, Math.max(0.08, (tone * max) / ink[k].cover)) };
}

export const STREAK_CELLS = 4;
export const STREAKS = 24;

/** Falling characters with their trails, pre-drawn so each costs one copy. */
export function createStreaks(atlas) {
  const { cw, ch } = atlas;
  const canvas = document.createElement('canvas');
  canvas.width = STREAKS * cw;
  canvas.height = STREAK_CELLS * ch;
  const ctx = canvas.getContext('2d');
  const alphas = [1, 0.42, 0.21, 0.13]; // head at the bottom, fading upward
  for (let s = 0; s < STREAKS; s++) {
    for (let n = 0; n < STREAK_CELLS; n++) {
      const glyph = 3 + ((s * 7 + n * 11) % (GLYPHS.length - 3));
      ctx.globalAlpha = alphas[n];
      ctx.drawImage(atlas.canvas, glyph * cw, 0, cw, ch, s * cw, (STREAK_CELLS - 1 - n) * ch, cw, ch);
    }
  }
  return canvas;
}
