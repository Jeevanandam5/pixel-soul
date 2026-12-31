// The envelope and its heart, drawn out of small characters. Each layer is
// painted once; CSS moves the layers.

const CHARS = 'foryouHAPPYNEWYEAR2027friendsrtilvzxkm<>/=+*';

// White paper; the characters are a soft grey so the texture still shows.
const PAPER = { base: [255, 255, 255], ink: [150, 148, 160] };

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function trace(ctx, points, w, h) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
  ctx.closePath();
}

/** Fills one polygon (corners as fractions of the canvas) with characters. */
function weave(ctx, points, w, h, { base, ink, light, random }) {
  ctx.save();
  trace(ctx, points, w, h);
  ctx.clip();
  // `light` is how much of the light a fold catches: 1 is pure white.
  const tone = (colour, k) => `rgb(${colour.map((c) => Math.min(255, Math.round(c * k))).join(' ')})`;
  ctx.fillStyle = tone(base, light);
  ctx.fillRect(0, 0, w, h);
  const step = 5.4;
  for (let y = step / 2; y < h + step; y += step) {
    for (let x = step / 2; x < w + step; x += step * 0.86) {
      ctx.fillStyle = tone(ink, light * (0.85 + random() * 0.45));
      ctx.fillText(CHARS[Math.floor(random() * CHARS.length)], x, y);
    }
  }
  ctx.restore();
  // A soft crease along the edges.
  trace(ctx, points, w, h);
  ctx.strokeStyle = 'rgb(96 94 120 / 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function setup(canvas, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  // Kept in ordinary memory: a phone can't drop it along with the graphics memory.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = "800 7px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  return ctx;
}

const LAYERS = {
  back: [[[[0, 0], [1, 0], [1, 1], [0, 1]], 0.8]],
  front: [
    [[[0, 0], [0.5, 0.56], [0, 1]], 0.95],
    [[[1, 0], [0.5, 0.56], [1, 1]], 0.91],
    [[[0, 1], [0.5, 0.46], [1, 1]], 0.98],
  ],
  flap: [[[[0, 0], [1, 0], [0.5, 1]], 1]],
  lifted: [[[[0, 1], [0.5, 0], [1, 1]], 0.86]],
};

export function drawEnvelope(canvas, layer, w, h) {
  const ctx = setup(canvas, w, h);
  const random = seeded(layer.length * 977 + 13);
  for (const [points, light] of LAYERS[layer]) weave(ctx, points, w, h, { ...PAPER, light, random });
}

export function drawHeart(canvas, size) {
  const ctx = setup(canvas, size, size);
  const random = seeded(71);
  const s = size / 100;
  const heart = new Path2D();
  heart.moveTo(50 * s, 90 * s);
  heart.bezierCurveTo(-8 * s, 52 * s, 8 * s, 6 * s, 34 * s, 10 * s);
  heart.bezierCurveTo(43 * s, 11 * s, 48 * s, 18 * s, 50 * s, 26 * s);
  heart.bezierCurveTo(52 * s, 18 * s, 57 * s, 11 * s, 66 * s, 10 * s);
  heart.bezierCurveTo(92 * s, 6 * s, 108 * s, 52 * s, 50 * s, 90 * s);
  const fill = ctx.createRadialGradient(36 * s, 30 * s, 2, 50 * s, 48 * s, 52 * s);
  fill.addColorStop(0, '#ff6b7d');
  fill.addColorStop(0.45, '#b3122b');
  fill.addColorStop(1, '#4d0510');
  ctx.fillStyle = fill;
  ctx.fill(heart);
  ctx.clip(heart);
  for (let y = 3; y < size; y += 5) {
    for (let x = 3; x < size; x += 4.6) {
      ctx.fillStyle = `rgb(255 150 160 / ${random() * 0.4})`;
      ctx.fillText(CHARS[Math.floor(random() * CHARS.length)], x, y);
    }
  }
}
