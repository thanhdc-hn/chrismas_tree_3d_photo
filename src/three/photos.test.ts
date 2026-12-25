import * as fc from 'fast-check';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../config';
import { computePhotoPositions } from '../core/photoLayout';
import type { ResolvedConfig } from '../types';
import type { SceneContext } from './context';
import { PhotoManager } from './photos';

function createContext(maxCount = CONFIG.photos.maxCount): SceneContext {
  const { pixelRatio, ...counts } = CONFIG.quality.low;
  const config: ResolvedConfig = {
    ...CONFIG,
    photos: { ...CONFIG.photos, maxCount },
    particles: { ...CONFIG.particles, ...counts },
    render: { pixelRatio },
    activeQuality: 'low',
  };
  return {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    mainGroup: new THREE.Group(),
    clock: new THREE.Clock(),
    particles: [],
    instancedMeshes: [],
    config,
    occasion: { kind: 'christmas' },
    layoutPhotos: (count) => computePhotoPositions(count, { ...config.particles, loops: config.photos.loops }),
  };
}

function fakeTexture(width = 4, height = 3) {
  const texture = new THREE.Texture({ width, height } as HTMLImageElement);
  const dispose = vi.spyOn(texture, 'dispose');
  return { texture, dispose };
}

const imageFile = (name = 'a.png') => new File([], name, { type: 'image/png' });

// Pending loads, settled by each test in any order
let pending: { url: string; succeed: (texture: THREE.Texture) => void; fail: () => void }[];

