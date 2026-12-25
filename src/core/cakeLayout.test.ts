import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { uniform } from '../test/uniform';
import { computeCakeLayout, computeCakePhotoPositions, computeCakePositions } from './cakeLayout';

const LANDSCAPE = 16 / 9;
const VIEW_HALF_HEIGHT = 50 * Math.tan((21 * Math.PI) / 180);
const ages = fc.option(fc.integer({ min: 1, max: 150 }));

it('mọi tuổi đều vừa khung hình, từ điện thoại dọc tới màn hình rộng', () => {
  fc.assert(
    fc.property(ages, uniform(0.45, 2.4), (age, aspect) => {
      const layout = computeCakeLayout(age, aspect);
      const points = [...computeCakePositions(layout, 300), ...computeCakePhotoPositions(10, layout), ...layout.wicks];
      for (const { x, y, z } of points) {
        expect(Number.isFinite(x + y + z)).toBe(true);
        expect(Math.abs(x)).toBeLessThan(VIEW_HALF_HEIGHT * aspect);
        expect(Math.abs(y - 2)).toBeLessThan(VIEW_HALF_HEIGHT);
      }
    }),
  );
});

it('mỗi chữ số một ngọn nến, không có tuổi thì ba cây nến thường', () => {
  const candles = (age: number | null) => computeCakeLayout(age, LANDSCAPE).wicks.length;
  expect([candles(7), candles(25), candles(100), candles(null)]).toEqual([1, 2, 3, 3]);
});

it('các tầng xếp chồng khít, nến đứng trên tầng cao nhất', () => {
  const { tiers, wicks } = computeCakeLayout(25, LANDSCAPE);
  const [bottom, top] = tiers;
  expect(bottom.y + bottom.height / 2).toBeCloseTo(top.y - top.height / 2);
  expect(top.radius).toBeLessThan(bottom.radius);
  for (const { y } of wicks) expect(y).toBeGreaterThan(top.y + top.height / 2);
  expect(wicks[0].x).toBeLessThan(wicks[1].x);
});
