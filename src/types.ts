import type { Object3D } from 'three';

export type Mode = 'TREE' | 'SCATTER' | 'FOCUS';
export type QualityTier = 'high' | 'medium' | 'low';
export type ParticleType = 'BOX' | 'GOLD_BOX' | 'GOLD_SPHERE' | 'RED' | 'CANE' | 'DUST' | 'PHOTO';

/** Mutable: the render loop reads and writes it every frame, outside React. */
export interface AppState {
  mode: Mode;
  focusTarget: Object3D | null;
  hand: { detected: boolean; y: number };
  rotation: { x: number; y: number };
  /** Spin left over from waves, in rad/s. */
  spinVelocity: number;
  /** Hand movement not yet turned into rotation, in rad. */
  pendingTurn: number;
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

/** Distances are in hand lengths (wrist to middle knuckle), speeds in hand lengths per second. */
export interface WaveConfig {
  windowMs: number;
  /** Sideways travel within windowMs that makes a wave. */
  minTravel: number;
  /** Faster hands are not holding a shape. */
  stillSpeed: number;
  /** Shortest time between two waves. */
  cooldownMs: number;
  /** How long the hand must rest before a wave the other way counts. */
  settleMs: number;
  /** A larger step between two frames is another hand. */
  maxJump: number;
}

export interface SpinConfig {
  /** Spin per unit of wave speed, in rad. */
  gain: number;
  /** In rad/s. */
  maxSpeed: number;
  /** Higher stops sooner. */
  damping: number;
}

export interface ZoomConfig {
  /** How long both hands must be visible before zooming, in ms. */
  enterMs: number;
  /** Losing a hand for this long does not end the zoom, in ms. */
  gapMs: number;
  /** Other gestures stay off for this long after zooming, in ms. */
  releaseMs: number;
  /** Two hands closer than this are one hand seen twice, in hand lengths. */
  minGap: number;
  /** At 1, doubling the gap halves the camera distance. Lower is slower. */
  sensitivity: number;
}

/** Tilting the raised index finger to change photos. */
export interface TiltConfig {
  enterDegrees: number;
  exitDegrees: number;
  /** Time to the first change. */
  holdMs: number;
  /** Time between changes while the finger stays tilted. */
  repeatMs: number;
  /** Losing the finger for this long does not interrupt a tilt, in ms. */
  gapMs: number;
}

export interface GestureConfig extends HandShapeThresholds {
  /** How long a shape must be held before it counts, in ms. */
  holdMs: number;
  /** Longer for an open palm, because people raise one before waving. */
  openHoldMs: number;
  /** Losing the hand for this long does not interrupt a hold, in ms. */
  gapMs: number;
  /** Longer than holdMs, because a V sign can look like this while it forms. */
  pointHoldMs: number;
  /** Hold time of a fist or open palm that leaves a photo. */
  focusExitHoldMs: number;
  /** Hold time of the V sign. */
  captureHoldMs: number;
  wave: WaveConfig;
  spin: SpinConfig;
  zoom: ZoomConfig;
  tilt: TiltConfig;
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
  camera: {
    z: number;
    minDistance: number;
    maxDistance: number;
    /** Distance change per wheel notch, as a fraction. */
    zoomStep: number;
    /** Lower glides longer. */
    zoomEasing: number;
  };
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
