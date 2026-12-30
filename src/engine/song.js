/**
 * The background song. It loops from the chosen start point.
 * The file is already in memory, so play() can run straight from a tap, which
 * is what iPhone and Android require.
 */
export function createSong(blob, start = 0) {
  const url = URL.createObjectURL(blob);
  const el = new Audio();
  el.preload = 'auto';
  let started = false;

  const rewind = () => {
    el.currentTime = el.duration && start >= el.duration ? 0 : start;
  };
  el.addEventListener('loadedmetadata', () => {
    if (el.currentTime < start) rewind();
  });
  el.addEventListener('ended', () => {
    rewind();
    el.play().catch(() => {});
  });
  el.src = url;
  el.load();

  return {
    play() {
      if (!started) {
        started = true;
        rewind();
      }
      return el.play().catch(() => {});
    },
    pause: () => el.pause(),
    set muted(value) {
      el.muted = value;
    },
    get started() {
      return started;
    },
    destroy() {
      el.pause();
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
    },
  };
}
