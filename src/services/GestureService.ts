// Gestures are optional: a failure here must never affect the tree.
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type { Object3D } from 'three';
import type { Landmarks } from '../core/handShape';
import { INITIAL_HAND_STATE, interpretHands, type HandAction, type HandState } from '../core/interpretHands';
import type { Delegate } from '../core/platform';
import { addWaveSpin } from '../core/spin';
import type { UiStore } from '../state/uiStore';
import type { AppState, Config, Mode } from '../types';
import type { HandOverlay } from './HandOverlay';

// Must match the installed npm package version
export const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';


// Tree rotation when the hand moves by half the preview's width
const TURN_PER_UNIT = Math.PI * 0.9;

const NOTICE_MS = 900;

// Consecutive failed frames before telling the user
const ERROR_LIMIT = 30;

export interface GestureDeps {
  appState: AppState;
  ui: UiStore;
  config: Config;
  delegate: Delegate;
  modeLabel: Record<Mode, string>;
  pickPhoto: () => Object3D | null;
  pickAdjacentPhoto: (step: -1 | 1) => Object3D | null;
  camera: { readonly cameraDistance: number; zoomTo: (distance: number) => void };
  /** Returns true when the wave did something else than spin. */
  onWave?: (direction: -1 | 1) => boolean;
  capture: { readonly locked: boolean; startCountdown: () => void };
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
  private notice = { text: '', until: 0 };
  private lastVideoTime = -1;
  private consecutiveErrors = 0;
  private delegate: Delegate;
  /** Average detection time in ms, for the debug line. */
  private detectMs = 0;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly deps: GestureDeps) {
    this.delegate = deps.delegate;
  }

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
      const landmarker = await loadLandmarker(this.delegate).catch((err: unknown) => {
        if (this.delegate === 'CPU' || this.disposed) throw err;
        console.warn('[tree] Không dùng được GPU cho mô hình bàn tay, chuyển sang CPU', err);
        this.delegate = 'CPU';
        return loadLandmarker('CPU');
      });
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
    this.deps.ui.patch({ webcamVisible: false, status: message, debug: err ? String(err) : '—' });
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
      const landmarks = this.landmarker.detectForVideo(this.video, now).landmarks ?? [];
      this.detectMs += (performance.now() - now - this.detectMs) * 0.1;
      this.apply(landmarks, this.video, now);
      this.consecutiveErrors = 0;
    } catch (err) {
      if (++this.consecutiveErrors === ERROR_LIMIT) {
        console.warn(`[tree] Nhận diện cử chỉ lỗi ${ERROR_LIMIT} khung hình liên tiếp`, err);
        this.overlay?.clear();
        this.deps.ui.patch({ status: 'Hand tracking error · mouse still works', debug: String(err) });
      }
    }
  };

  private apply(landmarks: readonly Landmarks[], video: HTMLVideoElement, now: number): void {
    const { appState, ui, config, camera, capture } = this.deps;
    const aspect = video.videoWidth / video.videoHeight;
    const { state, actions, hand, progress } = interpretHands(
      this.hands,
      landmarks,
      {
        now,
        aspect,
        mode: appState.mode,
        camera: { ...config.camera, distance: camera.cameraDistance },
        locked: capture.locked,
      },
      config.gestures,
    );
    this.hands = state;
    actions.forEach((action) => this.perform(action, now));
    this.overlay?.draw(landmarks, hand, progress, video);

    appState.hand.detected = hand !== null;
    const engine = `${this.delegate} ${this.detectMs.toFixed(0)} ms`;
    const notice = now < this.notice.until ? this.notice.text : null;
    if (hand) {
      appState.hand.y = hand.y;
      ui.patch({
        status: notice ?? this.deps.modeLabel[appState.mode],
        debug: `${engine} · ${hand.shape} · size ${hand.size.toFixed(2)} · pinch ${hand.pinch.toFixed(2)} · reach ${hand.reach.toFixed(2)}`,
      });
    } else if (!landmarks.length) {
      ui.patch({ status: notice ?? 'No hand detected', debug: engine });
    }
  }

  private perform(action: HandAction, now: number): void {
    const { appState, config, pickAdjacentPhoto, camera, capture } = this.deps;
    switch (action.type) {
      case 'mode':
        this.changeMode(action.shape);
        break;
      case 'capture':
        capture.startCountdown();
        this.notify('V sign · Photo', now);
        break;
      case 'zoom':
        camera.zoomTo(action.distance);
        this.notify('Two hands · Zoom', now);
        break;
      case 'spin':
        if (this.deps.onWave?.(action.wave.direction)) {
          this.notify('Wave · Candles out', now);
          break;
        }
        appState.spinVelocity = addWaveSpin(appState.spinVelocity, action.wave, config.gestures.spin);
        this.notify(action.wave.direction === 1 ? 'Wave · Spin right' : 'Wave · Spin left', now);
        break;
      case 'photo':
        appState.focusTarget = pickAdjacentPhoto(action.step);
        this.notify(action.step === 1 ? 'Tilt · Next photo' : 'Tilt · Previous photo', now);
        break;
      case 'drag':
        appState.pendingTurn += action.dx * TURN_PER_UNIT;
        break;
    }
  }

  private notify(text: string, now: number): void {
    this.notice = { text, until: now + NOTICE_MS };
  }

  private changeMode(shape: 'FIST' | 'POINT' | 'PINCH' | 'OPEN'): void {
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
      case 'POINT':
      case 'PINCH':
        if (appState.mode === 'FOCUS') break;
        appState.mode = 'FOCUS';
        appState.focusTarget = pickPhoto();
        break;
    }
  }
}

async function loadLandmarker(delegate: Delegate): Promise<HandLandmarker> {
  // Loaded on demand to keep the initial bundle small
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: 'VIDEO',
    // With two, MediaPipe searches for the missing hand on every frame, which is too slow on a CPU
    numHands: delegate === 'CPU' ? 1 : 2,
  });
}

function stopStream(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}
