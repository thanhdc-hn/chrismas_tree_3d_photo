/**
 * Thân cây: đồ trang trí, ngôi sao trên đỉnh và bụi vàng.
 *
 * Đồ trang trí và bụi dùng InstancedMesh nên hàng nghìn hạt chỉ tốn vài draw call.
 */
import * as THREE from 'three';
import type { ParticleType } from '../types';
import type { SceneContext } from './context';
import { Particle } from './particle';
import { createCaneTexture } from './utils';

export type Star = THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshStandardMaterial>;

interface OrnamentKind {
  type: ParticleType;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  weight: number;
}

/** Dựng thân cây và trả về ngôi sao để gọi `updateStar` mỗi khung hình. */
export function createTree(ctx: SceneContext): Star {
  const { colors, particles } = ctx.config;

  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0, 0.3, 0),
    new THREE.Vector3(0.1, 0.5, 0),
    new THREE.Vector3(0.3, 0.4, 0),
  ]);

  const sphere = new THREE.SphereGeometry(0.5, 32, 32);
  const box = new THREE.BoxGeometry(0.55, 0.55, 0.55);
  const cane = new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false);

  const gold = new THREE.MeshStandardMaterial({
    color: colors.champagneGold,
    metalness: 1.0,
    roughness: 0.1,
    envMapIntensity: 2.0,
    emissive: 0x443300,
    emissiveIntensity: 0.3,
  });
  const green = new THREE.MeshStandardMaterial({
    color: colors.deepGreen,
    metalness: 0.2,
    roughness: 0.8,
    emissive: 0x002200,
    emissiveIntensity: 0.2,
  });
  const red = new THREE.MeshPhysicalMaterial({
    color: colors.accentRed,
    metalness: 0.3,
    roughness: 0.2,
    clearcoat: 1.0,
    emissive: 0x330000,
  });
  const caneStripes = new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.4 });

  // Tổng trọng số bằng 1
  const kinds: OrnamentKind[] = [
    { type: 'BOX', geometry: box, material: green, weight: 0.4 },
    { type: 'GOLD_BOX', geometry: box, material: gold, weight: 0.3 },
    { type: 'GOLD_SPHERE', geometry: sphere, material: gold, weight: 0.22 },
    { type: 'RED', geometry: sphere, material: red, weight: 0.05 },
    { type: 'CANE', geometry: cane, material: caneStripes, weight: 0.03 },
  ];

  // InstancedMesh cần biết trước sức chứa, nên chia số lượng cho từng loại trước.
  const counts = rollKinds(kinds, particles.count);

  kinds.forEach(({ type, geometry, material }, k) => {
    const total = counts[k];
    if (!total) return;

    const instanced = addInstancedMesh(ctx, geometry, material, total);
    for (let index = 0; index < total; index++) {
      const holder = new THREE.Object3D();
      holder.scale.setScalar(0.4 + Math.random() * 0.5);
      holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      ctx.particles.push(new Particle(holder, type, ctx.config, { mesh: instanced, index }));
    }
  });

  const star = createStar(particles.treeHeight);
  ctx.mainGroup.add(star);
  return star;
}

function rollKinds(kinds: readonly OrnamentKind[], total: number): number[] {
  const counts = kinds.map(() => 0);
  for (let i = 0; i < total; i++) {
    let r = Math.random();
    let k = 0;
    while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
    counts[k]++;
  }
  return counts;
}

function addInstancedMesh(
  ctx: SceneContext,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Khi tản ra, hạt vượt xa hình cầu bao ban đầu; tính lại mỗi khung hình không đáng.
  mesh.frustumCulled = false;
  ctx.mainGroup.add(mesh);
  ctx.instancedMeshes.push(mesh);
  return mesh;
}

function createStar(treeHeight: number): Star {
  const shape = new THREE.Shape();
  const points = 5;
  const outerRadius = 1.5;
  const innerRadius = 0.7;

  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.4,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffdd88,
    emissive: 0xffaa00,
    emissiveIntensity: 1.0,
    metalness: 1.0,
    roughness: 0,
  });

  const star = new THREE.Mesh(geometry, material);
  star.position.set(0, treeHeight / 2 + 1.2, 0);
  return star;
}

/** Ngôi sao dẹt nên phải luôn quay về camera, nếu không sẽ thành một vạch khi cây xoay ngang. */
export function updateStar(star: Star, ctx: SceneContext): void {
  star.lookAt(ctx.camera.position);
  star.material.emissiveIntensity = 1.0 + 0.35 * Math.sin(ctx.clock.elapsedTime * 1.6);
}

/** Bụi vàng, chỉ hiện khi các hạt tản ra. */
export function createDust(ctx: SceneContext): void {
  const count = ctx.config.particles.dustCount;
  if (!count) return;

  const geometry = new THREE.TetrahedronGeometry(0.08, 0);
  const material = new THREE.MeshBasicMaterial({ color: 0xffeebb, transparent: true, opacity: 0.8 });
  const instanced = addInstancedMesh(ctx, geometry, material, count);

  for (let index = 0; index < count; index++) {
    const holder = new THREE.Object3D();
    holder.scale.setScalar(0.5 + Math.random());
    ctx.particles.push(new Particle(holder, 'DUST', ctx.config, { mesh: instanced, index }));
  }
}
