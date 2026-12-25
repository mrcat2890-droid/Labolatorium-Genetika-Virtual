import {
  HemodynamicMetrics,
  SimulationParams,
  TelemetrySample,
} from '../simulation/hemodynamics';
import {
  BiophysicsEnvParams,
  DelayTimeResult,
} from '../simulation/biophysics';
import { buildScientificValidationReport } from '../simulation/validationBaseline';

function triggerDownload(href: string, filename: string, revoke = false): void {
  if (typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (revoke) {
    URL.revokeObjectURL(href);
  }
}

export function buildTelemetryCsv(
  history: ReadonlyArray<TelemetrySample>,
  params: SimulationParams,
): string {
  const meta = `# Sickle-Mut 3D Telemetry | BP=${params.bloodPressure}mmHg | HbS=${params.deformationSeverity}% | SpO2=${params.oxygenSaturation}% | Hct=${params.hematocrit}%`;
  const header =
    'time_s,pressure_mmHg,velocity_mm_s,theoretical_velocity_mm_s,viscosity_cp,occlusion_pct,wall_shear_stress_pa';
  const rows = history.map((s) =>
    [
      s.time.toFixed(2),
      s.pressure.toFixed(2),
      s.velocity.toFixed(2),
      s.theoreticalVelocity.toFixed(2),
      s.viscosity.toFixed(2),
      s.occlusion.toFixed(2),
      s.shearStress.toFixed(3),
    ].join(','),
  );
  return [meta, header, ...rows].join('\n');
}

export function buildLabReportJson(input: {
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  history: ReadonlyArray<TelemetrySample>;
  env: BiophysicsEnvParams;
  p50MmHg: number;
  delayResult: DelayTimeResult;
}): string {
  const payload = {
    application: 'Sickle-Mut 3D',
    exportedAt: new Date().toISOString(),
    geneReference: 'HBB NM_000518.5:c.20A>T (p.Glu7Val / classic Glu6Val)',
    parameters: input.params,
    biophysicsEnvironment: input.env,
    biophysicsOutputs: {
      p50MmHg: input.p50MmHg,
      eatonHofrichterDelaySec: input.delayResult.delaySec,
      supersaturationRatio: input.delayResult.supersaturation,
      effectiveDeoxyHbSConcGdL: input.delayResult.effectiveConcGdL,
      solubilityGdL: input.delayResult.solubilityGdL,
      riskLevel: input.delayResult.risk,
    },
    currentMetrics: input.metrics,
    telemetrySamples: input.history,
    validationReport: buildScientificValidationReport(),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadTelemetryCsv(
  history: ReadonlyArray<TelemetrySample>,
  params: SimulationParams,
): boolean {
  if (typeof Blob === 'undefined') return false;
  const csv = buildTelemetryCsv(history, params);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  triggerDownload(url, `sickle-mut-telemetri-${Date.now()}.csv`, true);
  return true;
}

export function downloadLabReportJson(
  input: Parameters<typeof buildLabReportJson>[0],
): boolean {
  if (typeof Blob === 'undefined') return false;
  const json = buildLabReportJson(input);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
  triggerDownload(url, `sickle-mut-laporan-${Date.now()}.json`, true);
  return true;
}

export function downloadDataUrlPng(dataUrl: string, scale: 1 | 2): boolean {
  if (!dataUrl || typeof document === 'undefined') return false;
  triggerDownload(dataUrl, `sickle-mut-3d-${scale}x-${Date.now()}.png`, false);
  return true;
}
