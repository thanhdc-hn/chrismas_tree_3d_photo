import { useMemo, useRef, useState } from 'react';
import { CanvasHost } from './components/CanvasHost';
import { CountdownOverlay } from './components/CountdownOverlay';
import { GreetingCard } from './components/GreetingCard';
import { Loader } from './components/Loader';
import { OnboardingDialog } from './components/OnboardingDialog';
import { UILayer } from './components/UILayer';
import { WebcamPanel } from './components/WebcamPanel';
import { YearCountdown } from './components/YearCountdown';
import { themeFor } from './core/theme';
import { parseUrlOptions } from './core/urlOptions';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { hasSeenOnboarding } from './hooks/useOnboarding';
import type { CaptureController } from './services/CaptureController';
import { createAppState } from './state/appState';
import { AppServicesProvider } from './state/AppServices';
import { createUiStore } from './state/uiStore';
import type { SceneController } from './three/SceneController';

export function App() {
  const [options] = useState(() => parseUrlOptions(window.location.search));
  const { demo, debug, year, greeting } = options;
  const [theme] = useState(() => themeFor(year));
  const [appState] = useState(createAppState);
  const [uiStore] = useState(() => {
    const seen = hasSeenOnboarding();
    return createUiStore({
      uiHidden: demo,
      debugVisible: debug,
      // Whoever opens a greeting link should see the greeting first
      onboardingOpen: !demo && !seen && !greeting,
      cameraAllowed: !demo && seen,
    });
  });
  const controllerRef = useRef<SceneController>(null);
  const captureRef = useRef<CaptureController>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const services = useMemo(
    () => ({ appState, uiStore, theme, controllerRef, captureRef, videoRef, overlayRef }),
    [appState, uiStore, theme],
  );

  return (
    <AppServicesProvider value={services}>
      <KeyboardShortcuts demo={demo} />
      <Loader />
      <CanvasHost options={options} />
      {greeting && <GreetingCard greeting={greeting} />}
      <UILayer year={year} />
      {year !== null && <YearCountdown year={year} />}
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
