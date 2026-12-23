import type { AppState } from '../types';

export function createAppState(): AppState {
  return {
    mode: 'TREE',
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
  };
}
