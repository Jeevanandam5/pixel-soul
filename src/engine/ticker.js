// The one animation loop. Scenes and the portrait are all driven from here.

const listeners = new Set();
let raf = 0;
let last = 0;

function frame(now) {
  raf = requestAnimationFrame(frame);
  // A long stall skips ahead no more than a tenth of a second.
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  listeners.forEach((fn) => fn(dt));
}

function start() {
  if (raf || document.hidden || !listeners.size) return;
  last = 0;
  raf = requestAnimationFrame(frame);
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

/** Calls `fn(seconds since last frame)` every frame. Returns a remover. */
export function onFrame(fn) {
  listeners.add(fn);
  start();
  return () => {
    listeners.delete(fn);
    if (!listeners.size) stop();
  };
}
