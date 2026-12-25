import { EffectiveQualityTier, LabDetailMode, RenderPipelineTier } from '../types/dna';

export interface RenderPipelineResolution {
    pipeline: RenderPipelineTier;
    wantsBlenderAssets: boolean;
    label: string;
    shortBadge: string;
    reason: string;
}

/**
 * Single source of truth cleanly separating the two visual tiers:
 * 1. `three_procedural` — 100% lightweight Three.js geometry (low-end devices, Mode Belajar, VR, fallback)
 * 2. `blender_hd`       — Full Blender 5.2.3 LTS GLB asset suite + HDR darkfield studio + PBR maps (Mode Lab strong devices)
 */
export function resolveRenderPipeline(
    sceneTheme: 'lab' | 'study',
    labDetailMode: LabDetailMode,
    effectiveTier: EffectiveQualityTier,
    isVrModeActive: boolean
): RenderPipelineResolution {
    if (sceneTheme !== 'lab') {
        return {
            pipeline: 'three_procedural',
            wantsBlenderAssets: false,
            label: 'Three.js Ringan',
            shortBadge: 'THREE.JS',
            reason: 'Mode Belajar memakai jalur Three.js ringan (+0 KB unduh aset).'
        };
    }

    if (isVrModeActive) {
        return {
            pipeline: 'three_procedural',
            wantsBlenderAssets: false,
            label: 'Three.js WebXR',
            shortBadge: 'THREE.JS',
            reason: 'Mode VR memakai jalur Three.js agar latensi tetap rendah.'
        };
    }

    if (labDetailMode === 'standard') {
        return {
            pipeline: 'three_procedural',
            wantsBlenderAssets: false,
            label: 'Three.js Standar',
            shortBadge: 'THREE.JS',
            reason: 'Dipilih manual: jalur prosedural Three.js murni (hemat daya).'
        };
    }

    if (labDetailMode === 'auto' && effectiveTier === 'low') {
        return {
            pipeline: 'three_procedural',
            wantsBlenderAssets: false,
            label: 'Three.js Standar',
            shortBadge: 'THREE.JS',
            reason: 'Perangkat hemat daya terdeteksi — memakai jalur Three.js.'
        };
    }

    return {
        pipeline: 'blender_hd',
        wantsBlenderAssets: true,
        label: 'Blender HD · HDR',
        shortBadge: 'BLENDER HD',
        reason:
            labDetailMode === 'blender'
                ? 'Dipilih manual: aset GLB Blender + HDR studio aktif.'
                : 'Perangkat mendukung — memakai jalur aset Blender HD.'
    };
}
