import type { Clock, Group, InstancedMesh, PerspectiveCamera, Scene } from 'three';
import type { ResolvedConfig } from '../types';
import type { Particle } from './particle';

/**
 * Mọi thứ các module three cần dùng chung. Mỗi SceneController tạo một bản riêng thay cho các
 * singleton cấp module, nhờ vậy mount/unmount lặp lại không để lại trạng thái cũ.
 */
export interface SceneContext {
  scene: Scene;
  camera: PerspectiveCamera;
  /** Cả cây (đồ trang trí, bụi vàng, ảnh) nằm trong group này để xoay cùng nhau. */
  mainGroup: Group;
  clock: Clock;
  particles: Particle[];
  /** Mỗi khung hình đặt `needsUpdate` một lần cho từng mesh. */
  instancedMeshes: InstancedMesh[];
  config: ResolvedConfig;
}
