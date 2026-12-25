import * as THREE from 'three';
import type { OccasionKind } from '../core/occasion';
import type { SceneContext } from './context';
import { createBlossomTexture, createConfettiTexture, createSnowflakeTexture } from './utils';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

const { randFloat, randFloatSpread } = THREE.MathUtils;

interface Style {
  createTexture: () => THREE.Texture;
  /** Picked at random for each piece. */
  colors: number[];
  size: number;
  opacity: number;
  blending: THREE.Blending;
  /** Compared to the quality tier's snow count. */
  amount: number;
  /** Units per second. */
  speed: [min: number, max: number];
  sway: [min: number, max: number];
}

const SNOW: Style = {
  createTexture: createSnowflakeTexture,
  colors: [0xffffff],
  size: 0.4,
  opacity: 0.8,
  blending: THREE.AdditiveBlending,
  amount: 1,
  speed: [6, 18],
  sway: [0.1, 0.6],
};

const STYLES: Record<OccasionKind, Style> = {
  christmas: SNOW,
  newYear: SNOW,
  // Yellow apricot blossom from the south and pink peach blossom from the north
  lunar: {
    createTexture: createBlossomTexture,
    colors: [0xffc21a, 0xffc21a, 0xff6f9c, 0xff9fbd],
    size: 1.1,
    opacity: 0.95,
    blending: THREE.NormalBlending,
    amount: 0.35,
    speed: [1.5, 4],
    sway: [1, 3],
  },
  birthday: {
    createTexture: createConfettiTexture,
    colors: [0xffc93c, 0xff5c8a, 0x4db8ff, 0x7ddf64, 0xb07cff],
    size: 0.5,
    opacity: 0.9,
    blending: THREE.NormalBlending,
    amount: 0.4,
    speed: [2, 6],
    sway: [0.5, 2],
  },
};

export interface Falling {
  update(dt: number): void;
}

/** Snow, or what falls instead of it on other occasions. */
export function createFalling({ scene, clock, config, occasion }: SceneContext): Falling {
  const style = STYLES[occasion.kind];
  const count = Math.round(config.particles.snowCount * style.amount);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const fallSpeeds = new Float32Array(count);
  const swayAmounts = new Float32Array(count);

  const palette = style.colors.map((hex) => new THREE.Color(hex));
  for (let i = 0; i < count; i++) {
    positions[i * 3] = randFloatSpread(AREA.x);
    positions[i * 3 + 1] = randFloatSpread(AREA.y);
    positions[i * 3 + 2] = randFloatSpread(AREA.z);
    palette[Math.floor(Math.random() * palette.length)].toArray(colors, i * 3);

    fallSpeeds[i] = randFloat(...style.speed);
    swayAmounts[i] = randFloat(...style.sway);
  }

  const attribute = new THREE.BufferAttribute(positions, 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: style.size,
    map: style.createTexture(),
    vertexColors: true,
    transparent: true,
    opacity: style.opacity,
    blending: style.blending,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  // Not in mainGroup, so it does not spin with the tree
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
