import type { HandShape } from './handShape';

export interface StabilizerState {
  candidate: HandShape;
  /** When the candidate was first seen, in ms. */
  since: number;
  lastSeen: number;
  /** The candidate went missing after lastSeen. */
  lost: boolean;
  committed: HandShape;
  progress: number;
}

export const INITIAL_STABILIZER: Readonly<StabilizerState> = {
  candidate: 'NONE',
  since: 0,
  lastSeen: 0,
  lost: false,
  committed: 'NONE',
  progress: 0,
};

// Longer frame gaps mean the tab was hidden, not that the shape was held
const STALE_MS = 500;

/**
 * Commits a shape once it has been held for holdMs. A committed shape fires again only after
 * another shape commits or the hand is gone for longer than gapMs.
 */
export function stabilize(
  s: StabilizerState,
  shape: HandShape,
  now: number,
  { holdMs, gapMs }: { holdMs: number; gapMs: number },
): { state: StabilizerState; committedNow: HandShape | null } {
  const absence = now - s.lastSeen;

  if (shape === 'NONE') {
    const state = absence > gapMs ? INITIAL_STABILIZER : { ...s, lost: true };
    return { state, committedNow: null };
  }

  const interrupted = absence > (s.lost ? gapMs : STALE_MS);
  const committed = interrupted ? 'NONE' : s.committed;
  const since = interrupted || shape !== s.candidate ? now : s.since;
  const progress = Math.min((now - since) / holdMs, 1);
  const commits = progress === 1 && committed !== shape;

  return {
    state: {
      candidate: shape,
      since,
      lastSeen: now,
      lost: false,
      committed: commits ? shape : committed,
      progress,
    },
    committedNow: commits ? shape : null,
  };
}
