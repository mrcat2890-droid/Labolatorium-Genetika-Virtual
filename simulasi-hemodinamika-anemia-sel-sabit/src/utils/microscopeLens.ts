export interface LensSubViewInput {
  /** Normalized cursor X in [0, 1] from left edge of viewport */
  cursorNormX: number;
  /** Normalized cursor Y in [0, 1] from top edge of viewport */
  cursorNormY: number;
  /** Main WebGL viewport width in CSS pixels */
  viewportWidth: number;
  /** Main WebGL viewport height in CSS pixels */
  viewportHeight: number;
  /** Square optical lens aperture size in CSS pixels */
  lensSize: number;
  /** Optical magnification factor (e.g. 2, 3.5, 5) */
  zoom: number;
  /** Actual camera distance to controls target in world units (defaults to 14.5) */
  cameraDistance?: number;
  /** Vertical FOV in degrees (defaults to 42) */
  fovDeg?: number;
}

export interface LensSubViewResult {
  /** Sub-frustum top-left X in CSS pixels for camera.setViewOffset */
  subX: number;
  /** Sub-frustum top-left Y in CSS pixels for camera.setViewOffset */
  subY: number;
  /** Square sub-frustum width/height in CSS pixels */
  subSize: number;
  /** Clamped cursor center X in CSS pixels */
  cursorX: number;
  /** Clamped cursor center Y in CSS pixels */
  cursorY: number;
  /** Calibrated biomedical scale bar value in micrometers (µm) */
  scaleBarMicrons: number;
}

/** Human erythrocyte diameter (~7.5 µm across 1.12 world units: radius 0.56 * 2) */
export const WORLD_UNIT_TO_MICRONS = 7.5 / 1.12;
/** Fraction of lens aperture spanned by the calibrated scale bar (matches w-[45%] in MicroscopeOverlay) */
export const SCALE_BAR_LENS_FRACTION = 0.45;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Pure optical frustum calculator mapping a cursor position inside the main 3D viewport
 * to a distortion-free square sub-viewport for real-time Three.js camera magnification.
 */
export function computeLensSubView(input: LensSubViewInput): LensSubViewResult {
  const vw = Math.max(1, input.viewportWidth);
  const vh = Math.max(1, input.viewportHeight);
  const safeZoom = clamp(input.zoom, 1.25, 8);
  const safeLens = Math.max(64, Math.min(input.lensSize, Math.min(vw, vh)));

  const subSize = Math.min(Math.min(vw, vh), safeLens / safeZoom);
  const normX = clamp(input.cursorNormX, 0, 1);
  const normY = clamp(input.cursorNormY, 0, 1);

  const cursorX = normX * vw;
  const cursorY = normY * vh;

  const maxSubX = Math.max(0, vw - subSize);
  const maxSubY = Math.max(0, vh - subSize);

  const subX = clamp(cursorX - subSize / 2, 0, maxSubX);
  const subY = clamp(cursorY - subSize / 2, 0, maxSubY);

  // Calibrate physical micrometer scale bar from actual perspective camera distance & vertical FOV
  const safeDistance = Math.max(0.5, input.cameraDistance ?? 14.5);
  const safeFovDeg = clamp(input.fovDeg ?? 42, 10, 120);
  const fovRad = (safeFovDeg * Math.PI) / 180;
  const worldHeightAtTarget = 2 * safeDistance * Math.tan(fovRad * 0.5);
  const subWorldWidth = worldHeightAtTarget * (subSize / vh);
  const scaleBarMicrons = Number(
    (subWorldWidth * WORLD_UNIT_TO_MICRONS * SCALE_BAR_LENS_FRACTION).toFixed(1),
  );

  return {
    subX: Number(subX.toFixed(2)),
    subY: Number(subY.toFixed(2)),
    subSize: Number(subSize.toFixed(2)),
    cursorX: Number(cursorX.toFixed(1)),
    cursorY: Number(cursorY.toFixed(1)),
    scaleBarMicrons,
  };
}
