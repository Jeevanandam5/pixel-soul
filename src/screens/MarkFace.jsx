import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { clamp } from '../engine/timeline.js';

const STEPS = [
  { key: 'leftEye', title: 'Tap the eye on the left', help: 'Hold to magnify, pinch to zoom.' },
  { key: 'rightEye', title: 'Tap the eye on the right', help: 'Aim for the middle of the pupil.' },
  { key: 'faceCentre', title: 'Tap the middle of the face', help: 'The bridge of the nose works well.' },
];
const LOUPE = 128; // px across
const ZOOM = 2.5; // how much closer the magnifier is than the photo
const MAX_PINCH = 4;

const DONE = {
  title: 'Fit the circle to the face',
  help: 'Drag any point to move it. Drag the edge of the circle to resize it.',
};

export function MarkFace({ photo, crop, marks, onMarks, onBack, onContinue }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [scale, setScale] = useState(0); // CSS pixels per photo pixel
  const [cursor, setCursor] = useState(null); // keyboard crosshair, photo pixels
  const [warning, setWarning] = useState('');
  const dragging = useRef(null);
  const loupeRef = useRef(null);
  const fingers = useRef(new Map());
  const gesture = useRef(null); // 'aim' | 'drag' | 'pinch'
  const [loupe, setLoupe] = useState(null); // { point, left, top }
  const [view, setView] = useState({ k: 1, x: 0, y: 0 }); // pinch zoom

  const current = marks ?? {};
  const step = STEPS.find((s) => !current[s.key]);
  const text = step ?? DONE;

  const paint = useCallback(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const s = Math.min((box.clientWidth - 24) / crop.w, (box.clientHeight - 24) / crop.h);
    if (s <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // Extra pixels, so it stays sharp when pinched closer.
    const detail = Math.max(1, Math.min(2, crop.w / (crop.w * s * dpr)));
    canvas.width = Math.round(crop.w * s * dpr * detail);
    canvas.height = Math.round(crop.h * s * dpr * detail);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
    setScale(s);
  }, [photo, crop]);

  useEffect(() => {
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [paint]);

  const toPhoto = (e) => {
    const box = canvasRef.current.getBoundingClientRect();
    // The box already includes any pinch zoom.
    return {
      x: clamp(crop.x + ((e.clientX - box.left) / box.width) * crop.w, crop.x, crop.x + crop.w),
      y: clamp(crop.y + ((e.clientY - box.top) / box.height) * crop.h, crop.y, crop.y + crop.h),
    };
  };

  /** Shows the magnifier above the finger, or below it near the top. */
  const magnify = (e) => {
    const box = boxRef.current.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    setLoupe({
      point: toPhoto(e),
      left: clamp(x - LOUPE / 2, 4, box.width - LOUPE - 4),
      top: y - LOUPE - 48 > -40 ? y - LOUPE - 48 : y + 48,
    });
  };

  useEffect(() => {
    const canvas = loupeRef.current;
    if (!canvas || !loupe) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = LOUPE * dpr;
    const ctx = canvas.getContext('2d');
    const span = LOUPE / (scale * view.k * ZOOM); // photo pixels shown
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, loupe.point.x - span / 2, loupe.point.y - span / 2, span, span, 0, 0, canvas.width, canvas.height);
    const mid = canvas.width / 2;
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.moveTo(mid - 14 * dpr, mid);
    ctx.lineTo(mid + 14 * dpr, mid);
    ctx.moveTo(mid, mid - 14 * dpr);
    ctx.lineTo(mid, mid + 14 * dpr);
    ctx.stroke();
  }, [loupe, photo, scale, view.k]);

  const place = (point) => {
    if (!step) return;
    const next = { ...current, [step.key]: point };
    const { leftEye, rightEye } = next;
    if (step.key === 'rightEye' && Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y) < crop.w * 0.025) {
      setWarning('That is on top of the first eye. Tap the other eye.');
      return;
    }
    setWarning('');
    if (step.key === 'faceCentre') {
      // A face is roughly three eye distances tall.
      const span = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y);
      next.faceRadius = clamp(span * 1.6, crop.w * 0.08, crop.w * 0.6);
    }
    onMarks(next);
  };

  const undo = () => {
    const last = [...STEPS].reverse().find((s) => current[s.key]);
    if (!last) return;
    const { [last.key]: _, faceRadius, ...rest } = current;
    setWarning('');
    onMarks(Object.keys(rest).length ? rest : null);
  };

  const onDown = (e) => {
    if (e.button || e.target.closest('button')) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (fingers.current.size > 1) {
      // A second finger means zoom, not a mark.
      gesture.current = 'pinch';
      dragging.current = null;
      setLoupe(null);
      return;
    }
    const target = e.target.dataset.mark;
    if (target) {
      gesture.current = 'drag';
      dragging.current = target;
      if (target !== 'faceRadius') magnify(e);
    } else if (step && (e.target === canvasRef.current || e.target.closest('svg'))) {
      gesture.current = 'aim'; // placed when the finger lifts
      magnify(e);
    }
  };

  const pinch = (e, was) => {
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!other) return;
    const before = Math.hypot(was.x - other.x, was.y - other.y);
    const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
    const box = boxRef.current.getBoundingClientRect();
    // Finger midpoint, measured from the middle of the stage.
    const mx = (e.clientX + other.x) / 2 - box.left - box.width / 2;
    const my = (e.clientY + other.y) / 2 - box.top - box.height / 2;
    setView((v) => {
      const k = clamp(v.k * (before > 0 ? after / before : 1), 1, MAX_PINCH);
      const grow = k / v.k;
      const maxX = (crop.w * scale * (k - 1)) / 2;
      const maxY = (crop.h * scale * (k - 1)) / 2;
      return {
        k,
        x: clamp(mx - (mx - v.x) * grow + (e.clientX - was.x) / 2, -maxX, maxX),
        y: clamp(my - (my - v.y) * grow + (e.clientY - was.y) / 2, -maxY, maxY),
      };
    });
  };

  const onMove = (e) => {
    const was = fingers.current.get(e.pointerId);
    if (!was) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.current === 'pinch') {
      pinch(e, was);
    } else if (gesture.current === 'aim') {
      magnify(e);
    } else if (gesture.current === 'drag') {
      const target = dragging.current;
      const p = toPhoto(e);
      if (target === 'faceRadius') {
        const c = current.faceCentre;
        const r = clamp(Math.hypot(p.x - c.x, p.y - c.y), crop.w * 0.06, crop.w * 0.7);
        onMarks({ ...current, faceRadius: r });
      } else {
        onMarks({ ...current, [target]: p });
        magnify(e);
      }
    }
  };

  const onUp = (e) => {
    fingers.current.delete(e.pointerId);
    if (gesture.current === 'aim' && e.type === 'pointerup') place(toPhoto(e));
    if (fingers.current.size === 0 || gesture.current !== 'pinch') gesture.current = null;
    dragging.current = null;
    setLoupe(null);
  };

  const onKeyDown = (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const unit = crop.w * (e.shiftKey ? 0.04 : 0.008);
    if (step) {
      const at = cursor ?? { x: crop.x + crop.w / 2, y: crop.y + crop.h * 0.4 };
      if (move) {
        setCursor({
          x: clamp(at.x + move[0] * unit, crop.x, crop.x + crop.w),
          y: clamp(at.y + move[1] * unit, crop.y, crop.y + crop.h),
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        place(at);
        setCursor(at);
      } else return;
    } else if (move) {
      const c = current.faceCentre;
      onMarks({ ...current, faceCentre: { x: c.x + move[0] * unit, y: c.y + move[1] * unit } });
    } else if (['+', '=', '-'].includes(e.key)) {
      const factor = e.key === '-' ? 1 / 1.05 : 1.05;
      onMarks({ ...current, faceRadius: clamp(current.faceRadius * factor, crop.w * 0.06, crop.w * 0.7) });
    } else return;
    e.preventDefault();
  };

  const at = (p) => ({ x: (p.x - crop.x) * scale, y: (p.y - crop.y) * scale });
  const centre = current.faceCentre && at(current.faceCentre);
  const radius = (current.faceRadius ?? 0) * scale;
  const cross = cursor && step && at(cursor);

  return (
    <main className="screen setup">
      <header className="bar">
        <button type="button" className="button icon-button" aria-label="Back" onClick={onBack}><Icon name="back" /></button>
        <div aria-live="polite">
          <h1>{text.title}</h1>
          <p className={warning ? 'error' : undefined}>{warning || text.help}</p>
        </div>
      </header>
      <div
        ref={boxRef} className={`stage${step ? ' aim' : ''}`} tabIndex={0} role="group"
        aria-label="Photo. Arrow keys move the pointer, Enter places a mark. Afterwards arrow keys move the circle, plus and minus resize it."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onKeyDown={onKeyDown}
      >
        <div
          className="mark-photo"
          style={{ width: crop.w * scale, height: crop.h * scale, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        >
          <canvas ref={canvasRef} />
          <svg width="100%" height="100%" aria-hidden="true">
            {centre && (
              <>
                <circle cx={centre.x} cy={centre.y} r={radius} className="face-ring" />
                <circle cx={centre.x} cy={centre.y} r={radius} className="face-ring-grab" data-mark="faceRadius" />
                <circle cx={centre.x + radius * 0.707} cy={centre.y + radius * 0.707} r="8" className="face-handle" data-mark="faceRadius" />
              </>
            )}
            {STEPS.map(({ key }) => current[key] && (
              <g key={key} className="mark" transform={`translate(${at(current[key]).x} ${at(current[key]).y})`}>
                <circle r="9" className="mark-ring" />
                <circle r="2.5" className="mark-dot" />
                <circle r="20" className="mark-grab" data-mark={key} />
              </g>
            ))}
            {cross && (
              <path className="crosshair" d={`M${cross.x - 14} ${cross.y}h28M${cross.x} ${cross.y - 14}v28`} />
            )}
          </svg>
        </div>
        {loupe && (
          <canvas ref={loupeRef} className="loupe" style={{ left: loupe.left, top: loupe.top }} aria-hidden="true" />
        )}
      </div>
      <footer className="setup-foot row">
        <button type="button" className="button" disabled={!current.leftEye} onClick={undo}><Icon name="undo" />Undo</button>
        <button type="button" className="button primary large" disabled={Boolean(step)} onClick={onContinue}>Use these points</button>
      </footer>
    </main>
  );
}
