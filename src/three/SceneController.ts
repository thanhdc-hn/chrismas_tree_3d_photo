import * as THREE from 'three';
import { DEMO_SEQUENCE, INITIAL_DEMO_STATE, advanceDemo, type DemoState } from '../core/demoSequence';
import { resolveTier, type DeviceEnv } from '../core/quality';
import { decay } from '../core/spin';
import { wheelZoom } from '../core/zoom';
import { clampDelta } from '../core/time';
import type { AppState, Config, ResolvedConfig } from '../types';
import { saveImage } from './capture';
import type { SceneContext } from './context';
import { updateParticles } from './particle';
import { PhotoManager } from './photos';
import { createStage, resizeStage, type Stage } from './scene';
import { createSnow, type Snow } from './snow';
import { createDust, createTree, updateStar, type Star } from './tree';

// Spreads each webcam frame's turn over several render frames
const TURN_EASING = 15;

export interface SceneDeps {
  appState: AppState;
  config: Config;
  demo: { active: boolean };
  /** The ?quality= URL value; invalid values fall back to detection. */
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
  /** Camera distance being eased towards. */
  private zoomTarget: number | null = null;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly container: HTMLElement, { appState, config, demo, forcedQuality }: SceneDeps) {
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
    this.photos = new PhotoManager(this.ctx, () => {
      if (appState.mode === 'FOCUS') appState.focusTarget = this.pickRandomPhoto();
    });

    if (demo.active) this.enterDemoStep(INITIAL_DEMO_STATE);

    window.addEventListener('resize', this.onResize);
    container.addEventListener('wheel', this.onWheel, { capture: true, passive: false });

    // Start rendering before anything that needs the network
    this.animate();
    void this.photos.loadInitialPhotos();
  }

  pickRandomPhoto(): THREE.Object3D | null {
    return this.photos.pickRandom();
  }

  pickAdjacentPhoto(step: -1 | 1): THREE.Object3D | null {
    return this.photos.pickAdjacent(this.appState.focusTarget, step);
  }

  /** Where the camera is heading while it eases. */
  get cameraDistance(): number {
    return this.zoomTarget ?? this.stage.controls.getDistance();
  }

  zoomTo(distance: number): void {
    this.zoomTarget = distance;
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
    this.container.removeEventListener('wheel', this.onWheel, { capture: true });

    const { scene, renderer, composer, bloomPass, controls, environment } = this.stage;
    controls.dispose();
    this.photos.dispose();
    disposeObjectTree(scene);
    environment.dispose();
    bloomPass.dispose();
    composer.dispose();
    renderer.dispose();
    // Browsers cap live WebGL contexts, so release it now
    renderer.forceContextLoss();
    renderer.domElement.remove();

    // appState outlives this controller
    this.appState.focusTarget = null;
    this.appState.userControllingCamera = false;
  }

  private readonly onResize = (): void => resizeStage(this.stage);

  // Replaces OrbitControls' wheel zoom, which has no easing and jumps to the limits when devicePixelRatio < 1
  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (this.appState.userControllingCamera) return;
    this.zoomTo(wheelZoom(this.cameraDistance, e.deltaY, this.ctx.config.camera));
  };

  private readonly animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const { appState, ctx, stage } = this;
    const dt = clampDelta(ctx.clock.getDelta());

    this.updateDemo(dt);
    this.updateRotation(dt);

    // FOCUS needs this frame's matrixWorld, which render() would update too late
    ctx.mainGroup.updateMatrixWorld(true);

    updateParticles(ctx, dt, appState.mode, appState.focusTarget);
    this.snow.update(dt);
    updateStar(this.star, ctx);

    this.updateZoom(dt);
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

  private updateZoom(dt: number): void {
    // Dragging or pinching takes over
    if (this.appState.userControllingCamera) this.zoomTarget = null;
    if (this.zoomTarget === null) return;

    const { camera, controls } = this.stage;
    const distance = controls.getDistance();
    const remaining = decay(distance - this.zoomTarget, this.ctx.config.camera.zoomEasing, dt);
    const next = this.zoomTarget + remaining;
    camera.position.sub(controls.target).multiplyScalar(next / distance).add(controls.target);
    if (Math.abs(remaining) < 0.001) this.zoomTarget = null;
  }

  private updateRotation(dt: number): void {
    const { appState } = this;
    const { mode, hand, rotation, userControllingCamera } = appState;

    if (mode === 'SCATTER' && hand.detected) {
      rotation.x += (hand.y * Math.PI * 0.25 - rotation.x) * 3.0 * dt;
    } else if (!userControllingCamera) {
      rotation.y += (mode === 'TREE' ? 0.3 : 0.1) * dt;
      if (mode === 'TREE') rotation.x -= rotation.x * 2.0 * dt;
    }

    if (userControllingCamera) {
      appState.spinVelocity = 0;
      appState.pendingTurn = 0;
    } else {
      const { damping } = this.ctx.config.gestures.spin;
      const spinVelocity = decay(appState.spinVelocity, damping, dt);
      const pendingTurn = decay(appState.pendingTurn, TURN_EASING, dt);
      // The first term is the integral of the decaying velocity over dt
      rotation.y += (appState.spinVelocity - spinVelocity) / damping + (appState.pendingTurn - pendingTurn);
      appState.spinVelocity = spinVelocity;
      appState.pendingTurn = pendingTurn;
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
