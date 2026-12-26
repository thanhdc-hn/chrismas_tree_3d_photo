import { useEffect, useLayoutEffect } from 'react';
import { parseCameraView, serializeCameraView, type CameraView } from '../core/cameraView';
import { useUiStore } from './useUiStore';

const VIEW_KEY = 'grand-luxury-tree:camera-view';

export function loadCameraView(): CameraView {
  // localStorage throws in some private browsing modes
  try {
    return parseCameraView(localStorage.getItem(VIEW_KEY));
  } catch {
    return parseCameraView(null);
  }
}

/** Passes the preview size to the stylesheet and remembers the settings. */
export function useCameraView(): void {
  const cameraHidden = useUiStore((s) => s.cameraHidden);
  const cameraSize = useUiStore((s) => s.cameraSize);

  // On body, because the greeting and the subtitle move out of the way
  useLayoutEffect(() => {
    document.body.style.setProperty('--camera-size', `${cameraSize}px`);
    return () => void document.body.style.removeProperty('--camera-size');
  }, [cameraSize]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, serializeCameraView({ cameraHidden, cameraSize }));
    } catch {
      // Not saved: the defaults come back next time
    }
  }, [cameraHidden, cameraSize]);
}
