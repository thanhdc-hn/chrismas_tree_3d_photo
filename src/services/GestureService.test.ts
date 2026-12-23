import { readFileSync } from 'node:fs';
import { Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import type { Point } from '../core/gestureClassifier';
import { createAppState } from '../state/appState';
import { createUiStore } from '../state/uiStore';
import { GestureService, WASM_PATH } from './GestureService';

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
  Object.defineProperty(video, 'srcObject', { value: null, writable: true });
  Object.defineProperty(video, 'currentTime', { value: 0, writable: true });
  return video;
}

function hand(extension: number, pinch: number, size = 0.2): Point[] {
  const lm: Point[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  lm[9] = { x: 0.3, y: 0.6 };
  lm[0] = { x: 0.3, y: 0.6 + size };
  for (const tip of [8, 12, 16, 20]) lm[tip] = { x: 0.3, y: lm[0].y - extension * size };
  lm[4] = { x: 0.3 + pinch * size, y: lm[8].y };
  return lm;
}

const FIST = hand(1.2, 0.1);
const PINCH = hand(2, 0.1);
const OPEN = hand(2, 0.8);
const BETWEEN = hand(1.6, 0.8);

let frames: Map<number, FrameRequestCallback>;
let getUserMedia: ReturnType<typeof vi.fn>;
let landmarker: { detectForVideo: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> };
let camera: ReturnType<typeof fakeStream>;

function setup() {
  const appState = createAppState();
  const ui = createUiStore();
  const pickPhoto = vi.fn(() => new Object3D());
  const service = new GestureService({ appState, ui, config: CONFIG, pickPhoto });
  const video = fakeVideo();

  const frame = (newVideoFrame = true) => {
    if (newVideoFrame) video.currentTime += 1;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((cb) => cb(0));
  };
  const show = (...hands: Point[][]) => {
    landmarker.detectForVideo.mockReturnValue({ landmarks: hands });
    frame();
  };
  const start = async () => {
    expect(await service.init(video)).toBe(true);
    video.currentTime = 1;
    video.dispatchEvent(new Event('loadeddata'));
  };
  return { appState, ui, pickPhoto, service, video, frame, show, start };
}

beforeEach(() => {
  frames = new Map();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(++id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle));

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
  it('nắm tay → TREE, mở tay → SCATTER, chụm → FOCUS, lưng chừng giữ nguyên Mode', async () => {
    const { appState, ui, show, start, pickPhoto } = setup();
    await start();

    show(OPEN);
    expect(appState).toMatchObject({ mode: 'SCATTER', focusTarget: null });
    expect(ui.getState().status).toBe('张开 · 星云');
    expect(ui.getState().debug).toBe('size 0.200 · ext 2.00 · pinch 0.80');

    show(PINCH);
    expect(appState.mode).toBe('FOCUS');
    expect(appState.focusTarget).toBe(pickPhoto.mock.results[0].value);
    expect(ui.getState().status).toBe('捏合 · 看照片');

    show(BETWEEN);
    expect(appState.mode).toBe('FOCUS');

    show(FIST);
    expect(appState).toMatchObject({ mode: 'TREE', focusTarget: null });
    expect(ui.getState().status).toBe('握拳 · 聚成树');
  });

  it('giữ chụm thì chỉ chọn ảnh một lần', async () => {
    const { show, start, pickPhoto } = setup();
    await start();
    show(PINCH);
    show(PINCH);
    show(PINCH);
    expect(pickPhoto).toHaveBeenCalledTimes(1);
  });

  it('ghi vị trí tay đã lật gương', async () => {
    const { appState, show, start } = setup();
    await start();
    show(OPEN);
    expect(appState.hand.detected).toBe(true);
    expect(appState.hand.x).toBeCloseTo(0.4);
    expect(appState.hand.y).toBeCloseTo(0.2);
  });

  it('mất tay thì báo trạng thái, tay quá nhỏ thì chỉ ngừng xoay theo tay', async () => {
    const { appState, ui, show, start } = setup();
    await start();

    show(OPEN);
    const before = ui.getState();
    show(hand(1, 0.1, 0.01));
    expect(appState.hand.detected).toBe(false);
    expect(appState.hand.x).toBeCloseTo(0.4);
    expect(appState.mode).toBe('SCATTER');
    expect(ui.getState()).toBe(before);

    show();
    expect(ui.getState()).toMatchObject({ status: '未检测到手', debug: '—' });
    expect(appState.mode).toBe('SCATTER');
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
  it('chỉ báo sau 30 khung lỗi liên tiếp, vòng lặp vẫn chạy và tự phục hồi', async () => {
    const { ui, frame, show, start } = setup();
    await start();
    const { status } = ui.getState();
    landmarker.detectForVideo.mockImplementation(() => {
      throw new Error('mất context');
    });

    for (let i = 0; i < 29; i++) frame();
    expect(ui.getState().status).toBe(status);
    frame();
    expect(ui.getState().status).toBe('手势识别异常 · 鼠标仍可操作');
    for (let i = 0; i < 40; i++) frame();
    expect(console.warn).toHaveBeenCalledTimes(1);

    landmarker.detectForVideo.mockReset();
    show(OPEN);
    expect(ui.getState().status).toBe('张开 · 星云');
  });

  it('một khung thành công đặt lại bộ đếm', async () => {
    const { ui, frame, show, start } = setup();
    await start();
    const fail = () => {
      landmarker.detectForVideo.mockImplementation(() => {
        throw new Error('lỗi');
      });
      for (let i = 0; i < 29; i++) frame();
      landmarker.detectForVideo.mockReset();
    };
    fail();
    show(OPEN);
    fail();
    expect(ui.getState().status).toBe('张开 · 星云');
  });
});

describe('không dùng được cử chỉ', () => {
  it('báo đang tải trong lúc khởi tạo', () => {
    const { service, ui, video } = setup();
    void service.init(video);
    expect(ui.getState()).toMatchObject({ status: '正在加载手势模型…', webcamVisible: true });
    service.dispose();
  });

  it('không tải được mô hình', async () => {
    mediapipe.createFromOptions.mockRejectedValue(new Error('offline'));
    const { service, ui, video } = setup();
    expect(await service.init(video)).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: '手势模型加载失败 · 鼠标仍可操作' });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('trình duyệt không có getUserMedia', async () => {
    vi.stubGlobal('navigator', {});
    const { service, ui, video } = setup();
    expect(await service.init(video)).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: '此浏览器不支持摄像头 · 鼠标仍可操作' });
    expect(landmarker.close).toHaveBeenCalledTimes(1);
  });

  it('bị từ chối quyền webcam', async () => {
    getUserMedia.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    const { service, ui, video } = setup();
    expect(await service.init(video)).toBe(false);
    expect(ui.getState()).toMatchObject({ webcamVisible: false, status: '摄像头不可用 · 鼠标仍可操作' });
    expect(landmarker.close).toHaveBeenCalledTimes(1);
    service.dispose();
    expect(landmarker.close).toHaveBeenCalledTimes(1);
  });
});

