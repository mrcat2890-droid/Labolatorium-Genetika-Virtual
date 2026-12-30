import type { EffectiveQualityTier, ExperienceMode } from '../types/chromosome.ts';

export type LabDetailMode = 'auto' | 'three' | 'blender';
export type RenderPipelineTier = 'three_procedural' | 'blender_hd';

export interface RenderPipelineResolution {
  pipeline: RenderPipelineTier;
  wantsBlenderAssets: boolean;
  label: string;
  shortBadge: string;
  reason: string;
}

const STORAGE_KEY = 'kromo_lab_detail_mode';

export function loadSavedLabDetailMode(): LabDetailMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'three' || v === 'blender' || v === 'auto') return v;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveLabDetailMode(mode: LabDetailMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

/**
 * Single source of truth cleanly separating the two visual tiers:
 * 1. `three_procedural` — Lightweight Three.js procedural geometry (Mode Belajar +0 KB, low-end, offline fallback)
 * 2. `blender_hd`       — Blender 5.2.3 LTS GLB asset suite + baked BVHTree cavity AO (Mode Lab medium/high/manual)
 */
export function resolveRenderPipeline(
  experienceMode: ExperienceMode,
  labDetailMode: LabDetailMode,
  effectiveTier: EffectiveQualityTier,
): RenderPipelineResolution {
  if (experienceMode !== 'lab') {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Ringan',
      shortBadge: 'THREE.JS',
      reason: 'Mode Belajar memakai geometri Three.js ringan (+0 KB aset Blender).',
    };
  }

  if (labDetailMode === 'three') {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Standar',
      shortBadge: 'THREE.JS',
      reason: 'Dipilih manual: jalur prosedural Three.js murni (hemat daya).',
    };
  }

  if (labDetailMode === 'auto' && effectiveTier === 'low') {
    return {
      pipeline: 'three_procedural',
      wantsBlenderAssets: false,
      label: 'Three.js Standar',
      shortBadge: 'THREE.JS',
      reason: 'Perangkat hemat daya terdeteksi — otomatis memakai jalur Three.js.',
    };
  }

  return {
    pipeline: 'blender_hd',
    wantsBlenderAssets: true,
    label: 'Blender HD',
    shortBadge: 'BLENDER HD',
    reason:
      labDetailMode === 'blender'
        ? 'Dipilih manual: aset .GLB Blender 5.2.3 LTS aktif.'
        : 'Perangkat mendukung — aset .GLB Blender 5.2.3 LTS aktif.',
  };
}
