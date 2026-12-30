// Seven original cartoon performers, one for each name, drawn as a short dance
// loop. They are stylised characters, not portraits.

const SIZE = 240;
export const FRAMES = 8;
const INK = '#2a1740';
const SKIN = '#ffd9bf';
const FONT = 'Poppins, system-ui, sans-serif';

export const LOOKS = {
  rm: { hair: '#f0d58c', style: 'quiff', jacket: '#3b5bdb', trim: '#aebfff', move: 'wave' },
  jin: { hair: '#4a2c1d', style: 'parted', jacket: '#e64980', trim: '#ffc2da', move: 'heart' },
  suga: { hair: '#86e3c8', style: 'bangs', jacket: '#34324a', trim: '#c9c5ea', move: 'mic' },
  jhope: { hair: '#f0702f', style: 'fluffy', jacket: '#2f9e44', trim: '#b2f2bb', move: 'jump' },
  jimin: { hair: '#f7a8c8', style: 'swept', jacket: '#7048e8', trim: '#d0bfff', move: 'heart' },
  v: { hair: '#7a4a2a', style: 'curly', jacket: '#c92a2a', trim: '#ffc9c9', move: 'mic' },
  jungkook: { hair: '#241c2e', style: 'curtain', jacket: '#1c7ed6', trim: '#c5e4ff', move: 'wave' },
};

const canvas = () => {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return c;
};

/** Fills the current path and gives it a cartoon outline. */
function paint(ctx, fill, line = 3.5) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, fill, line) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paint(ctx, fill, line);
}

/** A thick rounded arm or leg with an outline. */
function limb(ctx, points, colour, width) {
  for (const [w, c] of [[width + 7, INK], [width, colour]]) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    ctx.quadraticCurveTo(...points[1], ...points[2]);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
}

function smallHeart(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.8, y - r * 0.2, x, y + r);
  paint(ctx, fill, 2.5);
}

function hairBack(ctx, { hair, style }) {
  if (style === 'curly') {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.85 + (i / 10) * 1.3);
      oval(ctx, 120 + Math.cos(a) * 52, 86 + Math.sin(a) * 50, 18, 18, hair, 3);
    }
    return;
  }
  const wide = style === 'fluffy' ? 66 : 58;
  oval(ctx, 120, style === 'curtain' ? 82 : 78, wide, style === 'curtain' ? 60 : 54, hair);
}

function hairFront(ctx, { hair, style }) {
  const shine = 'rgba(255,255,255,.4)';
  ctx.beginPath();
  // The line of the fringe across the forehead, from left to right.
  ctx.moveTo(68, 92);
  ctx.bezierCurveTo(60, 30, 180, 22, 172, 92);
  if (style === 'bangs') {
    ctx.lineTo(160, 72);
    for (const x of [146, 132, 118, 104, 90]) ctx.quadraticCurveTo(x + 9, 90, x, 72);
    ctx.lineTo(80, 74);
  } else if (style === 'curtain') {
    ctx.quadraticCurveTo(148, 98, 122, 50);
    ctx.quadraticCurveTo(96, 98, 68, 92);
  } else if (style === 'parted') {
    ctx.quadraticCurveTo(160, 58, 104, 52);
    ctx.quadraticCurveTo(102, 74, 68, 92);
  } else if (style === 'swept') {
    ctx.quadraticCurveTo(140, 92, 82, 82);
    ctx.quadraticCurveTo(128, 72, 136, 52);
    ctx.quadraticCurveTo(84, 58, 68, 92);
  } else if (style === 'quiff') {
    ctx.quadraticCurveTo(166, 56, 130, 56);
    ctx.quadraticCurveTo(100, 58, 76, 70);
  } else { // fluffy and curly: a bumpy edge
    for (const x of [148, 124, 100, 76]) ctx.quadraticCurveTo(x + 14, 90, x, 68);
  }
  ctx.closePath();
  paint(ctx, hair);
  if (style === 'quiff') {
    ctx.beginPath();
    ctx.moveTo(92, 48);
    ctx.bezierCurveTo(96, 14, 150, 6, 158, 40);
    ctx.bezierCurveTo(138, 30, 116, 34, 92, 48);
    paint(ctx, hair);
  }
  if (style === 'curly') {
    for (const [x, y] of [[84, 60], [104, 46], [128, 44], [150, 54], [116, 62], [140, 66], [94, 72]]) {
      oval(ctx, x, y, 13, 13, hair, 2.5);
    }
  }
  ctx.beginPath();
  ctx.arc(108, 70, 34, Math.PI * 1.15, Math.PI * 1.55);
  ctx.lineWidth = 6;
  ctx.strokeStyle = shine;
  ctx.stroke();
}

