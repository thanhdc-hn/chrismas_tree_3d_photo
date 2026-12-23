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
  onboardingOpen: boolean;
}

/** Pure: the caller must persist onboarding when onboardingOpen turns false. */
export function reduceKey<F>(
  state: ShortcutState<F>,
  e: KeyEventLike,
  demoActive: boolean,
): ShortcutState<F> {
  if (e.targetIsInput) return state;
  // Leave browser shortcuts such as Ctrl+S alone
  if (e.ctrlKey || e.metaKey || e.altKey) return state;
  if (demoActive) return state;

  switch (e.key.toLowerCase()) {
    case 'escape':
      return { ...state, onboardingOpen: false };
    case 'h':
      return { ...state, uiHidden: !state.uiHidden };
    case 'd':
      return { ...state, debugVisible: !state.debugVisible };
    case 't':
      return { ...state, mode: 'TREE', focusTarget: null };
    case 's':
      return { ...state, mode: 'SCATTER', focusTarget: null };
    default:
      return state;
  }
}
