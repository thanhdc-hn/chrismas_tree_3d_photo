import type { Clock, Group, InstancedMesh, PerspectiveCamera, Scene } from 'three';
import type { Point } from '../core/digits';
import type { Occasion } from '../core/occasion';
import type { ResolvedConfig } from '../types';
import type { Particle } from './particle';

/** One per SceneController, never module-level, so remounts start clean. */
export interface SceneContext {
  scene: Scene;
  camera: PerspectiveCamera;
  mainGroup: Group;
  clock: Clock;
  particles: Particle[];
  instancedMeshes: InstancedMesh[];
  config: ResolvedConfig;
  occasion: Occasion;
  layoutPhotos: (count: number) => Point[];
}
