import * as THREE from 'three';
import type { OccasionKind } from '../core/occasion';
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

interface Palette {
  /** Shares of BOX, GOLD_BOX, GOLD_SPHERE, RED and CANE; they add up to 1. */
  weights: [number, number, number, number, number];
  /** Replace the green boxes and the red baubles. */
  box?: number;
  bauble?: number;
}

// Numbers need few dark green boxes to stay easy to read
const PALETTES: Record<OccasionKind, Palette> = {
  christmas: { weights: [0.4, 0.3, 0.22, 0.05, 0.03] },
  newYear: { weights: [0.05, 0.4, 0.4, 0.12, 0.03] },
  lunar: { weights: [0, 0.33, 0.35, 0.32, 0] },
  birthday: { weights: [0.18, 0.2, 0.32, 0.3, 0], box: 0x2a6fb0, bauble: 0xc72c68 },
};

export function createTree(ctx: SceneContext): Star {
  const { colors, particles } = ctx.config;
  const { weights, box: boxColor = colors.deepGreen, bauble = colors.accentRed } = PALETTES[ctx.occasion.kind];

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
    color: boxColor,
    metalness: 0.2,
    roughness: 0.8,
    emissive: 0x002200,
    emissiveIntensity: 0.2,
  });
  const red = new THREE.MeshPhysicalMaterial({
    color: bauble,
    metalness: 0.3,
    roughness: 0.2,
    clearcoat: 1.0,
    emissive: 0x330000,
  });
  const caneStripes = new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.4 });

  const allKinds: OrnamentKind[] = [
    { type: 'BOX', geometry: box, material: green, weight: weights[0] },
    { type: 'GOLD_BOX', geometry: box, material: gold, weight: weights[1] },
    { type: 'GOLD_SPHERE', geometry: sphere, material: gold, weight: weights[2] },
    { type: 'RED', geometry: sphere, material: red, weight: weights[3] },
    { type: 'CANE', geometry: cane, material: caneStripes, weight: weights[4] },
  ];
  const kinds = allKinds.filter(({ weight }) => weight > 0);

  // InstancedMesh needs its capacity up front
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
  star.visible = ctx.occasion.kind === 'christmas';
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
  // Scattered particles leave the original bounding sphere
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

export function updateStar(star: Star, ctx: SceneContext): void {
  // The star is flat, so keep it facing the camera
  star.lookAt(ctx.camera.position);
  star.material.emissiveIntensity = 1.0 + 0.35 * Math.sin(ctx.clock.elapsedTime * 1.6);
}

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
