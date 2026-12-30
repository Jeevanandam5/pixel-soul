// Quiet drifting dust behind the intro and the notice.
import { GOLD, ROSE, SILVER, glowSprite } from '../sprites.js';
import { between, pick } from './particles.js';

export function createDrift({ quality, still }) {
  const sprites = [glowSprite(SILVER), glowSprite(GOLD), glowSprite(ROSE)];
  let dots = [];
  let petals = [];
  let w = 0;
  let h = 0;
  return {
    resize(width, height) {
      w = width;
      h = height;
      dots = Array.from({ length: Math.round(90 * quality) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: Math.min(w, h) * between(0.006, 0.022),
        speed: between(0.008, 0.035) * h,
        phase: Math.random() * 7,
        image: pick(sprites),
      }));
      petals = Array.from({ length: still ? 0 : Math.round(16 * quality) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: between(5, 11),
        speed: between(0.025, 0.07) * h,
        turn: Math.random() * 7,
        alpha: between(0.25, 0.7),
      }));
    },
    update(dt) {
      if (still) return;
      for (const p of petals) {
        p.turn += dt;
        p.y += p.speed * dt;
        p.x += Math.sin(p.turn) * 18 * dt;
        if (p.y > h + p.size) {
          p.y = -p.size;
          p.x = Math.random() * w;
        }
      }
      for (const d of dots) {
        d.phase += dt;
        d.y -= d.speed * dt;
        d.x += Math.sin(d.phase * 0.7) * w * 0.006 * dt;
        if (d.y < -d.size) {
          d.y = h + d.size;
          d.x = Math.random() * w;
        }
      }
    },
    draw(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (const d of dots) {
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(d.phase * 1.6);
        ctx.drawImage(d.image, d.x, d.y, d.size, d.size);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#a3102c';
      for (const p of petals) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * (0.3 + 0.35 * Math.abs(Math.sin(p.turn * 1.4))), p.turn, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
