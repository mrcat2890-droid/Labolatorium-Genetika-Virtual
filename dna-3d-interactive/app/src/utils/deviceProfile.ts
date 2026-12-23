import { DeviceFormFactor, EffectiveQualityTier, QualityTierSetting } from '../types/dna';

export interface QualityProfile {
    tier: EffectiveQualityTier;
    maxDpr: number;
    minDpr: number;
    antialias: boolean;
    msaaSamples: number;
    allowBloom: boolean;
    allowDof: boolean;
    bloomResolutionScale: number;
    pbrTextureSize: number;
    sphereSegHigh: number;
    sphereSegLow: number;
    cylSeg: number;
    tubeSegPerBp: number;
    tubeRadialSeg: number;
    particleCount: number;
    bokehOrbCount: number;
}

export const QUALITY_PROFILES: Record<EffectiveQualityTier, QualityProfile> = {
    high: {
        tier: 'high',
        maxDpr: 2.0,
        minDpr: 1.0,
        antialias: true,
        msaaSamples: 4,
        allowBloom: true,
        allowDof: true,
        bloomResolutionScale: 0.75,
        pbrTextureSize: 256,
        sphereSegHigh: 14,
        sphereSegLow: 10,
        cylSeg: 10,
        tubeSegPerBp: 10,
        tubeRadialSeg: 16,
        particleCount: 240,
        bokehOrbCount: 20
    },
    medium: {
        tier: 'medium',
        maxDpr: 1.5,
        minDpr: 0.85,
        antialias: true,
        msaaSamples: 0,
        allowBloom: true,
        allowDof: false,
        bloomResolutionScale: 0.5,
        pbrTextureSize: 256,
        sphereSegHigh: 10,
        sphereSegLow: 8,
        cylSeg: 8,
        tubeSegPerBp: 7,
        tubeRadialSeg: 12,
        particleCount: 130,
        bokehOrbCount: 12
    },
    low: {
        tier: 'low',
        maxDpr: 1.0,
        minDpr: 0.75,
        antialias: false,
        msaaSamples: 0,
        allowBloom: false,
        allowDof: false,
        bloomResolutionScale: 0.35,
        pbrTextureSize: 128,
        sphereSegHigh: 8,
        sphereSegLow: 6,
        cylSeg: 6,
        tubeSegPerBp: 5,
        tubeRadialSeg: 8,
        particleCount: 55,
        bokehOrbCount: 6
    }
};

export function detectDeviceFormFactor(width = typeof window !== 'undefined' ? window.innerWidth : 1280): DeviceFormFactor {
    if (typeof window === 'undefined') return 'desktop';
    const ua = navigator.userAgent || '';
    const isIpad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isTabletUa = isIpad || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || /Tablet/i.test(ua);
    const isMobileUa = /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry/i.test(ua);

    if (width <= 768 || (isMobileUa && width < 900)) return 'mobile';
    if (width <= 1180 || isTabletUa) return 'tablet';
    return 'desktop';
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

export function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function detectAutoQualityTier(): {
    tier: EffectiveQualityTier;
    formFactor: DeviceFormFactor;
    softwareGl: boolean;
} {
    const formFactor = detectDeviceFormFactor();
    const softwareGl = isSoftwareWebGL();
    if (softwareGl) {
        return { tier: 'low', formFactor, softwareGl };
    }

    const nav = typeof navigator !== 'undefined' ? (navigator as any) : {};
    const cores: number = nav.hardwareConcurrency || 4;
    const memGb: number = nav.deviceMemory || 4;

    if (formFactor === 'mobile') {
        if (cores <= 4 || memGb <= 3) return { tier: 'low', formFactor, softwareGl };
        return { tier: 'medium', formFactor, softwareGl };
    }
    if (formFactor === 'tablet') {
        if (cores <= 4 || memGb <= 3) return { tier: 'low', formFactor, softwareGl };
        return { tier: 'medium', formFactor, softwareGl };
    }
    // Desktop
    if (cores <= 2 || memGb <= 2) return { tier: 'medium', formFactor, softwareGl };
    return { tier: 'high', formFactor, softwareGl };
}

export function resolveQualityProfile(
    setting: QualityTierSetting,
    autoTier: EffectiveQualityTier
): QualityProfile {
    const effective: EffectiveQualityTier = setting === 'auto' ? autoTier : setting;
    return QUALITY_PROFILES[effective];
}