function face(ctx, frame, look) {
  const blink = frame === 6;
  const wink = look.move === 'heart' && (frame === 2 || frame === 3);
  for (const [x, side] of [[99, 0], [141, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x - 10, 82);
    ctx.quadraticCurveTo(x, 77, x + 10, 82);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (blink || (wink && side)) {
      ctx.beginPath();
      ctx.arc(x, 101, 9, Math.PI * 1.1, Math.PI * 1.9);
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      oval(ctx, x, 98, 9, 11.5, '#3a2030', 2);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + 3, 93, 3.8, 0, 7);
      ctx.arc(x - 3, 102, 1.8, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,110,140,.45)';
    ctx.beginPath();
    ctx.ellipse(x + (side ? 10 : -10), 115, 10, 6, 0, 0, 7);
    ctx.fill();
  }
  // singing mouth
  const open = 4 + Math.abs(Math.sin((frame / FRAMES) * Math.PI * 4)) * 8;
  ctx.beginPath();
  ctx.moveTo(108, 118);
  ctx.quadraticCurveTo(120, 115, 132, 118);
  ctx.quadraticCurveTo(120, 121 + open * 1.7, 108, 118);
  paint(ctx, '#a8324a', 2.5);
}

function arms(ctx, frame, look) {
  const swing = Math.sin((frame / FRAMES) * Math.PI * 2);
  const arm = (points) => {
    limb(ctx, points, look.jacket, 15);
    oval(ctx, ...points[2], 10, 10, SKIN, 3);
  };
  if (look.move === 'wave') {
    arm([[94, 152], [72, 172], [70 - swing * 6, 188]]);
    arm([[146, 152], [186, 146], [184 + swing * 16, 108]]);
  } else if (look.move === 'jump') {
    arm([[94, 152], [58, 146], [52, 112 + swing * 10]]);
    arm([[146, 152], [182, 146], [188, 112 - swing * 10]]);
  } else if (look.move === 'mic') {
    arm([[94, 152], [64, 160], [56, 138 + swing * 16]]);
    arm([[146, 152], [168, 172], [142, 146]]);
    limb(ctx, [[144, 150], [138, 142], [134, 136]], '#4b4b63', 8);
    oval(ctx, 132, 133, 10, 10, '#cfd3e6', 3);
  } else { // a heart held up beside the face
    arm([[94, 152], [70, 168], [72, 186 - swing * 6]]);
    arm([[146, 152], [184, 158], [178, 128 + swing * 5]]);
    smallHeart(ctx, 188, 110 + swing * 5, 13 + Math.abs(swing) * 4, '#ff5c8a');
  }
}

function figure(ctx, frame, look) {
  const beat = (frame / FRAMES) * Math.PI * 2;
  const step = Math.sin(beat);
  const lift = look.move === 'jump' ? Math.abs(step) * 12 : Math.abs(step) * 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  ctx.translate(0, -lift);
  // legs and shoes, one kicking at a time
  const left = Math.max(0, step) * 12;
  const right = Math.max(0, -step) * 12;
  limb(ctx, [[108, 186], [104 - left, 198], [104 - left, 206 - left * 0.6]], '#2d2b45', 17);
  limb(ctx, [[132, 186], [136 + right, 198], [136 + right, 206 - right * 0.6]], '#2d2b45', 17);
  oval(ctx, 100 - left, 209 - left * 0.6, 14, 8, '#fff');
  oval(ctx, 140 + right, 209 - right * 0.6, 14, 8, '#fff');

  // jacket, shirt and lapels
  ctx.beginPath();
  ctx.moveTo(100, 140);
  ctx.quadraticCurveTo(86, 146, 86, 192);
  ctx.quadraticCurveTo(120, 200, 154, 192);
  ctx.quadraticCurveTo(154, 146, 140, 140);
  ctx.closePath();
  paint(ctx, look.jacket);
  ctx.beginPath();
  ctx.moveTo(106, 140);
  ctx.lineTo(120, 170);
  ctx.lineTo(134, 140);
  ctx.closePath();
  paint(ctx, '#fff', 2.5);
  for (const y of [178, 188]) oval(ctx, 120, y, 2.6, 2.6, look.trim, 1.5);

  // head tilts with the music
  ctx.save();
  ctx.translate(120, 140);
  ctx.rotate(Math.sin(beat) * 0.09);
  ctx.translate(-120, -140);
  hairBack(ctx, look);
  for (const x of [68, 172]) oval(ctx, x, 98, 11, 13, SKIN, 3);
  if (look === LOOKS.jungkook || look === LOOKS.v) oval(ctx, 68, 112, 4, 4, '#dfe6ff', 2);
  ctx.beginPath();
  ctx.moveTo(70, 80);
  ctx.bezierCurveTo(68, 40, 172, 40, 170, 80);
  ctx.bezierCurveTo(174, 124, 148, 140, 120, 141);
  ctx.bezierCurveTo(92, 140, 66, 124, 70, 80);
  paint(ctx, SKIN);
  face(ctx, frame, look);
  hairFront(ctx, look);
  ctx.restore();

  arms(ctx, frame, look);
  ctx.restore();
}

/** One frame, with the white edge of a sticker and the name underneath. */
function sticker(name, frame, look) {
  const art = canvas();
  figure(art.getContext('2d'), frame, look);

  const white = canvas();
  const w = white.getContext('2d');
  w.drawImage(art, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fff';
  w.fillRect(0, 0, SIZE, SIZE);

  const out = canvas();
  const ctx = out.getContext('2d');
  ctx.shadowColor = '#b57cff';
  ctx.shadowBlur = 14;
  ctx.drawImage(white, 0, 0);
  ctx.shadowBlur = 0;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.drawImage(white, Math.cos(a) * 5, Math.sin(a) * 5);
  }
  ctx.drawImage(art, 0, 0);

  ctx.font = `800 19px ${FONT}`;
  const wide = ctx.measureText(name)?.width + 26 || 100;
  ctx.beginPath();
  ctx.roundRect(120 - wide / 2, 214, wide, 25, 13);
  paint(ctx, '#7b3fd6', 3);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 120, 227);
  return out;
}

export const danceFrames = (id, name) => Array.from({ length: FRAMES }, (_, f) => sticker(name, f, LOOKS[id]));
