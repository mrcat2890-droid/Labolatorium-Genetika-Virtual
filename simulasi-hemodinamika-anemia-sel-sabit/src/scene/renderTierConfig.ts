import { QualityTier } from '../utils/qualityTier';

export type LabDetailMode = 'auto' | 'standard' | 'blender';
export type BloodRenderPipelineTier = 'three_procedural' | 'blender_hd';

export interface BloodPipelineResolution {
  pipeline: BloodRenderPipelineTier;
  wantsBlenderAssets: boolean;
  label: string;
  shortBadge: string;
  reason: string;
}

/**
 * Single source of truth cleanly separating Sickle-Mut 3D's two render pipelines:
 * 1. `three_procedural` — 100% lightweight Three.js geometry (Mode Belajar, low/hemat daya, software GL, fallback)
 * 2. `blender_hd`       — Blender 5.2.3 LTS GLB suite + HDR darkfield studio + seamless PBR (Mode Lab capable GPU)
 */
export function resolveBloodRenderPipeline(
  themeMode: 'learn' | 'lab',
  labDetailMode: LabDetailMode,
  qualityTier: QualityTier,
  hardware: {
    isSoftwareGl: boolean;
    isLowPowerGpu: boolean;
  },
): BloodPipelineResolution {
  if (themeMode !== 'lab') {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Ringan',
      shortBadge: 'THREE.JS',
      reason: 'Mode Belajar memakai jalur Three.js ringan (+0 KB unduh aset).',
    };
  }

  if (labDetailMode === 'standard') {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Standar',
      shortBadge: 'THREE.JS',
      reason: 'Dipilih manual: jalur prosedural Three.js murni (hemat daya).',
    };
  }

  if (labDetailMode === 'blender') {
    return {
      pipeline: 'blender_hd',
      wantsBlenderAssets: true,
      label: 'Blender HD',
      shortBadge: 'BLENDER HD',
      reason: 'Dipilih manual: aset GLB Blender 5.2.3 LTS aktif.',
    };
  }

  // `auto` mode stays on Three.js only for low/hemat-daya tier or software WebGL.
  // Real integrated hardware GPUs (e.g. Intel UHD 620) smoothly run Blender HD at ~40+ FPS.
  if (qualityTier === 'low' || hardware.isSoftwareGl) {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Standar',
      shortBadge: 'THREE.JS',
      reason: 'Perangkat hemat daya terdeteksi — memakai jalur Three.js.',
    };
  }

  return {
    pipeline: 'blender_hd',
    wantsBlenderAssets: true,
    label: 'Blender HD',
    shortBadge: 'BLENDER HD',
    reason: 'Perangkat mendukung — memakai jalur aset GLB Blender HD.',
  };
}
