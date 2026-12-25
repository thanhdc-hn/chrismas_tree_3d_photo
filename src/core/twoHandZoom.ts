import type { ZoomConfig } from '../types';
import type { HandReading } from './handShape';

export interface ZoomState {
  /** When both hands came into view, null while they are not. */
  since: number | null;
  lastSeen: number;
  /** What the zoom is measured against, null until it starts. */
  start: { gap: number; distance: number } | null;
}

export const INITIAL_ZOOM: Readonly<ZoomState> = { since: null, lastSeen: 0, start: null };

export interface CameraRange {
  distance: number;
  minDistance: number;
  maxDistance: number;
}

export function updateZoom(
  s: ZoomState,
  hands: readonly HandReading[],
  { now, aspect, camera }: { now: number; aspect: number; camera: CameraRange },
  t: ZoomConfig,
): { state: ZoomState; busy: boolean; target: number | null } {
  const absence = now - s.lastSeen;
  const gap = hands.length > 1 ? measureGap(hands[0], hands[1], aspect) : 0;

  // MediaPipe sometimes reports one hand twice, almost on top of itself
  if (gap < t.minGap) {
    const lost = absence > t.gapMs;
    const busy = s.start !== null && absence < t.releaseMs;
    if (!busy) return { state: INITIAL_ZOOM, busy, target: null };
    return { state: lost ? { ...s, since: null } : s, busy, target: null };
  }

  const since = s.since === null || absence > t.gapMs ? now : s.since;
  let start = since === s.since ? s.start : null;
  if (!start && now - since >= t.enterMs) start = { gap, distance: camera.distance };

  const target = start && start.distance * (start.gap / gap) ** t.sensitivity;
  return {
    state: { since, lastSeen: now, start },
    busy: true,
    target: target && Math.min(Math.max(target, camera.minDistance), camera.maxDistance),
  };
}

/** Distance between the palms in hand lengths, so stepping back from the camera does not zoom. */
function measureGap(a: HandReading, b: HandReading, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y) / (a.size + b.size);
}
