import type { Mode } from '../types';

/** Chuỗi hình thái của chế độ demo; `hold` tính bằng giây. */
export const DEMO_SEQUENCE: readonly { mode: Mode; hold: number }[] = [
  { mode: 'TREE', hold: 6 },
  { mode: 'SCATTER', hold: 5 },
  { mode: 'FOCUS', hold: 4 },
];

export interface DemoState {
  /** Chỉ số trong DEMO_SEQUENCE. */
  step: number;
  /** Số giây đã ở bước hiện tại. */
  elapsed: number;
}

export const INITIAL_DEMO_STATE: Readonly<DemoState> = { step: 0, elapsed: 0 };

/** Mỗi lần gọi chuyển tối đa một bước, phần thời gian dư không được mang sang bước sau. */
export function advanceDemo(s: DemoState, dt: number): { state: DemoState; changed: boolean } {
  const elapsed = s.elapsed + dt;
  if (elapsed < DEMO_SEQUENCE[s.step].hold) {
    return { state: { step: s.step, elapsed }, changed: false };
  }
  return { state: { step: (s.step + 1) % DEMO_SEQUENCE.length, elapsed: 0 }, changed: true };
}
