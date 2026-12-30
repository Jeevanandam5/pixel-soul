/** Days, hours, minutes and seconds as tiles that flip when they change. */
export function Countdown({ ms }) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const parts = [
    ['Days', Math.floor(total / 86400)],
    ['Hours', Math.floor(total / 3600) % 24],
    ['Min', Math.floor(total / 60) % 60],
    ['Sec', total % 60],
  ];
  return (
    <div className="clock" role="timer">
      {parts.map(([label, value]) => (
        <div key={label} className="clock-part">
          {/* A new key on each change replays the flip. */}
          <b key={value}>{String(value).padStart(2, '0')}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
