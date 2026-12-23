import { useEffect, useRef } from 'react';
import { CONFIG } from '../config';
import { GestureService } from '../services/GestureService';
import { useAppServices } from '../state/AppServices';
import { SceneController } from '../three/SceneController';

interface CanvasHostProps {
  demo: boolean;
  forcedQuality: string | null;
}

export function CanvasHost({ demo, forcedQuality }: CanvasHostProps) {
  const { appState, uiStore, controllerRef, videoRef } = useAppServices();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let controller: SceneController;
    try {
      controller = new SceneController(containerRef.current, {
        appState,
        config: CONFIG,
        demo: { active: demo },
        forcedQuality,
      });
    } catch (err) {
      // Throwing from an effect would unmount the whole page
      console.error('[tree] Không khởi tạo được WebGL', err);
      uiStore.patch({ loaderVisible: false, status: 'This browser does not support WebGL' });
      return;
    }
    controllerRef.current = controller;
    uiStore.patch({ loaderVisible: false });

    let gestures: GestureService | null = null;
    if (!demo && videoRef.current) {
      gestures = new GestureService({
        appState,
        ui: uiStore,
        config: CONFIG,
        pickPhoto: () => controller.pickRandomPhoto(),
      });
      void gestures.init(videoRef.current);
    }

    return () => {
      gestures?.dispose();
      controller.dispose();
      controllerRef.current = null;
    };
  }, [appState, uiStore, controllerRef, videoRef, demo, forcedQuality]);

  return <div id="canvas-container" ref={containerRef} />;
}
