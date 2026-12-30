// The caption is part of the canvas, so stills and videos always include it.

const FAMILY = 'Poppins, system-ui, sans-serif';
const ACCENT = '#F2C230';

/** Splits text into at most two lines of similar width. */
function balance(ctx, text, maxWidth) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2 || ctx.measureText(text).width <= maxWidth) return [words.join(' ')];
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const width = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (!best || width < best.width) best = { lines, width };
  }
  return best.lines;
}

function layout(ctx, text, weight, size, maxWidth) {
  const font = (s) => `${weight} ${s}px ${FAMILY}`;
  ctx.font = font(size);
  const lines = balance(ctx, text, maxWidth);
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const fitted = width > maxWidth ? (size * maxWidth) / width : size;
  return { lines, size: fitted, font: font(fitted) };
}

/** @returns a canvas as wide as the frame, or null when there is no caption */
export function renderCaption(title, subtitle, w, h) {
  if (!title.trim() && !subtitle.trim()) return null;
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  const unit = Math.min(w, h);
  // Square and wide frames have less room above the face.
  const scale = h > w ? 1 : 0.72;
  const blocks = [];
  if (title.trim()) {
    blocks.push({ ...layout(ctx, title, 700, unit * 0.118 * scale, w * 0.86), colour: '#fff', lead: 0.98 });
  }
  if (subtitle.trim()) {
    blocks.push({ ...layout(ctx, subtitle, 500, unit * 0.058 * Math.max(0.82, scale), w * 0.8), colour: ACCENT, lead: 1.15 });
  }
  const top = h > w ? h * 0.062 : h * 0.05;
  const gap = unit * 0.014;
  let height = top;
  for (const b of blocks) height += b.lines.length * b.size * b.lead + gap;

  const textBottom = height;
  canvas.width = w;
  canvas.height = Math.ceil(height * 1.35);
  ctx = canvas.getContext('2d');
  const shade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  shade.addColorStop(0, 'rgba(0,0,0,.66)');
  shade.addColorStop(0.6, 'rgba(0,0,0,.36)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, canvas.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,.65)';
  ctx.shadowBlur = unit * 0.016;
  let y = top;
  for (const b of blocks) {
    ctx.font = b.font;
    ctx.fillStyle = b.colour;
    for (const line of b.lines) {
      y += b.size * b.lead;
      ctx.fillText(line, w / 2, y - b.size * 0.16);
    }
    y += gap;
  }
  canvas.textBottom = textBottom / h; // share of the frame the words take
  return canvas;
}
