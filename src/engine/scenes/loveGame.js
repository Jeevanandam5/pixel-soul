// "Catch your favourites to reach 2027". No DOM here: the screen feeds it input.
import { ROSE, GOLD, brokenHeartSprite, glowSprite } from '../sprites.js';
import { createItems, drawItem } from './items.js';
import { between, burst, createPool } from './particles.js';

export const TARGET = 20;
const SPAWN_EVERY = 0.9; // seconds between hearts
const BROKEN_SHARE = 0.22;
const FALL_TIME = 2.7; // seconds from top to basket

/** @param onScore (score) => void, only called when it changes */
export function createLoveGame({ quality, still, pictures, extras, onScore }) {
  let items = null; // drawn on first resize, when the fonts are ready
  let bag = []; // shuffled, so everything shows up before anything repeats
  let names = []; // "Vodka", "Jimin"… floating up after a catch
  const caught = new Map(); // id → {item, count}, handed over at the end
  const bad = brokenHeartSprite();
  const sparks = [glowSprite(ROSE), glowSprite(GOLD)];
  const pool = createPool(Math.round(260 * quality));

  let w = 0;
  let h = 0;
  let unit = 0;
  let basket = 0.5; // centre, share of width
  let steer = 0; // -1, 0 or 1 from the arrow keys
  let hearts = [];
  let wait = 0.4;
  let score = 0;
  let dry = 0; // hearts missed in a row
  let shake = 0;

  const size = () => unit * 0.19;
  const nextItem = () => {
    if (!bag.length) bag = items.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
    return bag.pop();
  };
  const half = () => Math.max(unit * 0.17, 48); // half the basket's width
  const lineY = () => h - Math.max(h * 0.14, half() * 1.1 + 40);
  /** Keeps the whole basket on screen. */
  const inside = (x) => Math.min(1 - half() / w, Math.max(half() / w, x));

  function spawn() {
    const broken = Math.random() < BROKEN_SHARE && hearts.every((x) => !x.broken);
    let x = between(0.1, 0.9);
    // Someone who keeps missing gets hearts closer to the basket.
    if (!broken && dry >= 2) x = Math.min(0.9, Math.max(0.1, basket + between(-0.18, 0.18)));
    hearts.push({
      x, y: -0.08, broken, speed: between(0.92, 1.1) / FALL_TIME,
      item: broken ? null : nextItem(), phase: Math.random() * 6,
    });
  }

  function change(by) {
    const next = Math.min(TARGET, Math.max(0, score + by));
    if (next === score) return;
    score = next;
    onScore(score);
  }

  return {
    get score() {
      return score;
    },
    /** Everything caught, in the order it was first caught. */
    get caught() {
      return [...caught.values()];
    },
    resize(width, height) {
      w = width;
      h = height;
      unit = Math.min(w, h * 0.7);
      items ??= createItems(pictures, extras);
    },
    moveTo(share) {
      basket = inside(share);
    },
    steer(direction) {
      steer = direction;
    },
    update(dt) {
      pool.update(dt);
      shake = Math.max(0, shake - dt);
      names = names.filter((n) => (n.age += dt) < 1);
      basket = inside(basket + steer * dt * 1.1);
      if (score >= TARGET || !items) return;
      wait -= dt;
      if (wait <= 0) {
        spawn();
        wait += SPAWN_EVERY;
      }
      const catchY = lineY() / h;
      hearts = hearts.filter((heart) => {
        const before = heart.y;
        heart.y += heart.speed * dt * catchY;
        heart.phase += dt * 2.4;
        const crossed = before < catchY && heart.y >= catchY;
        if (crossed && Math.abs(heart.x - basket) * w < half() + size() * 0.25) {
          const x = heart.x * w;
          if (heart.broken) {
            change(-1);
            shake = still ? 0 : 0.35;
          } else {
            dry = 0;
            change(1);
            const had = caught.get(heart.item.id);
            caught.set(heart.item.id, { item: heart.item, count: (had?.count ?? 0) + 1 });
            names.push({ text: heart.item.label, colour: heart.item.tint, x, age: 0 });
            burst(pool, x, lineY(), sparks[(Math.random() * 2) | 0], still ? 0 : Math.round((heart.item.own ? 44 : 22) * quality), unit * 0.8, unit * 1.3);
          }
          return false;
        }
        if (crossed && !heart.broken) dry += 1;
        return heart.y < 1.1;
      });
    },
    draw(ctx) {
      const s = size();
      for (const heart of hearts) {
        const sway = Math.sin(heart.phase) * s * 0.08;
        const x = heart.x * w + sway;
        const y = heart.y * h;
        if (heart.broken) ctx.drawImage(bad, x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84);
        else drawItem(ctx, heart.item, x, y, s, heart.phase, still);
      }
      // Basket
      const x = basket * w + (shake ? Math.sin(shake * 70) * 8 : 0);
      const y = lineY();
      const half_ = half();
      const depth = half_ * 0.85;
      ctx.lineCap = 'round';
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = Math.max(3, unit * 0.012);
      ctx.beginPath();
      ctx.ellipse(x, y, half_ * 0.72, depth * 0.62, 0, Math.PI, 0); // handle
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - half_, y);
      ctx.lineTo(x - half_ * 0.68, y + depth);
      ctx.quadraticCurveTo(x, y + depth * 1.18, x + half_ * 0.68, y + depth);
      ctx.lineTo(x + half_, y);
      ctx.closePath();
      ctx.fillStyle = shake ? '#3a2430' : '#2a2214';
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, unit * 0.005);
      ctx.beginPath();
      for (const k of [-0.5, 0, 0.5]) {
        ctx.moveTo(x + k * half_, y);
        ctx.lineTo(x + k * half_ * 0.7, y + depth);
      }
      ctx.moveTo(x - half_ * 0.84, y + depth * 0.5);
      ctx.lineTo(x + half_ * 0.84, y + depth * 0.5);
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      pool.draw(ctx);
      ctx.globalCompositeOperation = 'source-over';
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.max(18, unit * 0.055)}px Poppins, system-ui, sans-serif`;
      for (const n of names) {
        ctx.globalAlpha = 1 - n.age ** 3;
        ctx.fillStyle = n.colour;
        ctx.fillText(`+1 ${n.text}`, Math.min(w - 70, Math.max(70, n.x)), y - depth * 0.9 - n.age * 60);
      }
      ctx.globalAlpha = 1;
    },
  };
}
