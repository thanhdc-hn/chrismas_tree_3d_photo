import type { Mode } from '../types';

// hold is in seconds
export const DEMO_SEQUENCE: readonly { mode: Mode; hold: number }[] = [
  { mode: 'TREE', hold: 6 },
  { mode: 'SCATTER', hold: 5 },
  { mode: 'FOCUS', hold: 4 },
];

export interface DemoState {
  step: number;
  elapsed: number;
}

export const INITIAL_DEMO_STATE: Readonly<DemoState> = { step: 0, elapsed: 0 };

/** Advances at most one step; leftover time is dropped. */
export function advanceDemo(s: DemoState, dt: number): { state: DemoState; changed: boolean } {
  const elapsed = s.elapsed + dt;
  if (elapsed < DEMO_SEQUENCE[s.step].hold) {
    return { state: { step: s.step, elapsed }, changed: false };
  }
  return { state: { step: (s.step + 1) % DEMO_SEQUENCE.length, elapsed: 0 }, changed: true };
}
