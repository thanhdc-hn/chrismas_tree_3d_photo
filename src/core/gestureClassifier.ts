import type { GestureThresholds } from '../types';

export interface Point {
  x: number;
  y: number;
}

/** 21 điểm bàn tay của MediaPipe, tọa độ chuẩn hóa trong [0, 1]. */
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

/** Dùng tỉ lệ tương đối thay vì khoảng cách tuyệt đối, để tay gần hay xa đều nhận ổn định. */
export function classifyHand(lm: Landmarks, t: GestureThresholds): GestureResult {
  const wrist = lm[WRIST];
  const middleMcp = lm[MIDDLE_MCP];

  // Tay quá nhỏ thì tọa độ rung mạnh, không được trả vị trí kẻo góc nhìn bị giật.
  const handSize = distance(middleMcp, wrist);
  if (handSize < t.minHandSize) return { detected: false };

  const tipDistance =
    FINGER_TIPS.reduce((sum, i) => sum + distance(lm[i], wrist), 0) / FINGER_TIPS.length;
  const extensionRatio = tipDistance / handSize;
  const pinchRatio = distance(lm[THUMB_TIP], lm[INDEX_TIP]) / handSize;

  return {
    detected: true,
    // Đảo dấu vì khung xem webcam được lật gương bằng CSS, còn MediaPipe trả tọa độ gốc.
    handX: -(middleMcp.x - 0.5) * 2,
    handY: (middleMcp.y - 0.5) * 2,
    extensionRatio,
    pinchRatio,
    handSize,
    gesture: toGesture(extensionRatio, pinchRatio, t),
  };
}

function toGesture(extensionRatio: number, pinchRatio: number, t: GestureThresholds): Gesture {
  // Xét nắm tay trước: khi nắm, ngón cái nằm sát ngón trỏ nên dễ bị nhầm thành chụm.
  if (extensionRatio < t.fistExtensionRatio) return 'FIST';
  if (pinchRatio < t.pinchRatio) return 'PINCH';
  if (extensionRatio > t.openExtensionRatio) return 'OPEN';
  return 'NONE';
}
