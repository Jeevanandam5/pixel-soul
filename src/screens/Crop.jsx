import { useCallback, useEffect, useRef } from 'react';
import { Icon } from '../components/Icon.jsx';
import { RatioChoice } from '../components/RatioChoice.jsx';
import { Slider } from '../components/Slider.jsx';
import { MAX_ZOOM, cropRect, ratioOf } from '../engine/crop.js';
import { clamp } from '../engine/timeline.js';

/** Places the crop frame inside the stage, in CSS pixels. */
function frameBox(stage, ratioId) {
  const pad = 20;
  const { clientWidth: sw, clientHeight: sh } = stage;
  const aspect = ratioOf(ratioId).value;
  const w = Math.min(sw - pad * 2, (sh - pad * 2) * aspect);
  const h = w / aspect;
  return { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
}

export function Crop({ photo, ratio, view, onRatio, onView, onBack, onContinue }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const pointers = useRef(new Map());
  const live = useRef({});
  live.current = { photo, ratio, view, onView };

  const draw = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(stage.clientWidth * dpr);
    const h = Math.round(stage.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const now = live.current;
    const box = frameBox(stage, now.ratio);
    const rect = cropRect(now.photo, now.ratio, now.view);
    const scale = box.w / rect.w;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    const place = [box.x - rect.x * scale, box.y - rect.y * scale, now.photo.width * scale, now.photo.height * scale];
    ctx.globalAlpha = 0.22;
    ctx.drawImage(now.photo, ...place);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.drawImage(now.photo, ...place);
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const k of [1 / 3, 2 / 3]) {
      ctx.moveTo(box.x + box.w * k, box.y);
      ctx.lineTo(box.x + box.w * k, box.y + box.h);
      ctx.moveTo(box.x, box.y + box.h * k);
      ctx.lineTo(box.x + box.w, box.y + box.h * k);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
  }, []);

  useEffect(draw, [draw, photo, ratio, view]);
  useEffect(() => {
    const observer = new ResizeObserver(draw);
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [draw]);

  /** Moves by CSS pixels and multiplies the zoom, staying inside the photo. */
  const change = useCallback((dx, dy, factor = 1) => {
    const now = live.current;
    const rect = cropRect(now.photo, now.ratio, now.view);
    const scale = frameBox(stageRef.current, now.ratio).w / rect.w;
    const zoom = clamp(now.view.zoom * factor, 1, MAX_ZOOM);
    const next = cropRect(now.photo, now.ratio, {
      x: rect.x + rect.w / 2 - dx / scale,
      y: rect.y + rect.h / 2 - dy / scale,
      zoom,
    });
    now.view = { x: next.x + next.w / 2, y: next.y + next.h / 2, zoom };
    now.onView(now.view);
  }, []);

  // React attaches wheel listeners as passive, which cannot stop page zoom.
  useEffect(() => {
    const stage = stageRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      change(0, 0, Math.exp(-e.deltaY * 0.0016));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [change]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e) => {
    const map = pointers.current;
    const was = map.get(e.pointerId);
    if (!was) return;
    const is = { x: e.clientX, y: e.clientY };
    if (map.size === 1) {
      change(is.x - was.x, is.y - was.y);
    } else if (map.size === 2) {
      const other = [...map].find(([id]) => id !== e.pointerId)[1];
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(is.x - other.x, is.y - other.y);
      change((is.x - was.x) / 2, (is.y - was.y) / 2, before > 0 ? after / before : 1);
    }
    map.set(e.pointerId, is);
  };
  const onPointerUp = (e) => pointers.current.delete(e.pointerId);

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 40 : 10;
    const moves = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
      '+': [0, 0, 1.1], '=': [0, 0, 1.1], '-': [0, 0, 1 / 1.1],
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    change(...moves[e.key]);
  };

  return (
    <main className="screen setup">
      <header className="bar">
        <button type="button" className="button icon-button" aria-label="Back" onClick={onBack}><Icon name="back" /></button>
        <div>
          <h1>Frame the photo</h1>
          <p>Drag to move, pinch or scroll to zoom. A closer face looks more like them.</p>
        </div>
      </header>
      <div
        ref={stageRef} className="stage grab" tabIndex={0} role="group"
        aria-label="Photo framing. Arrow keys move the photo, plus and minus zoom."
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} />
      </div>
      <footer className="setup-foot">
        <RatioChoice value={ratio} onChange={onRatio} />
        <Slider
          label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom}
          format={(v) => `${v.toFixed(1)}×`} onChange={(zoom) => onView({ ...view, zoom })}
        />
        <button type="button" className="button primary large" onClick={onContinue}>Continue</button>
      </footer>
    </main>
  );
}
