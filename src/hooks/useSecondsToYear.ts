import { useEffect, useState } from 'react';
import { msUntilYear } from '../core/newYear';

/** Whole seconds left, rounded up so that 0 means the year has started. */
export function useSecondsToYear(year: number): number {
  const [now, setNow] = useState(Date.now);
  const left = msUntilYear(year, now);

  useEffect(() => {
    if (left === 0) return;
    // Wake up right after the next whole second
    const timer = setTimeout(() => setNow(Date.now()), left % 1000 || 1000);
    return () => clearTimeout(timer);
  }, [left]);

  return Math.ceil(left / 1000);
}
