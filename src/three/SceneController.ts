/** Sở hữu toàn bộ phần Three.js: dựng scene, chạy vòng lặp render ngoài React và dọn dẹp. */
import * as THREE from 'three';
import { DEMO_SEQUENCE, INITIAL_DEMO_STATE, advanceDemo, type DemoState } from '../core/demoSequence';
import { resolveTier, type DeviceEnv } from '../core/quality';
import { clampDelta } from '../core/time';
import type { AppState, Config, ResolvedConfig } from '../types';
import { saveImage } from './capture';
import type { SceneContext } from './context';
import { updateParticles } from './particle';
import { PhotoManager } from './photos';
import { createStage, resizeStage, type Stage } from './scene';
import { createSnow, type Snow } from './snow';
import { createDust, createTree, updateStar, type Star } from './tree';

export interface SceneDeps {
  appState: AppState;
  config: Config;
  demo: { active: boolean };
  /** Giá trị `?quality=` trên URL; không hợp lệ thì tự phát hiện theo thiết bị. */
  forcedQuality: string | null;
}

export class SceneController {
  readonly photos: PhotoManager;

  private readonly appState: AppState;
  private readonly stage: Stage;
  private readonly ctx: SceneContext;
  private readonly star: Star;
  private readonly snow: Snow;
  private demo: DemoState | null = null;
  private rafId = 0;
  private disposed = false;

  constructor(container: HTMLElement, { appState, config, demo, forcedQuality }: SceneDeps) {
    this.appState = appState;
    const resolved = resolveConfig(config, forcedQuality);

    this.stage = createStage(container, resolved, appState);
    const { scene, camera, mainGroup } = this.stage;
    this.ctx = {
      scene,
      camera,
      mainGroup,
      clock: new THREE.Clock(),
      particles: [],
      instancedMeshes: [],
      config: resolved,
    };

    this.star = createTree(this.ctx);
    createDust(this.ctx);
    this.snow = createSnow(this.ctx);
    this.photos = new PhotoManager(this.ctx);

    if (demo.active) this.enterDemoStep(INITIAL_DEMO_STATE);

    window.addEventListener('resize', this.onResize);

    // Cho hình chuyển động trước, mọi thứ cần mạng đều nạp ở nền.
    this.animate();
    void this.photos.loadInitialPhotos();
  }

  pickRandomPhoto(): THREE.Object3D | null {
    return this.photos.pickRandom();
  }

  async saveImage(): Promise<boolean> {
    if (this.disposed) return false;
    return saveImage(this.stage.composer, this.stage.renderer);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);

    const { scene, renderer, composer, bloomPass, controls, environment } = this.stage;
    controls.dispose();
    this.photos.dispose();
    disposeObjectTree(scene);
    environment.dispose();
    bloomPass.dispose();
    composer.dispose();
    renderer.dispose();
    // Trình duyệt giới hạn số WebGL context, nên trả lại ngay thay vì chờ bộ gom rác.
    renderer.forceContextLoss();
    renderer.domElement.remove();

    // appState sống lâu hơn controller, không được giữ tham chiếu tới scene đã hủy.
    this.appState.focusTarget = null;
    this.appState.userControllingCamera = false;
  }

  private readonly onResize = (): void => resizeStage(this.stage);

  private readonly animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const { appState, ctx, stage } = this;
    const dt = clampDelta(ctx.clock.getDelta());

    this.updateDemo(dt);
    this.updateRotation(dt);

    // Phải làm trước updateParticles: FOCUS đổi tọa độ thế giới về tọa độ của mainGroup, mà
    // matrixWorld bình thường chỉ được cập nhật khi render, tức là trễ một khung hình.
    ctx.mainGroup.updateMatrixWorld(true);

    updateParticles(ctx, dt, appState.mode, appState.focusTarget);
    this.snow.update(dt);
    updateStar(this.star, ctx);

    stage.controls.update();
    stage.composer.render();
  };

  private updateDemo(dt: number): void {
    if (!this.demo) return;
    const { state, changed } = advanceDemo(this.demo, dt);
    if (changed) this.enterDemoStep(state);
    else this.demo = state;
  }

  private enterDemoStep(state: DemoState): void {
    this.demo = state;
    const { mode } = DEMO_SEQUENCE[state.step];
    this.appState.mode = mode;
    this.appState.focusTarget = mode === 'FOCUS' ? this.pickRandomPhoto() : null;
  }

  /** Khi tản ra và thấy bàn tay thì xoay theo tay, còn lại tự xoay chậm. */
  private updateRotation(dt: number): void {
    const { mode, hand, rotation, userControllingCamera } = this.appState;

    if (mode === 'SCATTER' && hand.detected) {
      rotation.y += (hand.x * Math.PI * 0.9 - rotation.y) * 3.0 * dt;
      rotation.x += (hand.y * Math.PI * 0.25 - rotation.x) * 3.0 * dt;
    } else if (!userControllingCamera) {
      rotation.y += (mode === 'TREE' ? 0.3 : 0.1) * dt;
      if (mode === 'TREE') rotation.x -= rotation.x * 2.0 * dt;
    }

    this.ctx.mainGroup.rotation.y = rotation.y;
    this.ctx.mainGroup.rotation.x = rotation.x;
  }
}

function resolveConfig(config: Config, forcedQuality: string | null): ResolvedConfig {
  const tier = resolveTier(forcedQuality, readDeviceEnv());
  const { pixelRatio, ...counts } = config.quality[tier];
  console.info(
    `[tree] Mức chất lượng: ${tier} (đồ trang trí ${counts.count} / bụi vàng ${counts.dustCount} / tuyết ${counts.snowCount})` +
      ' · có thể ép bằng ?quality=high|medium|low',
  );
  return {
    ...config,
    particles: { ...config.particles, ...counts },
    render: { pixelRatio },
    activeQuality: tier,
  };
}

function readDeviceEnv(): DeviceEnv {
  return {
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    cores: navigator.hardwareConcurrency || 4,
    minViewport: Math.min(window.innerWidth, window.innerHeight),
  };
}

/** Giải phóng tài nguyên GPU của mọi đối tượng trong cây. Gọi dispose nhiều lần là an toàn. */
function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;

    object.geometry.dispose();
    const materials: THREE.Material[] = [object.material].flat();
    for (const material of materials) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  });
}
