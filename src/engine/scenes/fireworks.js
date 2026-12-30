import { PARTY, glowSprite } from '../sprites.js';
import { between, createPool, pick } from './particles.js';

export function createFireworks({ quality }) {
  const sprites = PARTY.map((c) => glowSprite(c));
  const pool = createPool(Math.round(900 * quality));
  let rockets = [];
  let w = 0;
  let h = 0;
  let wait = 0;

  function explode(x, y, image) {
    const unit = Math.min(w, h);
    const count = Math.round(70 * quality);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const v = unit * (i % 3 ? between(0.45, 0.62) : between(0.15, 0.3));
      pool.add({
        x, y, image, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        gravity: unit * 0.14, drag: 1.3, life: between(1.1, 1.9), size: unit * between(0.014, 0.028),
      });
    }
  }

  return {
    resize(width, height) {
      w = width;
      h = height;
    },
    launch() {
      rockets.push({
        x: between(0.12, 0.88) * w, y: h * 1.02, top: between(0.12, 0.45) * h,
        image: pick(sprites),
      });
    },
    /** @param every seconds between rockets, 0 for none */
    update(dt, every) {
      if (every) {
        wait -= dt;
        if (wait <= 0) {
          this.launch();
          wait = every * between(0.6, 1.4);
        }
      }
      rockets = rockets.filter((r) => {
        r.y -= h * 0.9 * dt;
        pool.add({ x: r.x + between(-1, 1), y: r.y, image: r.image, life: 0.35, size: Math.min(w, h) * 0.018 });
        if (r.y > r.top) return true;
        explode(r.x, r.y, r.image);
        return false;
      });
      pool.update(dt);
    },
    draw(ctx, strength) {
      ctx.globalCompositeOperation = 'lighter';
      pool.draw(ctx, strength);
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}
