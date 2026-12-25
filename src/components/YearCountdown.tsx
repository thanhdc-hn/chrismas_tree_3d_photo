import { useEffect, useRef } from 'react';
import { formatCountdown } from '../core/newYear';
import { useSecondsToYear } from '../hooks/useSecondsToYear';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

const FINAL_SECONDS = 10;

/** Counts down to the year, then sets off the fireworks. */
export function YearCountdown({ year }: { year: number }) {
  const { controllerRef } = useAppServices();
  const seconds = useSecondsToYear(year);
  const previous = useRef(seconds);
  const capturing = useUiStore((s) => s.countdown > 0);

  useEffect(() => {
    if (previous.current > 0 && seconds === 0) controllerRef.current?.celebrate();
    previous.current = seconds;
  }, [seconds, controllerRef]);

  if (seconds === 0) return null;
  if (seconds > FINAL_SECONDS) {
    return (
      <div id="year-countdown" role="timer">
        {year} in {formatCountdown(seconds)}
      </div>
    );
  }
  // The V sign countdown uses the same spot
  if (capturing) return null;
  return (
    <div id="final-countdown" role="timer">
      {/* The key restarts the animation for each number */}
      <span key={seconds} className="countdown-number">
        {seconds}
      </span>
    </div>
  );
}
