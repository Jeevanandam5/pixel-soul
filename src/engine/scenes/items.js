// Everything that can be collected: drawn once each, then only moved.
import { isCutout } from '../pictures.js';
import { GOLD, ROSE, heartSprite } from '../sprites.js';
import { danceFrames } from './chibi.js';

const SIZE = 160;
const FONT = 'Poppins, system-ui, sans-serif';

const make = (draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  draw(canvas.getContext('2d'));
  return canvas;
};

const gradient = (ctx, x0, y0, x1, y1, ...colours) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
  return g;
};

const box = (ctx, x, y, w, h, r, fill) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
};

const words = (ctx, text, x, y, size, colour, maxWidth = 140) => {
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y, maxWidth);
};

function star(ctx) {
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = 18;
  ctx.fillStyle = gradient(ctx, 40, 20, 120, 140, '#fff3b0', '#f2c230', '#e8930c');
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 30 : 68;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](80 + r * Math.cos(a), 84 + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
}

function card(ctx) {
  ctx.shadowColor = '#4aa8ff';
  ctx.shadowBlur = 16;
  box(ctx, 8, 36, 144, 92, 12, gradient(ctx, 8, 36, 152, 128, '#3fa9f5', '#0a5fb4', '#063a78'));
  ctx.shadowBlur = 0;
  box(ctx, 22, 58, 28, 22, 5, gradient(ctx, 22, 58, 50, 80, '#ffe9a6', '#c9992b')); // chip
  words(ctx, 'AMEX', 106, 66, 26, '#fff', 76);
  words(ctx, '•••• •••• 2027', 80, 100, 14, 'rgba(255,255,255,.85)');
  words(ctx, 'BEST FRIEND', 62, 116, 10, 'rgba(255,255,255,.7)');
}

/** A bottle: neck, shoulders, body, label. */
const bottle = (name, glass, dark, labelColour) => (ctx) => {
  ctx.shadowColor = glass;
  ctx.shadowBlur = 16;
  const fill = gradient(ctx, 48, 0, 112, 0, dark, glass, dark);
  box(ctx, 68, 6, 24, 14, 3, GOLD);
  box(ctx, 71, 18, 18, 36, 2, fill);
  ctx.beginPath();
  ctx.moveTo(71, 48);
  ctx.quadraticCurveTo(48, 58, 48, 78);
  ctx.lineTo(48, 144);
  ctx.quadraticCurveTo(48, 154, 58, 154);
  ctx.lineTo(102, 154);
  ctx.quadraticCurveTo(112, 154, 112, 144);
  ctx.lineTo(112, 78);
  ctx.quadraticCurveTo(112, 58, 89, 48);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  box(ctx, 48, 90, 64, 40, 3, labelColour);
  words(ctx, name, 80, 111, 21, '#1b1430', 58);
  box(ctx, 56, 62, 7, 24, 4, 'rgba(255,255,255,.45)'); // shine
};

