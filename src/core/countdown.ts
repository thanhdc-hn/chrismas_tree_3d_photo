export function formatCountdown(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const clock = [Math.floor(totalSeconds / 3600) % 24, Math.floor(totalSeconds / 60) % 60, totalSeconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return days ? `${days}d ${clock}` : clock;
}
