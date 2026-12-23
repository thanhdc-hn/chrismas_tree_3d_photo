import type { QualityTier } from '../types';

export interface DeviceEnv {
  coarsePointer: boolean;
  cores: number;
  /** Shorter viewport side in px. */
  minViewport: number;
}

// An explicit list, so names like "toString" are rejected
const TIERS: readonly string[] = ['high', 'medium', 'low'] satisfies QualityTier[];

function isTier(value: string | null): value is QualityTier {
  return value !== null && TIERS.includes(value);
}

export function detectTier({ coarsePointer, cores, minViewport }: DeviceEnv): QualityTier {
  const fewCores = cores <= 4;
  if (coarsePointer && (minViewport < 500 || fewCores)) return 'low';
  if (coarsePointer || fewCores) return 'medium';
  return 'high';
}

export function resolveTier(forced: string | null, env: DeviceEnv): QualityTier {
  return isTier(forced) ? forced : detectTier(env);
}
