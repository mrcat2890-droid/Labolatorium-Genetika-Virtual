import type { MeasureOverlayData, ScreenAnnotation } from '../types/chromosome';

export type CameraControlMode = 'orbit' | 'pan';
export type CameraViewPreset = 'front' | 'side' | 'top';
export type CameraStepAction =
  | 'pan_up'
  | 'pan_down'
  | 'pan_left'
  | 'pan_right'
  | 'center_pan'
  | 'rotate_up'
  | 'rotate_down'
  | 'rotate_left'
  | 'rotate_right'
  | 'zoom_in'
  | 'zoom_out'
  | 'reset';

export type BloomPresetType = 'subtle' | 'cinematic' | 'extreme' | 'custom';

export const BLOOM_PRESETS: Record<
  Exclude<BloomPresetType, 'custom'>,
  { label: string; strength: number; threshold: number; desc: string }
> = {
  subtle: {
    label: 'Subtle',
    strength: 0.22,
    threshold: 0.88,
    desc: 'Pendaran tajam hanya pada kinetokor & telomer.',
  },
  cinematic: {
    label: 'Cinematic',
    strength: 0.36,
    threshold: 0.72,
    desc: 'Keseimbangan studio antara glow & relief kromatin.',
  },
  extreme: {
    label: 'Extreme',
    strength: 0.65,
    threshold: 0.52,
    desc: 'Pendaran tinggi mirip mikroskop fluoresens DAPI/FISH.',
  },
};

export interface TransitionStatus {
  active: boolean;
  title: string;
  stage: string;
  progress: number;
}

export type TransitionDomUpdater = (status: TransitionStatus) => void;
export type AnnotationDomUpdater = (items: ScreenAnnotation[]) => void;
export type MeasurementOverlayUpdater = (data: MeasureOverlayData) => void;
