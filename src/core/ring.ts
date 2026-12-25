import type { Point } from './digits';

/** Half the height the camera sees at its starting distance. */
export const VIEW_HALF_HEIGHT = 19;

export interface Frame {
  width: number;
  height: number;
  centerY: number;
  /** Space between the shape and the photos around it. */
  margin: number;
}

/** Photos around a shape that faces the viewer. */
export function computeRing(count: number, { width, height, centerY, margin }: Frame): Point[] {
  return Array.from({ length: count }, (_, i) => {
    // Starts at the side, so no photo covers the text above the shape
    const angle = (i / count) * Math.PI * 2;
    // Staggered once a single ring gets crowded
    const outset = margin + (count > 24 ? ((i % 3) - 1) * 1.1 : 0);
    return {
      x: Math.cos(angle) * (width / 2 + outset),
      y: Math.sin(angle) * (height / 2 + outset) + centerY,
      z: i % 2 ? 1.2 : -1.2,
    };
  });
}
