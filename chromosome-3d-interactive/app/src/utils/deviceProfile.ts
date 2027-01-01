import type {
  DeviceFormFactor,
  EffectiveQualityTier,
  QualityTierSetting,
} from '../types/chromosome';

export interface QualityProfile {
  tier: EffectiveQualityTier;
  maxDpr: number;
  minDpr: number;
  msaaSamples: number;
  allowBloom: boolean;
  allowDof: boolean;
  bloomResolutionScale: number;
  tubularSegmentsP: number;
  tubularSegmentsQ: number;
  radialSegments: number;
  bokehCount: number;
  shadows: boolean;
}

export const QUALITY_PROFILES: Record<EffectiveQualityTier, QualityProfile> = {
  high: {
    tier: 'high',
    maxDpr: 2.0,
    minDpr: 1.0,
    msaaSamples: 4,
    allowBloom: true,
    allowDof: true,
    bloomResolutionScale: 0.75,
    tubularSegmentsP: 44,
    tubularSegmentsQ: 58,
    radialSegments: 26,
    bokehCount: 18,
    shadows: true,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    minDpr: 0.85,
    msaaSamples: 0,
    allowBloom: true,
    allowDof: false,
    bloomResolutionScale: 0.5,
    tubularSegmentsP: 30,
    tubularSegmentsQ: 40,
    radialSegments: 18,
    bokehCount: 12,
    shadows: true,
  },
  low: {
    tier: 'low',
    maxDpr: 1.0,
    minDpr: 0.75,
    msaaSamples: 0,
    allowBloom: false,
    allowDof: false,
    bloomResolutionScale: 0.35,
    tubularSegmentsP: 20,
    tubularSegmentsQ: 26,
    radialSegments: 12,
    bokehCount: 6,
    shadows: false,
  },
};

export function detectDeviceFormFactor(
  width = typeof window !== 'undefined' ? window.innerWidth : 1280,
  height = typeof window !== 'undefined' ? window.innerHeight : 800,
): DeviceFormFactor {
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    const isIpad =
      /iPad/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isTabletUa =
      isIpad || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || /Tablet/i.test(ua);
    const isMobileUa = /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry/i.test(ua);
    if (width <= 768 || height <= 500 || (isMobileUa && width < 900)) return 'mobile';
    if (width <= 1180 || isTabletUa) return 'tablet';
    return 'desktop';
  }
  if (width <= 768 || height <= 500) return 'mobile';
  if (width <= 1180) return 'tablet';
  return 'desktop';
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function detectAutoQualityTier(
  width?: number,
  height?: number,
): {
  tier: EffectiveQualityTier;
  formFactor: DeviceFormFactor;
  softwareGl: boolean;
} {
  const formFactor = detectDeviceFormFactor(width, height);
  const softwareGl = isSoftwareWebGL();
  if (softwareGl) return { tier: 'low', formFactor, softwareGl };

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const mem =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
      : 4;

  if (formFactor === 'mobile' && (cores <= 4 || mem <= 3)) {
    return { tier: 'low', formFactor, softwareGl };
  }
  if (formFactor === 'mobile' || formFactor === 'tablet' || cores <= 4) {
    return { tier: 'medium', formFactor, softwareGl };
  }
  return { tier: 'high', formFactor, softwareGl };
}

export function resolveEffectiveTier(
  setting: QualityTierSetting,
  autoTier: EffectiveQualityTier,
): EffectiveQualityTier {
  return setting === 'auto' ? autoTier : setting;
}
