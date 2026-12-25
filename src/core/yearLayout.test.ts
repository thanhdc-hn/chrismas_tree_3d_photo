import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { uniform } from '../test/uniform';
import { computeYearPhotoPositions, computeYearPositions } from './yearLayout';

const LANDSCAPE = 16 / 9;
const PORTRAIT = 390 / 844;
// Half the size of what the camera sees at its starting distance
const VIEW_HALF_HEIGHT = 50 * Math.tan((21 * Math.PI) / 180);

const years = fc.integer({ min: 1000, max: 9999 });

describe('computeYearPositions', () => {
  it('mọi năm đều vừa khung hình, từ điện thoại dọc tới màn hình rộng', () => {
    fc.assert(
      fc.property(years, uniform(0.45, 2.4), (year, aspect) => {
        const points = [...computeYearPositions(year, 300, aspect), ...computeYearPhotoPositions(10, aspect)];
        for (const { x, y, z } of points) {
          expect(Number.isFinite(x + y + z)).toBe(true);
          expect(Math.abs(x)).toBeLessThan(VIEW_HALF_HEIGHT * aspect);
          expect(Math.abs(y - 2)).toBeLessThan(VIEW_HALF_HEIGHT);
        }
      }),
    );
  });

  it('màn hình ngang xếp một hàng, màn hình dọc xếp hai hàng', () => {
    const size = (aspect: number) => {
      const points = computeYearPositions(2027, 2000, aspect);
      const range = (values: number[]) => Math.max(...values) - Math.min(...values);
      return { width: range(points.map((p) => p.x)), height: range(points.map((p) => p.y)) };
    };
    const wide = size(LANDSCAPE);
    const tall = size(PORTRAIT);
    expect(wide.width).toBeGreaterThan(wide.height * 2);
    expect(tall.height).toBeGreaterThan(tall.width);
  });

  it('một đoạn hạt liên tiếp vẫn phủ đủ bốn chữ số', () => {
    const points = computeYearPositions(2027, 1000, LANDSCAPE).slice(700, 760);
    const columns = new Set(points.map(({ x }) => Math.floor((x + 17.6) / 8.8)));
    expect(columns.size).toBeGreaterThanOrEqual(4);
  });

  it('cùng tham số cho cùng kết quả', () => {
    expect(computeYearPositions(2027, 50, 1.5)).toEqual(computeYearPositions(2027, 50, 1.5));
  });
});

it('ảnh đứng ngoài chữ số và không trùng nhau', () => {
  for (const aspect of [LANDSCAPE, PORTRAIT]) {
    const digits = computeYearPositions(8888, 2000, aspect);
    const halfWidth = Math.max(...digits.map((p) => Math.abs(p.x)));
    const photos = computeYearPhotoPositions(120, aspect);
    expect(new Set(photos.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)).size).toBe(120);
    expect(Math.max(...photos.map((p) => Math.abs(p.x)))).toBeGreaterThan(halfWidth);
  }
  expect(computeYearPhotoPositions(0, LANDSCAPE)).toEqual([]);
});
