import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { detectTier, resolveTier } from './quality';

const env = fc.record({
  coarsePointer: fc.boolean(),
  cores: fc.integer({ min: 1, max: 16 }),
  minViewport: fc.integer({ min: 200, max: 1600 }),
});

describe('quality', () => {
  // Feature: react-migration, Property 2: Chọn Quality_Tier khớp mô hình tham chiếu
  it('Property 2: Chọn Quality_Tier khớp mô hình tham chiếu', () => {
    fc.assert(
      fc.property(env, (e) => {
        const weakCpu = e.cores < 5;
        const expected = e.coarsePointer
          ? weakCpu || e.minViewport <= 499
            ? 'low'
            : 'medium'
          : weakCpu
            ? 'medium'
            : 'high';
        expect(detectTier(e)).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });

  it.each([
    [true, 8, 499, 'low'],
    [true, 8, 500, 'medium'],
    [true, 4, 800, 'low'],
    [true, 5, 800, 'medium'],
    [false, 4, 1080, 'medium'],
    [false, 5, 1080, 'high'],
    [false, 8, 400, 'high'],
  ] as const)('ranh giới: touch=%s cores=%s viewport=%s → %s', (coarsePointer, cores, minViewport, tier) => {
    expect(detectTier({ coarsePointer, cores, minViewport })).toBe(tier);
  });

  // Feature: react-migration, Property 3: Ghi đè chất lượng chỉ chấp nhận tên hợp lệ
  it('Property 3: Ghi đè chất lượng chỉ chấp nhận tên hợp lệ', () => {
    const forced = fc.oneof(
      fc.constantFrom('high', 'medium', 'low'),
      fc.constantFrom('toString', 'constructor', '__proto__', 'hasOwnProperty', '', 'HIGH', ' low', null),
      fc.string(),
    );
    fc.assert(
      fc.property(forced, env, (f, e) => {
        const valid = f === 'high' || f === 'medium' || f === 'low';
        expect(resolveTier(f, e)).toBe(valid ? f : detectTier(e));
      }),
      { numRuns: 300 },
    );
  });
});
