export interface Point {
  x: number;
  y: number;
  z: number;
}

type Point2 = readonly [x: number, y: number];
type Stroke = readonly Point2[];

// Digits are drawn in a box DIGIT_WIDTH wide and 1 tall, y up
const DIGIT_WIDTH = 0.62;
const GAP = 0.22;
const THICKNESS = 0.13;

// Half the height the camera sees at its starting distance
const VIEW_HALF_HEIGHT = 19;

const GOLDEN_RATIO = 0.6180339887;

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point2[] {
  const steps = 24;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as const;
  });
}

const SIX: readonly Stroke[] = [
  arc(0.31, 0.31, 0.3, 0.31, 0, 360),
  [[0.48, 1], [0.25, 0.8], [0.08, 0.55], [0.01, 0.31]],
];

const DIGITS: readonly (readonly Stroke[])[] = [
  [arc(0.31, 0.5, 0.31, 0.5, 0, 360)],
  [[[0.1, 0.78], [0.36, 1], [0.36, 0]], [[0.12, 0], [0.6, 0]]],
  [[...arc(0.31, 0.69, 0.3, 0.31, 160, -35), [0.01, 0], [0.62, 0]]],
  [arc(0.29, 0.74, 0.28, 0.26, 150, -90), arc(0.29, 0.24, 0.31, 0.24, 90, -150)],
  [[[0.46, 0], [0.46, 1], [0, 0.3], [0.62, 0.3]]],
  [[[0.56, 1], [0.08, 1], [0.04, 0.55], ...arc(0.3, 0.33, 0.31, 0.33, 130, -150)]],
  SIX,
  [[[0, 1], [0.62, 1], [0.2, 0]]],
  [arc(0.31, 0.76, 0.25, 0.24, 0, 360), arc(0.31, 0.26, 0.31, 0.26, 0, 360)],
  SIX.map((stroke) => stroke.map(([x, y]) => [DIGIT_WIDTH - x, 1 - y] as const)),
];

interface Frame {
  columns: number;
  digitHeight: number;
  width: number;
  height: number;
  centerY: number;
  /** Space between the number and the photos around it. */
  photoMargin: number;
}

/** One row on wide screens, two on portrait phones, where four digits would be tiny. */
function fitFrame(aspect: number): Frame {
  const rows = aspect >= 1 ? 1 : 2;
  const columns = 4 / rows;
  const photoMargin = rows === 1 ? 3.5 : 1.8;

  const unitWidth = columns * DIGIT_WIDTH + (columns - 1) * GAP;
  const unitHeight = rows + (rows - 1) * GAP;
  const visibleWidth = 2 * VIEW_HALF_HEIGHT * aspect;
  const width = Math.min(rows === 1 ? 34 : 10.5, Math.max(visibleWidth - 2 * photoMargin - 2.2, 4));
  const digitHeight = width / unitWidth;
  // Higher on phones, where the greeting and the buttons fill the bottom
  const centerY = rows === 1 ? 1 : 3.7;
  return { columns, digitHeight, width, height: unitHeight * digitHeight, centerY, photoMargin };
}

/** Same input, same output, so a resize does not shuffle the particles. */
export function computeYearPositions(year: number, count: number, aspect: number): Point[] {
  const { columns, digitHeight, width, height, centerY } = fitFrame(aspect);

  const segments: { from: Point2; to: Point2; start: number; length: number }[] = [];
  let total = 0;
  [...String(year)].forEach((digit, i) => {
    const left = (i % columns) * (DIGIT_WIDTH + GAP);
    const bottom = -Math.floor(i / columns) * (1 + GAP) - 1;
    const place = ([x, y]: Point2): Point2 => [
      (left + x) * digitHeight - width / 2,
      (bottom + y) * digitHeight + height / 2 + centerY,
    ];
    for (const stroke of DIGITS[Number(digit)]) {
      for (let s = 1; s < stroke.length; s++) {
        const from = place(stroke[s - 1]);
        const to = place(stroke[s]);
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        segments.push({ from, to, start: total, length });
        total += length;
      }
    }
  });

  const thickness = THICKNESS * digitHeight;
  return Array.from({ length: count }, (_, i) => {
    // Any run of consecutive indices covers every digit evenly, so each ornament kind does too
    const distance = ((i * GOLDEN_RATIO) % 1) * total;
    const { from, to, start, length } = segments.find((s) => distance < s.start + s.length) ?? segments[segments.length - 1];
    const t = (distance - start) / length;
    return {
      x: from[0] + (to[0] - from[0]) * t + (noise(i, 1) - 0.5) * thickness,
      y: from[1] + (to[1] - from[1]) * t + (noise(i, 2) - 0.5) * thickness,
      z: (noise(i, 3) - 0.5) * thickness,
    };
  });
}

/** Frames the number with photos. */
export function computeYearPhotoPositions(count: number, aspect: number): Point[] {
  const { width, height, centerY, photoMargin } = fitFrame(aspect);
  return Array.from({ length: count }, (_, i) => {
    // Starts at the side, so no photo covers the countdown above the number
    const angle = (i / count) * Math.PI * 2;
    // Staggered once a single ring gets crowded
    const outset = photoMargin + (count > 24 ? ((i % 3) - 1) * 1.1 : 0);
    return {
      x: Math.cos(angle) * (width / 2 + outset),
      y: Math.sin(angle) * (height / 2 + outset) + centerY,
      z: i % 2 ? 1.2 : -1.2,
    };
  });
}

function noise(i: number, seed: number): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
