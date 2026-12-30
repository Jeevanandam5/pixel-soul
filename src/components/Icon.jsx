const PATHS = {
  sound: <path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />,
  soundOff: <path d="M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5" />,
  play: <path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none" />,
  pause: <path d="M8 5.5v13M16 5.5v13" strokeWidth="3" />,
  replay: <path d="M5 12a7 7 0 1 0 2.4-5.3M5 4.5v4h4" />,
  adjust: <path d="M4 8h9M17 8h3M4 16h3M11 16h9M15 5.8v4.4M9 13.8v4.4" />,
  fullscreen: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  back: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  image: <path d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15 9.2h.01" />,
  undo: <path d="M9 7L5 11l4 4M5.5 11H14a5 5 0 0 1 0 10h-3" transform="translate(0 -2)" />,
};

export function Icon({ name }) {
  return (
    <svg
      className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
