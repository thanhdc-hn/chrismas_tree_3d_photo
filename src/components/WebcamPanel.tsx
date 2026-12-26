import { useCameraView } from '../hooks/useCameraView';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

/** The video is hidden with CSS rather than unmounted, so the refs are always set. */
export function WebcamPanel() {
  const { videoRef, overlayRef } = useAppServices();
  useCameraView();
  // On a greeting link the page can be open before the guide has turned the camera on
  const visible = useUiStore((s) => s.webcamVisible && (s.cameraAllowed || s.onboardingOpen));
  const debug = useUiStore((s) => s.debug);
  const status = useUiStore((s) => s.status);

  return (
    <div id="webcam-wrapper" className={visible ? undefined : 'message-only'}>
      <video id="webcam" ref={videoRef} autoPlay playsInline muted />
      <canvas id="hand-overlay" ref={overlayRef} />
      <div id="debug-info">{debug}</div>
      <div id="status-info">{status}</div>
    </div>
  );
}
