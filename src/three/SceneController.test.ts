import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import { CHRISTMAS, type Occasion } from '../core/occasion';
import { createAppState } from '../state/appState';
import type { SceneContext } from './context';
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

function create({
  demo = false,
  forcedQuality = 'low' as string | null,
  appState = createAppState(),
  occasion = CHRISTMAS,
  onCandles = vi.fn(),
} = {}) {
  const controller = new SceneController(container, {
    appState,
    config: CONFIG,
    demo: { active: demo },
    forcedQuality,
    occasion,
    onCandles,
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

  describe('xoay bằng tay', () => {
    const run = (count: number) => {
      for (let i = 0; i < count; i++) frame();
    };

    it('đà xoay tắt dần rồi trở về tự xoay', () => {
      const { controller, appState } = create();
      const start = appState.rotation.y;
      appState.spinVelocity = -3;
      run(500);
      const { damping } = CONFIG.gestures.spin;
      expect(appState.rotation.y - start).toBeCloseTo(-3 / damping + 0.3 * 8, 3);
      const before = appState.rotation.y;
      frame();
      expect(appState.rotation.y - before).toBeCloseTo(0.3 * 0.016, 4);
      controller.dispose();
    });

    it('kéo chuột thì dừng đà xoay', () => {
      const { controller, appState } = create();
      appState.spinVelocity = 3;
      appState.pendingTurn = 1;
      appState.userControllingCamera = true;
      const { y } = appState.rotation;
      frame();
      expect(appState).toMatchObject({ spinVelocity: 0, pendingTurn: 0 });
      expect(appState.rotation.y).toBe(y);
      controller.dispose();
    });

    it('SCATTER có tay: xoay ngang đúng quãng tay đi, nghiêng theo vị trí tay', () => {
      const { controller, appState } = create();
      appState.mode = 'SCATTER';
      appState.hand = { detected: true, y: 0.5 };
      appState.pendingTurn = 1.2;
      const { y } = appState.rotation;
      run(500);
      expect(appState.rotation.y - y).toBeCloseTo(1.2, 5);
      expect(appState.rotation.x).toBeCloseTo((0.5 * Math.PI) / 4, 3);
      controller.dispose();
    });
  });

  it.each([0.5, 1, 2])('cuộn chuột thu phóng từ từ, như nhau khi devicePixelRatio là %s', (ratio) => {
    vi.stubGlobal('devicePixelRatio', ratio);
    const { controller } = create();
    const { controls } = (controller as any).stage;
    const start = controls.getDistance();
    const wheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
    container.querySelector('canvas')!.dispatchEvent(wheel);

    expect(wheel.defaultPrevented).toBe(true);
    expect(controls.getDistance()).toBeCloseTo(start, 6);
    frame();
    expect(controls.getDistance()).toBeGreaterThan(start);
    expect(controls.getDistance()).toBeLessThan(start * 1.01);
    for (let i = 0; i < 200; i++) frame();
    expect(controls.getDistance()).toBeCloseTo(start * 1.02, 2);
    controller.dispose();
  });

  it('zoomTo trượt tới đích, cuộn chuột tiếp từ đó', () => {
    const { controller } = create();
    controller.zoomTo(30);
    for (let i = 0; i < 200; i++) frame();
    expect(controller.cameraDistance).toBeCloseTo(30, 2);
    container.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
    expect(controller.cameraDistance).toBeCloseTo(30.6, 2);
    controller.dispose();
  });

  it('đang xem ảnh mẫu mà tải ảnh lên thì chuyển sang ảnh mới', () => {
    const { controller, appState } = create();
    controller.photos.addTexture(new THREE.Texture(), 'sample');
    appState.mode = 'FOCUS';
    appState.focusTarget = controller.pickRandomPhoto();
    const sample = appState.focusTarget;
    controller.photos.addTexture(new THREE.Texture(), 'upload');
    expect(appState.focusTarget).not.toBe(sample);
    expect(appState.focusTarget).toBe(controller.pickRandomPhoto());
    controller.dispose();
  });

  describe('các dịp khác Giáng sinh', () => {
    const NEW_YEAR: Occasion = { kind: 'newYear', year: 2027 };
    const BIRTHDAY: Occasion = { kind: 'birthday', age: 25 };
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) frame(1000 / 60);
    };
    const ctxOf = (controller: SceneController) => (controller as any).ctx as SceneContext;
    // What falls is the first Points object, the fireworks the second
    const fireworks = (controller: SceneController) =>
      ctxOf(controller).scene.children.filter((o): o is THREE.Points => o instanceof THREE.Points)[1];

    const flames = (controller: SceneController) =>
      ctxOf(controller).mainGroup.children.filter((o): o is THREE.Sprite => o instanceof THREE.Sprite);
    const burning = (controller: SceneController) => flames(controller).map(({ visible }) => visible);

    it('sinh nhật: vẫy tay tắt nến lần lượt theo hướng tay rồi bắn pháo hoa', () => {
      const onCandles = vi.fn();
      const { controller } = create({ occasion: BIRTHDAY, onCandles });
      run(3);
      expect(burning(controller)).toEqual([true, true]);
      expect(fireworks(controller).visible).toBe(false);

      expect(controller.blowCandles(-1)).toBe(true);
      expect(onCandles).toHaveBeenLastCalledWith(false);
      run(0.45);
      expect(burning(controller)).toEqual([true, false]);
      run(1);
      expect(burning(controller)).toEqual([false, false]);
      expect(fireworks(controller).visible).toBe(true);
      // The next wave spins the cake
      expect(controller.blowCandles(1)).toBe(false);
      controller.dispose();
    });

    it('sinh nhật: chỉ thổi được khi bánh đã xếp, gom bánh lại thì nến cháy lại', () => {
      const onCandles = vi.fn();
      const { controller, appState } = create({ occasion: BIRTHDAY, onCandles });
      run(3);
      controller.blowCandles(1);
      run(2);
      appState.mode = 'SCATTER';
      run(2);
      expect(controller.blowCandles(1)).toBe(false);
      appState.mode = 'TREE';
      run(3);
      expect(onCandles).toHaveBeenLastCalledWith(true);
      expect(burning(controller)).toEqual([true, true]);
      controller.dispose();
    });

    it('dịp khác không có nến để thổi', () => {
      const { controller } = create({ occasion: NEW_YEAR });
      expect(controller.blowCandles(1)).toBe(false);
      expect(flames(controller)).toHaveLength(0);
      controller.dispose();
    });

    it('dispose giải phóng ngọn lửa', () => {
      const { controller } = create({ occasion: BIRTHDAY });
      const disposed = flames(controller).map(({ material }) => vi.spyOn(material, 'dispose'));
      controller.dispose();
      disposed.forEach((dispose) => expect(dispose).toHaveBeenCalled());
    });

    it('Giáng sinh không có pháo hoa, celebrate không làm gì', () => {
      const { controller } = create();
      expect(fireworks(controller)).toBeUndefined();
      controller.celebrate();
      expect(() => frame()).not.toThrow();
      controller.dispose();
    });

    it('chữ số lắc nhẹ quanh mặt trước, kể cả sau khi vẫy tay xoay', () => {
      const { controller, appState } = create({ occasion: NEW_YEAR });
      appState.spinVelocity = 6;
      run(15);
      for (let i = 0; i < 600; i++) {
        frame();
        expect(Math.cos(appState.rotation.y)).toBeGreaterThan(0.9);
      }
      controller.dispose();
    });

    it.each(['SCATTER', 'FOCUS'] as const)('%s: có pháo hoa, hạt thu nhỏ; trở lại TREE thì hết', (mode) => {
      const { controller, appState } = create({ occasion: NEW_YEAR });
      const ornamentSize = () => ctxOf(controller).particles.find((p) => p.type === 'GOLD_BOX')!.mesh.scale.x;
      run(1);
      expect(fireworks(controller).visible).toBe(false);
      const gathered = ornamentSize();
      appState.mode = mode;
      run(2);
      expect(fireworks(controller).visible).toBe(true);
      expect(ornamentSize()).toBeLessThan(gathered * 0.3);
      appState.mode = 'TREE';
      run(4);
      expect(fireworks(controller).visible).toBe(false);
      expect(ornamentSize()).toBeCloseTo(gathered, 2);
      controller.dispose();
    });

    it('celebrate bắn pháo hoa 30 giây mà không đổi Mode', () => {
      const { controller, appState } = create({ occasion: NEW_YEAR });
      controller.celebrate();
      run(28);
      expect(fireworks(controller).visible).toBe(true);
      expect(appState.mode).toBe('TREE');
      run(6);
      expect(fireworks(controller).visible).toBe(false);
      controller.dispose();
    });

    it('xoay màn hình thì xếp lại chữ số cho vừa', () => {
      const widest = (controller: SceneController) =>
        Math.max(...ctxOf(controller).particles.filter((p) => p.type !== 'DUST').map((p) => Math.abs(p.posTree.x)));
      const { controller } = create({ occasion: NEW_YEAR });
      const landscape = widest(controller);
      vi.stubGlobal('innerWidth', 390);
      vi.stubGlobal('innerHeight', 844);
      window.dispatchEvent(new Event('resize'));
      expect(widest(controller)).toBeLessThan(landscape / 2);
      controller.dispose();
    });
  });

  it('không sửa CONFIG dùng chung', () => {
    const before = structuredClone(CONFIG);
    create({ forcedQuality: 'low' }).controller.dispose();
    create({ forcedQuality: 'high' }).controller.dispose();
    expect(CONFIG).toEqual(before);
  });
});
