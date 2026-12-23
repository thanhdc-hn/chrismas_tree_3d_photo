import { useMemo } from 'react';
import { useAppServices } from '../state/AppServices';

const SEEN_KEY = 'grand-luxury-tree:onboarded';

export function hasSeenOnboarding(): boolean {
  // localStorage throws in some private browsing modes
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markOnboardingSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Not saved: the guide simply shows again next time
  }
}

export function useOnboarding(): { openOnboarding: () => void; closeOnboarding: () => void } {
  const { uiStore } = useAppServices();
  return useMemo(
    () => ({
      openOnboarding: () => uiStore.patch({ onboardingOpen: true }),
      closeOnboarding: () => {
        uiStore.patch({ onboardingOpen: false, cameraAllowed: true });
        markOnboardingSeen();
      },
    }),
    [uiStore],
  );
}
