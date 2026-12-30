import { RATIOS } from '../engine/crop.js';
import { Choice } from './Choice.jsx';

const options = RATIOS.map((r) => ({
  id: r.id,
  name: `${r.name} ${r.id}`,
  art: (
    <span
      className="ratio-art"
      style={{ width: r.value >= 1 ? 20 : 20 * r.value, height: r.value > 1 ? 20 / r.value : 20 }}
    />
  ),
}));

export const RatioChoice = ({ value, onChange }) => (
  <Choice legend="Shape" options={options} value={value} onChange={onChange} />
);
