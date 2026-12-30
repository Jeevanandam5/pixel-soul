import { useEffect, useRef } from 'react';
import { loadFonts } from '../engine/glyphAtlas.js';
import { onFrame } from '../engine/ticker.js';

const MAX_PIXELS = 2.6e6;

/** The full-screen canvas. Draws whichever scene it is given. */
export function Stage({ scene }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!scene) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let size = '';
    let dpr = 1;
    let w = 0;
    let h = 0;
    let stopFrames = null;
    let live = true;

    const fit = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * h)));
      const next = `${w}x${h}x${dpr}`;
      if (next === size) return;
      size = next;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      scene.resize(w, h, dpr);
    };
    const observer = new ResizeObserver(fit);

    loadFonts().then(() => {
      if (!live) return;
      observer.observe(canvas);
      fit();
      stopFrames = onFrame((dt) => {
        scene.update(dt);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        scene.draw(ctx);
      });
    });
    return () => {
      live = false;
      observer.disconnect();
      stopFrames?.();
    };
  }, [scene]);

  return <canvas ref={ref} className="stage-canvas" aria-hidden="true" />;
}
