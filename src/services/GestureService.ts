// Gestures are optional: a failure here must never affect the tree.
import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { Object3D } from 'three';
import { classifyHand } from '../core/gestureClassifier';
import type { UiStore } from '../state/uiStore';
import type { AppState, Config, Mode } from '../types';

// Must match the installed npm package version
export const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MODE_LABEL: Record<Mode, string> = {
  TREE: '握拳 · 聚成树',
  SCATTER: '张开 · 星云',
  FOCUS: '捏合 · 看照片',
};

// Consecutive failed frames before telling the user
const ERROR_LIMIT = 30;

export interface GestureDeps {
  appState: AppState;
  ui: UiStore;
  config: Config;
  pickPhoto: () => Object3D | null;
}

export class GestureService {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private lastVideoTime = -1;
  private consecutiveErrors = 0;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly deps: GestureDeps) {}

  /** Never rejects. dispose() may run during any await, so check `disposed` after each one. */
  async init(video: HTMLVideoElement): Promise<boolean> {
    if (this.disposed) return false;
    this.deps.ui.setStatus('正在加载手势模型…');

    try {
      const landmarker = await loadLandmarker();
      if (this.disposed) {
        landmarker.close();
        return false;
      }
      this.landmarker = landmarker;
    } catch (err) {
      return this.fail('手势模型加载失败 · 鼠标仍可操作', err);
    }

    // Missing outside HTTPS or localhost
    if (!navigator.mediaDevices?.getUserMedia) return this.fail('此浏览器不支持摄像头 · 鼠标仍可操作');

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
      return this.fail('摄像头不可用 · 鼠标仍可操作', err);
    }

    this.video = video;
    video.addEventListener('loadeddata', this.predict, { once: true });
    video.srcObject = this.stream;
    this.deps.ui.setStatus('摄像头已开启，伸手试试');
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
    this.releaseResources();
    // appState outlives this service
    this.deps.appState.hand.detected = false;
  }

  private fail(message: string, err?: unknown): false {
    // A late error must not overwrite a newer service's status
    if (this.disposed) return false;
    console.warn(`[tree] Không dùng được cử chỉ (${message}); vẫn điều khiển được bằng chuột và phím T / S`, err ?? '');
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
      this.apply(this.landmarker.detectForVideo(this.video, performance.now()));
      this.consecutiveErrors = 0;
    } catch (err) {
      if (++this.consecutiveErrors === ERROR_LIMIT) {
        console.warn(`[tree] Nhận diện cử chỉ lỗi ${ERROR_LIMIT} khung hình liên tiếp`, err);
        this.deps.ui.setStatus('手势识别异常 · 鼠标仍可操作');
      }
    }
  };

  private apply({ landmarks }: HandLandmarkerResult): void {
    const { appState, ui, config, pickPhoto } = this.deps;

    if (!landmarks?.length) {
      appState.hand.detected = false;
      ui.patch({ status: '未检测到手', debug: '—' });
      return;
    }

    const hand = classifyHand(landmarks[0], config.gestures);
    appState.hand.detected = hand.detected;
    // Keep the last position and status, just stop steering
    if (!hand.detected) return;

    appState.hand.x = hand.handX;
    appState.hand.y = hand.handY;

    switch (hand.gesture) {
      case 'FIST':
        appState.mode = 'TREE';
        appState.focusTarget = null;
        break;
      case 'PINCH':
        // Keep the same photo while the pinch is held
        if (appState.mode !== 'FOCUS') {
          appState.mode = 'FOCUS';
          appState.focusTarget = pickPhoto();
        }
        break;
      case 'OPEN':
        appState.mode = 'SCATTER';
        appState.focusTarget = null;
        break;
      case 'NONE':
        break;
    }

    ui.patch({
      status: MODE_LABEL[appState.mode],
      debug: `size ${hand.handSize.toFixed(3)} · ext ${hand.extensionRatio.toFixed(2)} · pinch ${hand.pinchRatio.toFixed(2)}`,
    });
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
