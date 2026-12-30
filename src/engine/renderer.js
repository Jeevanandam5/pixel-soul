import { paintLids, lidClosure } from './blink.js';
import { createBloom } from './bloom.js';
import { renderCaption } from './caption.js';
import { STREAK_CELLS, createAtlas, createStreaks } from './glyphAtlas.js';
import { drawFalling, drawRain, flickerGlyph } from './particles.js';
import { REGION } from './regions.js';
import { createColourMap } from './themes.js';
import { createUnderlay } from './underlay.js';
import {
  BREATH_PERIOD, CAPTION_FADE, CAPTION_IN, FALL_MAX, FLICKER_SHARE, FLICKER_STEP, LOCK_GLOW,
  PHASE1_END, REVEAL_END, clamp, hash, lerp, livingAmount, smoothstep, zoomProgress,
} from './timeline.js';

const MAX_LAYER_PIXELS = 5.5e6;
const SLOW_FRAME = 27; // ms; under ~37 fps counts as dropping frames
const PERF_WINDOW = 50; // frames per measurement

/**
 * Draws the experience on `canvas`.
 *
 * Settled characters live on a hidden layer and are stamped there once. A frame
 * then copies that layer through the camera and draws only what moves.
 *
 * @param settings {likeness, glow, zoom, theme, caption, subtitle}
 * @param options {interactive, onPlaying(bool), onSlow(ms), arrivals: false when the
 *        caller draws the falling characters itself; floorGlow: false to leave out
 *        the blue light at the bottom}
 */
