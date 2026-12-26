import { useEffect } from 'react';
import { photoCommand, reduceKey, type KeyEventLike } from '../core/keys';
import { useAppServices } from '../state/AppServices';
import { useOnboarding } from './useOnboarding';

export function useKeyboardShortcuts(demoActive: boolean): void {
  const { appState, uiStore, controllerRef, captureRef } = useAppServices();
  const { closeOnboarding } = useOnboarding();

  useEffect(() => {
    const applyPhotoCommand = (key: KeyEventLike): boolean => {
      const command = photoCommand(appState.mode, key, demoActive);
      if (!command) return false;

      if (command === 'toggle' && appState.mode === 'FOCUS') {
        appState.mode = 'TREE';
        appState.focusTarget = null;
        return true;
      }
      const controller = controllerRef.current;
      const photo =
        command === 'toggle'
          ? controller?.pickRandomPhoto()
          : controller?.pickAdjacentPhoto(command === 'next' ? 1 : -1);
      if (photo) {
        appState.mode = 'FOCUS';
        appState.focusTarget = photo;
      }
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key: KeyEventLike = {
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        targetIsInput: e.target instanceof HTMLInputElement,
      };
      if (key.key === 'Escape' && captureRef.current?.cancel()) return;
      if (applyPhotoCommand(key)) return;

      const { uiHidden, debugVisible, cameraHidden, onboardingOpen } = uiStore.getState();
      const { mode, focusTarget } = appState;
      const next = reduceKey(
        { mode, focusTarget, uiHidden, debugVisible, cameraHidden, onboardingOpen },
        key,
        demoActive,
      );

      appState.mode = next.mode;
      appState.focusTarget = next.focusTarget;
      uiStore.patch({
        uiHidden: next.uiHidden,
        debugVisible: next.debugVisible,
        cameraHidden: next.cameraHidden,
      });
      if (onboardingOpen && !next.onboardingOpen) closeOnboarding();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appState, uiStore, controllerRef, captureRef, closeOnboarding, demoActive]);
}
