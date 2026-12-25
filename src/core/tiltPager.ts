import type { TiltConfig } from '../types';

export interface TiltState {
  /** False until the finger has been upright, so opening a photo with a tilted finger does not also skip it. */
  armed: boolean;
  direction: -1 | 0 | 1;
  /** The current step fills up between these times. */
  from: number;
  due: number;
  lastSeen: number;
}

export const INITIAL_TILT: Readonly<TiltState> = { armed: false, direction: 0, from: 0, due: 0, lastSeen: 0 };

/**
 * Steps once when the finger is held tilted, then again every repeatMs until it is upright.
 * `tilt` is in degrees, positive to the user's right, or null without a raised index finger.
 */
export function updateTilt(
  s: TiltState,
  tilt: number | null,
  now: number,
  t: TiltConfig,
): { state: TiltState; progress: number; step: -1 | 1 | null } {
  if (now - s.lastSeen > t.gapMs) s = { ...INITIAL_TILT, armed: s.armed || tilt === null };
  if (tilt === null) return { state: s, progress: 0, step: null };

  const direction = readDirection(s.direction, tilt, t);
  const armed = s.armed || direction === 0;
  if (!armed || direction === 0) {
    return { state: { ...INITIAL_TILT, armed, lastSeen: now }, progress: 0, step: null };
  }

  const started = direction !== s.direction;
  const from = started ? now : s.from;
  const due = started ? now + t.holdMs : s.due;
  if (now >= due) {
    return {
      state: { armed, direction, from: now, due: now + t.repeatMs, lastSeen: now },
      progress: 1,
      step: direction,
    };
  }
  return { state: { armed, direction, from, due, lastSeen: now }, progress: (now - from) / (due - from), step: null };
}

/** Leaving a tilt takes a smaller angle than entering it, so a shaky hand does not flicker. */
function readDirection(current: -1 | 0 | 1, tilt: number, t: TiltConfig): -1 | 0 | 1 {
  if (current !== 0 && tilt * current > t.exitDegrees) return current;
  if (Math.abs(tilt) <= t.enterDegrees) return 0;
  return tilt > 0 ? 1 : -1;
}
