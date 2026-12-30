import { Icon } from './Icon.jsx';

export function MuteButton({ muted, onToggle }) {
  return (
    <button
      type="button" className="button icon-button mute" onClick={onToggle}
      aria-label={muted ? 'Turn sound on' : 'Mute sound'} aria-pressed={muted}
    >
      <Icon name={muted ? 'soundOff' : 'sound'} />
    </button>
  );
}
