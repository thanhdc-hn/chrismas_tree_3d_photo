import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { CONFIG } from '../config';
import { uniform } from '../test/uniform';
import { wheelZoom } from './zoom';

const { camera } = CONFIG;

it('luôn nằm trong giới hạn, đúng chiều, cuộn ngược lại thì về chỗ cũ', async () => {
  await fc.assert(
    fc.property(uniform(camera.minDistance, camera.maxDistance), uniform(-2000, 2000), (distance, deltaY) => {
      const next = wheelZoom(distance, deltaY, camera);
      expect(next).toBeGreaterThanOrEqual(camera.minDistance);
      expect(next).toBeLessThanOrEqual(camera.maxDistance);
      expect((next - distance) * deltaY).toBeGreaterThanOrEqual(0);
      if (next > camera.minDistance && next < camera.maxDistance) {
        expect(wheelZoom(next, -deltaY, camera)).toBeCloseTo(distance, 6);
      }
    }),
    { numRuns: 300 },
  );
});

it('có khoảng 100 nấc từ gần nhất tới xa nhất', () => {
  let distance = camera.minDistance;
  let notches = 0;
  while (distance < camera.maxDistance) {
    distance = wheelZoom(distance, 100, camera);
    notches++;
  }
  expect(notches).toBe(106);
});
