/** Kho trạng thái nhỏ cho UI, dùng với `useSyncExternalStore`. */

export interface UiState {
  /** Dòng thông báo dành cho người dùng. */
  status: string;
  /** Số liệu thô của cử chỉ, chỉ thấy được sau khi nhấn D. */
  debug: string;
  uiHidden: boolean;
  debugVisible: boolean;
  onboardingOpen: boolean;
  loaderVisible: boolean;
  webcamVisible: boolean;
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
    ...initial,
  };
  const listeners = new Set<() => void>();

  function patch(partial: Partial<UiState>): void {
    // GestureService gọi hàm này mỗi khung hình webcam, nên không đổi gì thì không thông báo.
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
