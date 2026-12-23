/** Wraps around at both ends. */
export function cycleIndex(index: number, step: -1 | 1, count: number): number {
  return (index + step + count) % count;
}
