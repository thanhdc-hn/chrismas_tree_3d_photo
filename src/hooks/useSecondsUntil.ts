import { useEffect, useState } from 'react';

/** Whole seconds left, rounded up so that 0 means the moment has come. */
export function useSecondsUntil(target: number): number {
  const [now, setNow] = useState(Date.now);
  const left = Math.max(target - now, 0);

  useEffect(() => {
    if (left === 0) return;
    // Wake up right after the next whole second
    const timer = setTimeout(() => setNow(Date.now()), left % 1000 || 1000);
    return () => clearTimeout(timer);
  }, [left]);

  return Math.ceil(left / 1000);
}
