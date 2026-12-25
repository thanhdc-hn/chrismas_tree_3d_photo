import { readFileSync } from 'node:fs';
import { Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import type { Point } from '../core/handShape';
import { themeFor } from '../core/theme';
import { createAppState } from '../state/appState';
import { createUiStore } from '../state/uiStore';
import samples from '../test/fixtures/hands.json';
import { GestureService, WASM_PATH } from './GestureService';
import type { HandOverlay } from './HandOverlay';

const mediapipe = vi.hoisted(() => ({ createFromOptions: vi.fn(), forVisionTasks: vi.fn() }));
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: mediapipe.forVisionTasks },
  HandLandmarker: { createFromOptions: mediapipe.createFromOptions },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeStream() {
  const stop = vi.fn();
  return { stream: { getTracks: () => [{ stop }] } as unknown as MediaStream, stop };
}

// jsdom has no real media playback
function fakeVideo() {
  const video = document.createElement('video');
  const define = (name: string, value: unknown) => Object.defineProperty(video, name, { value, writable: true });
  define('srcObject', null);
  define('currentTime', 0);
  define('videoWidth', 640);
  define('videoHeight', 480);
  return video;
}

const sample = (name: string): Point[] => samples.find((s) => s.name === name)!.points.map(([x, y]) => ({ x, y }));

const OPEN = sample('left_hands_0');
const FIST = sample('fist');
const POINTING = sample('pointing_up');
// Thumb and index tips meet halfway, the other fingers stay as they are
// Three fingers up mean nothing
const UNKNOWN = OPEN.map((p, i) => (i === 20 ? OPEN[17] : p));
const PINCH = OPEN.map((p, i) => (i === 4 || i === 8 ? { x: (OPEN[3].x + OPEN[7].x) / 2, y: OPEN[7].y } : p));
const TINY = OPEN.map(({ x, y }) => ({ x: x * 0.01, y: y * 0.01 }));

const FRAME_MS = 33;
const HOLD_FRAMES = Math.ceil(CONFIG.gestures.openHoldMs / FRAME_MS) + 1;

let frames: Map<number, FrameRequestCallback>;
let now: number;
let getUserMedia: ReturnType<typeof vi.fn>;
let landmarker: { detectForVideo: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> };
let camera: ReturnType<typeof fakeStream>;

function setup() {
  const appState = createAppState();
  const ui = createUiStore();
  const pickPhoto = vi.fn(() => new Object3D());
  const pickAdjacentPhoto = vi.fn((_step: -1 | 1) => new Object3D());
  const camera = { cameraDistance: 50, zoomTo: vi.fn() };
  const capture = { locked: false, startCountdown: vi.fn() };
  const { modeLabel } = themeFor({ kind: 'christmas' });
  const deps = { appState, ui, config: CONFIG, delegate: 'GPU' as const, modeLabel, pickPhoto, pickAdjacentPhoto, camera, capture };
  const service = new GestureService(deps);
  const overlay = { draw: vi.fn(), clear: vi.fn() };
  const video = fakeVideo();

  const frame = (newVideoFrame = true) => {
    now += FRAME_MS;
    if (newVideoFrame) video.currentTime += 1;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((cb) => cb(now));
  };
  const show = (hand: Point[] | null, count = HOLD_FRAMES) => {
    landmarker.detectForVideo.mockReturnValue({ landmarks: hand ? [hand] : [] });
    for (let i = 0; i < count; i++) frame();
  };
  const startCamera = () => service.startCamera(video, overlay as unknown as HandOverlay);
  const start = async () => {
    expect(await startCamera()).toBe(true);
    video.currentTime = 1;
    video.dispatchEvent(new Event('loadeddata'));
  };
  return { deps, appState, ui, pickPhoto, pickAdjacentPhoto, camera, capture, service, overlay, video, frame, show, startCamera, start };
}

