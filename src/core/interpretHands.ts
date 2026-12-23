import type { GestureConfig } from '../types';
import { readHand, type HandReading, type HandShape, type Landmarks } from './handShape';
import { INITIAL_STABILIZER, stabilize, type StabilizerState } from './shapeStabilizer';

export interface HandState {
  stabilizer: StabilizerState;
}

export const INITIAL_HAND_STATE: Readonly<HandState> = { stabilizer: INITIAL_STABILIZER };

export interface HandAction {
  type: 'mode';
  shape: Extract<HandShape, 'FIST' | 'PINCH' | 'OPEN'>;
}

export interface HandFrame {
  /** In ms. */
  now: number;
  /** Video width / height. */
  aspect: number;
}

export function interpretHands(
  s: HandState,
  hands: readonly Landmarks[],
  { now, aspect }: HandFrame,
  g: GestureConfig,
): { state: HandState; actions: HandAction[]; hand: HandReading | null; progress: number } {
  const hand = hands.length ? readHand(hands[0], aspect, g) : null;
  const { state: stabilizer, committedNow } = stabilize(s.stabilizer, hand?.shape ?? 'NONE', now, g);

  const actions: HandAction[] = [];
  if (committedNow === 'FIST' || committedNow === 'PINCH' || committedNow === 'OPEN') {
    actions.push({ type: 'mode', shape: committedNow });
  }

  return { state: { stabilizer }, actions, hand, progress: stabilizer.progress };
}
