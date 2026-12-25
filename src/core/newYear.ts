/** Four digits only, because the layout has four places. */
export function parseYear(value: string | null): number | null {
  return value && /^[1-9]\d{3}$/.test(value) ? Number(value) : null;
}

/** Until midnight on January 1 in the visitor's time zone, 0 once it has passed. */
export function msUntilYear(year: number, now: number): number {
  return Math.max(new Date(year, 0, 1).getTime() - now, 0);
}

export function formatCountdown(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const clock = [Math.floor(totalSeconds / 3600) % 24, Math.floor(totalSeconds / 60) % 60, totalSeconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return days ? `${days}d ${clock}` : clock;
}
