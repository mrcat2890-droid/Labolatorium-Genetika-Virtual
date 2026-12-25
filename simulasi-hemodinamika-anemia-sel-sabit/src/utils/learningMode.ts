import {
  CLINICAL_PRESETS,
  ClinicalPreset,
  HemodynamicMetrics,
  PerfusionStatus,
  SimulationParams,
} from '../simulation/hemodynamics';

export type ExperienceMode = 'learn' | 'lab';
export type GlassLevelType = 'clear' | 'medium' | 'solid';

export const GLASS_LEVEL_OPTIONS: ReadonlyArray<{
  id: GlassLevelType;
  label: string;
}> = [
  { id: 'clear', label: 'Bening' },
  { id: 'medium', label: 'Sedang' },
  { id: 'solid', label: 'Jelas' },
];

export interface LearnScenarioOption {
  id: string;
  label: string;
  genotype: string;
  preset: ClinicalPreset;
}

/**
 * Three core educational scenarios derived directly from CLINICAL_PRESETS
 * so parameter values never drift between Belajar and Lab modes.
 */
export const LEARN_SCENARIOS: LearnScenarioOption[] = [
  {
    id: 'normal',
    label: 'Normal',
    genotype: CLINICAL_PRESETS[0].genotype,
    preset: CLINICAL_PRESETS[0],
  },
  {
    id: 'carrier',
    label: 'Pembawa Sifat',
    genotype: CLINICAL_PRESETS[1].genotype,
    preset: CLINICAL_PRESETS[1],
  },
  {
    id: 'crisis',
    label: 'Krisis Sel Sabit',
    genotype: CLINICAL_PRESETS[2].genotype,
    preset: CLINICAL_PRESETS[2],
  },
];

export interface FriendlyStatusDisplay {
  label: string;
  badge: string;
  glyph: string;
  colorClass: string;
}

export function getFriendlyStatusDisplay(
  status: PerfusionStatus,
): FriendlyStatusDisplay {
  if (status === 'occlusion') {
    return {
      label: 'Tersumbat',
      badge: 'Terjadi Sumbatan',
      glyph: '✖',
      colorClass: 'text-rose-400',
    };
  }
  if (status === 'impaired') {
    return {
      label: 'Melambat',
      badge: 'Aliran Melambat',
      glyph: '▲',
      colorClass: 'text-amber-300',
    };
  }
  return {
    label: 'Lancar',
    badge: 'Aliran Lancar',
    glyph: '●',
    colorClass: 'text-emerald-400',
  };
}

export function getFriendlyViscosityLabel(viscosityCp: number): string {
  if (viscosityCp >= 10.5) return 'Sangat Kental';
  if (viscosityCp >= 6.0) return 'Agak Kental';
  return 'Normal';
}

export function getFriendlyOxygenLabel(oxygenSaturation: number): string {
  if (oxygenSaturation >= 92) return 'Cukup';
  if (oxygenSaturation >= 80) return 'Mulai Kurang';
  return 'Kurang';
}

export function getFriendlyMutationLabel(deformationSeverity: number): string {
  if (deformationSeverity >= 55) return 'Tinggi';
  if (deformationSeverity >= 15) return 'Sebagian';
  return 'Sehat';
}

export interface PlainLanguageNarration {
  headline: string;
  body: string;
  tone: 'emerald' | 'amber' | 'rose';
}

/**
 * Produces a concise, plain-Indonesian explanation of what is currently happening
 * inside the blood vessel for laypeople and students.
 */
export function buildPlainLanguageNarration(
  params: Pick<SimulationParams, 'deformationSeverity' | 'oxygenSaturation'>,
  metrics: Pick<HemodynamicMetrics, 'status' | 'occlusionPercent' | 'effectiveViscosity'>,
): PlainLanguageNarration {
  if (metrics.status === 'occlusion') {
    return {
      headline: 'Terjadi sumbatan di pembuluh sempit',
      body: 'Sel sabit yang kaku saling menyangkut seperti kemacetan di jalan sempit sehingga aliran darah terhambat. Coba naikkan Kadar Oksigen atau kurangi Mutasi Gen untuk membukanya lagi.',
      tone: 'rose',
    };
  }

  if (params.deformationSeverity >= 55 && params.oxygenSaturation < 82) {
    return {
      headline: 'Banyak sel berubah jadi bulan sabit',
      body: 'Saat oksigen kurang, protein mutan di dalam sel menempel membentuk serat kaku. Sel yang tadinya lentur berubah seperti bulan sabit dan membuat darah jadi lebih kental.',
      tone: 'rose',
    };
  }

  if (metrics.status === 'impaired') {
    return {
      headline: 'Aliran darah mulai melambat',
      body: 'Sebagian sel darah mulai kaku dan melengkung sehingga darah terasa agak kental. Jika oksigen turun lebih jauh, sel-sel ini mudah tersangkut di area pembuluh yang sempit.',
      tone: 'amber',
    };
  }

  if (params.deformationSeverity < 15) {
    return {
      headline: 'Darah mengalir lancar dan lentur',
      body: 'Sel darah merah berbentuk bulat pipih lentur seperti donat mini, sehingga mudah meluncur melewati bagian pembuluh yang sempit tanpa tersangkut.',
      tone: 'emerald',
    };
  }

  return {
    headline: 'Sebagian sel membawa sifat gen sabit',
    body: 'Ada sedikit sel yang bentuknya berubah, tetapi karena kadar oksigen masih cukup, darah tetap dapat mengalir lancar melewati pembuluh.',
    tone: 'emerald',
  };
}
