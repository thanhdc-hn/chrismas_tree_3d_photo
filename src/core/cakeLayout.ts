import { blockSize, computeTextPositions, computeWicks, noise, spread, type Point, type TextBox } from './digits';
import { computeRing, VIEW_HALF_HEIGHT, type Frame } from './ring';

export interface Tier {
  radius: number;
  height: number;
  /** Middle of the tier. */
  y: number;
}

export interface CakeLayout {
  tiers: Tier[];
  /** Tips of the candles, left to right. */
  wicks: Point[];
  /** Smaller on phones. */
  scale: number;
  frame: Frame;
  text: string;
  textBox: TextBox;
}

const BOTTOM = -10;
const TIERS = [
  { radius: 10, height: 5.5 },
  { radius: 7.5, height: 5 },
];
const FLAME_ROOM = 2.5;

// Leaves room for the text above and the greeting below
const MAX_SCALE = 0.86;

// Shares of the ornaments; the rest dot the sides
const CANDLE_SHARE = 0.35;
const EDGE_SHARE = 0.45;

export function computeCakeLayout(age: number | null, aspect: number): CakeLayout {
  const text = age === null ? '|||' : String(age);
  const margin = aspect >= 1 ? 3 : 1.4;
  const widest = TIERS[0].radius;
  const scale = Math.min(MAX_SCALE, Math.max((VIEW_HALF_HEIGHT * aspect - margin - 1.2) / (widest + 0.5), 0.2));
  // Higher on phones, where the greeting and the buttons fill the bottom
  const lift = aspect >= 1 ? 0 : 3.5;

  let top = BOTTOM;
  const tiers = TIERS.map(({ radius, height }) => {
    const y = top + height / 2;
    top += height;
    return { radius: radius * scale, height: height * scale, y: y * scale + lift };
  });

  const digitHeight = text.length === 3 ? 6 : 8;
  const textBox = {
    columns: text.length,
    digitHeight: digitHeight * scale,
    centerY: (top + digitHeight / 2) * scale + lift,
  };
  const height = top + digitHeight + FLAME_ROOM - BOTTOM;
  return {
    tiers,
    wicks: computeWicks(text, textBox),
    scale,
    frame: {
      width: Math.max(widest * 2, blockSize(text.length, text.length).width * digitHeight) * scale,
      height: height * scale,
      centerY: (BOTTOM + height / 2) * scale + lift,
      margin,
    },
    text,
    textBox,
  };
}

/** Candles made of ornaments, beads along the edges of the tiers and dots on the sides. */
export function computeCakePositions({ tiers, text, textBox }: CakeLayout, count: number): Point[] {
  const edges = tiers.flatMap(({ radius, height, y }) => [
    { radius, y: y + height / 2 },
    { radius: radius + 0.1, y: y - height / 2 + 0.2 },
  ]);
  const candles = computeTextPositions(text, count, textBox);
  const placed = { candle: 0, edge: 0, side: 0 };

  return Array.from({ length: count }, (_, i) => {
    const part = noise(i, 4);
    if (part < CANDLE_SHARE) return candles[placed.candle++];
    if (part < CANDLE_SHARE + EDGE_SHARE) return onEdge(edges, spread(placed.edge++));
    return onSide(tiers, placed.side++);
  });
}

export function computeCakePhotoPositions(count: number, { frame }: CakeLayout): Point[] {
  return computeRing(count, frame);
}

function onEdge(edges: readonly { radius: number; y: number }[], along: number): Point {
  // Longer edges get more beads
  let left = along * edges.reduce((sum, { radius }) => sum + radius, 0);
  let edge = edges[0];
  for (edge of edges) {
    if (left < edge.radius) break;
    left -= edge.radius;
  }
  return onCircle(edge.radius, (left / edge.radius) * Math.PI * 2, edge.y);
}

function onSide(tiers: readonly Tier[], i: number): Point {
  const { radius, height, y } = tiers[i % tiers.length];
  return onCircle(radius + 0.05, spread(i) * Math.PI * 2, y + (noise(i, 5) - 0.5) * height * 0.6);
}

function onCircle(radius: number, angle: number, y: number): Point {
  return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
}
