/** Tuyết rơi. Gắn vào scene thay vì mainGroup nên không xoay theo cây. */
import * as THREE from 'three';
import type { SceneContext } from './context';
import { createSnowflakeTexture } from './utils';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

const { randFloatSpread } = THREE.MathUtils;

export interface Snow {
  update(dt: number): void;
}

export function createSnow({ scene, clock, config }: SceneContext): Snow {
  const count = config.particles.snowCount;
  const positions = new Float32Array(count * 3);
  const fallSpeeds = new Float32Array(count);
  const swayAmounts = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = randFloatSpread(AREA.x);
    positions[i * 3 + 1] = randFloatSpread(AREA.y);
    positions[i * 3 + 2] = randFloatSpread(AREA.z);

    fallSpeeds[i] = 6 + Math.random() * 12; // đơn vị/giây
    swayAmounts[i] = 0.1 + Math.random() * 0.5;
  }

  const attribute = new THREE.BufferAttribute(positions, 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute);

  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.4,
    map: createSnowflakeTexture(),
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  return {
    update(dt) {
      const t = clock.elapsedTime;
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] -= fallSpeeds[i] * dt;
        positions[i * 3] += Math.sin(t * 2 + i) * swayAmounts[i] * dt;

        if (positions[i * 3 + 1] < RESET_BELOW) {
          positions[i * 3] = randFloatSpread(AREA.x);
          positions[i * 3 + 1] = RESET_TO;
          positions[i * 3 + 2] = randFloatSpread(AREA.z);
        }
      }
      attribute.needsUpdate = true;
    },
  };
}
