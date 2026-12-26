import { CAMERA_SIZE } from '../core/cameraView';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

/** Only changes the preview: hand tracking goes on while it is hidden. */
export function CameraControls() {
  const { uiStore } = useAppServices();
  const hidden = useUiStore((s) => s.cameraHidden);
  const size = useUiStore((s) => s.cameraSize);

  return (
    <div className="btn-group">
      <button
        className="upload-btn"
        id="camera-btn"
        type="button"
        onClick={() => uiStore.patch({ cameraHidden: !hidden })}
      >
        {hidden ? 'Show Camera' : 'Hide Camera'}
      </button>
      <label className="camera-size">
        Size
        <input
          type="range"
          id="camera-size"
          aria-label="Camera size"
          min={CAMERA_SIZE.min}
          max={CAMERA_SIZE.max}
          step={CAMERA_SIZE.step}
          value={size}
          disabled={hidden}
          onChange={(e) => uiStore.patch({ cameraSize: e.currentTarget.valueAsNumber })}
          // Shortcuts are ignored while an input has focus
          onPointerUp={(e) => e.currentTarget.blur()}
        />
      </label>
    </div>
  );
}
