import { useMemo, useRef, useState } from 'react';
import { CanvasHost } from './components/CanvasHost';
import { CountdownOverlay } from './components/CountdownOverlay';
import { Loader } from './components/Loader';
import { OnboardingDialog } from './components/OnboardingDialog';
import { UILayer } from './components/UILayer';
import { WebcamPanel } from './components/WebcamPanel';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { hasSeenOnboarding } from './hooks/useOnboarding';
import type { CaptureController } from './services/CaptureController';
import { createAppState } from './state/appState';
import { AppServicesProvider } from './state/AppServices';
import { createUiStore } from './state/uiStore';
import type { SceneController } from './three/SceneController';

function readUrlOptions(): { demo: boolean; forcedQuality: string | null } {
  const params = new URLSearchParams(window.location.search);
  return { demo: params.get('demo') === '1', forcedQuality: params.get('quality') };
}

export function App() {
  const [{ demo, forcedQuality }] = useState(readUrlOptions);
  const [appState] = useState(createAppState);
  const [uiStore] = useState(() => {
    const seen = hasSeenOnboarding();
    return createUiStore({
      uiHidden: demo,
      onboardingOpen: !demo && !seen,
      cameraAllowed: !demo && seen,
    });
  });
  const controllerRef = useRef<SceneController>(null);
  const captureRef = useRef<CaptureController>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const services = useMemo(
    () => ({ appState, uiStore, controllerRef, captureRef, videoRef, overlayRef }),
    [appState, uiStore],
  );

  return (
    <AppServicesProvider value={services}>
      <KeyboardShortcuts demo={demo} />
      <Loader />
      <CanvasHost demo={demo} forcedQuality={forcedQuality} />
      <UILayer />
      <CountdownOverlay />
      <OnboardingDialog />
      <WebcamPanel />
    </AppServicesProvider>
  );
}

function KeyboardShortcuts({ demo }: { demo: boolean }) {
  useKeyboardShortcuts(demo);
  return null;
}
