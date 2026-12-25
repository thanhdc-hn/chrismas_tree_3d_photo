import type { HandShapeThresholds } from '../types';

export interface Point {
  x: number;
  y: number;
}

/** 21 MediaPipe hand points, normalized to [0, 1]. */
export type Landmarks = readonly Point[];

export type HandShape = 'FIST' | 'POINT' | 'PINCH' | 'OPEN' | 'VICTORY' | 'NONE';

export interface HandReading {
  shape: HandShape;
  /** Palm position in [-1, 1], as seen in the mirrored preview. */
  x: number;
  y: number;
  /** Wrist to middle knuckle, relative to the frame height. */
  size: number;
  /** Thumb tip to index tip, relative to size. */
  pinch: number;
  /** Wrist to index tip, relative to size. */
  reach: number;
  /** Index finger angle from upright in degrees, positive to the user's right. */
  tilt: number;
}

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_KNUCKLE = 5;
const INDEX_TIP = 8;
const MIDDLE_KNUCKLE = 9;
// [tip, middle joint] of the index, middle, ring and little fingers
const FINGERS = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

/** Returns null when the hand is too small to read reliably. `aspect` is the video width / height. */
export function readHand(lm: Landmarks, aspect: number, t: HandShapeThresholds): HandReading | null {
  // x and y are normalized separately, so undo that before measuring distances
  const distance = (a: number, b: number) =>
    Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y);

  const size = distance(WRIST, MIDDLE_KNUCKLE);
  if (size < t.minHandSize) return null;

  const pinch = distance(THUMB_TIP, INDEX_TIP) / size;
  const reach = distance(WRIST, INDEX_TIP) / size;
  const extended = FINGERS.map(
    ([tip, joint]) => distance(WRIST, tip) > distance(WRIST, joint) * t.fingerExtendedRatio,
  );

  return {
    shape: toShape(extended, pinch, reach, t),
    // Negated because the webcam preview is mirrored with CSS
    x: -(lm[MIDDLE_KNUCKLE].x - 0.5) * 2,
    y: (lm[MIDDLE_KNUCKLE].y - 0.5) * 2,
    size,
    pinch,
    reach,
    tilt: (Math.atan2((lm[INDEX_KNUCKLE].x - lm[INDEX_TIP].x) * aspect, lm[INDEX_KNUCKLE].y - lm[INDEX_TIP].y) * 180) / Math.PI,
  };
}

function toShape(extended: boolean[], pinch: number, reach: number, t: HandShapeThresholds): HandShape {
  // A fist also brings the thumb to the index finger, but keeps the fingertip near the palm
  if (pinch < t.pinchRatio && reach > t.pinchMinReach) return 'PINCH';

  switch (extended.map(Number).join('')) {
    case '0000':
      return 'FIST';
    case '1000':
      return 'POINT';
    case '1100':
      return 'VICTORY';
    case '1111':
      return 'OPEN';
    default:
      return 'NONE';
  }
}
