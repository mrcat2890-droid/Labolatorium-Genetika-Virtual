export type QualityTier = 'auto' | 'ultra' | 'medium' | 'low';

export interface QualityTierOption {
  id: QualityTier;
  label: string;
  description: string;
}

export const QUALITY_TIER_OPTIONS: ReadonlyArray<QualityTierOption> = [
  {
    id: 'auto',
    label: 'Auto',
    description:
      'Menyesuaikan DPR, bayangan, dan kepadatan partikel plasma secara adaptif mengikuti kemampuan GPU dan FPS real-time.',
  },
  {
    id: 'ultra',
    label: 'Ultra',
    description:
      'Ketajaman penuh (DPR hingga 2.0), bayangan lembut, berkas cahaya volumetrik, dan 100% partikel plasma.',
  },
  {
    id: 'medium',
    label: 'Sedang',
    description:
      'Keseimbangan halus untuk laptop/tablet (DPR maks 1.35, bayangan tiap 3 frame, 75% partikel plasma).',
  },
  {
    id: 'low',
    label: 'Ringan',
    description:
      'Hemat baterai & mulus di HP kelas menengah (DPR 1.0, tanpa bayangan & volumetrik, 40% partikel plasma).',
  },
];

export interface ResolvedQualityConfig {
  tier: QualityTier;
  maxDpr: number;
  minDpr: number;
  shadowEnabled: boolean;
  shadowStride: number;
  plasmaRatio: number;
  volumetricAllowed: boolean;
  adaptiveDpr: boolean;
}

export interface ScenePerfStats {
  fps: number;
  effectiveDpr: number;
  qualityTier: QualityTier;
  shadowEnabled: boolean;
  plasmaCount: number;
}

/**
 * Pure resolver mapping a user-selectable quality tier + hardware probe flags
 * into deterministic renderer settings. Never alters erythrocyte physics count.
 */
export function resolveQualityConfig(
  tier: QualityTier,
  hardware: {
    isSoftwareGl: boolean;
    isLowPowerGpu: boolean;
    isMobileOrCoarse: boolean;
  },
): ResolvedQualityConfig {
  if (hardware.isSoftwareGl) {
    return {
      tier,
      maxDpr: 1,
      minDpr: 1,
      shadowEnabled: false,
      shadowStride: 4,
      plasmaRatio: tier === 'low' ? 0.4 : 0.75,
      volumetricAllowed: tier !== 'low',
      adaptiveDpr: false,
    };
  }

  if (tier === 'ultra') {
    return {
      tier,
      maxDpr: hardware.isMobileOrCoarse ? 1.75 : 2.0,
      minDpr: 1.0,
      shadowEnabled: true,
      shadowStride: 1,
      plasmaRatio: 1.0,
      volumetricAllowed: true,
      adaptiveDpr: false,
    };
  }

  if (tier === 'medium') {
    return {
      tier,
      maxDpr: 1.35,
      minDpr: 0.9,
      shadowEnabled: true,
      shadowStride: 3,
      plasmaRatio: 0.75,
      volumetricAllowed: true,
      adaptiveDpr: false,
    };
  }

  if (tier === 'low') {
    return {
      tier,
      maxDpr: 1.0,
      minDpr: 0.75,
      shadowEnabled: false,
      shadowStride: 4,
      plasmaRatio: 0.4,
      volumetricAllowed: false,
      adaptiveDpr: false,
    };
  }

  // 'auto': adaptive DPR & hardware-aware baseline
  return {
    tier: 'auto',
    maxDpr: hardware.isMobileOrCoarse
      ? 1.5
      : hardware.isLowPowerGpu
        ? 1.25
        : 1.75,
    minDpr: hardware.isLowPowerGpu ? 0.8 : 1.0,
    shadowEnabled: true,
    shadowStride: hardware.isLowPowerGpu ? 3 : 2,
    plasmaRatio: hardware.isLowPowerGpu ? 0.75 : 1.0,
    volumetricAllowed: true,
    adaptiveDpr: true,
  };
}

/**
 * Computes the vertical sub-window offset (in CSS px) for Three.js `camera.setViewOffset`.
 * Positive `offsetY` shifts the camera's sampled window downward so the 3D blood vessel
 * moves upward into the center of the unobstructed area between top chrome and bottom dock/sheet.
 */
export function computeAdaptiveCameraOffset(
  viewportWidth: number,
  viewportHeight: number,
  topOccludedPx: number,
  bottomOccludedPx: number,
): number {
  if (
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return 0;
  }

  const safeTop = Math.max(0, Math.min(viewportHeight * 0.4, topOccludedPx || 0));
  const safeBottom = Math.max(0, Math.min(viewportHeight * 0.78, bottomOccludedPx || 0));
  const rawOffset = (safeBottom - safeTop) * 0.5;

  // Keep shift bounded so the vessel stays comfortably inside the upper viewport window
  const minOffset = -viewportHeight * 0.14;
  const maxOffset = viewportHeight * 0.24;
  const clamped = Math.max(minOffset, Math.min(maxOffset, rawOffset));
  return Math.abs(clamped) < 2 ? 0 : Math.round(clamped * 10) / 10;
}

/**
 * Maps an active FPS value into a semantic color class for compact telemetry pills.
 */
export function getFpsToneClass(fps: number): string {
  if (fps >= 48) return 'text-emerald-300';
  if (fps >= 28) return 'text-amber-300';
  return 'text-rose-300';
}
