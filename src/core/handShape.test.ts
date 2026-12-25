import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import samples from '../test/fixtures/hands.json';
import { uniform } from '../test/uniform';
import { readHand, type Point } from './handShape';

const t = CONFIG.gestures;
const angle = uniform(0, Math.PI * 2);

interface HandSpec {
  size: number;
  fingers: { joint: number; extended: boolean; ratio: number; angle: number }[];
  pinch: number;
  pinchAngle: number;
}

const finger = fc
  .record({ joint: uniform(0.6, 1.8), extended: fc.boolean(), long: uniform(1.1, 1.7), short: uniform(0.4, 1), angle })
  .map(({ joint, extended, long, short, angle }) => ({ joint, extended, ratio: extended ? long : short, angle }));

const hand: fc.Arbitrary<HandSpec> = fc.record({
  size: uniform(0.05, 0.4),
  fingers: fc.array(finger, { minLength: 4, maxLength: 4 }),
  pinch: uniform(0, 1),
  pinchAngle: angle,
});

/** Builds landmarks from the wanted ratios, so the expected shape needs no geometry. */
function build(spec: HandSpec, aspect: number, at: Point = { x: 0.5, y: 0.5 }, turn = 0, scale = 1): Point[] {
  const size = spec.size * scale;
  const polar = (from: Point, r: number, a: number): Point => ({
    x: from.x + r * Math.cos(a + turn),
    y: from.y + r * Math.sin(a + turn),
  });
  const wrist = { x: at.x * aspect, y: at.y };
  const lm: Point[] = Array.from({ length: 21 }, () => wrist);
  lm[9] = polar(wrist, size, -Math.PI / 2);
  spec.fingers.forEach(({ joint, ratio, angle }, i) => {
    lm[6 + i * 4] = polar(wrist, joint * size, angle);
    lm[8 + i * 4] = polar(wrist, joint * ratio * size, angle);
  });
  lm[4] = polar(lm[8], spec.pinch * size, spec.pinchAngle);
  return lm.map(({ x, y }) => ({ x: x / aspect, y }));
}

const reachOf = (spec: HandSpec) => spec.fingers[0].joint * spec.fingers[0].ratio;
const awayFromLimits = (spec: HandSpec) =>
  Math.abs(spec.pinch - t.pinchRatio) > 1e-6 && Math.abs(reachOf(spec) - t.pinchMinReach) > 1e-6;

describe('readHand', () => {
  // Feature: hand-control-upgrade, Property 1
  it('Property 1: Dáng tay không phụ thuộc vị trí, kích thước và góc xoay', async () => {
    await fc.assert(
      fc.property(
        hand.filter(awayFromLimits),
        uniform(0.5, 2),
        fc.record({ x: uniform(0, 1), y: uniform(0, 1) }),
        angle,
        uniform(0.5, 2),
        (spec, aspect, at, turn, scale) => {
          const plain = readHand(build(spec, aspect), aspect, t);
          const moved = readHand(build(spec, aspect, at, turn, scale), aspect, t);
          expect(moved?.shape).toBe(plain?.shape);
          expect(moved?.size).toBeCloseTo(spec.size * scale, 6);
        },
      ),
      { numRuns: 500 },
    );
  });

  // Feature: hand-control-upgrade, Property 2
  it('Property 2: Phân loại khớp quy tắc tham chiếu', async () => {
    const seen = new Set<string>();
    await fc.assert(
      fc.property(hand.filter(awayFromLimits), (spec) => {
        const [index, middle, ring, little] = spec.fingers.map((f) => f.extended);
        const count = [index, middle, ring, little].filter(Boolean).length;
        let expected = 'NONE';
        if (count === 4) expected = 'OPEN';
        if (count === 2 && index && middle) expected = 'VICTORY';
        if (count === 1 && index) expected = 'POINT';
        if (count === 0) expected = 'FIST';
        if (spec.pinch < t.pinchRatio && reachOf(spec) > t.pinchMinReach) expected = 'PINCH';

        const result = readHand(build(spec, 4 / 3), 4 / 3, t);
        expect(result?.shape).toBe(expected);
        seen.add(expected);
      }),
      { numRuns: 1000 },
    );
    expect(seen.size).toBe(6);
  });

  it('bỏ qua bàn tay quá nhỏ', () => {
    const spec = { size: 0.019, fingers: Array(4).fill({ joint: 1, extended: true, ratio: 1.4, angle: 0 }), pinch: 1, pinchAngle: 0 };
    expect(readHand(build(spec, 1), 1, t)).toBeNull();
    expect(readHand(build({ ...spec, size: 0.021 }, 1), 1, t)).not.toBeNull();
  });

  it('vị trí được lật gương theo khung xem webcam', () => {
    const lm = Array.from({ length: 21 }, () => ({ x: 0.3, y: 0.9 }));
    lm[9] = { x: 0.3, y: 0.6 };
    const reading = readHand(lm, 1, t);
    expect(reading?.x).toBeCloseTo(0.4);
    expect(reading?.y).toBeCloseTo(0.2);
  });
});

it('tilt dương khi ngón trỏ nghiêng sang phải của người dùng', () => {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.9 }));
  lm[9] = { x: 0.5, y: 0.6 };
  lm[5] = { x: 0.5, y: 0.6 };
  // Right for the user is left in the unmirrored frame
  lm[8] = { x: 0.4, y: 0.4 };
  expect(readHand(lm, 2, t)?.tilt).toBeCloseTo(45);
  lm[8] = { x: 0.5, y: 0.3 };
  expect(readHand(lm, 2, t)?.tilt).toBeCloseTo(0);
});

describe('landmark của ảnh thật', () => {
  const toPoints = (points: number[][]): Point[] => points.map(([x, y]) => ({ x, y }));

  it.each(samples)('$name → $shape', ({ shape, aspect, points }) => {
    expect(readHand(toPoints(points), aspect, t)?.shape).toBe(shape);
  });

  it.each(samples)('$name xoay nghiêng vẫn là $shape', ({ shape, aspect, points }) => {
    for (const degrees of [-60, -30, 30, 60, 90]) {
      const a = (degrees * Math.PI) / 180;
      const rotated = toPoints(points).map((p) => {
        const x = (p.x - 0.5) * aspect;
        const y = p.y - 0.5;
        return {
          x: (x * Math.cos(a) - y * Math.sin(a)) / aspect + 0.5,
          y: x * Math.sin(a) + y * Math.cos(a) + 0.5,
        };
      });
      expect(readHand(rotated, aspect, t)?.shape).toBe(shape);
    }
  });
});
