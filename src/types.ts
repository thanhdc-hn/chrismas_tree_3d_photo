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

export interface HandShapeThresholds {
  /** A finger is extended when its tip is this many times farther from the wrist than its middle joint. */
  fingerExtendedRatio: number;
  /** Thumb-to-index distance below this is a pinch. */
  pinchRatio: number;
  /** Index reach required for a pinch, which rules out fists. */
  pinchMinReach: number;
  /** Smaller hands are ignored. */
  minHandSize: number;
}

export interface GestureConfig extends HandShapeThresholds {
  /** How long a shape must be held before it counts, in ms. */
  holdMs: number;
  /** Losing the hand for this long does not interrupt a hold, in ms. */
  gapMs: number;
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
  gestures: GestureConfig;
}

/** Config with a quality tier applied. */
export interface ResolvedConfig extends Config {
  particles: Config['particles'] & Omit<QualityPreset, 'pixelRatio'>;
  render: { pixelRatio: number };
  activeQuality: QualityTier;
}
