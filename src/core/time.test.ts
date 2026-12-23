import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { clampDelta } from './time';

// Feature: react-migration, Property 1: Delta time luôn bị chặn trên
it('Property 1: Delta time luôn bị chặn trên', () => {
  fc.assert(
    fc.property(
      fc.oneof(fc.double({ min: 0, max: 0.2, noNaN: true }), fc.double({ min: 0, noNaN: true })),
      (dt) => {
        const result = clampDelta(dt);
        expect(result).toBeLessThanOrEqual(0.1);
        expect(result).toBe(dt <= 0.1 ? dt : 0.1);
      },
    ),
    { numRuns: 200 },
  );
});
