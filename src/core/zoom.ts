import type { Config } from '../types';

// Wheel delta of one mouse notch
const NOTCH = 100;

/** Camera distance after a wheel event. Scrolling back by the same amount returns to the start. */
export function wheelZoom(distance: number, deltaY: number, c: Config['camera']): number {
  const next = distance * (1 + c.zoomStep) ** (deltaY / NOTCH);
  return Math.min(Math.max(next, c.minDistance), c.maxDistance);
}
