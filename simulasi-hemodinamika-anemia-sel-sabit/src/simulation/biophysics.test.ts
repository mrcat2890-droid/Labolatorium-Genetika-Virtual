import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLINICAL_INTERVENTIONS,
  DEFAULT_BIOPHYSICS_ENV,
  HBF_P50_MMHG,
  computeEffectiveP50,
  computePolymerizationDelayTime,
  pO2ToSpO2Pct,
  sampleDissociationCurve,
  spO2PctToPO2,
} from './biophysics';
import { CLINICAL_PRESETS, computeHemodynamicMetrics } from './hemodynamics';
import { buildLabReportJson, buildTelemetryCsv } from '../utils/labExport';

test('computeEffectiveP50 models Bohr pH, temperature, 2,3-BPG, HbS, and HbF shifts accurately', () => {
  const normalP50 = computeEffectiveP50(0, DEFAULT_BIOPHYSICS_ENV);
  assert.ok(Math.abs(normalP50 - 26.8) < 0.2, `Expected ~26.8, got ${normalP50}`);

  const hbsP50 = computeEffectiveP50(100, DEFAULT_BIOPHYSICS_ENV);
  assert.ok(hbsP50 > normalP50 + 4, `Expected HbS right shift, got ${hbsP50}`);

  // Acidosis (low pH), fever, elevated 2,3-BPG shift RIGHT (higher P50)
  const rightShift = computeEffectiveP50(0, {
    ...DEFAULT_BIOPHYSICS_ENV,
    pH: 7.2,
    temperatureC: 39.0,
    bpgRatio: 1.5,
  });
  assert.ok(rightShift > normalP50 + 5);

  // HbF left-shifts toward 19.0 mmHg
  const hbfShift = computeEffectiveP50(0, {
    ...DEFAULT_BIOPHYSICS_ENV,
    hbfPercent: 35,
  });
  assert.ok(hbfShift < normalP50 - 2 && hbfShift > HBF_P50_MMHG - 1);

  // Curve round-trip check
  const curve = sampleDissociationCurve(normalP50, 20);
  assert.equal(curve.length, 21);
  assert.ok(curve[0].satPct < 0.1 && curve[20].satPct > 95);
  const pO2 = spO2PctToPO2(90, normalP50);
  assert.ok(Math.abs(pO2ToSpO2Pct(pO2, normalP50) - 90) <= 1);
});

test('Eaton & Hofrichter delay time distinguishes safe HbAA, HbF/hydration benefit, and high-risk HbSS hypoxia', () => {
  const hbaa = computePolymerizationDelayTime(
    { deformationSeverity: 0, oxygenSaturation: 98 },
    DEFAULT_BIOPHYSICS_ENV,
  );
  assert.equal(hbaa.risk, 'safe');
  assert.ok(hbaa.delaySec >= 100);

  const hbssCrisis = computePolymerizationDelayTime(
    { deformationSeverity: 86, oxygenSaturation: 72 },
    DEFAULT_BIOPHYSICS_ENV,
  );
  assert.ok(hbssCrisis.delaySec < 1.5, `Expected short delay in crisis, got ${hbssCrisis.delaySec}`);
  assert.ok(hbssCrisis.supersaturation > 0.9);

  // Hydroxyurea HbF + lower MCHC dramatically lengthens delay time!
  const treated = computePolymerizationDelayTime(
    { deformationSeverity: 86, oxygenSaturation: 72 },
    { ...DEFAULT_BIOPHYSICS_ENV, hbfPercent: 25, mchcGdL: 31 },
  );
  assert.ok(treated.delaySec > hbssCrisis.delaySec * 10);
});

test('Clinical interventions improve physiological targets cleanly', () => {
  const crisis = CLINICAL_PRESETS[2].params;
  const oxy = CLINICAL_INTERVENTIONS.find((i) => i.id === 'oxygen')!.apply(crisis, DEFAULT_BIOPHYSICS_ENV);
  assert.ok(oxy.params.oxygenSaturation >= 95);

  const hyd = CLINICAL_INTERVENTIONS.find((i) => i.id === 'hydration')!.apply(crisis, DEFAULT_BIOPHYSICS_ENV);
  assert.ok(hyd.env.mchcGdL < DEFAULT_BIOPHYSICS_ENV.mchcGdL);
  assert.ok(hyd.params.hematocrit < crisis.hematocrit);

  const hu = CLINICAL_INTERVENTIONS.find((i) => i.id === 'hydroxyurea')!.apply(crisis, DEFAULT_BIOPHYSICS_ENV);
  assert.ok(hu.env.hbfPercent >= 20);
  assert.ok(hu.params.deformationSeverity < crisis.deformationSeverity);
});

test('CSV & JSON export builders serialize valid RFC-4180 telemetry and scientific report', () => {
  const params = CLINICAL_PRESETS[1].params;
  const metrics = computeHemodynamicMetrics(params, 0, 2, 104, 0.3);
  const sample = [
    {
      time: 1.5,
      pressure: 118,
      velocity: 18.2,
      theoreticalVelocity: 22.1,
      viscosity: 5.2,
      occlusion: 8.5,
      shearStress: 3.4,
    },
  ];
  const csv = buildTelemetryCsv(sample, params);
  assert.match(csv, /time_s,pressure_mmHg,velocity_mm_s/);
  assert.match(csv, /1\.50,118\.00,18\.20/);

  const json = buildLabReportJson({
    params,
    metrics,
    history: sample,
    env: DEFAULT_BIOPHYSICS_ENV,
    p50MmHg: 28.9,
    delayResult: computePolymerizationDelayTime(params, DEFAULT_BIOPHYSICS_ENV),
  });
  const parsed = JSON.parse(json) as { geneReference: string; validationReport: unknown[] };
  assert.match(parsed.geneReference, /NM_000518\.5/);
  assert.ok(Array.isArray(parsed.validationReport) && parsed.validationReport.length >= 6);
});
