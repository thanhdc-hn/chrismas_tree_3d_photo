import { useEffect, useRef } from 'react';
import { CONFIG } from '../config';
import { chooseDelegate } from '../core/platform';
import { useUiStore } from '../hooks/useUiStore';
import { CaptureController } from '../services/CaptureController';
import { GestureService } from '../services/GestureService';
import { HandOverlay } from '../services/HandOverlay';
import { useAppServices } from '../state/AppServices';
import { SceneController } from '../three/SceneController';

interface CanvasHostProps {
  demo: boolean;
  forcedQuality: string | null;
  forcedDelegate: string | null;
}

export function CanvasHost({ demo, forcedQuality, forcedDelegate }: CanvasHostProps) {
  const { appState, uiStore, controllerRef, captureRef, videoRef, overlayRef } = useAppServices();
  const cameraAllowed = useUiStore((s) => s.cameraAllowed);
  const containerRef = useRef<HTMLDivElement>(null);
  const gesturesRef = useRef<GestureService>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const capture = new CaptureController({
      ui: uiStore,
      saveImage: async () => (await controllerRef.current?.saveImage()) ?? false,
    });
    captureRef.current = capture;
    const disposeCapture = () => {
      capture.dispose();
      captureRef.current = null;
    };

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
      return disposeCapture;
    }
    controllerRef.current = controller;
    uiStore.patch({ loaderVisible: false });

    if (!demo) {
      gesturesRef.current = new GestureService({
        appState,
        ui: uiStore,
        config: CONFIG,
        delegate: chooseDelegate(forcedDelegate, navigator),
        pickPhoto: () => controller.pickRandomPhoto(),
        pickAdjacentPhoto: (step) => controller.pickAdjacentPhoto(step),
        camera: controller,
        capture,
      });
      void gesturesRef.current.loadModel();
    }

    return () => {
      gesturesRef.current?.dispose();
      gesturesRef.current = null;
      disposeCapture();
      controller.dispose();
      controllerRef.current = null;
    };
  }, [appState, uiStore, controllerRef, captureRef, demo, forcedQuality, forcedDelegate]);

  // Separate effect, so allowing the camera does not rebuild the scene
  useEffect(() => {
    if (!cameraAllowed || !videoRef.current) return;
    const overlay = overlayRef.current && new HandOverlay(overlayRef.current);
    void gesturesRef.current?.startCamera(videoRef.current, overlay);
  }, [cameraAllowed, videoRef, overlayRef]);

  return <div id="canvas-container" ref={containerRef} />;
}