beforeEach(() => {
  frames = new Map();
  now = 1000;
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(++id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle));
  vi.spyOn(performance, 'now').mockImplementation(() => now);

  camera = fakeStream();
  getUserMedia = vi.fn(async () => camera.stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  landmarker = { detectForVideo: vi.fn(() => ({ landmarks: [] })), close: vi.fn() };
  mediapipe.forVisionTasks.mockReset().mockResolvedValue({});
  mediapipe.createFromOptions.mockReset().mockResolvedValue(landmarker);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('WASM_PATH trùng phiên bản gói MediaPipe đã cài', () => {
  const pkg = JSON.parse(readFileSync('node_modules/@mediapipe/tasks-vision/package.json', 'utf8'));
  expect(WASM_PATH).toContain(`@mediapipe/tasks-vision@${pkg.version}/`);
});

describe('cử chỉ', () => {
  it('giữ mở tay → SCATTER, giơ ngón trỏ → FOCUS, nắm tay → TREE, dáng lạ giữ nguyên Mode', async () => {
    const { appState, ui, show, start, pickPhoto } = setup();
    await start();

    show(OPEN);
    expect(appState).toMatchObject({ mode: 'SCATTER', focusTarget: null });
    expect(ui.getState().status).toBe('Open palm · Nebula');
    expect(ui.getState().debug).toMatch(/^GPU 0 ms · OPEN · size 0\.\d\d · pinch \d\.\d\d · reach \d\.\d\d$/);

    show(POINTING);
    expect(appState.mode).toBe('FOCUS');
    expect(appState.focusTarget).toBe(pickPhoto.mock.results[0].value);
    expect(ui.getState().status).toBe('Point · Photo');

    show(UNKNOWN);
    expect(appState.mode).toBe('FOCUS');

    show(FIST, 25);
    expect(appState).toMatchObject({ mode: 'TREE', focusTarget: null });
    expect(ui.getState().status).toBe('Fist · Tree');
  });

  it('thoáng qua thì không đổi Mode', async () => {
    const { appState, show, start } = setup();
    await start();
    show(OPEN);
    show(FIST, 2);
    show(OPEN);
    expect(appState.mode).toBe('SCATTER');
    show(FIST, 2);
    expect(appState.mode).toBe('SCATTER');
  });

  it.each([['ngón trỏ', POINTING], ['chụm', PINCH]])('giữ %s thì chỉ chọn ảnh một lần', async (_name, hand) => {
    const { show, start, pickPhoto } = setup();
    await start();
    show(hand, 60);
    expect(pickPhoto).toHaveBeenCalledTimes(1);
  });

  it('mất tay thì báo trạng thái, tay quá nhỏ thì chỉ ngừng xoay theo tay', async () => {
    const { appState, ui, show, start } = setup();
    await start();

    show(OPEN);
    const before = ui.getState();
    const { y } = appState.hand;
    show(TINY);
    expect(appState.hand).toMatchObject({ detected: false, y });
    expect(appState.mode).toBe('SCATTER');
    expect(ui.getState()).toBe(before);

    show(null);
    expect(ui.getState()).toMatchObject({ status: 'No hand detected', debug: 'GPU 0 ms' });
    expect(appState.mode).toBe('SCATTER');
  });

  it('chuyển landmark và tiến trình cho overlay', async () => {
    const { overlay, show, start, video } = setup();
    await start();
    show(OPEN, 3);
    const [hands, hand, progress, size] = overlay.draw.mock.lastCall!;
    expect(hands).toEqual([OPEN]);
    expect(hand.shape).toBe('OPEN');
    expect(progress).toBeCloseTo((2 * FRAME_MS) / CONFIG.gestures.openHoldMs);
    expect(size).toBe(video);
  });

  it('giữ chữ V thì bắt đầu đếm ngược; khi đang khóa thì giữ nguyên Mode', async () => {
    const { appState, capture, ui, show, start } = setup();
    await start();
    show(sample('victory'), 20);
    expect(capture.startCountdown).toHaveBeenCalledTimes(1);
    expect(ui.getState().status).toBe('V sign · Photo');
    capture.locked = true;
    show(OPEN, 60);
    expect(appState.mode).toBe('TREE');
  });

  it('kéo hai tay ra xa thì đưa camera lại gần', async () => {
    const { camera, ui, frame, start } = setup();
    await start();
    const small = OPEN.map((p) => ({ x: p.x * 0.3, y: p.y * 0.3 }));
    for (let i = 0; i < 30; i++) {
      const shift = 0.3 + i * 0.01;
      landmarker.detectForVideo.mockReturnValue({ landmarks: [small, small.map((p) => ({ ...p, x: p.x + shift }))] });
      frame();
    }
    const targets = camera.zoomTo.mock.calls.map(([distance]) => distance);
    expect(targets[0]).toBeCloseTo(50);
    expect(targets.at(-1)).toBeLessThan(45);
    expect(ui.getState().status).toBe('Two hands · Zoom');
  });

  describe('vẫy tay', () => {
    // Raw landmarks are not mirrored, so moving left here is right for the user
    const swipe = (hand: Point[], shift: number, { show }: Pick<ReturnType<typeof setup>, 'show'>) => {
      for (let i = 1; i <= 8; i++) show(hand.map((p) => ({ ...p, x: p.x + (shift * i) / 8 })), 1);
    };

    it('khi TREE thì tạo đà xoay và báo trạng thái một lúc', async () => {
      const app = setup();
      await app.start();
      app.show(OPEN, 2);
      swipe(OPEN, -0.8, app);
      expect(app.appState.spinVelocity).toBeGreaterThan(0);
      expect(app.appState.mode).toBe('TREE');
      expect(app.ui.getState().status).toBe('Wave · Spin right');
      app.show(null, 30);
      expect(app.ui.getState().status).toBe('No hand detected');
    });

    it('onWave nhận cú vẫy thì không xoay nữa', async () => {
      const app = setup();
      const onWave = vi.fn(() => true);
      Object.assign((app.service as any).deps, { onWave });
      await app.start();
      app.show(OPEN, 2);
      swipe(OPEN, -0.8, app);
      expect(onWave).toHaveBeenCalledWith(1);
      expect(app.appState.spinVelocity).toBe(0);
      expect(app.ui.getState().status).toBe('Wave · Candles out');
    });

    it('khi FOCUS thì vẫy không có tác dụng, nghiêng ngón trỏ mới đổi ảnh', async () => {
      const app = setup();
      await app.start();
      app.show(POINTING);
      swipe(POINTING, 0.8, app);
      expect(app.pickAdjacentPhoto).not.toHaveBeenCalled();
      expect(app.appState).toMatchObject({ mode: 'FOCUS', spinVelocity: 0 });

      // Tip moved left in the raw frame, which is right for the user
      const tilted = POINTING.map((p, i) => (i === 8 ? { x: p.x - 0.3, y: p.y } : p));
      app.show(POINTING);
      app.show(tilted, 15);
      expect(app.pickAdjacentPhoto.mock.calls).toEqual([[1]]);
      expect(app.appState.focusTarget).toBe(app.pickAdjacentPhoto.mock.results[0].value);
      expect(app.ui.getState().status).toBe('Tilt · Next photo');
    });

    it('khi SCATTER, tay đi chậm thì xoay theo tay', async () => {
      const app = setup();
      await app.start();
      app.show(OPEN);
      for (let i = 1; i <= 20; i++) app.show(OPEN.map((p) => ({ ...p, x: p.x - i * 0.01 })), 1);
      expect(app.appState.pendingTurn).toBeCloseTo(0.4 * Math.PI * 0.9, 5);
      expect(app.appState.spinVelocity).toBe(0);
    });
  });

  it('không nhận diện lại cùng một khung video', async () => {
    const { frame, start } = setup();
    await start();
    expect(landmarker.detectForVideo).toHaveBeenCalledTimes(1);
    frame(false);
    frame(false);
    expect(landmarker.detectForVideo).toHaveBeenCalledTimes(1);
    frame();
    expect(landmarker.detectForVideo).toHaveBeenCalledTimes(2);
  });
});

describe('lỗi khi nhận diện', () => {
  const fail = () =>
    landmarker.detectForVideo.mockImplementation(() => {
      throw new Error('mất context');
    });

  it('chỉ báo sau 30 khung lỗi liên tiếp, vòng lặp vẫn chạy và tự phục hồi', async () => {
    const { ui, frame, show, start, overlay } = setup();
    await start();
    const { status } = ui.getState();
    fail();

    for (let i = 0; i < 29; i++) frame();
    expect(ui.getState().status).toBe(status);
    frame();
    expect(ui.getState().status).toBe('Hand tracking error · mouse still works');
    expect(overlay.clear).toHaveBeenCalled();
    for (let i = 0; i < 40; i++) frame();
    expect(console.warn).toHaveBeenCalledTimes(1);

    landmarker.detectForVideo.mockReset();
    show(OPEN);
    expect(ui.getState().status).toBe('Open palm · Nebula');
  });

  it('một khung thành công đặt lại bộ đếm', async () => {
    const { ui, frame, show, start } = setup();
    await start();
    for (let round = 0; round < 2; round++) {
      fail();
      for (let i = 0; i < 29; i++) frame();
      landmarker.detectForVideo.mockReset();
      show(OPEN);
    }
    expect(ui.getState().status).toBe('Open palm · Nebula');
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('khởi động', () => {
  it('tải mô hình không xin quyền camera', async () => {
    const { service, ui } = setup();
    const loading = service.loadModel();
    expect(ui.getState()).toMatchObject({ status: 'Loading hand model…', webcamVisible: true });
    expect(await loading).toBe(true);
    expect(ui.getState().status).toBe('Press Start to use the camera');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('chỉ tải mô hình và xin quyền một lần', async () => {
    const { service, startCamera } = setup();
    void service.loadModel();
    expect(await Promise.all([startCamera(), startCamera()])).toEqual([true, false]);
    expect(mediapipe.createFromOptions).toHaveBeenCalledTimes(1);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('không tải được mô hình thì không xin quyền camera', async () => {
    mediapipe.createFromOptions.mockRejectedValue(new Error('offline'));
    const { ui, startCamera } = setup();
    expect(await startCamera()).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: 'Hand model failed to load · mouse still works' });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('GPU hỏng thì thử lại bằng CPU', async () => {
    mediapipe.createFromOptions.mockRejectedValueOnce(new Error('no GPU'));
    const { service } = setup();
    expect(await service.loadModel()).toBe(true);
    const calls = mediapipe.createFromOptions.mock.calls.map(([, o]) => [o.baseOptions.delegate, o.numHands]);
    expect(calls).toEqual([
      ['GPU', 2],
      ['CPU', 1],
    ]);
  });

  it('trình duyệt không có getUserMedia', async () => {
    vi.stubGlobal('navigator', {});
    const { ui, startCamera } = setup();
    expect(await startCamera()).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: 'Camera not supported · mouse still works' });
    expect(landmarker.close).toHaveBeenCalledTimes(1);
  });

  it('bị từ chối quyền webcam', async () => {
    getUserMedia.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    const { service, ui, startCamera } = setup();
    expect(await startCamera()).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: 'Camera unavailable · mouse still works' });
    service.dispose();
    expect(landmarker.close).toHaveBeenCalledTimes(1);
  });
});

describe('dispose', () => {
  it('khi đang chạy: dừng webcam, đóng mô hình, hủy vòng lặp, xóa overlay', async () => {
    const { service, appState, show, start, video, overlay } = setup();
    await start();
    show(OPEN);

    service.dispose();
    service.dispose();
    expect(camera.stop).toHaveBeenCalledTimes(1);
    expect(landmarker.close).toHaveBeenCalledTimes(1);
    expect(overlay.clear).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    expect(video.srcObject).toBeNull();
    expect(appState.hand.detected).toBe(false);
  });

  it('khi webcam đã mở nhưng video chưa có dữ liệu: không khởi động vòng lặp', async () => {
    const { service, startCamera, video } = setup();
    await startCamera();
    service.dispose();
    video.dispatchEvent(new Event('loadeddata'));
    expect(frames.size).toBe(0);
    expect(landmarker.detectForVideo).not.toHaveBeenCalled();
  });

  it('khi đang tải mô hình: đóng mô hình về muộn, không xin quyền webcam', async () => {
    const model = deferred<typeof landmarker>();
    mediapipe.createFromOptions.mockReturnValue(model.promise);
    const { service, startCamera } = setup();
    const done = startCamera();
    await vi.waitFor(() => expect(mediapipe.createFromOptions).toHaveBeenCalled());

    service.dispose();
    model.resolve(landmarker);
    expect(await done).toBe(false);
    expect(landmarker.close).toHaveBeenCalledTimes(1);
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('khi đang chờ quyền webcam: dừng stream về muộn, không gắn vào video', async () => {
    const permission = deferred<MediaStream>();
    getUserMedia.mockReturnValue(permission.promise);
    const { service, startCamera, video } = setup();
    const done = startCamera();
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalled());

    service.dispose();
    permission.resolve(camera.stream);
    expect(await done).toBe(false);
    expect(camera.stop).toHaveBeenCalledTimes(1);
    expect(video.srcObject).toBeNull();
    expect(landmarker.close).toHaveBeenCalledTimes(1);
  });

  it('lỗi về muộn không ghi đè trạng thái của service mới', async () => {
    const permission = deferred<MediaStream>();
    getUserMedia.mockReturnValueOnce(permission.promise);
    const { service, deps, ui, video, startCamera } = setup();
    const first = startCamera();
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    service.dispose();

    const second = new GestureService(deps);
    expect(await second.startCamera(video)).toBe(true);
    permission.reject(new Error('denied'));
    expect(await first).toBe(false);

    expect(ui.getState()).toMatchObject({ webcamVisible: true, status: 'Camera on · show your hand' });
    expect(video.srcObject).toBe(camera.stream);
  });
});