function tequila(ctx) {
  ctx.shadowColor = '#ffd45e';
  ctx.shadowBlur = 16;
  // shot glass
  ctx.beginPath();
  ctx.moveTo(36, 40);
  ctx.lineTo(124, 40);
  ctx.lineTo(110, 130);
  ctx.lineTo(50, 130);
  ctx.closePath();
  ctx.fillStyle = 'rgba(220,235,255,.35)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(43, 66);
  ctx.quadraticCurveTo(62, 58, 80, 66);
  ctx.quadraticCurveTo(100, 74, 117, 66);
  ctx.lineTo(108, 124);
  ctx.lineTo(52, 124);
  ctx.closePath();
  ctx.fillStyle = gradient(ctx, 0, 60, 0, 124, '#ffe38a', '#e0a11b');
  ctx.fill();
  // lime on the rim
  ctx.beginPath();
  ctx.arc(120, 40, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#5fb82e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, 40, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#d8f59a';
  ctx.fill();
  words(ctx, '✳', 120, 41, 30, '#86c93f');
  words(ctx, 'TEQUILA', 80, 147, 20, '#ffe38a');
}

function wine(ctx) {
  ctx.shadowColor = '#e0315f';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(44, 18);
  ctx.lineTo(116, 18);
  ctx.bezierCurveTo(122, 66, 108, 92, 80, 94);
  ctx.bezierCurveTo(52, 92, 38, 66, 44, 18);
  ctx.fillStyle = 'rgba(220,235,255,.3)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(42, 46);
  ctx.quadraticCurveTo(62, 38, 80, 46);
  ctx.quadraticCurveTo(100, 54, 118, 46);
  ctx.bezierCurveTo(116, 76, 104, 89, 80, 90);
  ctx.bezierCurveTo(56, 89, 44, 76, 42, 46);
  ctx.fillStyle = gradient(ctx, 0, 42, 0, 92, '#e8426e', '#7d0b2c');
  ctx.fill();
  box(ctx, 76, 92, 8, 44, 3, 'rgba(225,235,255,.75)');
  box(ctx, 50, 134, 60, 9, 5, 'rgba(225,235,255,.75)');
  words(ctx, 'WINE', 80, 153, 16, '#ff9ab4');
}

/** An uploaded picture, framed: people in a circle, things as they are. */
function framed(image, person) {
  const size = 288;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (person) {
    const mid = size / 2;
    ctx.shadowColor = '#c08bff';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(mid, mid, 122, 0, Math.PI * 2);
    ctx.fillStyle = gradient(ctx, 20, 20, 260, 260, '#ffd1f0', '#a564ff', '#5b2bd6');
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(mid, mid, 110, 0, Math.PI * 2);
    ctx.clip();
    const k = 220 / Math.min(image.width, image.height);
    ctx.drawImage(image, mid - (image.width * k) / 2, mid - (image.height * k) / 2, image.width * k, image.height * k);
    return canvas;
  }
  const k = 252 / Math.max(image.width, image.height);
  const w = image.width * k;
  const h = image.height * k;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  ctx.shadowColor = 'rgba(255,255,255,.55)';
  ctx.shadowBlur = 16;
  if (!isCutout(image)) {
    box(ctx, x - 5, y - 5, w + 10, h + 10, 22, '#fff');
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.clip();
  }
  ctx.drawImage(image, x, y, w, h);
  return canvas;
}

/**
 * @param pictures the admin's own images by id, used instead of the drawings
 * @returns everything that can be caught; `motion` says how it moves
 */
export function createItems(pictures = {}, extras = []) {
  const item = (id, label, draw, motion, tint, scale = 1) => {
    const own = pictures[id];
    if (!own) return { id, label, image: draw(), motion, tint, scale };
    const person = id.startsWith('bts-');
    return {
      id, label, tint,
      image: framed(own, person),
      motion: person ? 'idol' : motion === 'swing' ? 'swing' : 'bob',
      scale: person ? 1.5 : 1.45,
      own: true,
    };
  };
  // A dancing character, unless the admin gave a photo.
  const member_ = (id, name) => {
    if (pictures[`bts-${id}`]) return item(`bts-${id}`, name, null, 'idol', '#b57cff');
    const frames = danceFrames(id, name);
    return { id: `bts-${id}`, label: name, image: frames[0], frames, motion: 'dance', tint: '#b57cff', scale: 1.75, own: true };
  };
  return [
    item('heart', 'Love', () => heartSprite(ROSE), 'beat', ROSE, 0.85),
    item('star', 'Star', () => make(star), 'spin', GOLD),
    item('card', 'AMEX', () => make(card), 'flip', '#4aa8ff', 1.15),
    member_('rm', 'RM'), member_('jin', 'Jin'), member_('suga', 'SUGA'), member_('jhope', 'j-hope'),
    member_('jimin', 'Jimin'), member_('v', 'V'), member_('jungkook', 'Jung Kook'),
    item('vodka', 'Vodka', () => make(bottle('VODKA', '#cfeaff', '#6f9fc4', '#ffffff')), 'swing', '#9fd2ff', 1.15),
    item('rum', 'Rum', () => make(bottle('RUM', '#c9772b', '#5d2f0c', '#f5dfae')), 'swing', '#e0923f', 1.15),
    item('gin', 'Gin', () => make(bottle('GIN', '#63d2bb', '#146454', '#eafff8')), 'swing', '#63d2bb', 1.15),
    item('tequila', 'Tequila', () => make(tequila), 'swing', '#ffd45e'),
    item('wine', 'Wine', () => make(wine), 'swing', '#ff6b8e'),
    // Things the admin added.
    ...extras.filter((e) => pictures[e.id]).map((e) => ({
      id: e.id, label: e.name || 'Gift', image: framed(pictures[e.id], false), motion: 'swing', tint: '#ffd45e', scale: 1.45, own: true,
    })),
  ];
}

/** A small shape for the things that circle around: a heart or a four-point twinkle. */
function charm(ctx, x, y, r, heart) {
  ctx.beginPath();
  if (heart) {
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.8, y - r * 0.2, x, y + r);
  } else {
    ctx.moveTo(x, y - r * 1.3);
    ctx.quadraticCurveTo(x, y, x + r * 1.3, y);
    ctx.quadraticCurveTo(x, y, x, y + r * 1.3);
    ctx.quadraticCurveTo(x, y, x - r * 1.3, y);
    ctx.quadraticCurveTo(x, y, x, y - r * 1.3);
  }
  ctx.fill();
}

