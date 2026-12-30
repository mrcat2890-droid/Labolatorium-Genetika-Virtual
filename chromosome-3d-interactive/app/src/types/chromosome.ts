export type ChromosomePartId =
  | 'centromere'
  | 'kinetochore'
  | 'telomere'
  | 'parm'
  | 'qarm'
  | 'bands'
  | 'satellite'
  | 'spindle';

export type FilterId = 'all' | ChromosomePartId;

export type MorphologyId = 'metacentric' | 'submetacentric' | 'acrocentric';

export type LevanClass =
  | 'metacentric'
  | 'submetacentric'
  | 'subtelocentric'
  | 'acrocentric'
  | 'telocentric';

export type VisualModeId = 'sem' | 'fluorescent' | 'hierarchical';

export type AssemblyState = 'assembled' | 'anaphase' | 'exploded';

export type ExperienceMode = 'learn' | 'lab';

export type GlassTier = 'clear' | 'medium' | 'solid';

export type StructuralMutationId =
  | 'normal'
  | 'del_5p'
  | 'inv_9'
  | 'rob_14_21'
  | 't_9_22';

export interface ChromosomePartInfo {
  id: ChromosomePartId;
  name: string;
  shortLabel: string;
  code: string;
  classification: string;
  composition: string;
  location: string;
  role: string;
  clinical: string;
  colorHex: string;
  description: string;
  functionText: string;
  studySummary: string;
}

export interface GBandSegment {
  /** Normalized start position along arm (0 = centromere, 1 = telomere). */
  tStart: number;
  /** Normalized end position along arm (0 = centromere, 1 = telomere). */
  tEnd: number;
  /** Giemsa stain intensity class. */
  stain: 'gpos100' | 'gpos75' | 'gpos50' | 'gpos25' | 'gneg' | 'gvar';
  label: string;
}

export interface MorphologyConfig {
  id: MorphologyId;
  name: string;
  shortName: string;
  ratioHint: string;
  exampleChromosomes: string;
  iscnGroup: string;
  referenceNote: string;
  pLength: number;
  qLength: number;
  radius: number;
  hasSatellite: boolean;
  satelliteOffset: number;
  pBands: GBandSegment[];
  qBands: GBandSegment[];
}

export interface ScreenAnnotation {
  id: ChromosomePartId;
  title: string;
  subtitle: string;
  side: 'left' | 'right';
  x: number;
  y: number;
  visible: boolean;
  colorHex: string;
}

export interface TutorialSlide {
  id: number;
  title: string;
  lead: string;
  cards: Array<{
    title: string;
    body: string;
  }>;
}
