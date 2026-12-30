// A small pool of particles: confetti, sparks and hearts.
import { PARTY } from '../sprites.js';

export function createPool(max) {
  let items = [];
  return {
    get size() {
      return items.length;
    },
    add(p) {
      if (items.length < max) items.push({ age: 0, vx: 0, vy: 0, gravity: 0, drag: 0, spin: 0, angle: 0, ...p });
    },
    update(dt) {
      let n = 0;
      for (const p of items) {
        p.age += dt;
        if (p.age >= p.life) continue;
        const slow = 1 - p.drag * dt;
        p.vx *= slow;
        p.vy = p.vy * slow + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        items[n++] = p;
      }
      items.length = n;
    },
    draw(ctx, strength = 1) {
      for (const p of items) {
        const fade = Math.min(1, (p.life - p.age) / (p.life * 0.35));
        ctx.globalAlpha = fade * strength * (p.alpha ?? 1);
        if (p.image) {
          ctx.drawImage(p.image, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        } else {
          // Confetti: a flat piece that flips as it turns.
          ctx.fillStyle = p.colour;
          const w = p.size * Math.abs(Math.cos(p.angle)) + 1;
          ctx.fillRect(p.x - w / 2, p.y - p.size * 0.3, w, p.size * 0.6);
        }
      }
      ctx.globalAlpha = 1;
    },
    clear() {
      items = [];
    },
  };
}

export const pick = (list) => list[(Math.random() * list.length) | 0];
export const between = (a, b) => a + Math.random() * (b - a);

export function burst(pool, x, y, image, count, speed, unit) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * Math.sqrt(Math.random());
    pool.add({
      x, y, image, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      gravity: unit * 0.25, drag: 1.6, life: between(0.8, 1.8), size: unit * between(0.012, 0.028),
    });
  }
}

export function confetti(pool, w, h, count) {
  const unit = Math.min(w, h);
  for (let i = 0; i < count; i++) {
    pool.add({
      x: Math.random() * w, y: -Math.random() * h * 0.5, colour: pick(PARTY),
      vx: between(-0.08, 0.08) * w, vy: between(0.1, 0.35) * h, gravity: h * 0.06, drag: 0.35,
      spin: between(-9, 9), angle: Math.random() * 6, size: unit * between(0.014, 0.026), life: between(3, 5.5),
    });
  }
}
