import { CAMERA_SIZE } from '../core/cameraView';

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

export interface UiState {
  status: string;
  debug: string;
  uiHidden: boolean;
  debugVisible: boolean;
  onboardingOpen: boolean;
  loaderVisible: boolean;
  /** False when gestures cannot be used, so only the reason is shown. */
  webcamVisible: boolean;
  /** The user's own choice. */
  cameraHidden: boolean;
  cameraSize: number;
  /** False until the guide is dismissed, so the permission prompt never comes first. */
  cameraAllowed: boolean;
  saveState: SaveState;
  /** Seconds until the V sign takes a photo, 0 when not counting. */
  countdown: number;
  /** The V sign could not save, so ask for a click. */
  saveHint: boolean;
  /** Whether the birthday candles burn. */
  candlesLit: boolean;
}

export interface UiStore {
  getState(): UiState;
  subscribe(listener: () => void): () => void;
  setStatus(status: string): void;
  setDebug(debug: string): void;
  patch(partial: Partial<UiState>): void;
}

export function createUiStore(initial: Partial<UiState> = {}): UiStore {
  let state: UiState = {
    status: 'Initializing…',
    debug: '—',
    uiHidden: false,
    debugVisible: false,
    onboardingOpen: false,
    loaderVisible: true,
    webcamVisible: true,
    cameraHidden: false,
    cameraSize: CAMERA_SIZE.default,
    cameraAllowed: false,
    saveState: 'idle',
    countdown: 0,
    saveHint: false,
    candlesLit: true,
    ...initial,
  };
  const listeners = new Set<() => void>();

  function patch(partial: Partial<UiState>): void {
    // Called every webcam frame, so skip no-op updates
    const keys = Object.keys(partial) as (keyof UiState)[];
    if (keys.every((key) => Object.is(partial[key], state[key]))) return;

    state = { ...state, ...partial };
    listeners.forEach((listener) => listener());
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setStatus: (status) => patch({ status }),
    setDebug: (debug) => patch({ debug }),
    patch,
  };
}
