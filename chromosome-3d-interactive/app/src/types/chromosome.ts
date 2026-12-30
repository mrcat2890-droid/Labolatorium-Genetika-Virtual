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

export type DeviceFormFactor = 'desktop' | 'tablet' | 'mobile';
export type QualityTierSetting = 'auto' | 'high' | 'medium' | 'low';
export type EffectiveQualityTier = 'high' | 'medium' | 'low';

export interface PerformanceStats {
  fps: number;
  dpr: number;
  drawCalls: number;
  frameMs: number;
  effectiveTier: EffectiveQualityTier;
  deviceFormFactor: DeviceFormFactor;
}

export type ClipAxis = 'x' | 'y' | 'z';

export interface ClipPlaneState {
  enabled: boolean;
  axis: ClipAxis;
  /** Normalized offset from -1 to +1 across chromosome bounding range. */
  offset: number;
  /** When true, flips the clipping normal to inspect the opposite cross-section half. */
  flipped: boolean;
}

export type MeasureMode = 'off' | 'distance' | 'angle';
export type MeasureUnit = 'um' | 'nm';
export type MeasurePresetId = 'p_arm' | 'q_arm' | 'total_length' | 'centromere_width';

export interface MeasurePointInfo {
  slot: 'A' | 'B' | 'C';
  label: string;
  umCoords: [number, number, number];
}

export interface MeasurePinScreen {
  slot: 'A' | 'B' | 'C';
  x: number;
  y: number;
  visible: boolean;
}

export interface MeasureOverlayData {
  active: boolean;
  pins: MeasurePinScreen[];
  badge: { text: string; x: number; y: number; visible: boolean } | null;
}

export interface MeasurementResult {
  mode: MeasureMode;
  pointCount: number;
  points: MeasurePointInfo[];
  distanceUm: number | null;
  distanceABUm: number | null;
  distanceBCUm: number | null;
  angleDeg: number | null;
  presetLabel: string | null;
}

export interface PdbAtomRecord {
  serial: number;
  name: string;
  resName: string;
  chainId: string;
  resSeq: number;
  x: number;
  y: number;
  z: number;
  element: string;
  isHetatm: boolean;
}

export interface ParsedPdbStructure {
  id: string;
  title: string;
  source: 'file' | 'rcsb';
  atoms: PdbAtomRecord[];
  chains: string[];
  rawAtomCount: number;
  sampledAtomCount: number;
  scaleFactor: number;
  angstromPerUnit: number;
}

