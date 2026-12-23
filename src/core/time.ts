/** Caps the large delta after a background tab resumes. */
export function clampDelta(dt: number, max = 0.1): number {
  return Math.min(dt, max);
}
