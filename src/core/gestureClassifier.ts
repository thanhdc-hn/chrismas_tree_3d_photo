import type { GestureThresholds } from '../types';

export interface Point {
  x: number;
  y: number;
}

/** 21 MediaPipe hand points, normalized to [0, 1]. */
export type Landmarks = readonly Point[];

export type Gesture = 'FIST' | 'PINCH' | 'OPEN' | 'NONE';

export type GestureResult =
  | { detected: false }
  | {
      detected: true;
      handX: number;
      handY: number;
      extensionRatio: number;
      pinchRatio: number;
      handSize: number;
      gesture: Gesture;
    };

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const FINGER_TIPS = [INDEX_TIP, 12, 16, 20];

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function classifyHand(lm: Landmarks, t: GestureThresholds): GestureResult {
  const wrist = lm[WRIST];
  const middleMcp = lm[MIDDLE_MCP];

  const handSize = distance(middleMcp, wrist);
  // Tiny hands give jittery coordinates
  if (handSize < t.minHandSize) return { detected: false };

  const tipDistance =
    FINGER_TIPS.reduce((sum, i) => sum + distance(lm[i], wrist), 0) / FINGER_TIPS.length;
  const extensionRatio = tipDistance / handSize;
  const pinchRatio = distance(lm[THUMB_TIP], lm[INDEX_TIP]) / handSize;

  return {
    detected: true,
    // Negated because the webcam preview is mirrored with CSS
    handX: -(middleMcp.x - 0.5) * 2,
    handY: (middleMcp.y - 0.5) * 2,
    extensionRatio,
    pinchRatio,
    handSize,
    gesture: toGesture(extensionRatio, pinchRatio, t),
  };
}

function toGesture(extensionRatio: number, pinchRatio: number, t: GestureThresholds): Gesture {
  // Check fist first: its thumb rests by the index finger and looks like a pinch
  if (extensionRatio < t.fistExtensionRatio) return 'FIST';
  if (pinchRatio < t.pinchRatio) return 'PINCH';
  if (extensionRatio > t.openExtensionRatio) return 'OPEN';
  return 'NONE';
}
