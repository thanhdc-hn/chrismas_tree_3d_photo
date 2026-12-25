import { useEffect, useRef } from 'react';
import { formatCountdown } from '../core/countdown';
import { useSecondsUntil } from '../hooks/useSecondsUntil';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

const FINAL_SECONDS = 10;

/** Counts down to the new year, then sets off the fireworks. */
export function Countdown({ label, target }: { label: string; target: number }) {
  const { controllerRef } = useAppServices();
  const seconds = useSecondsUntil(target);
  const previous = useRef(seconds);
  const capturing = useUiStore((s) => s.countdown > 0);

  useEffect(() => {
    if (previous.current > 0 && seconds === 0) controllerRef.current?.celebrate();
    previous.current = seconds;
  }, [seconds, controllerRef]);

  if (seconds === 0) return null;
  if (seconds > FINAL_SECONDS) {
    return (
      <div id="year-countdown" className="subtitle" role="timer">
        {label} in {formatCountdown(seconds)}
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
