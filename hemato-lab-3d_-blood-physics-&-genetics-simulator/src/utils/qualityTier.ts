export type QualityTier = 'auto' | 'ultra' | 'medium' | 'low';

export interface ScenePerfStats {
  fps: number;
  effectiveDpr: number;
  qualityTier: QualityTier;
  shadowEnabled: boolean;
  trailsAllowed: boolean;
}

export interface QualityTierOption {
  id: QualityTier;
  label: string;
  description: string;
}

export const QUALITY_TIER_OPTIONS: ReadonlyArray<QualityTierOption> = [
  {
    id: 'auto',
    label: 'Auto',
    description: 'Menyesuaikan DPR, bayangan & jejak aliran otomatis berdasarkan GPU dan FPS.',
  },
  {
    id: 'ultra',
    label: 'Ultra',
    description: 'Kualitas maksimum dengan DPR penuh, bayangan tajam, dan partikel lengkap.',
  },
  {
    id: 'medium',
    label: 'Sedang',
    description: 'Seimbang antara kejernihan visual dan kelancaran frame rate di laptop/tablet.',
  },
  {
    id: 'low',
    label: 'Ringan',
    description: 'Hemat daya & stabil di HP kelas menengah dengan DPR ringan tanpa bayangan berat.',
  },
];

export interface ResolvedQualityConfig {
  maxDpr: number;
  minDpr: number;
  shadowEnabled: boolean;
  trailsAllowed: boolean;
  adaptiveDpr: boolean;
}

export interface HardwareProfile {
  isSoftwareGl: boolean;
  isLowPowerGpu: boolean;
  isMobileOrCoarse: boolean;
}

export function resolveQualityConfig(
  tier: QualityTier,
  hw: HardwareProfile,
): ResolvedQualityConfig {
  if (hw.isSoftwareGl) {
    return {
      maxDpr: 1,
      minDpr: 1,
      shadowEnabled: false,
      trailsAllowed: tier !== 'low',
      adaptiveDpr: false,
    };
  }

  if (tier === 'ultra') {
    return {
      maxDpr: 2.0,
      minDpr: 1.25,
      shadowEnabled: true,
      trailsAllowed: true,
      adaptiveDpr: false,
    };
  }

  if (tier === 'medium') {
    return {
      maxDpr: 1.35,
      minDpr: 1.0,
      shadowEnabled: true,
      trailsAllowed: true,
      adaptiveDpr: false,
    };
  }

  if (tier === 'low') {
    return {
      maxDpr: 1.0,
      minDpr: 0.75,
      shadowEnabled: false,
      trailsAllowed: false,
      adaptiveDpr: false,
    };
  }

  // 'auto'
  return {
    maxDpr: hw.isMobileOrCoarse ? 1.45 : hw.isLowPowerGpu ? 1.35 : 1.75,
    minDpr: hw.isMobileOrCoarse || hw.isLowPowerGpu ? 0.85 : 1.0,
    shadowEnabled: !hw.isMobileOrCoarse,
    trailsAllowed: true,
    adaptiveDpr: true,
  };
}

/**
 * Computes vertical camera `setViewOffset` (in CSS pixels) so the vessel / wells / lock-on cell
 * remains centered inside the unobstructed viewport area between top bar and bottom sheet/dock.
 */
export function computeAdaptiveCameraOffsetY(
  viewportHeight: number,
  topInsetPx: number,
  bottomInsetPx: number,
): number {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return 0;
  const top = Math.max(0, Number.isFinite(topInsetPx) ? topInsetPx : 0);
  const bottom = Math.max(0, Number.isFinite(bottomInsetPx) ? bottomInsetPx : 0);
  const rawShift = (bottom - top) * 0.42;
  const maxShift = viewportHeight * 0.22;
  return Math.max(-maxShift, Math.min(maxShift, rawShift));
}

export function getFpsToneClass(fps: number): string {
  if (fps >= 48) return 'text-emerald-400';
  if (fps >= 28) return 'text-amber-300';
  return 'text-rose-400';
}
