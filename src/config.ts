import type { Config } from './types';

export const CONFIG: Config = {
  colors: {
    bg: 0x050d1a,
    fog: 0x050d1a,
    champagneGold: 0xffd966,
    deepGreen: 0x03180a,
    accentRed: 0x990000,
  },

  quality: {
    high: { count: 1500, dustCount: 2000, snowCount: 1000, pixelRatio: 2 },
    medium: { count: 1000, dustCount: 1200, snowCount: 600, pixelRatio: 1.5 },
    low: { count: 700, dustCount: 700, snowCount: 400, pixelRatio: 1 },
  },

  particles: {
    treeHeight: 24,
    treeRadius: 8,
  },

  camera: {
    z: 50,
    minDistance: 15,
    maxDistance: 120,
    zoomStep: 0.02,
    zoomEasing: 6,
  },

  photos: {
    // Keeps huge folders from exhausting GPU memory
    maxCount: 120,
    loops: 3, // spiral turns around the tree
    placeholderCount: 5,
  },

  preload: {
    // Relative to BASE_URL; optional, see public/images/manifest.example.json
    manifest: 'images/manifest.json',

    fallbackImages: [
      'https://images.unsplash.com/photo-1543589077-47d81606c1bf?q=80&w=600',
      'https://images.unsplash.com/photo-1576919228236-a097c32a5cd4?q=80&w=600',
      'https://images.unsplash.com/photo-1512389142860-9c449e58a543?q=80&w=600',
    ],
  },

  gestures: {
    // Real hands measure 1.22+ when extended and at most 0.82 when curled
    fingerExtendedRatio: 1.05,
    pinchRatio: 0.35,
    pinchMinReach: 1.1,
    minHandSize: 0.02,
    holdMs: 180,
    openHoldMs: 400,
    pointHoldMs: 300,
    gapMs: 100,
    focusExitHoldMs: 600,
    captureHoldMs: 500,
    wave: { windowMs: 250, minTravel: 1.5, stillSpeed: 2.5, cooldownMs: 600, settleMs: 300, maxJump: 3 },
    spin: { gain: 0.2, maxSpeed: 6, damping: 1.5 },
    zoom: { enterMs: 200, gapMs: 100, releaseMs: 500, minGap: 0.6, sensitivity: 0.7 },
    tilt: { enterDegrees: 30, exitDegrees: 20, holdMs: 400, repeatMs: 1000, gapMs: 250 },
  },
};
