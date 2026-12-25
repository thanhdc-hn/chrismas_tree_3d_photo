import type { SpinConfig } from '../types';
import type { Wave } from './handMotion';

/** A wave speeds up a spin in the same direction and replaces one in the other. */
export function addWaveSpin(velocity: number, { direction, speed }: Wave, s: SpinConfig): number {
  const kept = velocity * direction > 0 ? Math.abs(velocity) : 0;
  return direction * Math.min(kept + speed * s.gain, s.maxSpeed);
}

/** Exponential, so the result does not depend on the frame rate. */
export function decay(value: number, rate: number, dt: number): number {
  return value * Math.exp(-rate * dt);
}
