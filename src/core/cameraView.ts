/** Width of the webcam preview in CSS pixels; small screens show it at half size. */
export const CAMERA_SIZE = { min: 200, max: 640, step: 20, default: 360 };

export interface CameraView {
  cameraHidden: boolean;
  cameraSize: number;
}

/** Reads the saved settings; anything missing or broken falls back to the default. */
export function parseCameraView(json: string | null): CameraView {
  let saved: { hidden?: unknown; size?: unknown } | null = null;
  try {
    saved = JSON.parse(json ?? 'null');
  } catch {
    // Not our data
  }
  const size = saved?.size;
  return {
    cameraHidden: saved?.hidden === true,
    cameraSize:
      typeof size === 'number' ? Math.min(Math.max(size, CAMERA_SIZE.min), CAMERA_SIZE.max) : CAMERA_SIZE.default,
  };
}

export function serializeCameraView({ cameraHidden, cameraSize }: CameraView): string {
  return JSON.stringify({ hidden: cameraHidden, size: cameraSize });
}
