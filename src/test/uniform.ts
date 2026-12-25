import * as fc from 'fast-check';

/** Evenly spread, unlike fc.double, which picks evenly among representable numbers. */
export const uniform = (min: number, max: number): fc.Arbitrary<number> =>
  fc.integer({ min: 0, max: 1_000_000 }).map((n) => min + ((max - min) * n) / 1_000_000);