describe('dispose', () => {
  it('khi đang chạy: dừng webcam, đóng mô hình, hủy vòng lặp', async () => {
    const { service, appState, show, start, video } = setup();
    await start();
    show(OPEN);

    service.dispose();
    service.dispose();
    expect(camera.stop).toHaveBeenCalledTimes(1);
    expect(landmarker.close).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    expect(video.srcObject).toBeNull();
    expect(appState.hand.detected).toBe(false);
  });

  it('khi webcam đã mở nhưng video chưa có dữ liệu: không khởi động vòng lặp', async () => {
    const { service, video } = setup();
    await service.init(video);
    service.dispose();
    video.dispatchEvent(new Event('loadeddata'));
    expect(frames.size).toBe(0);
    expect(landmarker.detectForVideo).not.toHaveBeenCalled();
  });

  it('khi đang tải mô hình: đóng mô hình về muộn, không xin quyền webcam', async () => {
    const model = deferred<typeof landmarker>();
    mediapipe.createFromOptions.mockReturnValue(model.promise);
    const { service, video } = setup();
    const done = service.init(video);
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
    const { service, video } = setup();
    const done = service.init(video);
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
    const { service, appState, ui, video, pickPhoto } = setup();
    const first = service.init(video);
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    service.dispose();

    const second = new GestureService({ appState, ui, config: CONFIG, pickPhoto });
    expect(await second.init(video)).toBe(true);
    permission.reject(new Error('denied'));
    expect(await first).toBe(false);

    expect(ui.getState()).toMatchObject({ webcamVisible: true, status: '摄像头已开启，伸手试试' });
    expect(video.srcObject).toBe(camera.stream);
  });
});
