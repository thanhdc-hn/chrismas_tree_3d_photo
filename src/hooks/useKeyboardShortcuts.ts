import { useEffect } from 'react';
import { reduceKey } from '../core/keys';
import { useAppServices } from '../state/AppServices';
import { useOnboarding } from './useOnboarding';

export function useKeyboardShortcuts(demoActive: boolean): void {
  const { appState, uiStore } = useAppServices();
  const { closeOnboarding } = useOnboarding();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { uiHidden, debugVisible, onboardingOpen } = uiStore.getState();
      const { mode, focusTarget } = appState;
      const next = reduceKey(
        { mode, focusTarget, uiHidden, debugVisible, onboardingOpen },
        {
          key: e.key,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          targetIsInput: e.target instanceof HTMLInputElement,
        },
        demoActive,
      );

      appState.mode = next.mode;
      appState.focusTarget = next.focusTarget;
      uiStore.patch({ uiHidden: next.uiHidden, debugVisible: next.debugVisible });
      if (onboardingOpen && !next.onboardingOpen) closeOnboarding();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appState, uiStore, closeOnboarding, demoActive]);
}