/** Spinning light rays behind a performer, with a turning ring round a photo. */
function spotlight(ctx, x, y, size, t, ring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.9);
  ctx.fillStyle = 'rgba(190,140,255,.16)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size * 0.09, -size * 0.78);
    ctx.lineTo(size * 0.09, -size * 0.78);
    ctx.fill();
  }
  if (!ring) {
    ctx.restore();
    return;
  }
  ctx.rotate(-t * 2.4);
  ctx.setLineDash([size * 0.12, size * 0.09]);
  ctx.lineCap = 'round';
  ctx.lineWidth = size * 0.028;
  ctx.strokeStyle = '#ffd1f0';
  ctx.beginPath();
  ctx.arc(0, 0, size * (0.49 + 0.025 * Math.sin(t * 6)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Draws one falling thing centred on (x, y). `t` is its own clock. */
export function drawItem(ctx, item, x, y, s, t, still) {
  const size = s * item.scale;
  const dancing = item.motion === 'idol' || item.motion === 'dance';
  if (!still && dancing) spotlight(ctx, x, y, size, t, item.motion === 'idol');
  ctx.save();
  ctx.translate(x, y);
  if (!still) {
    if (item.motion === 'spin') {
      ctx.rotate(t * 1.6);
      const k = 1 + 0.12 * Math.sin(t * 7);
      ctx.scale(k, k);
    } else if (item.motion === 'flip') {
      const k = Math.cos(t * 2.2);
      ctx.scale(Math.max(0.12, Math.abs(k)), 1); // never mirrored
    } else if (item.motion === 'swing') {
      ctx.rotate(Math.sin(t * 3) * 0.28);
      const k = 1 + 0.06 * Math.sin(t * 6);
      ctx.scale(k, k);
    } else if (item.motion === 'beat') {
      const k = 1 + 0.16 * Math.max(0, Math.sin(t * 6));
      ctx.scale(k, k);
    } else if (item.motion === 'dance') {
      ctx.rotate(Math.sin(t * 2.5) * 0.1); // the frames do the dancing
    } else if (item.motion === 'idol') {
      // A little dance: hop, lean, squash and stretch.
      const hop = Math.sin(t * 5);
      ctx.translate(0, -Math.abs(hop) * size * 0.09);
      ctx.rotate(Math.sin(t * 2.5) * 0.17);
      ctx.scale(1 + 0.05 * (1 - Math.abs(hop)), 1 - 0.05 * (1 - Math.abs(hop)));
    } else {
      const k = 1 + 0.07 * Math.sin(t * 5);
      ctx.translate(0, Math.sin(t * 3.4) * size * 0.08);
      ctx.scale(k, k);
    }
  }
  const image = item.frames && !still ? item.frames[Math.floor(t * 4.5) % item.frames.length] : item.image;
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
  if (still) return;
  if (dancing) {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.8 + (i * Math.PI) / 3;
      const heart = i % 2 === 0;
      ctx.fillStyle = heart ? '#b57cff' : '#fff3b0';
      const r = size * (0.03 + 0.014 * Math.sin(t * 7 + i));
      charm(ctx, x + Math.cos(a) * size * 0.6, y + Math.sin(a) * size * 0.6, r, heart);
    }
  } else if (item.motion === 'swing') {
    // Bubbles rise from the drinks.
    ctx.fillStyle = item.tint;
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.7 + i / 5) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(x + (i - 2) * size * 0.17 + Math.sin(t * 3 + i) * 4, y + size * 0.3 - p * size, size * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    const twinkle = Math.max(0, Math.sin(t * 4));
    charm(ctx, x + size * 0.28, y - size * 0.3, size * 0.06 * twinkle, false);
  } else if (item.motion === 'bob') {
    ctx.fillStyle = item.tint;
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + (i * Math.PI * 2) / 3;
      charm(ctx, x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.028, false);
    }
  }
}
