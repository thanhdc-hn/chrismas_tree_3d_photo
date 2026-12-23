import { afterEach, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import { readHand } from '../core/handShape';
import samples from '../test/fixtures/hands.json';
import { HandOverlay } from './HandOverlay';

afterEach(() => vi.restoreAllMocks());

const video = { videoWidth: 640, videoHeight: 480 };
const landmarks = samples[0].points.map(([x, y]) => ({ x, y }));
const reading = readHand(landmarks, 4 / 3, CONFIG.gestures);

function setup() {
  const names = ['clearRect', 'beginPath', 'moveTo', 'lineTo', 'arc', 'stroke', 'fill'] as const;
  const ctx = Object.fromEntries(names.map((name) => [name, vi.fn()])) as Record<(typeof names)[number], ReturnType<typeof vi.fn>>;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  const canvas = document.createElement('canvas');
  return { ctx, canvas, overlay: new HandOverlay(canvas) };
}

it('vẽ đủ 21 khớp và 21 đường nối theo kích thước video', () => {
  const { ctx, canvas, overlay } = setup();
  overlay.draw([landmarks], reading, 0, video);
  expect([canvas.width, canvas.height]).toEqual([640, 480]);
  expect(ctx.lineTo).toHaveBeenCalledTimes(21);
  expect(ctx.arc).toHaveBeenCalledTimes(21);
  expect(ctx.arc.mock.calls[0].slice(0, 2)).toEqual([landmarks[0].x * 640, landmarks[0].y * 480]);
});

it('vẽ vòng tiến trình theo tỉ lệ đã giữ', () => {
  const { ctx, overlay } = setup();
  overlay.draw([landmarks], reading, 0.25, video);
  const [, , , from, to] = ctx.arc.mock.calls[22];
  expect(ctx.arc).toHaveBeenCalledTimes(23);
  expect(to - from).toBeCloseTo(Math.PI / 2);
});

it('không có tay thì chỉ xóa', () => {
  const { ctx, overlay } = setup();
  overlay.draw([], null, 0.5, video);
  expect(ctx.clearRect).toHaveBeenCalled();
  expect(ctx.stroke).not.toHaveBeenCalled();
});

it('không có canvas 2D thì bỏ qua', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const overlay = new HandOverlay(document.createElement('canvas'));
  expect(() => {
    overlay.draw([landmarks], reading, 1, video);
    overlay.clear();
  }).not.toThrow();
});
