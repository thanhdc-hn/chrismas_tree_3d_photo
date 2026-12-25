import { useSyncExternalStore } from 'react';
import { useAppServices } from '../state/AppServices';
import type { UiState } from '../state/uiStore';

/** Select primitives: a fresh object on every call would re-render forever. */
export function useUiStore<T extends string | number | boolean>(selector: (state: UiState) => T): T {
  const { uiStore } = useAppServices();
  return useSyncExternalStore(uiStore.subscribe, () => selector(uiStore.getState()));
}
