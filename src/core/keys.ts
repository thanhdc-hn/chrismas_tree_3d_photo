import type { Mode } from '../types';

export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  targetIsInput: boolean;
}

export interface ShortcutState<F> {
  mode: Mode;
  focusTarget: F | null;
  uiHidden: boolean;
  debugVisible: boolean;
  cameraHidden: boolean;
  onboardingOpen: boolean;
}

/** Pure: the caller must persist onboarding when onboardingOpen turns false. */
export function reduceKey<F>(
  state: ShortcutState<F>,
  e: KeyEventLike,
  demoActive: boolean,
): ShortcutState<F> {
  if (isIgnored(e, demoActive)) return state;

  switch (e.key.toLowerCase()) {
    case 'escape':
      return { ...state, onboardingOpen: false };
    case 'h':
      return { ...state, uiHidden: !state.uiHidden };
    case 'd':
      return { ...state, debugVisible: !state.debugVisible };
    case 'c':
      return { ...state, cameraHidden: !state.cameraHidden };
    case 't':
      return { ...state, mode: 'TREE', focusTarget: null };
    case 's':
      return { ...state, mode: 'SCATTER', focusTarget: null };
    default:
      return state;
  }
}

export type PhotoCommand = 'toggle' | 'next' | 'previous';

/** Kept apart from reduceKey because choosing a photo needs the scene. */
export function photoCommand(mode: Mode, e: KeyEventLike, demoActive: boolean): PhotoCommand | null {
  if (isIgnored(e, demoActive)) return null;
  if (e.key.toLowerCase() === 'p') return 'toggle';
  if (mode !== 'FOCUS') return null;
  if (e.key === 'ArrowRight') return 'next';
  if (e.key === 'ArrowLeft') return 'previous';
  return null;
}

function isIgnored(e: KeyEventLike, demoActive: boolean): boolean {
  // Leave browser shortcuts such as Ctrl+S alone
  return demoActive || e.targetIsInput || e.ctrlKey || e.metaKey || e.altKey;
}
