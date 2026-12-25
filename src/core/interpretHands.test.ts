import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import samples from '../test/fixtures/hands.json';
import { uniform } from '../test/uniform';
import type { Mode } from '../types';
import { readHand, type HandShape, type Point } from './handShape';
import { INITIAL_HAND_STATE, interpretHands, type HandAction } from './interpretHands';

const g = CONFIG.gestures;
const FRAME_MS = 1000 / 30;
const camera = { distance: 50, minDistance: 15, maxDistance: 120 };

const sample = (name: string) => samples.find((s) => s.name === name)!;
const points = (name: string): Point[] => sample(name).points.map(([x, y]) => ({ x, y }));
const OPEN = points('left_hands_0');
const HANDS: Record<HandShape, Point[]> = {
  OPEN,
  FIST: points('fist'),
  VICTORY: points('victory'),
  POINT: points('pointing_up'),
  // Three fingers up mean nothing
  NONE: OPEN.map((p, i) => (i === 20 ? OPEN[17] : p)),
  PINCH: OPEN.map((p, i) => (i === 4 || i === 8 ? { x: (OPEN[3].x + OPEN[7].x) / 2, y: OPEN[7].y } : p)),
};

/** Turns the hand to the user's right, which is counterclockwise in the unmirrored frame. */
function turn(hand: Point[], degrees: number): Point[] {
  const a = (-degrees * Math.PI) / 180;
  return hand.map((p) => ({
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a),
  }));
}

/** Scaled down and centred on the palm, so one hand length is the same for every shape. */
function place(shape: HandShape, x: number, y = 0, tilt = 0): Point[] {
  const hand = turn(HANDS[shape], tilt);
  const scale = 0.1 / readHand(hand, 1, g)!.size;
  return hand.map((p) => ({
    x: 0.5 + (p.x - hand[9].x) * scale - x * 0.1,
    y: 0.5 + (p.y - hand[9].y) * scale + y * 0.1,
  }));
}

/** Replays [shape or null, x at the end, ms, tilt] legs, applying mode changes like GestureService does. */
function play(mode: Mode, legs: [HandShape | null, number, number, number?][]) {
  let state = INITIAL_HAND_STATE;
  let now = 1000;
  let from = 0;
  const log: HandAction[] = [];
  for (const [shape, to, ms, tilt] of legs) {
    const count = Math.round(ms / FRAME_MS);
    for (let i = 1; i <= count; i++) {
      now += FRAME_MS;
      const hands = shape ? [place(shape, from + ((to - from) * i) / count, 0, tilt)] : [];
      const result = interpretHands(state, hands, { now, aspect: 1, mode, camera, locked: false }, g);
      state = result.state;
      for (const action of result.actions) {
        log.push(action);
        if (action.type === 'mode') mode = ({ FIST: 'TREE', OPEN: 'SCATTER', PINCH: 'FOCUS', POINT: 'FOCUS' } as const)[action.shape];
      }
    }
    from = to;
  }
  const names = log.flatMap((a) => {
    if (a.type === 'mode') return [a.shape];
    if (a.type === 'capture') return ['capture'];
    if (a.type === 'spin') return [a.wave.direction === 1 ? 'spin right' : 'spin left'];
    if (a.type === 'photo') return [a.step === 1 ? 'next' : 'previous'];
    return [];
  });
  return { names, mode, log };
}

