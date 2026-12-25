import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { HandShape } from './handShape';
import { INITIAL_STABILIZER, stabilize } from './shapeStabilizer';

const timing = { holdMs: 180, gapMs: 100 };
const STALE_MS = 500;

interface Frame {
  shape: HandShape;
  now: number;
}

function run(frames: Frame[]) {
  let state = INITIAL_STABILIZER;
  return frames.map(({ shape, now }) => {
    const result = stabilize(state, shape, now, timing);
    state = result.state;
    return { shape, now, committed: result.committedNow, progress: state.progress };
  });
}

const commits = (frames: Frame[]) => run(frames).flatMap((f) => (f.committed ? [f.committed] : []));

/** Samples `[shape, ms]` segments at a steady frame rate. */
function sample(segments: [HandShape, number][], fps: number, start = 1000): Frame[] {
  const frames: Frame[] = [];
  const total = segments.reduce((sum, [, ms]) => sum + ms, 0);
  for (let i = 0; (i * 1000) / fps < total; i++) {
    const at = (i * 1000) / fps;
    let end = 0;
    const segment = segments.find(([, ms]) => at < (end += ms));
    if (segment) frames.push({ shape: segment[0], now: start + at });
  }
  return frames;
}

const shape = fc.constantFrom<HandShape>('FIST', 'PINCH', 'OPEN', 'VICTORY');
const frames = fc
  .array(
    fc.record({
      shape: fc.oneof({ weight: 6, arbitrary: fc.constantFrom<HandShape>('FIST', 'OPEN') }, { weight: 1, arbitrary: fc.constant<HandShape>('NONE') }),
      dt: fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 1, max: 90 }) }, { weight: 1, arbitrary: fc.integer({ min: 90, max: 900 }) }),
    }),
    { maxLength: 80 },
  )
  .map((steps) => {
    let now = 1000;
    return steps.map(({ shape, dt }) => ({ shape, now: (now += dt) }));
  });

describe('stabilize', () => {
  // Feature: hand-control-upgrade, Property 3
  it('Property 3: Chỉ commit sau khi giữ đủ lâu, và chỉ một lần', async () => {
    await fc.assert(
      fc.property(frames, (input) => {
        let lastCommit: HandShape | null = null;

        run(input).forEach((frame, i) => {
          if (frame.shape === 'NONE') {
            expect(frame.committed).toBeNull();
            return;
          }
          // Walk back over the whole history to find where this hold began
          let start = frame.now;
          let later = frame.now;
          let missing = false;
          let interruptedNow = true;
          for (let j = i - 1, first = true; j >= 0; j--) {
            const earlier = input[j];
            if (earlier.shape === 'NONE') {
              missing = true;
              continue;
            }
            const broken = later - earlier.now > (missing ? timing.gapMs : STALE_MS);
            if (first) interruptedNow = broken;
            first = false;
            if (broken || earlier.shape !== frame.shape) break;
            start = later = earlier.now;
            missing = false;
          }
          if (interruptedNow) lastCommit = null;

          const due = frame.now - start >= timing.holdMs && lastCommit !== frame.shape;
          expect(frame.committed).toBe(due ? frame.shape : null);
          if (due) lastCommit = frame.shape;
        });
      }),
      { numRuns: 500 },
    );
  });

  // Feature: hand-control-upgrade, Property 4
  it('Property 4: Kết quả không phụ thuộc tốc độ khung hình', async () => {
    const held = fc.tuple(shape, fc.integer({ min: timing.holdMs + 140, max: 900 }));
    const pause = fc.tuple(fc.constant<HandShape>('NONE'), fc.integer({ min: timing.gapMs + 140, max: 600 }));
    await fc.assert(
      fc.property(fc.array(fc.oneof({ weight: 3, arbitrary: held }, { weight: 1, arbitrary: pause }), { maxLength: 8 }), (segments) => {
        const expected = segments
          .map(([s]) => s)
          .filter((s, i, all) => s !== 'NONE' && s !== all[i - 1]);
        for (const fps of [15, 30, 60]) expect(commits(sample(segments, fps))).toEqual(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: hand-control-upgrade, Property 5
  it('Property 5: Tiến trình hợp lệ', async () => {
    await fc.assert(
      fc.property(frames, (input) => {
        const output = run(input);
        output.forEach((frame, i) => {
          expect(frame.progress).toBeGreaterThanOrEqual(0);
          expect(frame.progress).toBeLessThanOrEqual(1);
          if (frame.committed) expect(frame.progress).toBe(1);
          const previous = output[i - 1];
          if (previous && previous.shape === frame.shape && frame.shape !== 'NONE' && frame.now - previous.now <= STALE_MS) {
            expect(frame.progress).toBeGreaterThanOrEqual(previous.progress);
          }
        });
      }),
      { numRuns: 300 },
    );
  });

  it('một khung hình nhận sai không đổi hình', () => {
    expect(commits(sample([['OPEN', 300], ['FIST', 34], ['OPEN', 400]], 30))).toEqual(['OPEN']);
  });

  it('mất dấu ngắn không làm tính giờ lại', () => {
    const start = 1000;
    const input: Frame[] = [
      { shape: 'PINCH', now: start },
      { shape: 'PINCH', now: start + 60 },
      { shape: 'NONE', now: start + 90 },
      { shape: 'PINCH', now: start + 120 },
      { shape: 'PINCH', now: start + 180 },
    ];
    expect(run(input).map((f) => f.committed)).toEqual([null, null, null, null, 'PINCH']);
  });

  it('hạ tay rồi giơ lại thì kích hoạt lần nữa', () => {
    expect(commits(sample([['VICTORY', 900], ['NONE', 300], ['VICTORY', 400]], 30))).toEqual(['VICTORY', 'VICTORY']);
  });
});
