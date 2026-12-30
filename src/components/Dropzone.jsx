import { useEffect, useRef, useState } from 'react';

/**
 * A button that opens the file picker. While mounted, a photo can also be
 * dropped anywhere on the page.
 */
export function Dropzone({ onFile, busy, primary = true, children }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const drop = useRef(onFile);
  drop.current = onFile;

  useEffect(() => {
    let depth = 0; // enter and leave also fire for child elements
    const hasFile = (e) => e.dataTransfer?.types.includes('Files');
    const enter = (e) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      depth += 1;
      setOver(true);
    };
    const move = (e) => hasFile(e) && e.preventDefault();
    const leave = (e) => {
      if (!hasFile(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const done = (e) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      drop.current(e.dataTransfer.files[0]);
    };
    const events = { dragenter: enter, dragover: move, dragleave: leave, drop: done };
    for (const [type, fn] of Object.entries(events)) window.addEventListener(type, fn);
    return () => {
      for (const [type, fn] of Object.entries(events)) window.removeEventListener(type, fn);
    };
  }, []);

  return (
    <>
      <button type="button" className={`button large${primary ? ' primary' : ''}`} disabled={busy} onClick={() => input.current.click()}>
        {busy ? 'Opening photo…' : children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        data-testid="photo-input"
        onChange={(e) => {
          onFile(e.target.files[0]);
          e.target.value = ''; // choosing the same file again should work
        }}
      />
      {over && <div className="drop-veil" aria-hidden="true">Drop your photo</div>}
    </>
  );
}
