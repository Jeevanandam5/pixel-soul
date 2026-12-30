import { useMemo, useRef, useState } from 'react';
import { createItems } from '../engine/scenes/items.js';
import { MAX_EXTRAS, SLOTS, readPicture } from '../engine/pictures.js';

/** One tile for each thing caught in the game; tap to use your own picture. */
export function GamePictures({ pictures, onChange, extras, onExtras }) {
  const input = useRef(null);
  const slot = useRef(null);
  const [error, setError] = useState('');
  // What the game draws when there is no picture.
  const drawn = useMemo(() => Object.fromEntries(createItems().map((i) => [i.id, i.image.toDataURL()])), []);

  const choose = async (file) => {
    if (!file) return;
    const target = slot.current;
    setError('');
    try {
      const url = await readPicture(file, { person: Boolean(target?.person) });
      if (target) onChange(target.id, url);
      else {
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 20);
        onExtras((list) => [...list, { id: `x-${Date.now().toString(36)}`, name, src: url }].slice(0, MAX_EXTRAS));
      }
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <p className="hint">
        Tap a tile to add your own picture. Without one, the game draws its own: dancing characters for the
        seven, and bottles.
      </p>
      <ul className="tiles">
        {SLOTS.map((s) => (
          <li key={s.id}>
            <button
              type="button" className={`tile${pictures[s.id] ? ' own' : ''}`} aria-label={`Picture for ${s.label}`}
              onClick={() => {
                slot.current = s;
                input.current.click();
              }}
            >
              <img src={pictures[s.id] ?? drawn[s.id]} alt="" />
              <span>{s.label}</span>
            </button>
            {pictures[s.id] && (
              <button type="button" className="tile-remove" aria-label={`Remove picture for ${s.label}`} onClick={() => onChange(s.id)}>
                ✕
              </button>
            )}
          </li>
        ))}
        {extras.map((extra) => (
          <li key={extra.id}>
            <div className="tile own">
              <img src={extra.src} alt="" />
              <input
                className="tile-name" type="text" value={extra.name} maxLength={20} aria-label="Name of this picture"
                onChange={(e) => onExtras((list) => list.map((x) => (x.id === extra.id ? { ...x, name: e.target.value } : x)))}
              />
            </div>
            <button
              type="button" className="tile-remove" aria-label={`Remove ${extra.name}`}
              onClick={() => onExtras((list) => list.filter((x) => x.id !== extra.id))}
            >
              ✕
            </button>
          </li>
        ))}
        {extras.length < MAX_EXTRAS && (
          <li>
            <button
              type="button" className="tile add"
              onClick={() => {
                slot.current = null;
                input.current.click();
              }}
            >
              <b aria-hidden="true">+</b>
              <span>Add picture</span>
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="picture-input"
        onChange={(e) => {
          choose(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
