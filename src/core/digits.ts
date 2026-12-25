export interface Point {
  x: number;
  y: number;
  z: number;
}

type Point2 = readonly [x: number, y: number];
type Stroke = readonly Point2[];

/** Where the text goes. Rows wrap after `columns` characters. */
export interface TextBox {
  columns: number;
  digitHeight: number;
  centerY: number;
}

// Characters are drawn in a box DIGIT_WIDTH wide and 1 tall, y up
const DIGIT_WIDTH = 0.62;
const GAP = 0.22;
const THICKNESS = 0.13;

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

/** "|" is a plain candle. */
const GLYPHS: Record<string, readonly Stroke[]> = {
  0: [arc(0.31, 0.5, 0.31, 0.5, 0, 360)],
  1: [[[0.1, 0.78], [0.36, 1], [0.36, 0]], [[0.12, 0], [0.6, 0]]],
  2: [[...arc(0.31, 0.69, 0.3, 0.31, 160, -35), [0.01, 0], [0.62, 0]]],
  3: [arc(0.29, 0.74, 0.28, 0.26, 150, -90), arc(0.29, 0.24, 0.31, 0.24, 90, -150)],
  4: [[[0.46, 0], [0.46, 1], [0, 0.3], [0.62, 0.3]]],
  5: [[[0.56, 1], [0.08, 1], [0.04, 0.55], ...arc(0.3, 0.33, 0.31, 0.33, 130, -150)]],
  6: SIX,
  7: [[[0, 1], [0.62, 1], [0.2, 0]]],
  8: [arc(0.31, 0.76, 0.25, 0.24, 0, 360), arc(0.31, 0.26, 0.31, 0.26, 0, 360)],
  9: SIX.map((stroke) => stroke.map(([x, y]) => [DIGIT_WIDTH - x, 1 - y] as const)),
  '|': [[[0.31, 0], [0.31, 1]]],
};

/** Horizontal position of each character's highest point, where a candle's wick goes. */
const WICKS: Record<string, number> = {
  0: 0.31, 1: 0.36, 2: 0.31, 3: 0.29, 4: 0.46, 5: 0.32, 6: 0.46, 7: 0.31, 8: 0.31, 9: 0.31, '|': 0.31,
};

/** Size of a block of text when characters are 1 tall. */
export function blockSize(length: number, columns: number): { width: number; height: number } {
  const rows = Math.ceil(length / columns);
  const perRow = Math.min(length, columns);
  return { width: perRow * DIGIT_WIDTH + (perRow - 1) * GAP, height: rows + (rows - 1) * GAP };
}

/** Same input, same output, so a resize does not shuffle the particles. */
export function computeTextPositions(text: string, count: number, box: TextBox): Point[] {
  const segments: { from: Point2; to: Point2; start: number; length: number }[] = [];
  let total = 0;
  [...text].forEach((char, i) => {
    for (const stroke of GLYPHS[char]) {
      for (let s = 1; s < stroke.length; s++) {
        const from = place(stroke[s - 1], i, text.length, box);
        const to = place(stroke[s], i, text.length, box);
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        segments.push({ from, to, start: total, length });
        total += length;
      }
    }
  });

  const thickness = THICKNESS * box.digitHeight;
  return Array.from({ length: count }, (_, i) => {
    const distance = spread(i) * total;
    const { from, to, start, length } =
      segments.find((s) => distance < s.start + s.length) ?? segments[segments.length - 1];
    const t = (distance - start) / length;
    return {
      x: from[0] + (to[0] - from[0]) * t + (noise(i, 1) - 0.5) * thickness,
      y: from[1] + (to[1] - from[1]) * t + (noise(i, 2) - 0.5) * thickness,
      z: (noise(i, 3) - 0.5) * thickness,
    };
  });
}

export function computeWicks(text: string, box: TextBox): Point[] {
  return [...text].map((char, i) => {
    const [x, y] = place([WICKS[char], 1 + THICKNESS / 2], i, text.length, box);
    return { x, y, z: 0 };
  });
}

function place([x, y]: Point2, index: number, length: number, { columns, digitHeight, centerY }: TextBox): Point2 {
  const { width, height } = blockSize(length, columns);
  const left = (index % columns) * (DIGIT_WIDTH + GAP);
  const bottom = height - 1 - Math.floor(index / columns) * (1 + GAP);
  return [(left + x - width / 2) * digitHeight, (bottom + y - height / 2) * digitHeight + centerY];
}

/** From 0 to 1. Any run of consecutive indices covers the range evenly, so each ornament kind does too. */
export function spread(i: number): number {
  return (i * GOLDEN_RATIO) % 1;
}

/** Repeatable randomness from 0 to 1. */
export function noise(i: number, seed: number): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
