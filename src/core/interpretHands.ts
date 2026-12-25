import type { GestureConfig, Mode } from '../types';
import { INITIAL_MOTION, trackMotion, type MotionState, type Wave } from './handMotion';
import { readHand, type HandReading, type HandShape, type Landmarks } from './handShape';
import { INITIAL_TILT, updateTilt, type TiltState } from './tiltPager';
import { INITIAL_ZOOM, updateZoom, type CameraRange, type ZoomState } from './twoHandZoom';
import { INITIAL_STABILIZER, stabilize, type StabilizerState } from './shapeStabilizer';

export interface HandState {
  stabilizer: StabilizerState;
  motion: MotionState;
  zoom: ZoomState;
  tilt: TiltState;
}

export const INITIAL_HAND_STATE: Readonly<HandState> = {
  stabilizer: INITIAL_STABILIZER,
  motion: INITIAL_MOTION,
  zoom: INITIAL_ZOOM,
  tilt: INITIAL_TILT,
};

export type HandAction =
  | { type: 'mode'; shape: Extract<HandShape, 'FIST' | 'POINT' | 'PINCH' | 'OPEN'> }
  | { type: 'capture' }
  | { type: 'zoom'; distance: number }
  | { type: 'spin'; wave: Wave }
  | { type: 'photo'; step: -1 | 1 }
  | { type: 'drag'; dx: number };

export interface HandFrame {
  /** In ms. */
  now: number;
  /** Video width / height. */
  aspect: number;
  mode: Mode;
  camera: CameraRange;
  /** Ignore gestures, but keep following the hands. */
  locked: boolean;
}

export function interpretHands(
  s: HandState,
  hands: readonly Landmarks[],
  frame: HandFrame,
  g: GestureConfig,
): { state: HandState; actions: HandAction[]; hand: HandReading | null; progress: number } {
  const { now, aspect, mode, locked } = frame;
  const readings = hands.flatMap((lm) => readHand(lm, aspect, g) ?? []);
  const hand = pickPrimary(readings, s.motion.hand);

  // A photo sits close to the camera, which could pass through it
  const zoomHands = mode === 'FOCUS' || locked ? [] : readings;
  const { state: zoom, busy, target } = updateZoom(s.zoom, zoomHands, frame, g.zoom);

  const { state: motion, moving, waving, dragX, wave } = trackMotion(s.motion, busy ? null : hand, frame, g.wave);

  // A shape only counts while the hand rests, so an open palm can wave without scattering the tree
  const viewing = mode === 'FOCUS';
  const resting = !busy && !moving && (viewing || !waving);
  const shape = hand && resting ? hand.shape : 'NONE';
  const { state: stabilizer, committedNow } = stabilize(s.stabilizer, shape, now, {
    holdMs: holdTime(shape, mode, g),
    gapMs: g.gapMs,
  });

  const finger = hand?.shape === 'POINT' && !locked ? hand.tilt : null;
  const { state: tilt, progress: tiltProgress, step } = viewing
    ? updateTilt(s.tilt, finger, now, g.tilt)
    : { state: INITIAL_TILT, progress: 0, step: null };

  const state = { stabilizer, motion, zoom, tilt };
  // Still tracked above, so a V sign held through the countdown does not count twice
  if (locked) return { state, actions: [], hand, progress: 0 };

  const actions: HandAction[] = [];
  if (target !== null) actions.push({ type: 'zoom', distance: target });
  if (step) actions.push({ type: 'photo', step });
  if (wave && !viewing) {
    actions.push({ type: 'spin', wave });
  } else if (mode === 'SCATTER' && dragX !== 0) {
    actions.push({ type: 'drag', dx: dragX });
  }
  if (committedNow === 'VICTORY') {
    actions.push({ type: 'capture' });
  } else if (committedNow && committedNow !== 'NONE') {
    actions.push({ type: 'mode', shape: committedNow });
  }

  return { state, actions, hand, progress: tilt.direction === 0 ? stabilizer.progress : tiltProgress };
}

/** MediaPipe may list the hands in a different order each frame, so follow the nearest one. */
function pickPrimary(hands: readonly HandReading[], previous: HandReading | null): HandReading | null {
  if (!previous) return hands[0] ?? null;
  const distance = (h: HandReading) => Math.hypot(h.x - previous.x, h.y - previous.y);
  return hands.reduce<HandReading | null>((best, h) => (best && distance(best) <= distance(h) ? best : h), null);
}

function holdTime(shape: HandShape, mode: Mode, g: GestureConfig): number {
  if (shape === 'VICTORY') return g.captureHoldMs;
  if (shape === 'POINT') return g.pointHoldMs;
  if (mode === 'FOCUS') return g.focusExitHoldMs;
  if (shape === 'OPEN') return g.openHoldMs;
  return g.holdMs;
}
