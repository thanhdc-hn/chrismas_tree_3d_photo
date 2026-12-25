import type { WaveConfig } from '../types';
import type { HandReading } from './handShape';

export interface Wave {
  /** -1 is left, 1 is right, as the user sees it. */
  direction: -1 | 1;
  /** In hand lengths per second. */
  speed: number;
}

interface Sample {
  at: number;
  /** Distance travelled in hand lengths, so it does not depend on how far the camera is. */
  x: number;
  y: number;
}

export interface MotionState {
  samples: readonly Sample[];
  hand: HandReading | null;
  /** A wave must start after this time. */
  strokeFrom: number;
  stillSince: number | null;
  /** The latest wave, until the hand comes to rest. */
  lastWave: { direction: -1 | 1; at: number; ended: boolean } | null;
}

export const INITIAL_MOTION: Readonly<MotionState> = {
  samples: [],
  hand: null,
  strokeFrom: 0,
  stillSince: null,
  lastWave: null,
};

export interface Motion {
  state: MotionState;
  /** Too fast to be holding a shape. */
  moving: boolean;
  /** Between a wave and the hand coming to rest. */
  waving: boolean;
  /** Horizontal movement since the last frame, in the units of HandReading.x. */
  dragX: number;
  wave: Wave | null;
}

const VELOCITY_WINDOW_MS = 100;
const MAX_FRAME_GAP_MS = 200;

export function trackMotion(
  s: MotionState,
  hand: HandReading | null,
  { now, aspect }: { now: number; aspect: number },
  t: WaveConfig,
): Motion {
  const last = s.samples.at(-1);
  const absence = last ? now - last.at : Infinity;

  if (!hand) {
    const state = absence > t.cooldownMs ? INITIAL_MOTION : s;
    return { state, moving: false, waving: state.lastWave !== null, dragX: 0, wave: null };
  }

  const step = last && s.hand && absence <= MAX_FRAME_GAP_MS ? travel(s.hand, hand, aspect) : null;
  // A jump means MediaPipe switched to another hand
  if (!last || !step || Math.hypot(step.x, step.y) > t.maxJump) {
    const lastWave = absence > t.cooldownMs ? null : s.lastWave;
    const state = { samples: [{ at: now, x: 0, y: 0 }], hand, strokeFrom: now, stillSince: now, lastWave };
    return { state, moving: false, waving: lastWave !== null, dragX: 0, wave: null };
  }

  const current = { at: now, x: last.x + step.x, y: last.y + step.y };
  const samples = [...s.samples.filter(({ at }) => at >= now - t.windowMs), current];
  const velocity = measureVelocity(samples);
  const moving = Math.hypot(velocity.x, velocity.y) > t.stillSpeed;
  const stillSince = moving ? null : (s.stillSince ?? now);

  let lastWave = s.lastWave;
  if (lastWave) {
    const cooledDown = now - lastWave.at >= t.cooldownMs;
    const settled = stillSince !== null && now - stillSince >= t.settleMs;
    const ended = lastWave.ended || velocity.x * lastWave.direction <= t.stillSpeed;
    lastWave = cooledDown && settled ? null : { ...lastWave, ended };
  }

  const strokeFrom = moving ? s.strokeFrom : now;
  const stroke = samples.filter(({ at }) => at >= strokeFrom);
  const wave = findWave(stroke, velocity.x, t);

  if (wave && isNewWave(wave, lastWave, now, t)) {
    lastWave = { direction: wave.direction, at: now, ended: false };
    return {
      state: { samples, hand, strokeFrom: now, stillSince, lastWave },
      moving,
      waving: true,
      dragX: 0,
      wave,
    };
  }
  return {
    state: { samples, hand, strokeFrom, stillSince, lastWave },
    moving,
    waving: lastWave !== null,
    dragX: lastWave || !s.hand ? 0 : hand.x - s.hand.x,
    wave: null,
  };
}

function travel(from: HandReading, to: HandReading, aspect: number): { x: number; y: number } {
  // x and y span [-1, 1], while size is relative to the frame height
  const size = from.size + to.size;
  return { x: ((to.x - from.x) * aspect) / size, y: (to.y - from.y) / size };
}

function measureVelocity(samples: readonly Sample[]): { x: number; y: number } {
  const current = samples[samples.length - 1];
  const previous = samples.slice(0, -1);
  const from =
    previous.find(({ at }) => at >= current.at - VELOCITY_WINDOW_MS) ?? previous[previous.length - 1];
  if (!from) return { x: 0, y: 0 };
  const seconds = (current.at - from.at) / 1000;
  return { x: (current.x - from.x) / seconds, y: (current.y - from.y) / seconds };
}

function findWave(stroke: readonly Sample[], velocityX: number, t: WaveConfig): Wave | null {
  const current = stroke[stroke.length - 1];
  // Newest first, so the speed excludes any slow start
  for (let i = stroke.length - 2; i >= 0; i--) {
    const x = current.x - stroke[i].x;
    const y = current.y - stroke[i].y;
    if (x * velocityX > 0 && Math.abs(x) >= t.minTravel && Math.abs(x) > 2 * Math.abs(y)) {
      return { direction: x > 0 ? 1 : -1, speed: (Math.abs(x) * 1000) / (current.at - stroke[i].at) };
    }
  }
  return null;
}

/** The way back from a wave is not a wave, and neither is the rest of the same stroke. */
function isNewWave(wave: Wave, lastWave: MotionState['lastWave'], now: number, t: WaveConfig): boolean {
  if (!lastWave) return true;
  return wave.direction === lastWave.direction && lastWave.ended && now - lastWave.at >= t.cooldownMs;
}
