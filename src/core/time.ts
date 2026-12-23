/** Giới hạn delta time: khi quay lại tab, dt rất lớn sẽ làm các hạt nhảy vị trí. */
export function clampDelta(dt: number, max = 0.1): number {
  return Math.min(dt, max);
}
