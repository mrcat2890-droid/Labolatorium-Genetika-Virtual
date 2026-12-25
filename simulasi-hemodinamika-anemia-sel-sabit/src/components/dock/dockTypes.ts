import React from 'react';
import { AcousticParameters } from '../../audio/audioMapping';
import { CameraPresetId, SelectedCellInfo } from '../../scene/BloodVesselScene';
import {
  HemodynamicMetrics,
  SimulationParams,
  TelemetrySample,
} from '../../simulation/hemodynamics';
import { MorphologyDistribution } from '../../simulation/morphology';
import { ExperienceMode, GlassLevelType } from '../../utils/learningMode';
import { HbbMutationResult, StudyMission } from '../../data/studyContent';
import { StudyProgress } from '../../data/studyQuiz';
import { QualityTier, ScenePerfStats } from '../../utils/qualityTier';
import { SplitViewMode } from '../../utils/splitView';
import { BloodRenderPipelineTier, LabDetailMode } from '../../scene/renderTierConfig';

export type DockTab = 'controls' | 'charts' | 'inspector' | 'science';
export type LearnDockTab = 'coba' | 'misi' | 'mutasi' | 'kuis';
export type MobileSheetDetent = 'closed' | 'half' | 'full';

export const DOCK_TABS: ReadonlyArray<DockTab> = ['controls', 'charts', 'inspector', 'science'];
export const TIME_SCALE_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

export const CAMERA_OPTIONS: Array<{
  id: CameraPresetId;
  label: string;
  description: string;
}> = [
  {
    id: 'perspective',
    label: 'Perspektif',
    description:
      'Sudut pandang menyeluruh terhadap segmen arteriol utama, zona penyempitan, serta percabangan pembuluh sekitarnya.',
  },
  {
    id: 'stenosis',
    label: 'Zona Penyempitan',
    description:
      'Fokus dekat ke area penyempitan kapiler tempat eritrosit sabit paling rentan tersangkut dan memicu oklusi.',
  },
  {
    id: 'microscopic',
    label: 'Makro Sel',
    description:
      'Pembesaran mikroskopis untuk mengamati perubahan membran bikonkaf menjadi bentuk sabit kaku dan bercak hidrofobik Val-6.',
  },
  {
    id: 'axial',
    label: 'Aksial Lumen',
    description:
      'Melihat sejajar sumbu aliran lumen untuk membandingkan kecepatan laminar di pusat dengan perlambatan di dekat dinding endotel.',
  },
];

export const PRESET_DESCRIPTIONS: Record<string, string> = {
  normal:
    'Profil fisiologis sehat (HbAA). Eritrosit bikonkaf lentur mengalir lancar menembus kapiler dengan viskositas rendah dan tanpa oklusi.',
  carrier:
    'Pembawa sifat sel sabit heterozigot (HbAS). Sebagian kecil sel terdeformasi namun perfusi pembuluh umumnya tetap terjaga.',
  crisis:
    'Krisis vaso-oklusi homozigot (HbSS) disertai hipoksia. Polimerisasi deoxy-HbS tinggi memicu penyumbatan kapiler dan lonjakan viskositas.',
  hypertension_sickle:
    'Tekanan arteri tinggi berpadu dengan deformasi HbS. Meningkatkan tegangan geser dinding, tempo BPM jantung, dan frekuensi aliran darah.',
};

export function formatPresetHint(params: SimulationParams): string {
  return `${params.bloodPressure} mmHg · ${params.deformationSeverity}% HbS · SpO₂ ${params.oxygenSaturation}%`;
}

export function sliderStyle(
  value: number,
  min: number,
  max: number,
  accent: string,
  ring: string,
): React.CSSProperties {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return {
    '--slider-pct': `${pct.toFixed(1)}%`,
    '--slider-accent': accent,
    '--slider-ring': ring,
  } as React.CSSProperties;
}

export interface ControlDockProps {
  experienceMode?: ExperienceMode;
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  history: TelemetrySample[];
  selectedCell: SelectedCellInfo | null;
  morphology: MorphologyDistribution;
  activeTab: DockTab;
  collapsed: boolean;
  activePresetId: string | null;
  activeCamera: CameraPresetId;
  cutawayOpen: boolean;
  volumetricEnabled: boolean;
  microscopeEnabled: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  acousticParams: AcousticParameters;
  qualityTier?: QualityTier;
  labDetailMode?: LabDetailMode;
  activePipeline?: BloodRenderPipelineTier;
  perfStats?: ScenePerfStats | null;
  onQualityTierChange?: (tier: QualityTier) => void;
  onLabDetailModeChange?: (mode: LabDetailMode) => void;
  onToggleZen?: () => void;
  onTabChange: (tab: DockTab) => void;
  onToggleCollapsed: () => void;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onApplyPreset: (presetId: string) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleCutaway: () => void;
  onToggleVolumetric: () => void;
  onToggleMicroscope: () => void;
  onToggleAudio: () => void;
  onAudioVolumeChange: (volume: number) => void;
  onResetFlow: () => void;
  onClearSelectedCell: () => void;
  onExperienceModeChange?: (mode: ExperienceMode) => void;
  glassLevel?: GlassLevelType;
  onGlassLevelChange?: (level: GlassLevelType) => void;
  onApplyMission?: (mission: StudyMission) => void;
  onApplyHbbMutation?: (result: HbbMutationResult) => void;
  onOpenGenetics?: () => void;
  studyProgress?: StudyProgress;
  onRecordQuiz?: (correctCount: number, totalCount: number) => void;
  initialLearnTab?: LearnDockTab;
  initialMissionIdx?: number;
  okabeIto?: boolean;
  onToggleOkabeIto?: () => void;
  splitViewMode?: SplitViewMode;
  onSplitViewChange?: (mode: SplitViewMode) => void;
  onApplyClinicalPreset?: (nextParams: SimulationParams) => void;
  onExportPng?: (scale: 1 | 2) => void;
  onHbsCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}
