import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEMO_SEQUENCE, INITIAL_DEMO_STATE, advanceDemo, type DemoState } from './demoSequence';

describe('advanceDemo', () => {
  // Feature: react-migration, Property 9: Chuỗi demo khớp mô hình tham chiếu
  it('Property 9: Chuỗi demo khớp mô hình tham chiếu', () => {
    const order = ['TREE', 'SCATTER', 'FOCUS'];
    const holds = [6, 5, 4];
    const dts = fc.array(
      fc.oneof(fc.double({ min: 0.001, max: 0.1, noNaN: true }), fc.double({ min: 0.1, max: 8, noNaN: true })),
      { minLength: 1, maxLength: 200 },
    );

    fc.assert(
      fc.property(dts, (steps) => {
        let state: DemoState = INITIAL_DEMO_STATE;
        let transitions = 0;
        let sinceEntry: number[] = [];

        for (const dt of steps) {
          sinceEntry.push(dt);
          const total = sinceEntry.reduce((a, b) => a + b, 0);
          const due = total >= holds[transitions % 3];

          const next = advanceDemo(state, dt);
          expect(next.changed).toBe(due);
          if (due) {
            transitions++;
            sinceEntry = [];
          }
          expect(DEMO_SEQUENCE[next.state.step].mode).toBe(order[transitions % 3]);
          state = next.state;
        }
      }),
      { numRuns: 100 },
    );
  });

  it('chuyển đúng lúc chạm mốc và không mang phần dư', () => {
    expect(advanceDemo({ step: 0, elapsed: 5.5 }, 0.25)).toEqual({
      state: { step: 0, elapsed: 5.75 },
      changed: false,
    });
    expect(advanceDemo({ step: 0, elapsed: 5.5 }, 0.5)).toEqual({
      state: { step: 1, elapsed: 0 },
      changed: true,
    });
    expect(advanceDemo({ step: 2, elapsed: 3 }, 100)).toEqual({
      state: { step: 0, elapsed: 0 },
      changed: true,
    });
  });
});
