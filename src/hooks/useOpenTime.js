import { useEffect, useState } from 'react';

const GRACE = 5 * 60_000; // arriving this soon after the time still counts as on time

/**
 * Whether the letter may be opened yet. `offset` is how far this device's clock
 * is from the server's, so changing the phone's time doesn't unlock it.
 */
export function useOpenTime(openAt, offset = 0) {
  const at = Date.parse(openAt) || 0;
  const [now, setNow] = useState(() => Date.now() + offset);
  // Decided once, on arrival: someone who waited out the countdown isn't late.
  const [cameLate] = useState(() => at > 0 && Date.now() + offset - at > GRACE);
  const locked = now < at;

  useEffect(() => {
    if (!at || (!locked && !cameLate)) return undefined;
    const timer = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(timer);
  }, [at, offset, locked, cameLate]);

  const state = !at ? 'open' : locked ? 'locked' : cameLate ? 'late' : 'ready';
  return { state, at, left: at - now, late: now - at };
}
