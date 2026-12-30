import { clamp, lerp } from './timeline.js';

const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Each theme maps a cell to the colour of its character. */
const PAINT = {
  silver: (tone) => mix([128, 154, 206], [250, 251, 255], clamp(tone * 1.15)),
  original: (tone, r, g, b) => {
    // Keep hue, lift saturation a little; brightness is already in the glyph.
    const top = Math.max(r, g, b, 24);
    const vivid = (v) => 255 * clamp(1 - (1 - v / top) * 1.08, 0.05, 1);
    return [vivid(r), vivid(g), vivid(b)];
  },
  gold: (tone) => mix([224, 122, 38], [255, 238, 196], clamp(tone * 1.35)),
  neon: (tone, r, g, b, x, y) => {
    const base = mix([64, 224, 255], [255, 72, 208], clamp(x * 0.55 + y * 0.6));
    return mix(base, [255, 255, 255], clamp(tone - 0.62) * 0.9);
  },
};

export const THEMES = [
  { id: 'silver', name: 'Silver', swatch: 'linear-gradient(135deg,#8ea6d4,#fff)' },
  { id: 'original', name: 'Original', swatch: 'linear-gradient(135deg,#d98a6a,#5f9a72 55%,#4f78b8)' },
  { id: 'gold', name: 'Gold', swatch: 'linear-gradient(135deg,#e07a26,#ffeec4)' },
  { id: 'neon', name: 'Neon', swatch: 'linear-gradient(135deg,#40e0ff,#ff48d0)' },
];

/**
 * One pixel per cell; stretched over the frame it tints every glyph at once.
 * With `closed`, the eyes take the colour of the lids.
 */
export function createColourMap(cells, theme, closed = false) {
  const { cols, rows, count, rgb, tone } = cells;
  const paint = PAINT[theme] ?? PAINT.silver;
  const image = new ImageData(cols, rows);
  const px = image.data;
  const set = (i, t, r, g, b) => {
    const c = paint(t, r, g, b, (i % cols) / cols, i / count);
    px[i * 4] = c[0];
    px[i * 4 + 1] = c[1];
    px[i * 4 + 2] = c[2];
    px[i * 4 + 3] = 255;
  };
  for (let i = 0; i < count; i++) set(i, tone[i], rgb[i * 4], rgb[i * 4 + 1], rgb[i * 4 + 2]);
  if (closed) {
    for (const eye of cells.eyes) {
      eye.index.forEach((i, k) => set(i, eye.tone[k], eye.rgb[k * 3], eye.rgb[k * 3 + 1], eye.rgb[k * 3 + 2]));
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}
