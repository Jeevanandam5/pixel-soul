/** A small clock in a ring, for the countdown and for arriving late. */
export function ClockIcon() {
  return (
    <svg className="gate-icon" viewBox="0 0 64 64" aria-hidden="true">
      <circle className="ring-track" cx="32" cy="32" r="29" />
      <circle className="ring-arc" cx="32" cy="32" r="29" />
      <circle className="face" cx="32" cy="32" r="21" />
      <path className="ticks" d="M32 15v4M32 45v4M15 32h4M45 32h4" />
      <path className="hand hour" d="M32 32V22" />
      <path className="hand minute" d="M32 32V18" />
      <circle className="pin" cx="32" cy="32" r="2.5" />
    </svg>
  );
}