export function createRenderer(canvas, initialCells, initialSettings, options = {}) {
  let ctx = canvas.getContext('2d', { alpha: false });
  let scratch; // used while the pointer is on the picture
  const layer = document.createElement('canvas');
  const layerCtx = layer.getContext('2d');
  const bloom = createBloom();

  let cells = initialCells;
  let settings = { ...initialSettings };
  let atlas;
  let streaks;
  let colours;
  let coloursClosed;
  let underlay;
  let underlayClosed;
  let caption;
  let bottomGlow;
  let W = canvas.width;
  let H = canvas.height;

  // Playback
  let time = 0;
  let playing = false;
  let raf = 0;
  let lastNow = 0;
  let destroyed = false;
  const listeners = new Set();

  // Layer state
  let settled = 0;
  let shownGlyph;
  let shownBright;
  let flickering = [];
  let flickerStep = -1;
  let closure = 0;

  // Characters pushed by the pointer (offsets in cell widths)
  const pointer = { x: 0, y: 0, inside: false };
  let pushed = [];
  let isPushed;
  let offX;
  let offY;
  let velX;
  let velY;

  // ---- Hidden layer ------------------------------------------------------

  function buildLayer() {
    const { cols, rows } = cells;
    let scale = Math.max(1, Math.min(1.25, settings.zoom));
    scale = Math.min(scale, Math.sqrt(MAX_LAYER_PIXELS / (W * H)));
    const cw = Math.max(3, Math.round((W / cols) * scale));
    const ch = Math.max(5, Math.round((H / rows) * scale));
    if (!atlas || atlas.cw !== cw || atlas.ch !== ch) {
      atlas = createAtlas(cw, ch);
      streaks = createStreaks(atlas);
    }
    layer.width = cols * cw;
    layer.height = rows * ch;
    clearLayerState();
  }

  function clearLayerState() {
    layerCtx.clearRect(0, 0, layer.width, layer.height);
    settled = 0;
    shownGlyph = Uint8Array.from(cells.glyph);
    shownBright = Float32Array.from(cells.bright);
    flickering = [];
    flickerStep = -1;
    closure = 0;
    pushed = [];
    isPushed = new Uint8Array(cells.count);
    offX = new Float32Array(cells.count);
    offY = new Float32Array(cells.count);
    velX = new Float32Array(cells.count);
    velY = new Float32Array(cells.count);
  }

  function draw(i) {
    if (shownBright[i] <= 0) return;
    const { cw, ch } = atlas;
    layerCtx.globalAlpha = Math.min(1, shownBright[i]);
    layerCtx.drawImage(
      atlas.canvas, shownGlyph[i] * cw, 0, cw, ch,
      (i % cells.cols) * cw, ((i / cells.cols) | 0) * ch, cw, ch,
    );
  }

  function erase(i) {
    const { cw, ch } = atlas;
    layerCtx.clearRect((i % cells.cols) * cw, ((i / cells.cols) | 0) * ch, cw, ch);
  }

  function stamp(i, glyph, bright) {
    shownGlyph[i] = glyph;
    shownBright[i] = bright;
    if (isPushed[i]) return; // drawn separately until it is back in place
    erase(i);
    draw(i);
  }

  const restore = (i) => stamp(i, cells.glyph[i], cells.bright[i]);

  function settle(t) {
    const { order, delay } = cells;
    if (settled > 0 && delay[order[settled - 1]] > t) clearLayerState(); // went back in time
    while (settled < order.length && delay[order[settled]] <= t) draw(order[settled++]);
  }

  function flicker(t) {
    const step = t < PHASE1_END ? -1 : Math.floor(t / FLICKER_STEP);
    if (step === flickerStep) return;
    flickerStep = step;
    flickering.forEach(restore);
    flickering = [];
    if (step < 0) return;
    const { order, region, bright } = cells;
    const n = Math.round(order.length * FLICKER_SHARE);
    for (let k = 0; k < n; k++) {
      const i = order[(hash(step, k) * order.length) | 0];
      if (region[i] === REGION.LEFT_EYE || region[i] === REGION.RIGHT_EYE) continue;
      stamp(i, flickerGlyph(i, step), Math.min(1, bright[i] * 1.2));
      flickering.push(i);
    }
  }

  function blink(t) {
    const next = cells.eyes.length ? lidClosure(t) : 0;
    if (next === closure) return;
    closure = next;
    paintLids(cells, closure, stamp);
  }

  // ---- Camera ------------------------------------------------------------

  const camera = { s: 1, x: 0, y: 0 };

  /**
   * Zooms toward the face and stays on the picture, except that it may leave
   * some black above it so the caption does not cover the face.
   */
  function aim(t) {
    const p = zoomProgress(t);
    const s = lerp(1, settings.zoom, p);
    const half = 0.5 / s;
    const target = cells.face ?? { x: 0.5, y: 0.5 };
    // With a caption the face settles a little lower, clear of the words.
    const focus = caption && cells.face
      ? clamp(caption.textBottom + cells.face.ry * settings.zoom * 0.7, 0.5, 0.64)
      : 0.5;
    camera.s = s;
    camera.x = clamp(lerp(0.5, target.x, p) - half, 0, 1 - 1 / s);
    const headroom = ((focus - 0.5) / s) * 2 * p;
    camera.y = clamp(lerp(0.5, target.y, p) - lerp(0.5, focus, p) / s, -headroom, 1 - 1 / s);
  }

  // ---- Pointer -----------------------------------------------------------

  function push(dt) {
    if (time < PHASE1_END) return;
    const { cols, rows, bright } = cells;
    const cellRatio = (H / rows) / (W / cols); // cell height in cell widths
    const radius = Math.max(7, (Math.min(W, H) / (W / cols)) * 0.1);
    let px = 0;
    let py = 0;
    if (pointer.inside) {
      px = (camera.x + pointer.x / camera.s) * cols;
      py = (camera.y + pointer.y / camera.s) * rows;
      const ry = radius / cellRatio;
      for (let r = Math.max(0, Math.floor(py - ry)); r <= Math.min(rows - 1, py + ry); r++) {
        for (let c = Math.max(0, Math.floor(px - radius)); c <= Math.min(cols - 1, px + radius); c++) {
          const i = r * cols + c;
          if (isPushed[i] || bright[i] <= 0) continue;
          if (Math.hypot(c + 0.5 - px, (r + 0.5 - py) * cellRatio) >= radius) continue;
          erase(i);
          isPushed[i] = 1;
          pushed.push(i);
        }
      }
    }
    if (!pushed.length) return;
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = Math.min(dt, 0.1) / steps;
    const still = [];
    for (const i of pushed) {
      let tx = 0;
      let ty = 0;
      if (pointer.inside) {
        const dx = (i % cols) + 0.5 - px;
        const dy = (((i / cols) | 0) + 0.5 - py) * cellRatio;
        const d = Math.hypot(dx, dy);
        if (d < radius) {
          const force = ((1 - d / radius) ** 1.5 * radius * 0.62) / Math.max(d, 0.4);
          tx = dx * force;
          ty = dy * force;
        }
      }
      for (let k = 0; k < steps; k++) {
        velX[i] += ((tx - offX[i]) * 130 - velX[i] * 13) * h;
        velY[i] += ((ty - offY[i]) * 130 - velY[i] * 13) * h;
        offX[i] += velX[i] * h;
        offY[i] += velY[i] * h;
      }
      const resting = tx === 0 && ty === 0
        && Math.abs(offX[i]) + Math.abs(offY[i]) < 0.04
        && Math.abs(velX[i]) + Math.abs(velY[i]) < 0.3;
      if (resting) {
        isPushed[i] = 0;
        offX[i] = offY[i] = velX[i] = velY[i] = 0;
        draw(i);
      } else {
        still.push(i);
      }
    }
    pushed = still;
  }

  // ---- Frame -------------------------------------------------------------

  function put(glyph, x, y, alpha) {
    const w = (W / cells.cols) * camera.s;
    const h = (H / cells.rows) * camera.s;
    if (alpha <= 0.01 || y < -h || y > H || x < -w || x > W) return;
    ctx.globalAlpha = alpha < 1 ? alpha : 1;
    ctx.drawImage(atlas.canvas, glyph * atlas.cw, 0, atlas.cw, atlas.ch, x, y, w, h);
  }

  function putStreak(variant, x, y, alpha) {
    const w = (W / cells.cols) * camera.s;
    const h = (H / cells.rows) * camera.s;
    if (alpha <= 0.01 || y < -h || y - h * STREAK_CELLS > H) return;
    ctx.globalAlpha = alpha < 1 ? alpha : 1;
    ctx.drawImage(
      streaks, variant * atlas.cw, 0, atlas.cw, atlas.ch * STREAK_CELLS,
      x, y - h * (STREAK_CELLS - 1), w, h * STREAK_CELLS,
    );
  }

  /** Vertical breathing offset of a row, in rows. */
  function breath(row, t) {
    const amount = livingAmount(t);
    if (!amount) return 0;
    const { rows, face } = cells;
    const from = face ? Math.min(0.8, face.y + face.ry * 0.85) : 0.55;
    const shape = smoothstep(from, from + 0.3, row / rows);
    return -amount * shape * rows * 0.0042 * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / BREATH_PERIOD));
  }

  /** Draws a picture of the whole grid through the camera, breathing included. */
  function drawThroughCamera(image, t) {
    const { rows } = cells;
    const unit = image.height / rows;
    const s = camera.s;
    const x = -camera.x * s * W;
    const rowH = (H / rows) * s;
    const top = -camera.y * s * H;
    const block = (from, to, dy) => {
      ctx.drawImage(
        image, 0, from * unit, image.width, (to - from) * unit,
        x, top + (from + dy) * rowH, W * s, (to - from) * rowH,
      );
    };
    // Rows that stand still go in one copy; breathing rows are copied one by one.
    let first = rows;
    if (livingAmount(t) > 0) {
      const face = cells.face;
      first = Math.floor((face ? Math.min(0.8, face.y + face.ry * 0.85) : 0.55) * rows);
    }
    if (first > 0) block(0, first, 0);
    const end = Math.min(rows, Math.ceil((camera.y + 1 / s) * rows) + 1);
    for (let r = first; r < end; r++) block(r, r + 1, breath(r, t));
  }

  /** Lets the real photo through once the characters have formed it. */
  function likeness(t) {
    const amount = (settings.likeness ?? 0) * smoothstep(PHASE1_END - 1, PHASE1_END + 1.2, t);
    if (amount <= 0) return;
    ctx.globalCompositeOperation = 'source-over';
    const hovering = pointer.inside && t >= PHASE1_END;
    const main = ctx;
    if (hovering) {
      scratch ??= document.createElement('canvas');
      if (scratch.width !== W || scratch.height !== H) {
        scratch.width = W;
        scratch.height = H;
      }
      ctx = scratch.getContext('2d');
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
    }
    ctx.globalAlpha = hovering ? 1 : amount * 0.9;
    drawThroughCamera(underlay, t);
    if (closure > 0) {
      ctx.globalAlpha = (hovering ? 1 : amount * 0.9) * closure;
      drawThroughCamera(underlayClosed, t);
    }
    if (hovering) {
      const x = pointer.x * W;
      const y = pointer.y * H;
      const r = Math.min(W, H) * 0.17;
      const hole = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      hole.addColorStop(0, 'rgba(0,0,0,.92)');
      hole.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = hole;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx = main;
      ctx.globalAlpha = amount * 0.9;
      ctx.drawImage(scratch, 0, 0);
    }
    ctx.globalAlpha = 1;
  }

  function shimmer(t) {
    let p = (t - PHASE1_END + 0.1) / (REVEAL_END - PHASE1_END);
    let strength = 0.42;
    if (p > 1) {
      // Afterwards a fainter sweep passes every nine seconds.
      p = ((t - REVEAL_END - 6) % 9) / 2.6;
      strength = 0.2;
    }
    if (p <= 0 || p >= 1) return;
    const a = strength * Math.sin(Math.PI * p);
    const mid = lerp(-0.35, 1.35, p);
    const g = ctx.createLinearGradient(0, 0, W, H);
    const tint = (v) => `rgb(${v},${v},${Math.min(255, v * 1.1) | 0})`;
    const stop = (at, v) => g.addColorStop(clamp(at), tint((v * 255 * a) | 0));
    stop(mid - 0.28, 0);
    stop(mid - 0.12, 0.45);
    stop(mid, 1);
    stop(mid + 0.12, 0.45);
    stop(mid + 0.28, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'color-dodge'; // brightens glyphs, leaves black black
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /** Draws any moment of the timeline. */
  function renderFrame(t) {
    settle(t);
    flicker(t);
    blink(t);
    aim(t);
    const { cols, rows } = cells;
    const s = camera.s;
    const toView = (c, r) => [
      ((c / cols) - camera.x) * s * W,
      ((r / rows) - camera.y) * s * H,
    ];
    const rowH = (H / rows) * s;
    const colW = (W / cols) * s;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low'; // higher levels stop sprite draws being batched
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    drawThroughCamera(layer, t);

    if (options.arrivals !== false && settled < cells.order.length) {
      drawFalling(cells, t, settled, FALL_MAX, put, putStreak, toView, rowH);
    }
    for (let k = settled - 1; k >= 0; k--) {
      const i = cells.order[k];
      const age = (t - cells.delay[i]) / LOCK_GLOW;
      if (age >= 1) break;
      if (cells.seed[i] > 0.5) continue; // half of them flash; enough to sparkle
      const [x, y] = toView(i % cols, (i / cols) | 0);
      put(cells.glyph[i], x, y, (1 - age) ** 2 * 0.75);
    }
    for (const i of pushed) {
      const r = (i / cols) | 0;
      const [x, y] = toView(i % cols, r + breath(r, t));
      put(shownGlyph[i], x + offX[i] * colW, y + offY[i] * colW, shownBright[i]);
    }
    if (options.arrivals !== false) drawRain(cells, t, put, toView);

    // Tint everything through the colour map.
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(
      closure > 0.5 ? coloursClosed : colours,
      -camera.x * s * W, -camera.y * s * H, W * s, H * s,
    );
    likeness(t);
    shimmer(t);
    bloom.apply(ctx, canvas, settings.glow);

    ctx.globalCompositeOperation = 'lighter';
    if (options.floorGlow !== false) {
      ctx.globalAlpha = smoothstep(0, 1.6, t);
      ctx.fillStyle = bottomGlow;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.globalCompositeOperation = 'source-over';
    if (caption && t > CAPTION_IN) {
      const p = smoothstep(CAPTION_IN, CAPTION_IN + CAPTION_FADE, t);
      ctx.globalAlpha = p;
      ctx.drawImage(caption, 0, (1 - p) * H * -0.012);
    }
    ctx.globalAlpha = 1;
  }

  // ---- Setup -------------------------------------------------------------

  function buildColours() {
    colours = createColourMap(cells, settings.theme);
    coloursClosed = cells.eyes.length ? createColourMap(cells, settings.theme, true) : colours;
    const own = settings.theme === 'original';
    underlay = createUnderlay(cells, own ? null : colours);
    underlayClosed = cells.eyes.length
      ? createUnderlay(cells, own ? null : coloursClosed, true)
      : underlay;
  }

  const buildCaption = () => {
    caption = renderCaption(settings.caption ?? '', settings.subtitle ?? '', W, H);
  };

  function buildSize() {
    W = canvas.width;
    H = canvas.height;
    bloom.resize(W, H);
    bottomGlow = ctx.createRadialGradient(W / 2, H * 1.12, 0, W / 2, H * 1.12, Math.max(W * 0.95, H * 0.5));
    bottomGlow.addColorStop(0, 'rgb(20,46,122)');
    bottomGlow.addColorStop(0.5, 'rgb(8,19,54)');
    bottomGlow.addColorStop(1, 'rgb(0,0,0)');
    buildLayer();
    buildCaption();
  }

  // ---- Clock -------------------------------------------------------------

  let redraw = 0;
  /** Repaints once on the next frame when nothing else will. */
  function invalidate() {
    if (playing || redraw || destroyed) return;
    redraw = requestAnimationFrame(() => {
      redraw = 0;
      renderFrame(time);
    });
  }

  let frames = 0;
  let frameSum = 0;
  function measure(ms) {
    if (!options.onSlow || ms > 250) return;
    frames++;
    frameSum += ms;
    if (frames < PERF_WINDOW) return;
    const mean = frameSum / frames;
    frames = frameSum = 0;
    if (mean > SLOW_FRAME) options.onSlow(mean);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const ms = lastNow ? now - lastNow : 0;
    lastNow = now;
    if (ms) measure(ms);
    // A long stall skips ahead no more than a quarter second.
    const dt = Math.min(ms, 250) / 1000;
    time += dt;
    push(dt);
    renderFrame(time);
    listeners.forEach((fn) => fn(time));
  }

  function start() {
    lastNow = 0;
    frames = frameSum = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  const onVisibility = () => {
    if (!playing) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const onPointer = (e) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - box.left) / box.width;
    pointer.y = (e.clientY - box.top) / box.height;
    pointer.inside = true;
  };
  const onPointerGone = (e) => {
    if (e.type === 'pointerup' && e.pointerType === 'mouse') return;
    pointer.inside = false;
  };
  if (options.interactive) {
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
      canvas.addEventListener(type, onPointerGone);
    }
  }

  const api = {
    play() {
      if (playing || destroyed) return;
      playing = true;
      if (!document.hidden) start();
      options.onPlaying?.(true);
    },
    pause() {
      if (!playing) return;
      playing = false;
      cancelAnimationFrame(raf);
      options.onPlaying?.(false);
    },
    seek(t) {
      time = Math.max(0, t);
      pointer.inside = false;
      if (pushed.length) clearLayerState();
      renderFrame(time);
      listeners.forEach((fn) => fn(time));
    },
    /** Calls `fn(seconds)` after every drawn frame. Returns an unsubscribe. */
    onTime(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    renderFrame,
    /** Draws moment `t` for a caller that runs its own loop, pointer included. */
    advance(t, dt) {
      time = t;
      push(dt);
      renderFrame(t);
    },
    /** Pointer position as shares of the frame, or null when it has left. */
    point(x, y) {
      pointer.inside = x !== null;
      if (pointer.inside) {
        pointer.x = x;
        pointer.y = y;
      }
    },
    get time() {
      return time;
    },
    get playing() {
      return playing;
    },
    setCells(next) {
      cells = next;
      buildLayer();
      buildColours();
      invalidate();
    },
    setSettings(next) {
      const old = settings;
      settings = { ...next };
      if (next.theme !== old.theme) buildColours();
      if (next.caption !== old.caption || next.subtitle !== old.subtitle) buildCaption();
      if (next.zoom !== old.zoom) buildLayer();
      invalidate();
    },
    resize(w, h) {
      if (w === canvas.width && h === canvas.height) return;
      canvas.width = w;
      canvas.height = h;
      buildSize();
      if (!playing) renderFrame(time); // resizing clears the canvas
    },
    destroy() {
      destroyed = true;
      playing = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(redraw);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
      for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
        canvas.removeEventListener(type, onPointerGone);
      }
      listeners.clear();
      bloom.destroy();
      layer.width = layer.height = 0;
    },
  };

  buildColours();
  buildSize();
  return api;
}
