import type { Object3D } from 'three';

export type Mode = 'TREE' | 'SCATTER' | 'FOCUS';
export type QualityTier = 'high' | 'medium' | 'low';
export type ParticleType = 'BOX' | 'GOLD_BOX' | 'GOLD_SPHERE' | 'RED' | 'CANE' | 'DUST' | 'PHOTO';

/** Mutable: the render loop reads and writes it every frame, outside React. */
export interface AppState {
  mode: Mode;
  focusTarget: Object3D | null;
  hand: { detected: boolean; x: number; y: number };
  rotation: { x: number; y: number };
  userControllingCamera: boolean;
}

export interface GestureThresholds {
  /** Below this is a fist. */
  fistExtensionRatio: number;
  /** Above this is an open hand. */
  openExtensionRatio: number;
  /** Below this is a pinch. */
  pinchRatio: number;
  /** Smaller hands are ignored. */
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

/** Config with a quality tier applied. */
export interface ResolvedConfig extends Config {
  particles: Config['particles'] & Omit<QualityPreset, 'pixelRatio'>;
  render: { pixelRatio: number };
  activeQuality: QualityTier;
}
