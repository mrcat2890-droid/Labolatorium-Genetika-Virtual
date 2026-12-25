import { CLINICAL_PRESETS, SimulationParams } from '../simulation/hemodynamics';

export type SplitViewMode = 'off' | 'genotype' | 'oxygen';

export interface SplitViewPreset {
  id: Exclude<SplitViewMode, 'off'>;
  label: string;
  shortLabel: string;
  leftTitle: string;
  leftSubtitle: string;
  leftParams: SimulationParams;
  rightTitle: string;
  rightSubtitle: string;
  rightParams: SimulationParams;
}

export const SPLIT_VIEW_PRESETS: Record<Exclude<SplitViewMode, 'off'>, SplitViewPreset> = {
  genotype: {
    id: 'genotype',
    label: 'HbAA vs HbSS',
    shortLabel: 'HbAA vs HbSS',
    leftTitle: 'Normal (HbAA)',
    leftSubtitle: 'HbS 0% · SpO₂ 98% · Bikonkaf lentur',
    leftParams: { ...CLINICAL_PRESETS[0].params },
    rightTitle: 'Krisis (HbSS)',
    rightSubtitle: 'HbS 86% · SpO₂ 72% · Polimerisasi tinggi',
    rightParams: { ...CLINICAL_PRESETS[2].params },
  },
  oxygen: {
    id: 'oxygen',
    label: 'O₂ 98% vs 68%',
    shortLabel: 'O₂ 98% vs 68%',
    leftTitle: 'Oksigen Cukup (98%)',
    leftSubtitle: 'HbS 75% · SpO₂ 98% · Aliran terjaga',
    leftParams: {
      bloodPressure: 120,
      deformationSeverity: 75,
      oxygenSaturation: 98,
      hematocrit: 38,
      timeScale: 1.0,
    },
    rightTitle: 'Hipoksia (68%)',
    rightSubtitle: 'HbS 75% · SpO₂ 68% · Risiko sumbatan',
    rightParams: {
      bloodPressure: 120,
      deformationSeverity: 75,
      oxygenSaturation: 68,
      hematocrit: 38,
      timeScale: 1.0,
    },
  },
};

export const SPLIT_VIEW_OPTIONS: ReadonlyArray<SplitViewPreset> = [
  SPLIT_VIEW_PRESETS.genotype,
  SPLIT_VIEW_PRESETS.oxygen,
];
