// The celebration on one timeline: flash and countdown, fireworks, the words
// "Happy New Year 2027" built from characters, then those characters break
// apart and settle into the living portrait.
import { buildCells } from '../portrait.js';
import { createRenderer } from '../renderer.js';
import { GOLD, PARTY, ROSE, SILVER, glyphSprite, heartSprite } from '../sprites.js';
import { REVEAL_END, clamp, lerp, smoothstep } from '../timeline.js';
import { createFireworks } from './fireworks.js';
import { createGiftBurst } from './giftBurst.js';
import { wordsFor } from '../words.js';
import { between, confetti, createPool, pick } from './particles.js';

const BOOM = 3; // countdown ends
const WORDS_FROM = 3.3;
const BREAK = 8.4; // the words come apart
const PORTRAIT = 9.2; // the portrait's own clock starts
const MESSAGE_AT = PORTRAIT + 7.6;
const REPLAY_AT = PORTRAIT + 10.5;
const GIFTS_AT = PORTRAIT + 11; // after a moment with the portrait and message
const BURST = 0.9; // flying outward
const FALL = 1.35; // falling into place
const MAX_PARTICLES = 3200;
const FONT = 'Poppins, system-ui, sans-serif';

const easeOut = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

/** Every way the name was written: "Meera", "மீரா", "मीरा"… */
const namesOf = (gift) => [gift.name, ...String(gift.nameVariants ?? '').split(/[,\n]/)]
  .map((n) => n.trim())
  .filter(Boolean);

/** Splits into visible letters, so Tamil or Hindi vowel signs stay attached. */
const lettersOf = (text) => (Intl.Segmenter
  ? Array.from(new Intl.Segmenter().segment(text), (s) => s.segment)
  : Array.from(text)
).filter((c) => c.trim());

