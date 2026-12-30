import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const NEAR = 90; // px it must land away from the pointer
const GAP = 24; // px kept clear around the things it must not cover

const grow = (rect, by) => ({
  left: rect.left - by, top: rect.top - by, right: rect.right + by, bottom: rect.bottom + by,
});
const hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const distance = (x, y, r) => Math.hypot(
  Math.max(r.left - x, 0, x - r.right),
  Math.max(r.top - y, 0, y - r.bottom),
);

/**
 * A "Cancel" button that cannot be clicked: pressing it (mouse, finger or
 * keyboard) makes it jump away. Nothing else moves it, and it does nothing
 * else, so there is nothing to cancel even if something does manage to press it.
 *
 * @param avoid refs of elements it must never cover
 * @param onDodge (attempts) => void
 */
export function RunawayButton({ labels, avoid, onDodge }) {
  const [attempts, setAttempts] = useState(0);
  const button = useRef(null);
  const slot = useRef(null);
  const pointer = useRef(null);
  const lastDodge = useRef(0);

  const dodge = useCallback((e) => {
    if (e?.clientX || e?.clientY) pointer.current = { x: e.clientX, y: e.clientY };
    const now = performance.now();
    if (now - lastDodge.current < 160) return; // one approach fires several events
    lastDodge.current = now;
    setAttempts((n) => n + 1);
  }, []);

  /** Picks a spot fully on screen that covers nothing and is away from the pointer. */
  const move = useCallback(() => {
    const el = button.current;
    const view = window.visualViewport;
    const vw = Math.min(view?.width ?? innerWidth, document.documentElement.clientWidth);
    const vh = view?.height ?? innerHeight;
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    const blocked = avoid.flatMap((ref) => {
      const node = ref.current;
      if (!node) return [];
      // Confirm grows a little, so leave room for the size it is heading for.
      const r = node.getBoundingClientRect();
      const half = (node.offsetWidth * 1.15) / 2;
      const tall = (node.offsetHeight * 1.15) / 2;
      const cx = (r.left + r.right) / 2;
      const cy = (r.top + r.bottom) / 2;
      return [grow({ left: cx - half, right: cx + half, top: cy - tall, bottom: cy + tall }, GAP)];
    });
    const margin = 12;
    const spot = () => ({
      left: margin + Math.random() * Math.max(0, vw - bw - margin * 2),
      top: margin + Math.random() * Math.max(0, vh - bh - margin * 2),
    });
    const rect = (p) => ({ ...p, right: p.left + bw, bottom: p.top + bh });
    const old = el.getBoundingClientRect();
    const free = (p) => blocked.every((b) => !hits(rect(p), b));
    const far = (p) => (!pointer.current || distance(pointer.current.x, pointer.current.y, rect(p)) > NEAR * 1.3)
      && Math.hypot(p.left - old.left, p.top - old.top) > NEAR;

    let chosen = null;
    for (let i = 0; i < 80 && !chosen; i++) {
      const p = spot();
      if (free(p) && far(p)) chosen = p;
    }
    // Crowded screen: take the free corner furthest from the pointer.
    if (!chosen) {
      const corners = [
        [margin, margin], [vw - bw - margin, margin],
        [margin, vh - bh - margin], [vw - bw - margin, vh - bh - margin],
      ].map(([left, top]) => ({ left, top })).filter(free);
      const from = pointer.current ?? { x: vw / 2, y: vh / 2 };
      chosen = corners.sort((a, b) => distance(from.x, from.y, rect(b)) - distance(from.x, from.y, rect(a)))[0]
        ?? { left: margin, top: margin };
    }
    el.style.left = `${chosen.left}px`;
    el.style.top = `${chosen.top}px`;
  }, [avoid]);

  useLayoutEffect(() => {
    if (!attempts) return;
    move();
    onDodge(attempts);
  }, [attempts, move, onDodge]);

  useEffect(() => {
    const resize = () => button.current?.classList.contains('loose') && move();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [move]);

  // Once it has fled it floats freely; the empty slot keeps the card still.
  const loose = attempts > 0;
  const stop = (e) => {
    e.preventDefault();
    dodge(e);
  };

  return (
    <span
      ref={slot} className="runaway-slot"
      style={loose && slot.current ? { width: slot.current.offsetWidth, height: slot.current.offsetHeight } : undefined}
    >
      <button
        ref={button}
        type="button"
        className={`pill runaway${loose ? ' loose' : ''}`}
        style={{ '--shrink': Math.max(0.68, 1 - attempts * 0.06) }}
        onPointerDown={stop}
        // Enter and Space arrive as a click with no pointer behind it.
        onClick={(e) => e.detail === 0 && stop(e)}
      >
        {/* A new key on each escape restarts the flutter. */}
        <span key={attempts} className="bird" aria-hidden="true">🦢</span>
        {labels[Math.min(attempts, labels.length - 1)]}
      </button>
    </span>
  );
}
