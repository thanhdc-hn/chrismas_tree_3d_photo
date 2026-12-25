import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { uniform } from '../test/uniform';
import type { HandReading } from './handShape';
import { INITIAL_ZOOM, updateZoom } from './twoHandZoom';

const t = CONFIG.gestures.zoom;
const { minDistance, maxDistance } = CONFIG.camera;
const FRAME_MS = 33;
const ASPECT = 4 / 3;

/** Two hands `gap` hand lengths apart; `scale` moves the user closer to the camera. */
function pair(gap: number, scale = 1, angle = 0): HandReading[] {
  const size = 0.1 * scale;
  return [-1, 1].map((side) => ({
    shape: 'OPEN',
    x: (side * gap * size * Math.cos(angle)) / ASPECT,
    y: side * gap * size * Math.sin(angle),
    size,
    pinch: 1,
    reach: 2,
    tilt: 0,
  }));
}

/** Runs one entry per frame; the camera never moves, so targets are easy to compare. */
function run(frames: HandReading[][], distance = 50) {
  let state = INITIAL_ZOOM;
  return frames.map((hands, i) => {
    const frame = { now: 1000 + i * FRAME_MS, aspect: ASPECT, camera: { distance, minDistance, maxDistance } };
    const result = updateZoom(state, hands, frame, t);
    state = result.state;
    return result;
  });
}

const hold = (hands: HandReading[], ms: number) => Array.from({ length: Math.ceil(ms / FRAME_MS) + 1 }, () => hands);

describe('updateZoom', () => {
  // Feature: hand-control-upgrade, Property 10
  it('Property 10: Thu phóng liên tục, đơn điệu và bị chặn', async () => {
    await fc.assert(
      fc.property(
        uniform(minDistance, maxDistance),
        fc.array(uniform(0.8, 10), { minLength: 2, maxLength: 40 }),
        uniform(0.3, 3),
        uniform(0, Math.PI),
        (distance, gaps, scale, angle) => {
          const lead = hold(pair(gaps[0]), t.enterMs);
          const targets = run([...lead, ...gaps.map((gap) => pair(gap))], distance).map((r) => r.target);
          const zoomed = targets.slice(lead.length) as number[];

          expect(targets.find((target) => target !== null)).toBeCloseTo(distance, 8);
          zoomed.forEach((target, i) => {
            expect(target).toBeGreaterThanOrEqual(minDistance);
            expect(target).toBeLessThanOrEqual(maxDistance);
            zoomed.forEach((other, j) => {
              if (gaps[i] > gaps[j]) expect(target).toBeLessThanOrEqual(other + 1e-9);
            });
          });

          const near = hold(pair(gaps[0], 1, angle), t.enterMs);
          const moved = run([...near, ...gaps.map((gap) => pair(gap, scale, angle))], distance);
          moved.slice(near.length).forEach(({ target }, i) => expect(target).toBeCloseTo(zoomed[i], 6));
        },
      ),
      { numRuns: 200 },
    );
  });

  it('một tay hoặc một tay bị nhận thành hai thì không thu phóng', () => {
    for (const hands of [[pair(3)[0]], pair(0.3), []]) {
      expect(run(hold(hands, 1000)).every(({ busy, target }) => !busy && target === null)).toBe(true);
    }
  });

  it('hạ một tay: ngừng thu phóng, vẫn chặn cử chỉ khác thêm một lúc', () => {
    const lead = hold(pair(3), 500);
    const after = run([...lead, ...hold([pair(3)[0]], 1000)]).slice(lead.length);
    expect(after.every(({ target }) => target === null)).toBe(true);
    expect(after.filter(({ busy }) => busy).length * FRAME_MS).toBeCloseTo(t.releaseMs, -2);
    expect(after.at(-1)!.busy).toBe(false);
  });

  it('mất dấu một khung hình vẫn thu phóng tiếp, mất lâu thì đo lại từ đầu', () => {
    const lead = hold(pair(2), 500);
    const blink = run([...lead, [pair(2)[0]], pair(4)]).at(-1)!;
    expect(blink.target).toBeCloseTo(50 * 0.5 ** t.sensitivity);
    const back = run([...lead, ...hold([], 300), ...hold(pair(4), 300)]).at(-1)!;
    expect(back.target).toBeCloseTo(50);
  });
});
