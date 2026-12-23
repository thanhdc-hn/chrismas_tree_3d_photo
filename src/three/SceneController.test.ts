import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import { createAppState } from '../state/appState';
import { SceneController } from './SceneController';

const gl = vi.hoisted(() => ({ renderers: [] as any[], environments: [] as any[] }));

// jsdom has no WebGL, so only the GPU-facing classes are replaced
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class WebGLRenderer {
    domElement = document.createElement('canvas');
    dispose = vi.fn();
    forceContextLoss = vi.fn();
    setPixelRatio = vi.fn();
    getPixelRatio = () => 1;
    setSize = vi.fn();
    getSize = (v: THREE.Vector2) => v.set(800, 600);
    constructor() {
      gl.renderers.push(this);
    }
  }
  class PMREMGenerator {
    dispose = vi.fn();
    fromScene() {
      const target = new actual.WebGLRenderTarget(1, 1);
      gl.environments.push(vi.spyOn(target, 'dispose'));
      return target;
    }
  }
  return { ...actual, WebGLRenderer, PMREMGenerator };
});

let frames: Map<number, FrameRequestCallback>;
let now: number;
let container: HTMLElement;

function frame(ms = 16) {
  now += ms;
  const callbacks = [...frames.values()];
  frames.clear();
  callbacks.forEach((cb) => cb(now));
}

function create({ demo = false, forcedQuality = 'low' as string | null, appState = createAppState() } = {}) {
  const controller = new SceneController(container, {
    appState,
    config: CONFIG,
    demo: { active: demo },
    forcedQuality,
  });
  return { controller, appState };
}

beforeEach(() => {
  gl.renderers.length = 0;
  gl.environments.length = 0;
  frames = new Map();
  now = 1000;
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(++id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle));
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(EffectComposer.prototype, 'render').mockImplementation(() => {});
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());
  const context2d = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context2d as never);
  container = document.createElement('div');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SceneController', () => {
  it('gắn canvas và chạy vòng lặp ngay khi tạo', () => {
    const { controller } = create();
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    expect(EffectComposer.prototype.render).toHaveBeenCalledTimes(1);
    frame();
    frame();
    expect(EffectComposer.prototype.render).toHaveBeenCalledTimes(3);
    expect(frames.size).toBe(1);
    controller.dispose();
  });

  it('dispose giải phóng mọi thứ và đặt lại appState', () => {
    const bloom = vi.spyOn(UnrealBloomPass.prototype, 'dispose');
    const composer = vi.spyOn(EffectComposer.prototype, 'dispose');
    const instanced = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { controller, appState } = create();
    const onResize = added.mock.calls.find(([type]) => type === 'resize')?.[1];
    appState.focusTarget = new THREE.Object3D();
    appState.userControllingCamera = true;

    controller.dispose();
    controller.dispose();

    const [renderer] = gl.renderers;
    expect(frames.size).toBe(0);
    expect(removed).toHaveBeenCalledWith('resize', onResize);
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(bloom).toHaveBeenCalledTimes(1);
    expect(composer).toHaveBeenCalledTimes(1);
    expect(gl.environments[0]).toHaveBeenCalledTimes(1);
    expect(instanced).toHaveBeenCalled();
    expect(container.querySelector('canvas')).toBeNull();
    expect(appState).toMatchObject({ focusTarget: null, userControllingCamera: false });
  });

  it('khung hình đã xếp hàng không chạy sau dispose', async () => {
    const { controller } = create();
    const [queued] = frames.values();
    controller.dispose();
    queued(now);
    expect(EffectComposer.prototype.render).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    expect(await controller.saveImage()).toBe(false);
  });

  it('cập nhật kích thước khi cửa sổ thay đổi', () => {
    const { controller } = create();
    const resizeComposer = vi.spyOn(EffectComposer.prototype, 'setSize');
    vi.stubGlobal('innerWidth', 500);
    vi.stubGlobal('innerHeight', 700);
    window.dispatchEvent(new Event('resize'));
    expect(gl.renderers[0].setSize).toHaveBeenLastCalledWith(500, 700);
    expect(resizeComposer).toHaveBeenLastCalledWith(500, 700);
    controller.dispose();
  });

  it('demo tự luân phiên Mode và chọn ảnh khi vào FOCUS', () => {
    const { controller, appState } = create({ demo: true });
    controller.photos.addTexture(new THREE.Texture());
    const photo = controller.pickRandomPhoto();
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame(100);
    };

    expect(appState.mode).toBe('TREE');
    run(6.5);
    expect(appState).toMatchObject({ mode: 'SCATTER', focusTarget: null });
    run(5);
    expect(appState.mode).toBe('FOCUS');
    expect(appState.focusTarget).toBe(photo);
    run(4);
    expect(appState).toMatchObject({ mode: 'TREE', focusTarget: null });
    controller.dispose();
  });

  it('khung hình quá dài chỉ tính là 0,1 giây', () => {
    const { controller, appState } = create();
    const before = appState.rotation.y;
    frame(60_000);
    expect(appState.rotation.y - before).toBeCloseTo(0.3 * 0.1);
    controller.dispose();
  });

  it('không sửa CONFIG dùng chung', () => {
    const before = structuredClone(CONFIG);
    create({ forcedQuality: 'low' }).controller.dispose();
    create({ forcedQuality: 'high' }).controller.dispose();
    expect(CONFIG).toEqual(before);
  });
});
