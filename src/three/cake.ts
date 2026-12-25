import * as THREE from 'three';
import type { CakeLayout } from '../core/cakeLayout';
import type { SceneContext } from './context';
import { createFlameTexture, damp } from './utils';

const TIER_COLORS = [0xa8405f, 0xb08d6a];
const FLAME_SIZE = 2.6;

// Seconds
const FLAME_FADE = 0.35;
const BLOW_STAGGER = 0.18;

interface Flame {
  sprite: THREE.Sprite;
  lit: boolean;
  /** Counts down to going out, null when not blown at. */
  delay: number | null;
  /** 0 is out, 1 is burning. */
  level: number;
  /** Which way it bends: -1 left, 1 right. */
  lean: number;
}

export interface Cake {
  readonly lit: boolean;
  setLayout(layout: CakeLayout): void;
  light(): void;
  /** Puts the candles out one after another, in the direction of the hand. */
  blow(direction: -1 | 1): void;
  update(dt: number, gathered: boolean): void;
}

/** The solid parts of the birthday cake. Ornaments form the rest. */
export function createCake({ mainGroup, clock }: SceneContext, layout: CakeLayout, onAllOut: () => void): Cake {
  const body = new THREE.Group();
  mainGroup.add(body);
  let shown = 0;
  let lit = true;

  const tiers = layout.tiers.map((_, i) => {
    const material = new THREE.MeshStandardMaterial({ color: TIER_COLORS[i], roughness: 0.75, metalness: 0 });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), material);
    body.add(mesh);
    return mesh;
  });

  const texture = createFlameTexture();
  const flames: Flame[] = layout.wicks.map(() => {
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    // Grows and bends from the wick
    sprite.center.set(0.5, 0.1);
    mainGroup.add(sprite);
    return { sprite, lit: true, delay: null, level: 0, lean: 0 };
  });
  let flameSize = FLAME_SIZE;

  function setLayout(next: CakeLayout): void {
    flameSize = FLAME_SIZE * next.scale;
    next.tiers.forEach(({ radius, height, y }, i) => {
      tiers[i].scale.set(radius, height, radius);
      tiers[i].position.y = y;
    });
    next.wicks.forEach(({ x, y, z }, i) => flames[i].sprite.position.set(x, y, z));
  }
  setLayout(layout);

  function updateFlame(flame: Flame, dt: number, index: number): void {
    if (flame.delay !== null && (flame.delay -= dt) <= 0) {
      flame.delay = null;
      flame.lit = false;
    }
    // Candles light up once the cake has taken shape
    const target = flame.lit && shown > 0.8 ? 1 : 0;
    const step = dt / FLAME_FADE;
    flame.level = THREE.MathUtils.clamp(flame.level + (target ? step : -step), 0, 1);

    const { sprite, level } = flame;
    const t = clock.elapsedTime * 9 + index * 2;
    const flicker = 1 + 0.08 * Math.sin(t) + 0.05 * Math.sin(t * 2.3);
    sprite.visible = level > 0;
    sprite.scale.set(flameSize * 0.6 * level, flameSize * level * flicker, 1);
    // Sprites rotate counterclockwise
    const bend = lit ? 0 : flame.lean * 0.9;
    sprite.material.rotation = 0.06 * Math.sin(t * 0.7) - bend * (1 - level * 0.5);
  }

  return {
    get lit() {
      return lit;
    },
    setLayout,
    light() {
      lit = true;
      flames.forEach((flame) => Object.assign(flame, { lit: true, delay: null }));
    },
    blow(direction) {
      if (!lit) return;
      lit = false;
      flames.forEach((flame, i) => {
        const order = direction === 1 ? i : flames.length - 1 - i;
        Object.assign(flame, { delay: order * BLOW_STAGGER, lean: direction });
      });
    },
    update(dt, gathered) {
      shown += ((gathered ? 1 : 0) - shown) * damp(gathered ? 2.5 : 6, dt);
      body.visible = shown > 0.01;
      body.scale.setScalar(Math.max(shown, 0.01));

      const burning = flames.some(({ level }) => level > 0);
      flames.forEach((flame, i) => updateFlame(flame, dt, i));
      if (!lit && burning && flames.every(({ level }) => level === 0)) onAllOut();
    },
  };
}