/** Refills the big letters with the name, written small, over and over. */
function fillWithNames(canvas, names) {
  const ctx = canvas.getContext('2d');
  const size = clamp(Math.min(canvas.width, canvas.height) * 0.022, 9, 15);
  const text = document.createElement('canvas');
  text.width = canvas.width;
  text.height = canvas.height;
  const tctx = text.getContext('2d');
  tctx.font = `800 ${size}px ${FONT}`;
  tctx.fillStyle = '#fff';
  tctx.textBaseline = 'top';
  let next = 0;
  for (let y = 0, row = 0; y < text.height; y += size * 1.05, row++) {
    for (let x = -((row * 17) % 40); x < text.width;) {
      const word = names[next++ % names.length];
      tctx.fillText(word, x, y);
      x += tctx.measureText(word).width + size * 0.3;
    }
  }
  // Keep each line's colour, but only where the name was written; a faint
  // copy of the solid letters stays behind so the words still read at once.
  const solid = document.createElement('canvas');
  solid.width = canvas.width;
  solid.height = canvas.height;
  solid.getContext('2d').drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(text, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.globalAlpha = 0.2;
  ctx.drawImage(solid, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Draws the three lines and returns evenly spread points inside the letters. */
function writeWords(w, h, wanted) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const lines = [['HAPPY', 0.17, SILVER], ['NEW YEAR', 0.19, GOLD], ['2027', 0.3, ROSE]];
  const sized = lines.map(([text, height, colour]) => {
    let size = Math.min(w, h * 0.75) * height * 1.7;
    ctx.font = `800 ${size}px ${FONT}`;
    size *= Math.min(1, (w * 0.9) / ctx.measureText(text).width);
    return { text, size, colour };
  });
  let y = (h - sized.reduce((sum, l) => sum + l.size * 0.92, 0)) * 0.45;
  ctx.textAlign = 'center';
  for (const line of sized) {
    y += line.size * 0.92;
    ctx.font = `800 ${line.size}px ${FONT}`;
    ctx.fillStyle = line.colour;
    ctx.fillText(line.text, w / 2, y - line.size * 0.08);
  }
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let filled = 0;
  for (let i = 3; i < data.length; i += 16) if (data[i] > 128) filled++;
  const step = Math.max(3, Math.sqrt((filled * 4) / wanted));
  const points = [];
  for (let py = step / 2; py < canvas.height; py += step) {
    for (let px = step / 2; px < canvas.width; px += step) {
      const o = (Math.floor(py) * canvas.width + Math.floor(px)) * 4;
      if (data[o + 3] <= 128) continue;
      // The nearest line colour decides which sprite to use.
      const colour = data[o + 2] > 200 ? 0 : data[o + 1] > 150 ? 1 : 2;
      points.push({ x: px, y: py, colour });
    }
  }
  return { canvas, points, step };
}

/**
 * @param gift manifest, @param photo decoded portrait
 * @param onCue (name) => void, 'message' and 'replay', once per play
 */
export function createShow({ gift, photo, gifts = [], quality, still, onCue }) {
  const presents = gifts.length
    ? createGiftBurst({ gifts, title: wordsFor(gift, 'giftsTitle'), quality, still })
    : null;
  const names = namesOf(gift);
  // The flying characters are the letters of the name.
  const letters = [...new Set(names.flatMap(lettersOf))].slice(0, 40);
  if (!letters.length) letters.push('♥');
  const glyphs = [SILVER, GOLD, ROSE].map((c) => letters.map((g) => glyphSprite(g, c)));
  const hearts = [heartSprite(ROSE, 64), heartSprite(GOLD, 64)];
  const fireworks = createFireworks({ quality });
  const pool = createPool(Math.round(420 * quality));
  const crop = {
    x: 0, y: 0, w: photo.naturalWidth || photo.width, h: photo.naturalHeight || photo.height,
  };
  const portrait = document.createElement('canvas');
  const portraitCtx = portrait.getContext('2d');
  const settings = {
    likeness: gift.likeness ?? 0.45, theme: gift.theme ?? 'original',
    glow: 0.4, zoom: 1.3, caption: '', subtitle: '',
  };

  let w = 0;
  let h = 0;
  let renderer = null;
  let cells = null;
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let words = null;
  let flyers = [];
  let sky;
  let t = 0;
  let elapsed = 0; // seconds since the previous frame
  let frozen = still;
  let cued = new Set();
  let booms = 0;
  let slow = 0; // smoothed frame time
  let share = 1; // part of the particles drawn; lowered on slow phones

  function buildPortrait(dpr) {
    const aspect = crop.w / crop.h;
    const bw = Math.min(w, h * aspect);
    const bh = bw / aspect;
    box = { x: (w - bw) / 2, y: (h - bh) * 0.3, w: bw, h: bh };
    const scale = Math.min(dpr, 1.6, 900 / Math.min(bw, bh));
    const pw = Math.round(bw * scale);
    const ph = Math.round(bh * scale);
    const detail = Math.round((Math.min(bw, bh) < 600 ? 120 : 165) * Math.sqrt(quality));
    cells = buildCells(
      { photo, crop, marks: gift.marks },
      { detail, contrast: 1.05, fade: 0.45 },
    );
    if (renderer) {
      renderer.resize(pw, ph);
      renderer.setCells(cells);
    } else {
      portrait.width = pw;
      portrait.height = ph;
      renderer = createRenderer(portrait, cells, settings, { arrivals: false, floorGlow: false });
    }
  }

  function buildFlyers() {
    words = writeWords(w, h, MAX_PARTICLES * quality);
    fillWithNames(words.canvas, names);
    const { order, delay, cols, rows } = cells;
    // Highest letters go to the highest parts of the face, so paths flow.
    const points = [...words.points].sort((a, b) => a.y + between(-h, h) * 0.08 - b.y);
    flyers = points.map((point, k) => {
      const i = order[Math.floor((k / points.length) * order.length)];
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.min(w, h) * between(0.08, 0.5);
      const land = PORTRAIT + delay[i];
      return {
        ...point,
        glyph: k % letters.length,
        fromX: between(-0.2, 1.2) * w,
        fromY: between(-0.2, 1.2) * h,
        start: WORDS_FROM + Math.random() * 0.9,
        travel: between(0.9, 1.5),
        burstX: clamp(point.x + Math.cos(angle) * reach, 0, w),
        burstY: point.y + Math.sin(angle) * reach - h * 0.12,
        leave: Math.max(BREAK + BURST, land - FALL),
        land,
        toX: box.x + (((i % cols) + 0.5) / cols) * box.w,
        toY: box.y + ((((i / cols) | 0) + 0.5) / rows) * box.h,
        wobble: Math.random() * 7,
      };
    });
  }

  function drawFlyers(ctx) {
    const big = words.step * 1.45;
    const small = Math.max(3, (box.w / cells.cols) * 1.6);
    ctx.globalCompositeOperation = 'lighter';
    const count = Math.floor(flyers.length * share);
    for (let k = 0; k < count; k++) {
      // Spread the skipped ones evenly over the words.
      const f = flyers[share < 1 ? Math.floor(k / share) : k];
      if (t < f.start || t >= f.land) continue;
      // While the words hold, the crisp written names take over.
      const held = t < BREAK ? 1 - smoothstep(4.6, 5.8, t) : smoothstep(BREAK, BREAK + 0.25, t);
      if (held <= 0) continue;
      let x;
      let y;
      let size = big;
      let alpha = 1;
      if (t < BREAK) {
        const p = easeOut(clamp((t - f.start) / f.travel));
        x = lerp(f.fromX, f.x, p);
        y = lerp(f.fromY, f.y, p);
        alpha = p * (0.82 + 0.18 * Math.sin(t * 5 + f.wobble));
      } else {
        const out = easeOut(clamp((t - BREAK) / BURST));
        x = lerp(f.x, f.burstX, out) + Math.sin(t * 2.2 + f.wobble) * 7 * out;
        y = lerp(f.y, f.burstY, out) + Math.cos(t * 1.8 + f.wobble) * 7 * out;
        const p = easeInOut(clamp((t - f.leave) / (f.land - f.leave)));
        x = lerp(x, f.toX, p);
        y = lerp(y, f.toY, p);
        size = lerp(big, small, Math.max(p, out * 0.5));
        alpha = lerp(0.95, 0.7, p);
      }
      ctx.globalAlpha = alpha * held;
      ctx.drawImage(glyphs[f.colour][f.glyph], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Softens the portrait's edges so it melts into the night sky. */
  function feather() {
    const { width: pw, height: ph } = portrait;
    const edges = [
      [0, 0, pw * 0.1, 0, 0, 0, pw * 0.1, ph],
      [pw, 0, pw * 0.9, 0, pw * 0.9, 0, pw * 0.1, ph],
      [0, 0, 0, ph * 0.06, 0, 0, pw, ph * 0.06],
      [0, ph, 0, ph * 0.86, 0, ph * 0.86, pw, ph * 0.14],
    ];
    for (const [x0, y0, x1, y1, x, y, rw, rh] of edges) {
      const g = portraitCtx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      portraitCtx.fillStyle = g;
      portraitCtx.fillRect(x, y, rw, rh);
    }
  }

  function celebrate() {
    confetti(pool, w, h, Math.round(170 * quality));
    for (let i = 0; i < 26 * quality; i++) {
      pool.add({
        x: Math.random() * w, y: h + Math.random() * h * 0.3, image: pick(hearts),
        vx: between(-0.03, 0.03) * w, vy: -between(0.18, 0.4) * h,
        size: Math.min(w, h) * between(0.04, 0.08), life: between(3, 5),
      });
    }
    for (let i = 0; i < 5; i++) fireworks.launch();
  }

  // Mouse or finger on the portrait: characters scatter and light up.
  const pointer = { x: 0, y: 0, inside: false, glow: 0 };
  const onPointer = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
  };
  const onPointerGone = (e) => {
    if (e.type === 'pointerup' && e.pointerType === 'mouse') return;
    pointer.inside = false;
  };
  const listeners = {
    pointermove: onPointer, pointerdown: onPointer, pointerup: onPointerGone, pointercancel: onPointerGone,
  };
  for (const [type, fn] of Object.entries(listeners)) window.addEventListener(type, fn);
  document.documentElement.addEventListener('pointerleave', onPointerGone);

  function drawGlow(ctx) {
    if (pointer.glow < 0.01) return;
    const r = Math.max(70, Math.min(box.w, box.h) * 0.2);
    const paint = (mode, alpha, inner) => {
      const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = alpha * pointer.glow;
      ctx.fillStyle = g;
      ctx.fillRect(pointer.x - r, pointer.y - r, r * 2, r * 2);
    };
    paint('color-dodge', 0.75, 'rgb(190,170,120)'); // brightens the characters
    paint('lighter', 0.38, GOLD); // and a warm halo
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function cue(name, at) {
    if (t >= at && !cued.has(name)) {
      cued.add(name);
      onCue(name);
    }
  }

  return {
    resize(width, height, dpr) {
      w = width;
      h = height;
      sky = null;
      fireworks.resize(w, h);
      buildPortrait(dpr);
      buildFlyers();
      presents?.resize(w, h);
    },
    showGifts(visible) {
      presents?.show(visible);
    },
    /** Starts from the countdown again, with motion. */
    replay() {
      frozen = false;
      t = 0;
      booms = 0;
      cued = new Set();
      pool.clear();
      renderer?.seek(0);
      presents?.show(false, true);
    },
    update(dt) {
      if (!renderer) return;
      elapsed = dt;
      pointer.glow = lerp(pointer.glow, pointer.inside ? 1 : 0, Math.min(1, dt * 9));
      presents?.update(dt);
      if (frozen) {
        t = PORTRAIT + REVEAL_END;
        if (presents) cue('giftsReady', 0);
        cue('message', 0);
        cue('replay', 0);
        return;
      }
      t += dt;
      if (dt) slow = lerp(slow || dt, dt, 0.05);
      if (slow > 0.028 && share > 0.4) {
        share -= 0.2;
        slow = 0.02;
      }
      if (t >= BOOM && booms === 0) {
        booms = 1;
        celebrate();
      }
      if (t >= PORTRAIT + 5 && booms === 1) {
        booms = 2; // a shower as the face completes
        confetti(pool, w, h, Math.round(80 * quality));
      }
      let every = 0;
      if (t > BOOM) every = t < BREAK ? 0.45 : t < MESSAGE_AT ? 1.4 : 1.9;
      fireworks.update(dt, every);
      pool.update(dt);
      cue('message', MESSAGE_AT);
      cue('replay', REPLAY_AT);
      if (presents && t >= GIFTS_AT && !cued.has('gifts')) {
        presents.show(true, true);
        cue('gifts', GIFTS_AT);
      }
    },
    draw(ctx) {
      if (!renderer) return;
      if (!sky) {
        sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#02030a');
        sky.addColorStop(1, '#0a1234');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      if (!frozen) fireworks.draw(ctx, t > 5 && t < BREAK ? 0.4 : t < PORTRAIT ? 1 : 0.45);

      const local = t - PORTRAIT;
      if (local >= 0) {
        if (pointer.inside) {
          renderer.point((pointer.x - box.x) / box.w, (pointer.y - box.y) / box.h);
        } else renderer.point(null);
        renderer.advance(local, elapsed);
        feather();
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(portrait, box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'source-over';
      }

      const solid = smoothstep(4.6, 5.8, t) * (1 - smoothstep(BREAK, BREAK + 0.4, t));
      if (solid > 0) {
        ctx.globalAlpha = solid;
        ctx.drawImage(words.canvas, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      if (local >= 0 && !presents?.visible) drawGlow(ctx);
      if (!frozen) {
        drawFlyers(ctx);
        // Confetti steps back while the words are being read.
        pool.draw(ctx, t > 5 && t < BREAK ? 0.3 : t < PORTRAIT + 3 ? 1 : 0.6);
      }
      presents?.draw(ctx);

      if (t < BOOM) {
        const number = 3 - Math.floor(t);
        const p = t % 1;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(1.35 - easeOut(Math.min(1, p * 2.5)) * 0.35, 1.35 - easeOut(Math.min(1, p * 2.5)) * 0.35);
        ctx.globalAlpha = 1 - smoothstep(0.65, 1, p);
        ctx.font = `800 ${Math.min(w, h) * 0.62}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = [ROSE, SILVER, GOLD][number - 1];
        ctx.fillText(String(number), 0, 0);
        ctx.restore();
      }
      // Flash as the screen opens, and a smaller one on zero.
      const flash = frozen ? 0 : Math.max(1 - t / 0.5, t >= BOOM ? 0.7 * (1 - (t - BOOM) / 0.45) : 0);
      if (flash > 0) {
        ctx.globalAlpha = Math.min(1, flash);
        ctx.fillStyle = PARTY[4];
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    },
    destroy() {
      for (const [type, fn] of Object.entries(listeners)) window.removeEventListener(type, fn);
      document.documentElement.removeEventListener('pointerleave', onPointerGone);
      renderer?.destroy();
      renderer = null;
    },
  };
}
