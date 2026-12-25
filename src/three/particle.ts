import * as THREE from 'three';
import type { Mode, ParticleType, ResolvedConfig } from '../types';
import type { SceneContext } from './context';
import { damp } from './utils';

// Scratch objects, reused to avoid per-frame allocations
const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();

// World position a focused photo flies to
const FOCUS_WORLD_POS = new THREE.Vector3(0, 2, 35);

export interface InstanceSlot {
  mesh: THREE.InstancedMesh;
  index: number;
}

export class Particle {
  /** Place in the gathered shape: the tree, or a number or cake on other occasions. */
  readonly posTree = new THREE.Vector3();
  readonly posScatter = new THREE.Vector3();
  private readonly baseScale: number;
  private readonly spinSpeed: THREE.Vector3;

  /** `mesh` is a real scene object for photos, a detached transform holder for the rest. */
  constructor(
    readonly mesh: THREE.Object3D,
    readonly type: ParticleType,
    config: ResolvedConfig,
    private readonly instanced: InstanceSlot | null = null,
  ) {
    this.baseScale = mesh.scale.x;

    const speed = type === 'PHOTO' ? 0.3 : 2.0;
    this.spinSpeed = new THREE.Vector3(
      (Math.random() - 0.5) * speed,
      (Math.random() - 0.5) * speed,
      (Math.random() - 0.5) * speed,
    );

    if (type === 'DUST') this.randomizeScatterPosition(12, 20);
    else this.randomizeScatterPosition(8, 12);

    // PhotoManager lays out photos
    if (type !== 'PHOTO') this.randomizeTreePosition(config.particles);
  }

  private randomizeTreePosition({ treeHeight, treeRadius }: ResolvedConfig['particles']): void {
    const t = Math.pow(Math.random(), 0.8);
    const y = t * treeHeight - treeHeight / 2;

    const rMax = Math.max(treeRadius * (1.0 - t), 0.5);
    const angle = t * 50 * Math.PI + Math.random() * Math.PI;
    const r = rMax * (0.8 + Math.random() * 0.4);

    this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  private randomizeScatterPosition(minRadius: number, spread: number): void {
    const r = minRadius + Math.random() * spread;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    this.posScatter.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
    );
  }

  update(ctx: SceneContext, dt: number, mode: Mode, focusTarget: THREE.Object3D | null): void {
    const { mesh } = this;
    const isFocused = mode === 'FOCUS' && mesh === focusTarget;

    let target: THREE.Vector3;
    if (isFocused) {
      // To mainGroup space, so the photo stays put while the tree spins
      _invMatrix.copy(ctx.mainGroup.matrixWorld).invert();
      target = _tmpTarget.copy(FOCUS_WORLD_POS).applyMatrix4(_invMatrix);
    } else {
      target = mode === 'TREE' ? this.posTree : this.posScatter;
    }
    mesh.position.lerp(target, damp(isFocused ? 5.0 : 2.0, dt));

    if (mode === 'SCATTER') {
      mesh.rotation.x += this.spinSpeed.x * dt;
      mesh.rotation.y += this.spinSpeed.y * dt;
      mesh.rotation.z += this.spinSpeed.z * dt;
    } else if (mode === 'TREE') {
      if (this.type === 'PHOTO' && ctx.occasion.kind === 'christmas') {
        mesh.lookAt(0, mesh.position.y, 0);
        mesh.rotateY(Math.PI);
      } else {
        const k = damp(1.0, dt);
        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, 0, k);
        mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, 0, k);
        // Photos around a number or cake face the viewer
        if (this.type === 'PHOTO') mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, 0, k);
        else mesh.rotation.y += 0.5 * dt;
      }
    }

    if (isFocused) mesh.lookAt(ctx.camera.position);

    const scale = this.targetScale(ctx, mode, isFocused);
    mesh.scale.lerp(_tmpScale.setScalar(scale), damp(4, dt));

    if (this.instanced) {
      mesh.updateMatrix();
      this.instanced.mesh.setMatrixAt(this.instanced.index, mesh.matrix);
    }
  }

  private targetScale({ clock, occasion }: SceneContext, mode: Mode, isFocused: boolean): number {
    const christmas = occasion.kind === 'christmas';
    if (this.type === 'DUST') {
      if (mode === 'TREE') return 0;
      return this.baseScale * (0.8 + 0.4 * Math.sin(clock.elapsedTime * 4 + this.mesh.id));
    }
    if (mode === 'SCATTER' && this.type === 'PHOTO') return this.baseScale * 2.5;
    // Numbers and cakes are much bigger than the tree's branches, so photos need to be too
    if (mode === 'TREE' && this.type === 'PHOTO' && !christmas) return this.baseScale * 1.8;
    // Embers, so the fireworks stand out
    if (mode !== 'TREE' && !christmas && this.type !== 'PHOTO') return this.baseScale * 0.22;
    if (mode === 'FOCUS') return isFocused ? 4.5 : this.baseScale * 0.8;
    return this.baseScale;
  }
}

export function updateParticles(
  ctx: SceneContext,
  dt: number,
  mode: Mode,
  focusTarget: THREE.Object3D | null,
): void {
  for (const particle of ctx.particles) particle.update(ctx, dt, mode, focusTarget);
  for (const mesh of ctx.instancedMeshes) mesh.instanceMatrix.needsUpdate = true;
}
