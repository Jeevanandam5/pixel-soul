import { useId } from 'react';

/** Labelled range input. `format` turns the value into the text beside it. */
export function Slider({ label, value, min, max, step, format = String, onChange, hideLabel }) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider">
      {!hideLabel && (
        <div className="slider-head">
          <label htmlFor={id}>{label}</label>
          <output htmlFor={id}>{format(value)}</output>
        </div>
      )}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={hideLabel ? label : undefined}
        aria-valuetext={format(value)}
        style={{ '--fill': `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
