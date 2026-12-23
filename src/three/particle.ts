/** Hành vi của một hạt: nội suy giữa vị trí trên cây, vị trí tản ra và vị trí được lấy nét. */
import * as THREE from 'three';
import type { Mode, ParticleType, ResolvedConfig } from '../types';
import type { SceneContext } from './context';
import { damp } from './utils';

// Đối tượng tạm dùng lại để vòng lặp nóng không cấp phát bộ nhớ. Không giữ giá trị giữa các lần gọi.
const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();

/** Nơi ảnh được chọn bay tới trong Mode FOCUS (tọa độ thế giới). */
const FOCUS_WORLD_POS = new THREE.Vector3(0, 2, 35);

export interface InstanceSlot {
  mesh: THREE.InstancedMesh;
  index: number;
}

export class Particle {
  readonly posTree = new THREE.Vector3();
  readonly posScatter = new THREE.Vector3();
  private readonly baseScale: number;
  private readonly spinSpeed: THREE.Vector3;

  /**
   * @param mesh Với ảnh là Group thật trong scene. Với đồ trang trí và bụi vàng là Object3D rời,
   *   không nằm trong scene, chỉ giữ phép biến đổi để ghi vào `instanced` mỗi khung hình.
   */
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

    // Vị trí trên cây của ảnh do PhotoManager xếp.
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

  /** Lấy một điểm ngẫu nhiên trong vỏ cầu. */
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
      // Đổi về tọa độ cục bộ của mainGroup để cây xoay thế nào ảnh vẫn đứng yên trước camera.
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
      if (this.type === 'PHOTO') {
        mesh.lookAt(0, mesh.position.y, 0);
        mesh.rotateY(Math.PI);
      } else {
        const k = damp(1.0, dt);
        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, 0, k);
        mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, 0, k);
        mesh.rotation.y += 0.5 * dt;
      }
    }

    if (isFocused) mesh.lookAt(ctx.camera.position);

    const scale = this.targetScale(mode, isFocused, ctx.clock.elapsedTime);
    mesh.scale.lerp(_tmpScale.setScalar(scale), damp(4, dt));

    if (this.instanced) {
      mesh.updateMatrix();
      this.instanced.mesh.setMatrixAt(this.instanced.index, mesh.matrix);
    }
  }

  private targetScale(mode: Mode, isFocused: boolean, time: number): number {
    if (this.type === 'DUST') {
      // Bụi vàng chỉ hiện khi tản ra, thu về 0 khi tụ thành cây.
      if (mode === 'TREE') return 0;
      return this.baseScale * (0.8 + 0.4 * Math.sin(time * 4 + this.mesh.id));
    }
    if (mode === 'SCATTER' && this.type === 'PHOTO') return this.baseScale * 2.5;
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
