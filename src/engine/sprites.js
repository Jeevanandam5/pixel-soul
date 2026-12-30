// Shapes drawn once and copied every frame.

export const GOLD = '#F2C230';
export const ROSE = '#FF5C8A';
export const SILVER = '#E6ECFA';
export const PARTY = [GOLD, ROSE, SILVER, '#7FB2FF', '#FFD98A'];

const make = (size, draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  return canvas;
};

function heartPath(ctx, s) {
  const k = s / 100;
  ctx.beginPath();
  ctx.moveTo(50 * k, 86 * k);
  ctx.bezierCurveTo(4 * k, 56 * k, 8 * k, 16 * k, 30 * k, 16 * k);
  ctx.bezierCurveTo(41 * k, 16 * k, 48 * k, 24 * k, 50 * k, 32 * k);
  ctx.bezierCurveTo(52 * k, 24 * k, 59 * k, 16 * k, 70 * k, 16 * k);
  ctx.bezierCurveTo(92 * k, 16 * k, 96 * k, 56 * k, 50 * k, 86 * k);
  ctx.closePath();
}

export const heartSprite = (colour, size = 128) => make(size, (ctx, s) => {
  ctx.shadowColor = colour;
  ctx.shadowBlur = s * 0.09;
  ctx.fillStyle = colour;
  heartPath(ctx, s);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.beginPath();
  ctx.ellipse(s * 0.3, s * 0.34, s * 0.09, s * 0.06, -0.7, 0, Math.PI * 2);
  ctx.fill();
});

export const brokenHeartSprite = (size = 128) => make(size, (ctx, s) => {
  ctx.fillStyle = '#6d7694';
  heartPath(ctx, s);
  ctx.fill();
  // The crack
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = s * 0.075;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  [[52, 14], [40, 36], [60, 50], [42, 66], [52, 92]].forEach(([x, y], i) => {
    ctx[i ? 'lineTo' : 'moveTo']((x * s) / 100, (y * s) / 100);
  });
  ctx.stroke();
});

export const glowSprite = (colour, size = 32) => make(size, (ctx, s) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.22, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
});

export const glyphSprite = (glyph, colour, size = 32) => make(size, (ctx, s) => {
  ctx.font = `800 ${s * 0.95}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(glyph, s / 2, s / 2);
});