beforeEach(() => {
  pending = [];
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((url, onLoad, _progress, onError) => {
    pending.push({ url, succeed: (t) => onLoad?.(t), fail: () => onError?.(new Error('lỗi nạp')) });
    return new THREE.Texture();
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
  let id = 0;
  URL.createObjectURL = vi.fn(() => `blob:${id++}`);
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PhotoManager', () => {
  // Feature: react-migration, Property 11
  it('Property 11: Số ảnh không bao giờ vượt maxCount', async () => {
    const action = fc.oneof(
      fc.record({ kind: fc.constant('texture' as const) }),
      fc.record({ kind: fc.constant('files' as const), size: fc.nat({ max: 15 }) }),
      fc.record({ kind: fc.constant('settle' as const), pick: fc.nat(), ok: fc.boolean() }),
    );

    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 12 }), fc.array(action, { maxLength: 60 }), (max, actions) => {
        pending = [];
        const ctx = createContext(max);
        const manager = new PhotoManager(ctx);

        const offer = (add: (texture: THREE.Texture) => void) => {
          const before = manager.count();
          const { texture, dispose } = fakeTexture();
          add(texture);
          const accepted = before < max;
          expect(manager.count()).toBe(accepted ? before + 1 : before);
          expect(dispose).toHaveBeenCalledTimes(accepted ? 0 : 1);
        };

        for (const a of actions) {
          if (a.kind === 'texture') offer((t) => manager.addTexture(t));
          else if (a.kind === 'files') manager.addFiles(Array.from({ length: a.size }, () => imageFile()));
          else if (pending.length) {
            const [load] = pending.splice(a.pick % pending.length, 1);
            if (a.ok) offer(load.succeed);
            else load.fail();
          }
          expect(manager.count()).toBeLessThanOrEqual(max);
          expect(ctx.particles).toHaveLength(manager.count());
        }
      }),
      { numRuns: 200 },
    );
  });

  it('giữ tỉ lệ ảnh gốc với cạnh dài 1.2', () => {
    const ctx = createContext();
    const manager = new PhotoManager(ctx);
    manager.addTexture(fakeTexture(400, 200).texture);
    manager.addTexture(fakeTexture(200, 400).texture);

    const sizes = ctx.particles.map((p) => {
      const plane = p.mesh.children[1] as THREE.Mesh<THREE.PlaneGeometry>;
      return [plane.geometry.parameters.width, plane.geometry.parameters.height];
    });
    expect(sizes).toEqual([
      [1.2, 0.6],
      [0.6, 1.2],
    ]);
  });

  it('thu hồi object URL khi nạp xong, kể cả khi lỗi', async () => {
    const manager = new PhotoManager(createContext());
    manager.addFiles([imageFile('a.png'), new File([], 'b.txt', { type: 'text/plain' }), imageFile('c.png')]);
    expect(pending.map((p) => p.url)).toEqual(['blob:0', 'blob:1']);

    pending[0].succeed(fakeTexture().texture);
    pending[1].fail();
    await vi.waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2));
    expect(manager.count()).toBe(1);
  });

  it('pickAdjacent đi lần lượt theo vòng, không có ảnh hiện tại thì chọn ngẫu nhiên', () => {
    const ctx = createContext();
    const manager = new PhotoManager(ctx);
    expect(manager.pickAdjacent(null, 1)).toBeNull();

    for (let i = 0; i < 3; i++) manager.addTexture(fakeTexture().texture);
    const [a, b, c] = ctx.particles.map((p) => p.mesh);
    expect(manager.pickAdjacent(a, 1)).toBe(b);
    expect(manager.pickAdjacent(c, 1)).toBe(a);
    expect(manager.pickAdjacent(a, -1)).toBe(c);
    expect([a, b, c]).toContain(manager.pickAdjacent(new THREE.Object3D(), 1));
  });

  describe('loadInitialPhotos', () => {
    const stubManifest = (fetchImpl: () => Promise<unknown>) => vi.stubGlobal('fetch', vi.fn(fetchImpl));
    const settle = async (ok: boolean, expected: number) => {
      await vi.waitFor(() => expect(pending).toHaveLength(expected));
      pending.forEach((p) => (ok ? p.succeed(fakeTexture().texture) : p.fail()));
    };

    beforeEach(() => {
      // jsdom cannot draw to a canvas
      const context2d = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context2d as never);
    });

    it('nạp ảnh trong manifest', async () => {
      stubManifest(async () => ({ ok: true, json: async () => ['a.jpg', 1, 'b.jpg'] }));
      const manager = new PhotoManager(createContext());
      const done = manager.loadInitialPhotos();
      await settle(true, 2);
      await done;

      expect(fetch).toHaveBeenCalledWith('/images/manifest.json', { cache: 'no-cache' });
      expect(pending.map((p) => p.url)).toEqual(['/images/a.jpg', '/images/b.jpg']);
      expect(manager.count()).toBe(2);
    });

    it.each([
      ['404', async () => ({ ok: false })],
      ['JSON hỏng', async () => ({ ok: true, json: async () => JSON.parse('<!DOCTYPE html>') })],
      ['không phải mảng', async () => ({ ok: true, json: async () => ({ a: 1 }) })],
      ['lỗi mạng', async () => Promise.reject(new TypeError('offline'))],
    ])('manifest %s thì im lặng dùng ảnh mẫu', async (_name, fetchImpl) => {
      stubManifest(fetchImpl);
      const manager = new PhotoManager(createContext());
      const done = manager.loadInitialPhotos();
      await settle(true, 3);
      await done;

      expect(pending.map((p) => p.url)).toEqual(CONFIG.preload.fallbackImages);
      expect(manager.count()).toBe(3);
      expect(console.warn).not.toHaveBeenCalled();
    });

    it('mọi ảnh đều hỏng thì dùng ảnh giữ chỗ', async () => {
      stubManifest(async () => ({ ok: false }));
      const manager = new PhotoManager(createContext());
      const done = manager.loadInitialPhotos();
      await settle(false, 3);
      await done;
      expect(manager.count()).toBe(CONFIG.photos.placeholderCount);
    });

    it('dispose khi đang chờ manifest thì không nạp gì thêm', async () => {
      stubManifest(async () => ({ ok: false }));
      const manager = new PhotoManager(createContext());
      const done = manager.loadInitialPhotos();
      manager.dispose();
      await done;
      expect(pending).toHaveLength(0);
      expect(manager.count()).toBe(0);
    });
  });

  describe('ảnh người dùng thay ảnh mẫu', () => {
    const setup = (max?: number) => {
      const ctx = createContext(max);
      const replaced = vi.fn();
      const manager = new PhotoManager(ctx, replaced);
      const samples = Array.from({ length: 3 }, () => fakeTexture());
      samples.forEach(({ texture }) => manager.addTexture(texture, 'sample'));
      return { ctx, replaced, manager, samples };
    };

    it('bỏ ảnh mẫu khi ảnh đầu tiên nạp xong, giải phóng và gỡ khỏi cây', () => {
      const { ctx, replaced, manager, samples } = setup();
      manager.addFiles([imageFile('a.png'), imageFile('b.png')]);
      expect(manager.count()).toBe(3);

      pending[0].succeed(fakeTexture().texture);
      expect(manager.count()).toBe(1);
      samples.forEach(({ dispose }) => expect(dispose).toHaveBeenCalledTimes(1));
      expect(ctx.particles).toHaveLength(1);
      expect(ctx.mainGroup.children[0].children).toHaveLength(1);

      pending[1].succeed(fakeTexture().texture);
      expect(manager.count()).toBe(2);
      expect(replaced).toHaveBeenCalledTimes(1);
    });

    it('ảnh tải lên bị hỏng thì giữ ảnh mẫu', () => {
      const { manager } = setup();
      manager.addFiles([imageFile()]);
      pending[0].fail();
      expect(manager.count()).toBe(3);
    });

    it('ảnh mẫu về muộn sau ảnh người dùng thì bị bỏ', () => {
      const { manager } = setup();
      manager.addTexture(fakeTexture().texture, 'upload');
      const late = fakeTexture();
      expect(manager.addTexture(late.texture, 'sample')).toBe(false);
      expect(late.dispose).toHaveBeenCalledTimes(1);
      expect(manager.count()).toBe(1);
    });

    it('ảnh mẫu không chiếm chỗ của ảnh người dùng', () => {
      const { manager } = setup(3);
      manager.addFiles([imageFile(), imageFile(), imageFile()]);
      pending.forEach(({ succeed }) => succeed(fakeTexture().texture));
      expect(manager.count()).toBe(3);
    });

    it('ảnh khai báo trong manifest thì giữ lại', () => {
      const manager = new PhotoManager(createContext());
      manager.addTexture(fakeTexture().texture, 'project');
      manager.addTexture(fakeTexture().texture, 'upload');
      expect(manager.count()).toBe(2);
    });
  });

  it('dispose giải phóng texture và loại texture đến muộn', () => {
    const ctx = createContext();
    const manager = new PhotoManager(ctx);
    const existing = fakeTexture();
    manager.addTexture(existing.texture);
    manager.addFiles([imageFile()]);

    manager.dispose();
    expect(existing.dispose).toHaveBeenCalledTimes(1);
    expect(ctx.mainGroup.children).toHaveLength(0);

    const late = fakeTexture();
    pending[0].succeed(late.texture);
    expect(late.dispose).toHaveBeenCalledTimes(1);
    expect(manager.count()).toBe(1);
  });
});
