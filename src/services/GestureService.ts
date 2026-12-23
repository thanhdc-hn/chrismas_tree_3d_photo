// Gestures are optional: a failure here must never affect the tree.
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type { Object3D } from 'three';
import type { Landmarks } from '../core/handShape';
import { INITIAL_HAND_STATE, interpretHands, type HandAction, type HandState } from '../core/interpretHands';
import type { UiStore } from '../state/uiStore';
import type { AppState, Config, Mode } from '../types';
import type { HandOverlay } from './HandOverlay';

// Must match the installed npm package version
export const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MODE_LABEL: Record<Mode, string> = {
  TREE: 'Fist · Tree',
  SCATTER: 'Open palm · Nebula',
  FOCUS: 'Pinch · Photo',
};

// Consecutive failed frames before telling the user
const ERROR_LIMIT = 30;

export interface GestureDeps {
  appState: AppState;
  ui: UiStore;
  config: Config;
  pickPhoto: () => Object3D | null;
}

/** Methods never reject. dispose() may run during any await, so check `disposed` after each one. */
export class GestureService {
  private model: Promise<boolean> | null = null;
  private landmarker: HandLandmarker | null = null;
  private cameraRequested = false;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private overlay: HandOverlay | null = null;
  private hands: HandState = INITIAL_HAND_STATE;
  private lastVideoTime = -1;
  private consecutiveErrors = 0;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly deps: GestureDeps) {}

  /** Needs no permission, so it can run while the guide is still open. */
  loadModel(): Promise<boolean> {
    this.model ??= this.createLandmarker();
    return this.model;
  }

  /** Triggers the browser's camera prompt. Only the first call has an effect. */
  async startCamera(video: HTMLVideoElement, overlay: HandOverlay | null = null): Promise<boolean> {
    if (this.disposed || this.cameraRequested) return false;
    this.cameraRequested = true;
    if (!(await this.loadModel()) || this.disposed) return false;

    // Missing outside HTTPS or localhost
    if (!navigator.mediaDevices?.getUserMedia) return this.fail('Camera not supported · mouse still works');

    this.deps.ui.setStatus('Waiting for camera…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
      if (this.disposed) {
        stopStream(stream);
        return false;
      }
      this.stream = stream;
    } catch (err) {
      return this.fail('Camera unavailable · mouse still works', err);
    }

    this.video = video;
    this.overlay = overlay;
    video.addEventListener('loadeddata', this.predict, { once: true });
    video.srcObject = this.stream;
    this.deps.ui.setStatus('Camera on · show your hand');
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    cancelAnimationFrame(this.rafId);
    if (this.video) {
      this.video.removeEventListener('loadeddata', this.predict);
      this.video.srcObject = null;
      this.video = null;
    }
    this.overlay?.clear();
    this.releaseResources();
    // appState outlives this service
    this.deps.appState.hand.detected = false;
  }

  private async createLandmarker(): Promise<boolean> {
    if (this.disposed) return false;
    this.deps.ui.setStatus('Loading hand model…');
    try {
      const landmarker = await loadLandmarker();
      if (this.disposed) {
        landmarker.close();
        return false;
      }
      this.landmarker = landmarker;
    } catch (err) {
      return this.fail('Hand model failed to load · mouse still works', err);
    }
    if (!this.cameraRequested) this.deps.ui.setStatus('Press Start to use the camera');
    return true;
  }

  private fail(message: string, err?: unknown): false {
    // A late error must not overwrite a newer service's status
    if (this.disposed) return false;
    console.warn(`[tree] Không dùng được cử chỉ (${message}); vẫn điều khiển được bằng chuột và bàn phím`, err ?? '');
    this.releaseResources();
    this.deps.ui.patch({ webcamVisible: false, status: message });
    return false;
  }

  private releaseResources(): void {
    if (this.stream) stopStream(this.stream);
    this.stream = null;
    this.landmarker?.close();
    this.landmarker = null;
  }

  private readonly predict = (): void => {
    if (this.disposed || !this.video || !this.landmarker) return;
    // Schedule first so the loop survives a throw below
    this.rafId = requestAnimationFrame(this.predict);

    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;

    try {
      const now = performance.now();
      this.apply(this.landmarker.detectForVideo(this.video, now).landmarks ?? [], this.video, now);
      this.consecutiveErrors = 0;
    } catch (err) {
      if (++this.consecutiveErrors === ERROR_LIMIT) {
        console.warn(`[tree] Nhận diện cử chỉ lỗi ${ERROR_LIMIT} khung hình liên tiếp`, err);
        this.overlay?.clear();
        this.deps.ui.setStatus('Hand tracking error · mouse still works');
      }
    }
  };

  private apply(landmarks: readonly Landmarks[], video: HTMLVideoElement, now: number): void {
    const { appState, ui, config } = this.deps;
    const aspect = video.videoWidth / video.videoHeight;
    const { state, actions, hand, progress } = interpretHands(
      this.hands,
      landmarks,
      { now, aspect },
      config.gestures,
    );
    this.hands = state;
    actions.forEach((action) => this.perform(action));
    this.overlay?.draw(landmarks, hand, progress, video);

    appState.hand.detected = hand !== null;
    if (hand) {
      appState.hand.x = hand.x;
      appState.hand.y = hand.y;
      ui.patch({
        status: MODE_LABEL[appState.mode],
        debug: `${hand.shape} · size ${hand.size.toFixed(2)} · pinch ${hand.pinch.toFixed(2)} · reach ${hand.reach.toFixed(2)}`,
      });
    } else if (!landmarks.length) {
      ui.patch({ status: 'No hand detected', debug: '—' });
    }
  }

  private perform({ shape }: HandAction): void {
    const { appState, pickPhoto } = this.deps;
    switch (shape) {
      case 'FIST':
        appState.mode = 'TREE';
        appState.focusTarget = null;
        break;
      case 'OPEN':
        appState.mode = 'SCATTER';
        appState.focusTarget = null;
        break;
      case 'PINCH':
        if (appState.mode === 'FOCUS') break;
        appState.mode = 'FOCUS';
        appState.focusTarget = pickPhoto();
        break;
    }
  }
}

async function loadLandmarker(): Promise<HandLandmarker> {
  // Loaded on demand to keep the initial bundle small
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 1,
  });
}

function stopStream(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}
