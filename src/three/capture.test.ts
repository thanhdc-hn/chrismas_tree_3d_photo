import type { WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CHRISTMAS, type Occasion } from '../core/occasion';
import { themeFor } from '../core/theme';
import { saveImage } from './capture';

const SIZE = { width: 1600, height: 900 };

let drawn: { text: string; x: number; y: number }[];
let downloads: string[];

beforeEach(() => {
  vi.useFakeTimers();
  drawn = [];
  downloads = [];
  const context = {
    drawImage: vi.fn(),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    measureText: (text: string) => ({ width: text.length * 20 }),
    fillText: (text: string, x: number, y: number) => drawn.push({ text, x, y }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new Blob()));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => 'blob:0');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function save(occasion: Occasion, greeting: Parameters<typeof saveImage>[3]) {
  const domElement = Object.assign(document.createElement('canvas'), SIZE);
  const composer = { render: vi.fn() } as unknown as EffectComposer;
  return saveImage(composer, { domElement } as unknown as WebGLRenderer, themeFor(occasion), greeting);
}

it('ảnh năm mới có tiêu đề, tên và lời chúc xuống dòng, tất cả nằm trong ảnh', async () => {
  const message = 'Chúc mừng năm mới, sức khỏe dồi dào, vạn sự như ý, an khang thịnh vượng';
  expect(await save({ kind: 'newYear', year: 2027 }, { to: 'Lan', message })).toBe(true);

  const texts = drawn.map(({ text }) => text);
  expect(texts).toContain('Happy New Year');
  const lines = drawn.slice(texts.indexOf('Lan'));
  expect(lines.length).toBeGreaterThan(2);
  expect(lines.slice(1).map(({ text }) => text).join(' ')).toBe(message);
  lines.forEach(({ y }, i) => {
    expect(y).toBeLessThan(SIZE.height);
    if (i) expect(y).toBeGreaterThan(lines[i - 1].y);
  });
  expect(downloads[0]).toMatch(/^new-year-2027-.*\.png$/);
});

it('ảnh Giáng sinh không có lời chúc vẫn như cũ', async () => {
  expect(await save(CHRISTMAS, null)).toBe(true);
  expect(drawn.map(({ text }) => text)).toEqual(['Merry Christmas', expect.stringContaining('Timo8848')]);
  expect(downloads[0]).toMatch(/^christmas-tree-.*\.png$/);
});