describe('interpretHands', () => {
  // Feature: hand-control-upgrade, Property 8
  it('Property 8: Tay di chuyển nhanh không đổi Mode', async () => {
    const shape = fc.constantFrom<HandShape>('FIST', 'POINT', 'PINCH', 'OPEN', 'VICTORY', 'NONE');
    await fc.assert(
      fc.property(
        fc.constantFrom<Mode>('TREE', 'SCATTER', 'FOCUS'),
        fc.array(shape, { minLength: 1, maxLength: 10 }),
        uniform(g.wave.stillSpeed * 1.2, 60),
        uniform(0, Math.PI * 2),
        (mode, shapes, speed, angle) => {
          let state = INITIAL_HAND_STATE;
          for (let i = 0; i < 60; i++) {
            const distance = (speed * i * FRAME_MS) / 1000;
            const hand = place(shapes[Math.floor(i / 10) % shapes.length], distance * Math.cos(angle), distance * Math.sin(angle));
            const result = interpretHands(state, [hand], { now: 1000 + i * FRAME_MS, aspect: 1, mode, camera, locked: false }, g);
            state = result.state;
            expect(result.actions.filter(({ type }) => type === 'mode')).toEqual([]);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('vẫy tay mở khi đang TREE thì xoay mà không tản hạt', () => {
    const { names, mode } = play('TREE', [['OPEN', 0, 300], ['OPEN', 4, 300], ['OPEN', 0, 400], [null, 0, 500]]);
    expect(names).toEqual(['spin right']);
    expect(mode).toBe('TREE');
  });

  it('giữ yên tay mở sau khi vẫy vẫn tản hạt được', () => {
    expect(play('TREE', [['OPEN', 0, 100], ['OPEN', -4, 300], ['OPEN', -4, 1500]]).names).toEqual(['spin left', 'OPEN']);
  });

  it('đang xem ảnh thì vẫy không đổi ảnh, không xoay', () => {
    for (const shape of ['PINCH', 'POINT', 'OPEN'] as const) {
      expect(play('FOCUS', [[null, 0, 300], [shape, 0, 200], [shape, -4, 300]]).names).toEqual([]);
    }
  });

  it('giơ ngón trỏ mở ảnh, nghiêng phải qua ảnh sau, nghiêng trái về ảnh trước', () => {
    const { names, mode } = play('TREE', [['POINT', 0, 500], ['POINT', 0, 700, 45], ['POINT', 0, 500], ['POINT', 0, 700, -45]]);
    expect(names.filter((name) => name !== 'POINT')).toEqual(['next', 'previous']);
    expect(mode).toBe('FOCUS');
  });

  it('nghiêng ngón trỏ khi chưa mở ảnh chỉ mở ảnh, không nhảy qua ảnh khác', () => {
    expect(play('TREE', [['POINT', 0, 3000, 45]]).names).toEqual(['POINT']);
  });

  it('chữ V thoáng qua dáng ngón trỏ thì không mở ảnh', () => {
    expect(play('TREE', [['POINT', 0, 200], ['VICTORY', 0, 800]]).names).toEqual(['capture']);
  });

  it('thoát khỏi ảnh cần giữ lâu hơn', () => {
    expect(play('FOCUS', [['OPEN', 0, 500]]).names).toEqual([]);
    expect(play('FOCUS', [['OPEN', 0, 800]]).names).toEqual(['OPEN']);
    expect(play('FOCUS', [['FIST', 0, 500]]).names).toEqual([]);
    expect(play('FOCUS', [['FIST', 0, 800]]).names).toEqual(['FIST']);
  });

  it('chỉ xoay theo tay khi SCATTER, theo đúng hướng tay', () => {
    const dragged = (mode: Mode, to: number) =>
      play(mode, [['NONE', 0, 300], ['NONE', to, 1500]]).log.reduce((sum, a) => sum + (a.type === 'drag' ? a.dx : 0), 0);
    expect(dragged('SCATTER', 3)).toBeCloseTo(0.6, 5);
    expect(dragged('SCATTER', -3)).toBeCloseTo(-0.6, 5);
    expect(dragged('TREE', 3)).toBe(0);
    expect(dragged('FOCUS', 3)).toBe(0);
  });

  it('giữ chữ V thì chụp một lần, hạ tay rồi giơ lại mới chụp tiếp', () => {
    expect(play('TREE', [['VICTORY', 0, 400]]).names).toEqual([]);
    expect(play('TREE', [['VICTORY', 0, 5000]]).names).toEqual(['capture']);
    expect(play('FOCUS', [['VICTORY', 0, 1000], [null, 0, 500], ['VICTORY', 0, 1000]]).names).toEqual(['capture', 'capture']);
  });

  describe('hai tay và khóa', () => {
    /** One entry per frame, each a list of [shape, x] hands. */
    const replay = (mode: Mode, frames: [HandShape, number][][], locked: (i: number) => boolean = () => false) => {
      let state = INITIAL_HAND_STATE;
      return frames.map((hands, i) => {
        const frame = { now: 1000 + i * FRAME_MS, aspect: 1, mode, camera, locked: locked(i) };
        const result = interpretHands(state, hands.map(([shape, x]) => place(shape, x)), frame, g);
        state = result.state;
        return result;
      });
    };
    const times = <T,>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));

    // Feature: hand-control-upgrade, Property 11
    it('Property 11: Đang khóa thì không có hành động', async () => {
      const shape = fc.constantFrom<HandShape>('FIST', 'POINT', 'PINCH', 'OPEN', 'VICTORY', 'NONE');
      const hand = fc.tuple(shape, uniform(-4, 4));
      const leg = fc.record({ hands: fc.array(hand, { maxLength: 2 }), frames: fc.integer({ min: 1, max: 30 }) });
      await fc.assert(
        fc.property(fc.constantFrom<Mode>('TREE', 'SCATTER', 'FOCUS'), fc.array(leg, { maxLength: 6 }), (mode, legs) => {
          const frames = legs.flatMap(({ hands, frames }) => times(frames, () => hands));
          replay(mode, frames, () => true).forEach(({ actions }) => expect(actions).toEqual([]));
        }),
        { numRuns: 200 },
      );
    });

    it('giữ chữ V suốt lúc đếm ngược thì không chụp lần hai', () => {
      const results = replay('TREE', times(300, () => [['VICTORY', 0]]), (i) => i > 20 && i < 120);
      expect(results.flatMap(({ actions }) => actions).filter(({ type }) => type === 'capture')).toHaveLength(1);
    });

    it('hai tay chỉ sinh thu phóng, hạ một tay không bị tính là vẫy hay đổi dáng', () => {
      const apart = times(40, (i): [HandShape, number][] => [['OPEN', -1 - i * 0.05], ['FIST', 1 + i * 0.05]]);
      const lower = times(8, (i): [HandShape, number][] => [['OPEN', -3], ['FIST', 3 + i * 0.5]]);
      const rest = times(9, (): [HandShape, number][] => [['OPEN', -3]]);
      const actions = replay('TREE', [...apart, ...lower, ...rest]).flatMap((r) => r.actions);
      expect(new Set(actions.map(({ type }) => type))).toEqual(new Set(['zoom']));
    });

    it('đang xem ảnh thì hai tay không thu phóng', () => {
      const results = replay('FOCUS', times(40, (i) => [['NONE', -1 - i * 0.05], ['NONE', 1 + i * 0.05]]));
      expect(results.flatMap((r) => r.actions)).toEqual([]);
    });

    it('MediaPipe đổi thứ tự hai tay thì vẫn theo cùng một tay', () => {
      const results = replay('FOCUS', times(40, (i) => (i % 2 ? [['NONE', -2], ['FIST', 2]] : [['FIST', 2], ['NONE', -2]])));
      expect(new Set(results.map(({ hand }) => hand?.shape))).toEqual(new Set(['FIST']));
      expect(results.flatMap(({ actions }) => actions)).toEqual([{ type: 'mode', shape: 'FIST' }]);
    });
  });
});
