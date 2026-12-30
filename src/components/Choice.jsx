import { useId } from 'react';

/** A row of radio buttons drawn as tiles. Options: {id, name, art?} */
export function Choice({ legend, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="choice-row">
        {options.map((o) => (
          <label key={o.id} className="choice-item">
            <input type="radio" name={name} checked={o.id === value} onChange={() => onChange(o.id)} />
            <span className="choice-face">
              {o.art}
              {o.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
