import type { Clock, Group, InstancedMesh, PerspectiveCamera, Scene } from 'three';
import type { Point } from '../core/yearLayout';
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
  /** Set in New Year mode, where the particles form this number instead of a tree. */
  year: number | null;
  layoutPhotos: (count: number) => Point[];
}
