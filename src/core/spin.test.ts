import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { CONFIG } from '../config';
import { uniform } from '../test/uniform';
import { addWaveSpin, decay } from './spin';

const { spin } = CONFIG.gestures;
const direction = fc.constantFrom<-1 | 1>(-1, 1);
const positive = (max: number) => uniform(0.001, max);

// Feature: hand-control-upgrade, Property 9
it('Property 9: Quán tính xoay bị chặn và tắt dần', async () => {
  const step = fc.oneof(
    fc.record({ wave: fc.record({ direction, speed: positive(200) }) }),
    fc.record({ dt: positive(0.1) }),
  );
  await fc.assert(
    fc.property(fc.array(step, { maxLength: 60 }), (steps) => {
      let velocity = 0;
      for (const s of steps) {
        const before = velocity;
        if ('wave' in s) {
          velocity = addWaveSpin(velocity, s.wave, spin);
          expect(Math.sign(velocity)).toBe(s.wave.direction);
        } else {
          velocity = decay(velocity, spin.damping, s.dt);
          expect(Math.abs(velocity)).toBeLessThanOrEqual(Math.abs(before));
        }
        expect(Math.abs(velocity)).toBeLessThanOrEqual(spin.maxSpeed);
      }
      expect(decay(velocity, spin.damping, 10)).toBeCloseTo(0, 4);
    }),
    { numRuns: 300 },
  );

  await fc.assert(
    fc.property(positive(spin.maxSpeed), fc.array(positive(0.1), { minLength: 1, maxLength: 50 }), (start, steps) => {
      const total = steps.reduce((sum, dt) => sum + dt, 0);
      const stepped = steps.reduce((v, dt) => decay(v, spin.damping, dt), start);
      expect(stepped).toBeCloseTo(decay(start, spin.damping, total), 8);
    }),
  );
});

it('vẫy nhanh hơn thì xoay nhanh hơn, vẫy tiếp thì cộng dồn', () => {
  const slow = addWaveSpin(0, { direction: 1, speed: 6 }, spin);
  expect(addWaveSpin(0, { direction: 1, speed: 12 }, spin)).toBeGreaterThan(slow);
  expect(addWaveSpin(slow, { direction: 1, speed: 6 }, spin)).toBeGreaterThan(slow);
});
