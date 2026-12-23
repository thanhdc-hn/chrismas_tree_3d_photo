import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { classifyHand, type Point } from './gestureClassifier';

interface HandSpec {
  wrist: Point;
  handSize: number;
  palmAngle: number;
  /** Tỉ lệ khoảng cách đầu ngón trỏ, giữa, áp út, út tới cổ tay so với handSize. */
  tips: readonly number[];
  tipAngles: readonly number[];
  pinch: number;
  pinchAngle: number;
}

function polar(origin: Point, r: number, angle: number): Point {
  return { x: origin.x + r * Math.cos(angle), y: origin.y + r * Math.sin(angle) };
}

/** Dựng bàn tay từ các tỉ lệ mong muốn, nhờ đó kết quả kỳ vọng không cần tính lại từ tọa độ. */
function buildHand(spec: HandSpec): Point[] {
  const lm: Point[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  lm[0] = spec.wrist;
  lm[9] = polar(spec.wrist, spec.handSize, spec.palmAngle);
  [8, 12, 16, 20].forEach((index, i) => {
    lm[index] = polar(spec.wrist, spec.tips[i] * spec.handSize, spec.tipAngles[i]);
  });
  lm[4] = polar(lm[8], spec.pinch * spec.handSize, spec.pinchAngle);
  return lm;
}

const unit = fc.double({ min: 0, max: 1, noNaN: true });
const point = fc.record({ x: unit, y: unit });
const angle = fc.double({ min: 0, max: Math.PI * 2, noNaN: true });
const range = (min: number, max: number) => fc.double({ min, max, noNaN: true });

const thresholds = fc
  .record({ fist: range(0.5, 2), gap: range(0, 1), pinch: range(0.1, 1), min: range(0.005, 0.1) })
  .map(({ fist, gap, pinch, min }) => ({
    fistExtensionRatio: fist,
    openExtensionRatio: fist + gap,
    pinchRatio: pinch,
    minHandSize: min,
  }));

const hand: fc.Arbitrary<HandSpec> = fc.record({
  wrist: point,
  handSize: range(0.001, 0.4),
  palmAngle: angle,
  tips: fc.array(range(0.2, 4), { minLength: 4, maxLength: 4 }),
  tipAngles: fc.array(angle, { minLength: 4, maxLength: 4 }),
  pinch: range(0, 2),
  pinchAngle: angle,
});

const EPS = 1e-6;
const apart = (a: number, b: number) => Math.abs(a - b) > EPS;

describe('classifyHand', () => {
  // Feature: react-migration, Property 7: Phân loại cử chỉ khớp quy tắc ưu tiên
  it('Property 7: Phân loại cử chỉ khớp quy tắc ưu tiên', () => {
    fc.assert(
      fc.property(hand, thresholds, (spec, t) => {
        const extension = (spec.tips[0] + spec.tips[1] + spec.tips[2] + spec.tips[3]) / 4;
        // Sát ngưỡng thì sai số dấu phẩy động khi dựng tọa độ có thể lật kết quả.
        fc.pre(
          apart(spec.handSize, t.minHandSize) &&
            apart(extension, t.fistExtensionRatio) &&
            apart(extension, t.openExtensionRatio) &&
            apart(spec.pinch, t.pinchRatio),
        );

        const result = classifyHand(buildHand(spec), t);

        if (spec.handSize < t.minHandSize) {
          expect(result).toEqual({ detected: false });
          return;
        }
        const matches = [
          { gesture: 'FIST', when: extension < t.fistExtensionRatio },
          { gesture: 'PINCH', when: spec.pinch < t.pinchRatio },
          { gesture: 'OPEN', when: extension > t.openExtensionRatio },
          { gesture: 'NONE', when: true },
        ];
        expect(result).toMatchObject({
          detected: true,
          gesture: matches.find((m) => m.when)?.gesture,
          handSize: expect.closeTo(spec.handSize, 6),
          extensionRatio: expect.closeTo(extension, 6),
          pinchRatio: expect.closeTo(spec.pinch, 6),
        });
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: react-migration, Property 8: Ánh xạ vị trí bàn tay
  it('Property 8: Ánh xạ vị trí bàn tay', () => {
    const t = CONFIG.gestures;
    const landmarks = fc
      .array(point, { minLength: 21, maxLength: 21 })
      .filter((lm) => Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) > t.minHandSize + EPS);

    fc.assert(
      fc.property(landmarks, (lm) => {
        const result = classifyHand(lm, t);
        const mirrored = classifyHand(
          lm.map(({ x, y }) => ({ x: 1 - x, y })),
          t,
        );
        if (!result.detected || !mirrored.detected) throw new Error('phải nhận ra bàn tay');

        expect(result.handX).toBeCloseTo(1 - 2 * lm[9].x, 9);
        expect(result.handY).toBeCloseTo(2 * lm[9].y - 1, 9);
        expect(Math.abs(result.handX)).toBeLessThanOrEqual(1);
        expect(Math.abs(result.handY)).toBeLessThanOrEqual(1);

        expect(mirrored.handX).toBeCloseTo(-result.handX, 9);
        expect(mirrored.handY).toBe(result.handY);
        expect(mirrored.extensionRatio).toBeCloseTo(result.extensionRatio, 6);
        expect(mirrored.pinchRatio).toBeCloseTo(result.pinchRatio, 6);
      }),
      { numRuns: 200 },
    );
  });

  // Với ngưỡng thật trong CONFIG: fist 1.5, open 1.7, pinch 0.35, minHandSize 0.02
  it.each([
    ['nắm tay', 1.2, 0.8, 'FIST'],
    ['nắm tay với ngón cái sát ngón trỏ vẫn là nắm tay', 1.2, 0.1, 'FIST'],
    ['chụm ngón', 2, 0.2, 'PINCH'],
    ['mở bàn tay', 2, 0.8, 'OPEN'],
    ['lưng chừng thì giữ Mode cũ', 1.6, 0.8, 'NONE'],
  ])('%s', (_name, extension, pinch, gesture) => {
    const lm = buildHand({
      wrist: { x: 0.5, y: 0.8 },
      handSize: 0.2,
      palmAngle: -Math.PI / 2,
      tips: [extension, extension, extension, extension],
      tipAngles: [-1.8, -1.6, -1.4, -1.2],
      pinch,
      pinchAngle: 0,
    });
    expect(classifyHand(lm, CONFIG.gestures)).toMatchObject({ detected: true, gesture });
  });
});
