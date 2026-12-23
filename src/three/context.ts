import type { Clock, Group, InstancedMesh, PerspectiveCamera, Scene } from 'three';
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
}
