import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { uniform } from '../test/uniform';
import { INITIAL_MOTION, trackMotion, type Motion } from './handMotion';
import type { HandReading } from './handShape';

const t = CONFIG.gestures.wave;
const ASPECT = 4 / 3;
const SIZE = 0.2;

/** Positions are in hand lengths; null means no hand. */
type Frame = { at: number; x: number; y: number } | { at: number; x: null };

const reading = (x: number, y: number, size = SIZE): HandReading => ({
  shape: 'OPEN',
  x: (x * 2 * size) / ASPECT,
  y: y * 2 * size,
  size,
  pinch: 1,
  reach: 2,
  tilt: 0,
});

function run(frames: Frame[], size = SIZE): (Motion & { at: number })[] {
  let state = INITIAL_MOTION;
  return frames.map((f) => {
    const hand = f.x === null ? null : reading(f.x, f.y, size);
    const motion = trackMotion(state, hand, { now: f.at, aspect: ASPECT }, t);
    state = motion.state;
    return { ...motion, at: f.at };
  });
}

/** Moves in straight lines through [x, ms] legs. */
function path(legs: [x: number, ms: number][], fps = 30): Frame[] {
  const total = legs.reduce((sum, [, ms]) => sum + ms, 0);
  const frames: Frame[] = [];
  for (let at = 0; at <= total; at += 1000 / fps) {
    let from = 0;
    let start = 0;
    for (const [x, ms] of legs) {
      if (at <= start + ms) {
        frames.push({ at: 1000 + at, x: from + ((x - from) * (at - start)) / ms, y: 0 });
        break;
      }
      from = x;
      start += ms;
    }
  }
  return frames;
}

const waves = (frames: Frame[], size?: number) => run(frames, size).flatMap(({ wave }) => (wave ? [wave.direction] : []));

const velocity = uniform(-20, 20);
const randomPath = fc
  .array(
    fc.record({ vx: velocity, vy: velocity.map((v) => v / 4), frames: fc.integer({ min: 2, max: 12 }), gone: fc.boolean() }),
    { minLength: 3, maxLength: 12 },
  )
  .map((legs) => {
    let at = 1000;
    let x = 0;
    let y = 0;
    return legs.flatMap(({ vx, vy, frames, gone }) =>
      Array.from({ length: frames }, (_, i): Frame => {
        at += 33;
        x += vx * 0.033;
        y += vy * 0.033;
        return gone && i === 0 ? { at, x: null } : { at, x, y };
      }),
    );
  });

describe('trackMotion', () => {
  // Feature: hand-control-upgrade, Property 6
  it('Property 6: Vẫy đối xứng gương', async () => {
    let seen = 0;
    await fc.assert(
      fc.property(randomPath, (frames) => {
        const mirrored = frames.map((f): Frame => (f.x === null ? f : { ...f, x: -f.x }));
        const a = run(frames).map(({ wave }) => wave);
        const b = run(mirrored).map(({ wave }) => wave && { ...wave, direction: -wave.direction });
        seen += a.filter(Boolean).length;
        expect(b).toEqual(a);
      }),
      { numRuns: 300 },
    );
    expect(seen).toBeGreaterThan(50);
  });

  // Feature: hand-control-upgrade, Property 7
  it('Property 7: Vẫy một lần rồi thu tay về chỉ sinh một Wave', async () => {
    await fc.assert(
      fc.property(
        fc.record({
          direction: fc.constantFrom(-1, 1),
          travel: uniform(2, 6),
          speed: uniform(8, 30),
          // At least one frame at 20 fps, or the camera may never see the far end
          pause: fc.integer({ min: 50, max: t.settleMs - 100 }),
          returnSpeed: uniform(1, 30),
          fps: fc.constantFrom(20, 30, 60),
        }),
        ({ direction, travel, speed, pause, returnSpeed, fps }) => {
          const end = direction * travel;
          const frames = path(
            [[0, 300], [end, (travel / speed) * 1000], [end, pause], [0, (travel / returnSpeed) * 1000], [0, 800]],
            fps,
          );
          expect(waves(frames)).toEqual([direction]);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('một cú vẫy dài không bị tính hai lần', () => {
    expect(waves(path([[0, 300], [14, 1400], [14, 500]]))).toEqual([1]);
  });

  it('vẫy lặp cùng hướng thì mỗi lần đều tính', () => {
    expect(waves(path([[0, 300], [4, 300], [0, 400], [4, 300], [0, 400], [4, 300]]))).toEqual([1, 1, 1]);
  });

  it('nghỉ tay rồi vẫy ngược lại thì tính hướng mới', () => {
    expect(waves(path([[0, 300], [4, 300], [4, 700], [0, 300]]))).toEqual([1, -1]);
  });

  it('di chuyển chậm hoặc đưa tay lên xuống không phải là vẫy', () => {
    expect(waves(path([[0, 300], [5, 1500], [0, 1500]]))).toEqual([]);
    const lift = path([[0, 300], [4, 300]]).map((f): Frame => (f.x === null ? f : { at: f.at, x: f.x / 4, y: f.x }));
    expect(waves(lift)).toEqual([]);
  });

  it('tay gần hay xa camera đều như nhau', () => {
    const frames = path([[0, 300], [3, 250], [3, 300]]);
    expect(waves(frames, 0.05)).toEqual([1]);
    expect(waves(frames, 0.35)).toEqual([1]);
  });

  it('vẫy nhanh hơn thì báo tốc độ cao hơn', () => {
    const speed = (ms: number) => run(path([[0, 300], [4, ms]])).find(({ wave }) => wave)!.wave!.speed;
    expect(speed(200)).toBeCloseTo(20, 0);
    expect(speed(400)).toBeCloseTo(10, 0);
  });

  it('nhảy sang bàn tay khác không phải là vẫy', () => {
    const frames = path([[0, 600]]).map((f, i): Frame => (i < 8 || f.x === null ? f : { ...f, x: 5 }));
    expect(waves(frames)).toEqual([]);
  });

  it('mất dấu một khung hình khi đang vẫy vẫn nhận ra', () => {
    const frames = path([[0, 300], [4, 300]]).map((f, i): Frame => (i === 11 ? { at: f.at, x: null } : f));
    expect(waves(frames)).toEqual([1]);
  });

  it('dragX cộng lại bằng quãng đường tay đi khi không vẫy', () => {
    const total = run(path([[0, 300], [3, 1500]])).reduce((sum, { dragX }) => sum + dragX, 0);
    expect(total).toBeCloseTo(reading(3, 0).x, 1);
  });

  it('dragX bằng 0 từ lúc vẫy tới khi tay nghỉ', () => {
    const motions = run(path([[0, 300], [4, 300], [1, 900]]));
    const start = motions.findIndex(({ wave }) => wave);
    expect(motions.slice(start).filter(({ waving }) => waving).length).toBeGreaterThan(10);
    motions.slice(start).forEach(({ waving, dragX }) => waving && expect(dragX).toBe(0));
  });
});
