import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { cycleIndex } from './cycle';

// Feature: hand-control-upgrade, Property 12
it('Property 12: Chuyển ảnh đi vòng tròn', async () => {
  const position = fc
    .integer({ min: 1, max: 120 })
    .chain((count) => fc.record({ count: fc.constant(count), index: fc.integer({ min: 0, max: count - 1 }) }));
  await fc.assert(
    fc.property(position, ({ count, index }) => {
      expect(cycleIndex(cycleIndex(index, 1, count), -1, count)).toBe(index);

      const visited = new Set<number>();
      let at = index;
      for (let i = 0; i < count; i++) {
        at = cycleIndex(at, 1, count);
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThan(count);
        visited.add(at);
      }
      expect(at).toBe(index);
      expect(visited.size).toBe(count);
    }),
    { numRuns: 200 },
  );
});
