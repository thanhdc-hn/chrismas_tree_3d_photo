import * as THREE from 'three';
import type { QualityTier } from '../types';
import type { SceneContext } from './context';
import { createSnowflakeTexture } from './utils';

const AMOUNT: Record<QualityTier, { shells: number; sparks: number }> = {
  high: { shells: 10, sparks: 260 },
  medium: { shells: 8, sparks: 180 },
  low: { shells: 6, sparks: 120 },
};

const COLORS = [0xffd966, 0xff5566, 0x66ccff, 0x88ff99, 0xdd88ff, 0xffa040];

// Seconds
const RISE = 0.7;
const FADE = 2.4;

const TRAIL_SPARKS = 10;

const GRAVITY = 1.6;
const LAUNCH_Y = -18;

const { randFloat } = THREE.MathUtils;

interface Shell {
  /** Seconds since launch; negative while waiting. */
  age: number;
  flying: boolean;
  readonly apex: THREE.Vector3;
  readonly color: THREE.Color;
  radius: number;
}

export interface Fireworks {
  /** Shells already in the air finish after `active` turns false. */
  update(dt: number, active: boolean): void;
}

export function createFireworks({ scene, camera, config }: SceneContext): Fireworks {
  const { shells: shellCount, sparks } = AMOUNT[config.activeQuality];
  const total = shellCount * sparks;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const directions = new Float32Array(total * 3);

  const direction = new THREE.Vector3();
  for (let i = 0; i < total; i++) {
    direction.randomDirection().multiplyScalar(randFloat(0.75, 1)).toArray(directions, i * 3);
  }

  const shells: Shell[] = Array.from({ length: shellCount }, () => ({
    age: 0,
    flying: false,
    apex: new THREE.Vector3(),
    color: new THREE.Color(),
    radius: 0,
  }));

  const position = new THREE.BufferAttribute(positions, 3);
  const color = new THREE.BufferAttribute(colors, 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);

  const material = new THREE.PointsMaterial({
    size: 0.95,
    map: createSnowflakeTexture(),
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  // Not in mainGroup, so the sky does not turn with the number
  scene.add(points);

  function launch(shell: Shell, delay: number): void {
    const halfWidth = 17 * Math.min(camera.aspect, 2);
    shell.age = -delay;
    shell.flying = true;
    shell.apex.set(randFloat(-halfWidth, halfWidth), randFloat(3, 16), randFloat(-18, -4));
    shell.color.setHex(COLORS[Math.floor(Math.random() * COLORS.length)]);
    shell.radius = randFloat(7, 12) * Math.min(1, 0.5 + camera.aspect / 2);
  }

  function hide(first: number): void {
    // Black is invisible with additive blending
    colors.fill(0, first * 3, (first + sparks) * 3);
  }

  function draw(shell: Shell, first: number): void {
    const { age, apex, radius } = shell;
    const burstAge = age - RISE;
    let brightness = 0;
    if (burstAge >= 0) brightness = Math.max(1 - burstAge / FADE, 0) * 3;
    else if (age >= 0) brightness = 0.8;

    const spread = burstAge >= 0 ? radius * (1 - Math.exp(-3 * burstAge)) : 0;
    const drop = burstAge >= 0 ? GRAVITY * burstAge * burstAge : 0;

    for (let s = 0; s < sparks; s++) {
      const i = (first + s) * 3;
      if (burstAge >= 0) {
        positions[i] = apex.x + directions[i] * spread;
        positions[i + 1] = apex.y + directions[i + 1] * spread - drop;
        positions[i + 2] = apex.z + directions[i + 2] * spread;
      } else {
        // The first few sparks follow each other up as a short trail
        const t = THREE.MathUtils.clamp(age / RISE - (s / TRAIL_SPARKS) * 0.1, 0, 1);
        positions[i] = apex.x;
        positions[i + 1] = THREE.MathUtils.lerp(LAUNCH_Y, apex.y, 1 - (1 - t) ** 2);
        positions[i + 2] = apex.z;
      }
      let twinkle = brightness;
      if (burstAge > FADE * 0.4) twinkle *= randFloat(0.4, 1.2);
      else if (burstAge < 0) twinkle *= Math.max(1 - s / TRAIL_SPARKS, 0);
      colors[i] = shell.color.r * twinkle;
      colors[i + 1] = shell.color.g * twinkle;
      colors[i + 2] = shell.color.b * twinkle;
    }
  }

  return {
    update(dt, active) {
      if (!active && !points.visible) return;

      const starting = active && !points.visible;
      shells.forEach((shell, index) => {
        if (starting) launch(shell, index * 0.3);
        shell.age += dt;
        if (!active && shell.age < 0) shell.age = Infinity;
        if (shell.age > RISE + FADE) {
          shell.flying = false;
          if (active) launch(shell, randFloat(0, 0.8));
          else return hide(index * sparks);
        }
        draw(shell, index * sparks);
      });
      points.visible = shells.some(({ flying }) => flying);
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
}
