import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

/** Hidden with CSS rather than unmounted, so the refs are always set. */
export function WebcamPanel() {
  const { videoRef, overlayRef } = useAppServices();
  const visible = useUiStore((s) => s.webcamVisible);
  const debug = useUiStore((s) => s.debug);
  const status = useUiStore((s) => s.status);

  return (
    <div id="webcam-wrapper" style={{ display: visible ? undefined : 'none' }}>
      <video id="webcam" ref={videoRef} autoPlay playsInline muted />
      <canvas id="hand-overlay" ref={overlayRef} />
      <div id="debug-info">{debug}</div>
      <div id="status-info">{status}</div>
    </div>
  );
}
