// What was caught in the game, handed over as gifts: one rocket each, a burst
// like a cracker, and the gift pops out of it and stays, moving.
import { GOLD, PARTY, glowSprite } from '../sprites.js';
import { drawItem } from './items.js';
import { between, burst, createPool, pick } from './particles.js';

const GAP = 0.55; // seconds between one gift and the next
const RISE = 0.45; // rocket flight
const FIRST = 0.5;
const FONT = 'Poppins, system-ui, sans-serif';

/** Grows past its size and settles back. */
const pop = (p) => (p >= 1 ? 1 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);

/** @param gifts [{item, count}] in the order they were first caught */
export function createGiftBurst({ gifts, title, quality, still }) {
  const pool = createPool(Math.round(700 * quality));
  const sparks = PARTY.map((colour) => glowSprite(colour));
  const tints = new Map();
  const spark = (colour) => {
    if (!tints.has(colour)) tints.set(colour, glowSprite(colour));
    return tints.get(colour);
  };
  let w = 0;
  let h = 0;
  let cell = 0;
  let slots = [];
  let head = 0; // y of the title
  let t = 0;
  let fade = 0;
  let on = false;

  function layout() {
    const reserved = h < 520 ? 160 : 250; // the name and message sit below
    const top = Math.max(64, h * 0.09) + 34;
    const width = Math.min(w - 16, 1000);
    const height = Math.max(120, h - reserved - top);
    head = top - 22;
    let best = { cols: 1, rows: gifts.length, size: 0 };
    for (let cols = 1; cols <= gifts.length; cols++) {
      const rows = Math.ceil(gifts.length / cols);
      const size = Math.min(width / cols, height / rows);
      if (size > best.size) best = { cols, rows, size };
    }
    cell = Math.min(best.size, 170);
    const startY = top + (height - best.rows * cell) / 2;
    slots = gifts.map((_, i) => {
      const row = Math.floor(i / best.cols);
      const inRow = Math.min(best.cols, gifts.length - row * best.cols); // centre the last row
      return {
        x: w / 2 + ((i % best.cols) - (inRow - 1) / 2) * cell,
        y: startY + (row + 0.5) * cell,
        from: w / 2 + between(-0.35, 0.35) * w,
        burst: false,
        phase: i * 1.7,
      };
    });
  }

  function explode(slot, { item }) {
    slot.burst = true;
    if (still) return;
    const unit = Math.min(w, h);
    burst(pool, slot.x, slot.y, spark(item.tint), Math.round(46 * quality), cell * 3.2, unit * 1.2);
    burst(pool, slot.x, slot.y, pick(sparks), Math.round(26 * quality), cell * 2, unit);
  }

  return {
    get visible() {
      return on;
    },
    resize(width, height) {
      w = width;
      h = height;
      layout();
    },
    /** Shows the gifts; `again` plays the crackers from the first one. */
    show(visible, again = false) {
      on = visible;
      if (again) {
        t = 0;
        fade = 0;
        pool.clear();
        for (const slot of slots) slot.burst = false;
      }
    },
    update(dt) {
      fade = Math.max(0, Math.min(1, fade + (on ? dt : -dt) * 2.5));
      pool.update(dt);
      if (!on) return;
      t += dt;
      slots.forEach((slot, i) => {
        if (!slot.burst && (still || t >= FIRST + i * GAP + RISE)) explode(slot, gifts[i]);
      });
    },
    draw(ctx) {
      if (fade <= 0) return;
      // Dim the portrait so the gifts stand out.
      ctx.fillStyle = `rgba(3,4,14,${0.78 * fade})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = GOLD;
      ctx.font = `800 ${Math.min(28, w * 0.07)}px ${FONT}`;
      ctx.fillText(title, w / 2, head, w - 32);

      slots.forEach((slot, i) => {
        const { item, count } = gifts[i];
        const since = still ? 9 : t - (FIRST + i * GAP + RISE);
        if (since < -RISE) return;
        if (since < 0) {
          // the rocket on its way up
          const p = 1 - (-since / RISE) ** 2;
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 8; k++) {
            const q = Math.max(0, p - k * 0.035);
            const size = 18 - k * 1.8;
            ctx.globalAlpha = fade * (1 - k / 9);
            ctx.drawImage(spark(item.tint), slot.from + (slot.x - slot.from) * q - size / 2, h + (slot.y - h) * q - size / 2, size, size);
          }
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = fade;
          return;
        }
        if (since < 0.5 && !still) {
          // flash ring of the cracker
          ctx.globalAlpha = fade * (1 - since / 0.5);
          ctx.strokeStyle = item.tint;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(slot.x, slot.y, cell * (0.2 + since * 1.4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
        const grow = still ? 1 : pop(Math.min(1, since / 0.55));
        const size = (cell * 0.72 * grow) / item.scale;
        if (size > 0) drawItem(ctx, item, slot.x, slot.y - cell * 0.06, size, t * 2.4 + slot.phase, still);
        ctx.globalAlpha = fade;
        // Dancers wear their own name tag.
        const label = item.frames ? '' : item.label;
        const text = `${label}${count > 1 ? ` ×${count}` : ''}`.trim();
        if (text) {
          ctx.font = `800 ${Math.max(10, Math.min(15, cell * 0.12))}px ${FONT}`;
          ctx.fillStyle = '#fff';
          ctx.fillText(text, slot.x, slot.y + cell * 0.42, cell - 6);
        }
      });
      ctx.globalCompositeOperation = 'lighter';
      pool.draw(ctx, fade);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
  };
}
