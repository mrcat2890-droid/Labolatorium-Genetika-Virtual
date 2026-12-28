import { BloodType, getTransfusionConflicts, isTransfusionCompatible } from '../data/bloodSystem';
import type { SimulationMetrics } from '../three/BloodSimulationScene';
import type { ColorPaletteMode } from './palette';
import {
  ForwardReverseTypingReport,
  computeCarreauYasudaCp,
  computeCassonCp,
} from './rheologyAndCrossmatch';

export interface LabExportPayload {
  timestampIso: string;
  bloodType: BloodType;
  donorBloodType: BloodType | null;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  oxygenationLevel: number;
  flowSpeedMultiplier: number;
  shearStressLevel: number;
  triggerHemolysis: boolean;
  colorPalette: ColorPaletteMode;
  metrics: SimulationMetrics;
  typing: ForwardReverseTypingReport;
}

export function buildHemodynamicsCsv(payload: LabExportPayload): string {
  const cyCp = computeCarreauYasudaCp(payload.metrics.shearRateInverseSec).toFixed(3);
  const cassonCp = computeCassonCp(payload.metrics.shearRateInverseSec).toFixed(3);
  const headers = [
    'timestamp_iso',
    'blood_type',
    'donor_blood_type',
    'flow_regime',
    'mean_velocity_um_s',
    'shear_rate_inv_s',
    'reynolds_number',
    'wss_dyn_cm2',
    'wss_pa',
    'viscosity_sim_cp',
    'viscosity_carreau_yasuda_cp',
    'viscosity_casson_cp',
    'agglutination_pct',
    'hemolysis_pct',
    'active_crosslinks',
    'spo2_pct',
    'reverse_concordant',
  ];
  const values = [
    payload.timestampIso,
    payload.bloodType,
    payload.donorBloodType ?? 'NONE',
    payload.metrics.flowRegime,
    payload.metrics.meanVelocityUmSec,
    payload.metrics.shearRateInverseSec,
    payload.metrics.reynoldsNumber,
    payload.metrics.wallShearStressDynCm2.toFixed(2),
    payload.metrics.wallShearStressPa.toFixed(3),
    payload.metrics.bloodViscosityCp.toFixed(3),
    cyCp,
    cassonCp,
    payload.metrics.agglutinationIndexPct,
    payload.metrics.hemolysisIndexPct,
    payload.metrics.activeCrossLinks,
    Math.round(payload.oxygenationLevel * 100),
    payload.typing.isConcordant ? 'TRUE' : 'FALSE',
  ];
  return `${headers.join(',')}\n${values.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')}\n`;
}

export function buildLabReportJson(payload: LabExportPayload): string {
  const compatible = payload.donorBloodType
    ? isTransfusionCompatible(payload.donorBloodType, payload.bloodType)
    : null;
  const conflicts = payload.donorBloodType
    ? getTransfusionConflicts(payload.donorBloodType, payload.bloodType)
    : [];
  const shearRate = payload.metrics.shearRateInverseSec;

  const report = {
    app: 'HEMATO-LAB 3D',
    version: '2.0-fase6',
    generatedAt: payload.timestampIso,
    palette: payload.colorPalette,
    sample: {
      patientBloodType: payload.bloodType,
      donorBloodType: payload.donorBloodType,
      activeReagents: payload.activeReagents,
      triggerHemolysis: payload.triggerHemolysis,
    },
    crossmatch: {
      compatible,
      conflicts,
      forwardTyping: payload.typing.forward,
      reverseTypingExpected: payload.typing.reverseExpected,
      reverseTypingObserved: payload.typing.reverseObserved,
      concordant: payload.typing.isConcordant,
      discrepancyType: payload.typing.discrepancyType,
      summary: payload.typing.summary,
    },
    controls: {
      flowSpeedMultiplier: payload.flowSpeedMultiplier,
      shearStressLevel: payload.shearStressLevel,
      oxygenationPct: Math.round(payload.oxygenationLevel * 100),
    },
    hemodynamics: {
      ...payload.metrics,
    },
    rheologyModels: {
      conditions: 'Whole blood Hct=45%, T=37°C',
      shearRateInverseSec: shearRate,
      carreauYasudaViscosityCp: Number(computeCarreauYasudaCp(shearRate).toFixed(3)),
      cassonViscosityCp: Number(computeCassonCp(shearRate).toFixed(3)),
    },
  };
  return JSON.stringify(report, null, 2);
}

function triggerDownload(url: string, filename: string, revokeAfter = false): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (revokeAfter) {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadTextFile(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename, true);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  if (!dataUrl) return;
  triggerDownload(dataUrl, filename, false);
}