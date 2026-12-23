import type { QualityTier } from '../types';

export interface DeviceEnv {
  /** Con trỏ thô, gần như đồng nghĩa với điện thoại hoặc máy tính bảng. */
  coarsePointer: boolean;
  cores: number;
  /** Cạnh ngắn của viewport, tính bằng px. */
  minViewport: number;
}

const TIERS: readonly string[] = ['high', 'medium', 'low'] satisfies QualityTier[];

function isTier(value: string | null): value is QualityTier {
  return value !== null && TIERS.includes(value);
}

/** Cố ý thận trọng: giật hình gây khó chịu hơn là ít hạt. */
export function detectTier({ coarsePointer, cores, minViewport }: DeviceEnv): QualityTier {
  const fewCores = cores <= 4;
  if (coarsePointer && (minViewport < 500 || fewCores)) return 'low';
  if (coarsePointer || fewCores) return 'medium';
  return 'high';
}

/**
 * `forced` là giá trị `?quality=` trên URL. So với danh sách rõ ràng thay vì tra khóa của object,
 * để các tên như `toString` không lọt qua prototype.
 */
export function resolveTier(forced: string | null, env: DeviceEnv): QualityTier {
  return isTier(forced) ? forced : detectTier(env);
}
