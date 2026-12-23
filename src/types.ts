/** Kiểu dữ liệu dùng chung. Chỉ import kiểu từ three nên không kéo mã three vào `src/core`. */
import type { Object3D } from 'three';

export type Mode = 'TREE' | 'SCATTER' | 'FOCUS';
export type QualityTier = 'high' | 'medium' | 'low';
export type ParticleType = 'BOX' | 'GOLD_BOX' | 'GOLD_SPHERE' | 'RED' | 'CANE' | 'DUST' | 'PHOTO';

/** Trạng thái mutable mà vòng lặp render đọc/ghi mỗi khung hình, không đi qua React. */
export interface AppState {
  mode: Mode;
  focusTarget: Object3D | null;
  hand: { detected: boolean; x: number; y: number };
  rotation: { x: number; y: number };
  /** true trong lúc người dùng kéo chuột, để tạm dừng tự xoay. */
  userControllingCamera: boolean;
}

export interface GestureThresholds {
  /** Thấp hơn giá trị này là nắm tay. */
  fistExtensionRatio: number;
  /** Cao hơn giá trị này là bàn tay mở. */
  openExtensionRatio: number;
  /** Thấp hơn giá trị này là chụm ngón. */
  pinchRatio: number;
  /** Bàn tay nhỏ hơn mức này (ở quá xa) bị bỏ qua để tránh rung. */
  minHandSize: number;
}

export interface QualityPreset {
  count: number;
  dustCount: number;
  snowCount: number;
  pixelRatio: number;
}

export interface Config {
  colors: { bg: number; fog: number; champagneGold: number; deepGreen: number; accentRed: number };
  quality: Record<QualityTier, QualityPreset>;
  particles: { treeHeight: number; treeRadius: number };
  camera: { z: number; minDistance: number; maxDistance: number };
  photos: { maxCount: number; loops: number; placeholderCount: number };
  preload: { manifest: string; fallbackImages: string[] };
  gestures: GestureThresholds;
}

/** `Config` sau khi áp mức chất lượng. Mỗi SceneController tạo một bản riêng. */
export interface ResolvedConfig extends Config {
  particles: Config['particles'] & Omit<QualityPreset, 'pixelRatio'>;
  render: { pixelRatio: number };
  activeQuality: QualityTier;
}
