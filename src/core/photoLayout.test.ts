import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { computePhotoPositions } from './photoLayout';

const params = { ...CONFIG.particles, loops: CONFIG.photos.loops };
const EPS = 1e-9;

describe('computePhotoPositions', () => {
  // Feature: react-migration, Property 13: Bố cục ảnh nằm trong giới hạn cây và không trùng nhau
  it('Property 13: Bố cục ảnh nằm trong giới hạn cây và không trùng nhau', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: CONFIG.photos.maxCount }), (n) => {
        const points = computePhotoPositions(n, params);
        expect(points).toHaveLength(n);

        for (const p of points) {
          const r = Math.hypot(p.x, p.z);
          expect(Math.abs(p.y)).toBeLessThanOrEqual(params.treeHeight / 2);
          expect(r).toBeGreaterThanOrEqual(4 - EPS);
          expect(r).toBeLessThanOrEqual(params.treeRadius + 3 + EPS);
        }

        let closest = Infinity;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < i; j++) {
            const [a, b] = [points[i], points[j]];
            closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
          }
        }
        expect(closest).toBeGreaterThan(0.1);
      }),
      { numRuns: 120 },
    );
  });

  it('không có ảnh thì trả mảng rỗng', () => {
    expect(computePhotoPositions(0, params)).toEqual([]);
  });

  it('số ảnh là bội của số vòng thì ảnh vẫn tản quanh cây, không xếp thành một cột', () => {
    for (const n of [3, 6, 9]) {
      const angles = computePhotoPositions(n, params).map((p) => Math.atan2(p.z, p.x));
      const rounded = new Set(angles.map((a) => a.toFixed(3)));
      expect(rounded.size).toBe(n);
    }
  });
});
