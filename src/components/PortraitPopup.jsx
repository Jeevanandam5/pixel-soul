import { useEffect, useRef, useState } from 'react';
import { cropPhoto } from '../engine/exportGift.js';
import { loadFonts } from '../engine/glyphAtlas.js';
import { buildCells } from '../engine/portrait.js';
import { createRenderer } from '../engine/renderer.js';
import { onFrame } from '../engine/ticker.js';

/** The photo as the home page will draw it: falling characters, then alive. */
export function PortraitPopup({ draft, onClose }) {
  const dialog = useRef(null);
  const canvas = useRef(null);
  const clock = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    let stop = null;
    let renderer = null;
    loadFonts().then(() => {
      if (!live) return;
      const { canvas: photo, marks } = cropPhoto(draft);
      const el = canvas.current;
      const scale = Math.min(window.devicePixelRatio || 1, 1.6);
      el.width = Math.round(el.clientWidth * scale);
      el.height = Math.round(el.clientHeight * scale);
      const cells = buildCells(
        { photo, crop: { x: 0, y: 0, w: photo.width, h: photo.height }, marks },
        { detail: 130, contrast: 1.05, fade: 0.45 },
      );
      renderer = createRenderer(el, cells, {
        likeness: draft.likeness, theme: draft.theme, glow: 0.4, zoom: 1.3, caption: '', subtitle: '',
      }, { floorGlow: false });
      clock.current = 0;
      setReady(true);
      stop = onFrame((dt) => {
        clock.current += dt;
        renderer.advance(clock.current, dt);
      });
    });
    return () => {
      live = false;
      stop?.();
      renderer?.destroy();
    };
  }, [draft]);

  const crop = cropPhoto(draft).canvas;
  return (
    <dialog
      ref={dialog} className="popup" aria-label="Portrait preview" onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="popup-body">
        <p>This is how the photo appears on the home page.</p>
        <canvas ref={canvas} style={{ '--ratio': crop.width / crop.height }} />
        <div className="pair">
          <button type="button" className="button" disabled={!ready} onClick={() => { clock.current = 0; }}>Replay</button>
          <button type="button" className="button primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </dialog>
  );
}
