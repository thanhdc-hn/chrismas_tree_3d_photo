import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { uniform } from '../test/uniform';
import { INITIAL_TILT, updateTilt } from './tiltPager';

const t = CONFIG.gestures.tilt;

/** Runs [tilt, ms] legs and returns the steps taken. */
function steps(legs: [number | null, number][], fps = 30) {
  let state = INITIAL_TILT;
  let now = 1000;
  return legs.flatMap(([tilt, ms]) =>
    Array.from({ length: Math.round((ms * fps) / 1000) }, () => {
      now += 1000 / fps;
      const result = updateTilt(state, tilt, now, t);
      state = result.state;
      expect(result.progress).toBeGreaterThanOrEqual(0);
      expect(result.progress).toBeLessThanOrEqual(1);
      return result.step;
    }).filter((step) => step !== null),
  );
}

describe('updateTilt', () => {
  // Feature: hand-control-upgrade, Property 14
  it('Property 14: Nghiêng đối xứng gương và không đổi ảnh dồn dập', async () => {
    const leg = fc.tuple(fc.oneof(uniform(-90, 90), fc.constant(null)), fc.integer({ min: 50, max: 2500 }));
    let total = 0;
    await fc.assert(
      fc.property(fc.array(leg, { maxLength: 10 }), (legs) => {
        const taken = steps(legs);
        total += taken.length;
        expect(steps(legs.map(([tilt, ms]) => [tilt && -tilt, ms])).map((s) => -s!)).toEqual(taken);
        const duration = legs.reduce((sum, [, ms]) => sum + ms, 0);
        expect(taken.length).toBeLessThanOrEqual(duration / t.holdMs);
      }),
      { numRuns: 300 },
    );
    expect(total).toBeGreaterThan(100);
  });

  it.each([8, 15, 30, 60])('giữ nghiêng thì đổi một ảnh rồi lặp lại, ở %s khung hình/giây', (fps) => {
    expect(steps([[0, 300], [45, 700]], fps)).toEqual([1]);
    expect(steps([[0, 300], [-45, t.holdMs + t.repeatMs + 400]], fps)).toEqual([-1, -1]);
  });

  it('nghiêng thoáng qua hoặc lệch nhẹ thì không đổi', () => {
    expect(steps([[0, 300], [45, 200], [0, 300]])).toEqual([]);
    expect(steps([[17, 3000]])).toEqual([]);
  });

  it('mở ảnh bằng ngón đang nghiêng thì phải dựng thẳng trước', () => {
    expect(steps([[45, 3000]])).toEqual([]);
    expect(steps([[45, 1000], [0, 200], [45, 700]])).toEqual([1]);
  });

  it('mất dấu một khung hình không làm tính giờ lại', () => {
    expect(steps([[0, 300], [45, 300], [null, 34], [45, 200]])).toEqual([1]);
  });
});
