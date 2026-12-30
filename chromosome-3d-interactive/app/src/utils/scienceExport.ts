import {
  MORPHOLOGY_CONFIGS,
  calculateArmRatio,
  calculateCentromereIndex,
  classifyLevanMorphology,
} from '../data/chromosomeData.ts';
import { STRUCTURAL_MUTATIONS } from '../science/iscnCytogenetics.ts';
import type {
  MeasurementResult,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../types/chromosome.ts';

export interface ChromosomeExportContext {
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  visualMode: VisualModeId;
  colorblindMode: boolean;
  measurementResult: MeasurementResult | null;
  timestampIso?: string;
}

export function generateChromosomeCsvContent(ctx: ChromosomeExportContext): string {
  const morph = MORPHOLOGY_CONFIGS[ctx.morphology];
  const mut = STRUCTURAL_MUTATIONS[ctx.mutation];
  const ci = calculateCentromereIndex(morph.pLength, morph.qLength);
  const ratio = calculateArmRatio(morph.pLength, morph.qLength);
  const levan = classifyLevanMorphology(morph.pLength, morph.qLength);
  const ts = ctx.timestampIso ?? new Date().toISOString();
  const measUm =
    ctx.measurementResult?.distanceUm !== null && ctx.measurementResult?.distanceUm !== undefined
      ? ctx.measurementResult.distanceUm.toFixed(2)
      : '';
  const measDeg =
    ctx.measurementResult?.angleDeg !== null && ctx.measurementResult?.angleDeg !== undefined
      ? ctx.measurementResult.angleDeg.toFixed(1)
      : '';

  const rows: Array<[string, string]> = [
    ['timestamp_iso', ts],
    ['aplikasi', 'KROMO-LAB 3D (GEN-OS)'],
    ['mode_visual', ctx.visualMode],
    ['palet_okabe_ito', ctx.colorblindMode ? 'true' : 'false'],
    ['morfologi_id', ctx.morphology],
    ['morfologi_nama', morph.name],
    ['grup_iscn', morph.iscnGroup],
    ['panjang_lengan_p_unit', morph.pLength.toFixed(2)],
    ['panjang_lengan_q_unit', morph.qLength.toFixed(2)],
    ['indeks_sentromer_ci_persen', ci.toFixed(2)],
    ['rasio_lengan_q_per_p', ratio.toFixed(3)],
    ['klasifikasi_levan_1964', levan],
    ['satelit_nor', morph.hasSatellite && ctx.mutation !== 'rob_14_21' ? 'ya' : 'tidak'],
    ['mutasi_id', ctx.mutation],
    ['notasi_iscn', mut.iscnNotation],
    ['titik_patah', mut.breakpoints],
    ['ukur_jarak_um', measUm],
    ['ukur_sudut_deg', measDeg],
  ];

  const escape = (v: string) => `"${v.replaceAll('"', '""')}"`;
  return ['parameter,nilai', ...rows.map(([k, v]) => `${escape(k)},${escape(v)}`)].join('\n') + '\n';
}

export function generateChromosomeJsonContent(ctx: ChromosomeExportContext): string {
  const morph = MORPHOLOGY_CONFIGS[ctx.morphology];
  const mut = STRUCTURAL_MUTATIONS[ctx.mutation];
  const payload = {
    application: 'KROMO-LAB 3D (GEN-OS)',
    standard: 'ISCN 2020 / Levan et al. 1964',
    chromatinModel: 'Maeshima et al. (2016) & Gibcus et al. (2018) nested condensin II/I loops',
    exportedAt: ctx.timestampIso ?? new Date().toISOString(),
    view: {
      visualMode: ctx.visualMode,
      okabeItoColorblindSafe: ctx.colorblindMode,
    },
    morphology: {
      id: ctx.morphology,
      name: morph.name,
      iscnGroup: morph.iscnGroup,
      pLengthUnits: morph.pLength,
      qLengthUnits: morph.qLength,
      centromereIndexPercent: Number(calculateCentromereIndex(morph.pLength, morph.qLength).toFixed(2)),
      armRatioQOverP: Number(calculateArmRatio(morph.pLength, morph.qLength).toFixed(3)),
      levanClass: classifyLevanMorphology(morph.pLength, morph.qLength),
      hasNorSatellite: morph.hasSatellite && ctx.mutation !== 'rob_14_21',
    },
    structuralMutation: {
      id: mut.id,
      iscnNotation: mut.iscnNotation,
      syndrome: mut.syndrome,
      breakpoints: mut.breakpoints,
      chromosomeCountNote: mut.chromosomeCountNote,
    },
    measurement: ctx.measurementResult,
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

export function triggerFileDownload(content: string | Blob, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface ImportedKaryotypeReport {
  morphology?: MorphologyId;
  mutation?: StructuralMutationId;
  visualMode?: VisualModeId;
  okabeItoColorblindSafe?: boolean;
  label: string;
}

const VALID_MORPH: MorphologyId[] = ['metacentric', 'submetacentric', 'acrocentric'];
const VALID_MUT: StructuralMutationId[] = ['normal', 'del_5p', 'inv_9', 'rob_14_21', 't_9_22'];
const VALID_VIEW: VisualModeId[] = ['sem', 'fluorescent', 'hierarchical'];

/**
 * Validates and extracts state from a previously exported KROMO-LAB .JSON report.
 */
export function parseKaryotypeReportJson(rawText: string): ImportedKaryotypeReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File .JSON bukan format JSON yang valid.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi laporan .JSON tidak dikenali.');
  }
  const obj = parsed as Record<string, unknown>;
  const morphObj = (obj.morphology && typeof obj.morphology === 'object' ? obj.morphology : {}) as Record<string, unknown>;
  const mutObj = (obj.structuralMutation && typeof obj.structuralMutation === 'object' ? obj.structuralMutation : {}) as Record<string, unknown>;
  const viewObj = (obj.view && typeof obj.view === 'object' ? obj.view : {}) as Record<string, unknown>;

  const mId = typeof morphObj.id === 'string' && VALID_MORPH.includes(morphObj.id as MorphologyId)
    ? (morphObj.id as MorphologyId)
    : undefined;
  const mutId = typeof mutObj.id === 'string' && VALID_MUT.includes(mutObj.id as StructuralMutationId)
    ? (mutObj.id as StructuralMutationId)
    : undefined;
  const viewId = typeof viewObj.visualMode === 'string' && VALID_VIEW.includes(viewObj.visualMode as VisualModeId)
    ? (viewObj.visualMode as VisualModeId)
    : undefined;
  const cb = typeof viewObj.okabeItoColorblindSafe === 'boolean' ? viewObj.okabeItoColorblindSafe : undefined;

  if (!mId && !mutId && !viewId) {
    throw new Error('Laporan .JSON tidak memiliki field morfologi/mutasi KROMO-LAB.');
  }

  return {
    morphology: mId,
    mutation: mutId,
    visualMode: viewId,
    okabeItoColorblindSafe: cb,
    label: typeof mutObj.iscnNotation === 'string' ? mutObj.iscnNotation : mId ?? 'Kariotipe',
  };
}
