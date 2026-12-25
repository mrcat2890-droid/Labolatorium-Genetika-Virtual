import {
  HBA_P50_MMHG,
  HBS_P50_MMHG,
  HILL_COOPERATIVITY_N,
  SimulationParams,
  computeHillOxygenSaturation,
  computeInverseHillPO2,
} from './hemodynamics';

export const HBF_P50_MMHG = 19.0;
export const CAPILLARY_TRANSIT_TIME_SEC = 1.0;
export const EATON_HOFRICHTER_EXPONENT = 30;

export interface BiophysicsEnvParams {
  /** Arterial/capillary blood pH (7.10 - 7.60, normal 7.40) */
  pH: number;
  /** Core temperature in °C (35.0 - 40.5, normal 37.0) */
  temperatureC: number;
  /** Relative intracellular 2,3-BPG multiplier (0.7 - 1.8, normal 1.0) */
  bpgRatio: number;
  /** Fetal hemoglobin HbF fraction in % (0 - 40, baseline adult < 1%) */
  hbfPercent: number;
  /** Mean corpuscular hemoglobin concentration MCHC in g/dL (29 - 38, normal ~34) */
  mchcGdL: number;
}

export const DEFAULT_BIOPHYSICS_ENV: BiophysicsEnvParams = {
  pH: 7.4,
  temperatureC: 37.0,
  bpgRatio: 1.0,
  hbfPercent: 0,
  mchcGdL: 34.0,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes effective P50 (mmHg) blending HbA/HbS/HbF baseline with logarithmic
 * Bohr (pH), temperature, and 2,3-BPG physiological shift coefficients.
 */
export function computeEffectiveP50(
  hbsPercent: number,
  env: BiophysicsEnvParams,
): number {
  const sFrac = clamp(hbsPercent / 100, 0, 1);
  const fFrac = clamp(env.hbfPercent / 100, 0, 0.45);
  const aFrac = Math.max(0, 1 - fFrac);

  const adultBaseP50 = HBA_P50_MMHG + (HBS_P50_MMHG - HBA_P50_MMHG) * sFrac * (1 - 0.5 * fFrac);
  const baseP50 = adultBaseP50 * aFrac + HBF_P50_MMHG * fFrac;

  const pH = clamp(env.pH, 7.0, 7.7);
  const temp = clamp(env.temperatureC, 34, 42);
  const bpg = clamp(env.bpgRatio, 0.5, 2.0);

  // Standard textbook/Kelman logarithmic shift exponents
  const deltaLogP50 =
    -0.48 * (pH - 7.4) +
    0.024 * (temp - 37.0) +
    0.045 * (bpg - 1.0);

  const shifted = baseP50 * Math.pow(10, deltaLogP50);
  return Number(clamp(shifted, 12, 58).toFixed(1));
}

export interface CurvePoint {
  pO2: number;
  satPct: number;
}

/**
 * Generates Hill dissociation curve sample points from pO2 = 0 to 100 mmHg.
 */
export function sampleDissociationCurve(
  p50MmHg: number,
  steps = 40,
): CurvePoint[] {
  const pts: CurvePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const pO2 = (i / steps) * 100;
    const satPct = computeHillOxygenSaturation(pO2, p50MmHg, HILL_COOPERATIVITY_N) * 100;
    pts.push({ pO2, satPct });
  }
  return pts;
}

export function pO2ToSpO2Pct(pO2MmHg: number, p50MmHg: number): number {
  const raw = computeHillOxygenSaturation(
    clamp(pO2MmHg, 0, 100),
    p50MmHg,
    HILL_COOPERATIVITY_N,
  ) * 100;
  return Math.round(clamp(raw, 55, 100));
}

export function spO2PctToPO2(spO2Pct: number, p50MmHg: number): number {
  return Number(
    clamp(
      computeInverseHillPO2(clamp(spO2Pct, 55, 99.5) / 100, p50MmHg, HILL_COOPERATIVITY_N),
      10,
      100,
    ).toFixed(1),
  );
}

export type DelayRiskLevel = 'safe' | 'critical' | 'high';

export interface DelayTimeResult {
  /** Estimated homogeneous nucleation delay time t_d in seconds (clamped 0.005 .. 999) */
  delaySec: number;
  /** Supersaturation ratio S = c / c_s */
  supersaturation: number;
  /** Intracellular deoxy-HbS polymerizing concentration (g/dL) */
  effectiveConcGdL: number;
  /** Effective equilibrium solubility c_s (g/dL) */
  solubilityGdL: number;
  /** Deoxygenated hemoglobin fraction at current pO2/P50 */
  deoxyFraction: number;
  /** Risk comparing t_d against 1.0 s microvascular transit window */
  risk: DelayRiskLevel;
  label: string;
}

/**
 * Educational calibrated kinetic model based on Eaton & Hofrichter (1987, 1990):
 *   t_d = t_ref * (c_s / c)^n  with n ≈ 30
 * Comparing t_d against capillary transit time (~0.5–1.5 s, center 1.0 s) illustrates
 * why even slight reductions in MCHC (hydration) or HbF induction drastically delay sickling.
 */
export function computePolymerizationDelayTime(
  params: Pick<SimulationParams, 'deformationSeverity' | 'oxygenSaturation'>,
  env: BiophysicsEnvParams,
): DelayTimeResult {
  const p50 = computeEffectiveP50(params.deformationSeverity, env);
  const pO2 = spO2PctToPO2(params.oxygenSaturation, p50);
  const oxyFrac = computeHillOxygenSaturation(pO2, p50, HILL_COOPERATIVITY_N);
  const deoxyFrac = clamp(1 - oxyFrac, 0.01, 0.99);

  const hbsFrac = clamp(params.deformationSeverity / 100, 0, 1);
  const hbfFrac = clamp(env.hbfPercent / 100, 0, 0.45);
  const mchc = clamp(env.mchcGdL, 28, 40);

  // Classic Eaton & Hofrichter framework with full n = 30 supersaturation exponent:
  // - Total intracellular HbS concentration c drops directly with HbF replacement & lower MCHC (hydration).
  // - Solubility c_s(s) rises steeply with oxygen saturation s (oxy R-state destabilizes deoxy-HbS fibers),
  //   with HbF anti-polymerization interference, slightly higher pH, and lower temperature.
  const effectiveConcGdL = Number(
    (mchc * hbsFrac * Math.max(0.05, 1 - hbfFrac)).toFixed(2),
  );

  const tempSolOffset = (37.0 - clamp(env.temperatureC, 34, 42)) * 0.45;
  const pHSolOffset = (clamp(env.pH, 7.0, 7.7) - 7.4) * 4.5;
  const solubilityGdL = Number(
    clamp(
      16.5 + 18.0 * oxyFrac * oxyFrac + hbfFrac * 8.5 + tempSolOffset + pHSolOffset,
      14.0,
      44.0,
    ).toFixed(2),
  );

  if (hbsFrac < 0.05) {
    return {
      delaySec: 999,
      supersaturation: 0,
      effectiveConcGdL,
      solubilityGdL,
      deoxyFraction: deoxyFrac,
      risk: 'safe',
      label: 'Tidak Menyabit (HbAA)',
    };
  }

  // Normalized supersaturation ratio S = c / c_s raised to exact n = 30 power
  const supersaturation = Number(Math.max(0.05, effectiveConcGdL / solubilityGdL).toFixed(2));
  const tRefSec = 1.65;
  const rawTd = tRefSec * Math.pow(1 / supersaturation, EATON_HOFRICHTER_EXPONENT);
  const delaySec = Number(clamp(rawTd, 0.005, 999).toFixed(3));

  let risk: DelayRiskLevel = 'safe';
  let label = 'Aman Melintas (>1,5 dtk)';
  if (delaySec < 0.5) {
    risk = 'high';
    label = 'Sangat Berisiko (<0,5 dtk)';
  } else if (delaySec <= 1.5) {
    risk = 'critical';
    label = 'Zona Kritis Transit (0,5–1,5 dtk)';
  }

  return {
    delaySec,
    supersaturation,
    effectiveConcGdL,
    solubilityGdL,
    deoxyFraction: deoxyFrac,
    risk,
    label,
  };
}

export interface ClinicalIntervention {
  id: 'oxygen' | 'hydration' | 'hydroxyurea';
  label: string;
  targetNote: string;
  mechanism: string;
  apply: (
    currentParams: SimulationParams,
    currentEnv: BiophysicsEnvParams,
  ) => { params: SimulationParams; env: BiophysicsEnvParams };
}

/**
 * Evidence-based educational interventions aligned with NIH / ASH guidelines.
 */
export const CLINICAL_INTERVENTIONS: ReadonlyArray<ClinicalIntervention> = [
  {
    id: 'oxygen',
    label: 'Oksigenasi',
    targetNote: 'Target SpO₂ ≥ 95%',
    mechanism:
      'Suplementasi O₂ menjaga hemoglobin di keadaan R (oksi), mengurangi fraksi deoxy-HbS sehingga menekan polimerisasi akut.',
    apply: (p, env) => ({
      params: { ...p, oxygenSaturation: Math.max(p.oxygenSaturation, 97) },
      env: { ...env },
    }),
  },
  {
    id: 'hydration',
    label: 'Hidrasi IV',
    targetNote: 'MCHC↓ · Viskositas↓',
    mechanism:
      'Cairan pemeliharaan menurunkan dehidrasi sel & MCHC sehingga memperpanjang delay time (t_d) secara eksponensial tanpa over-hidrasi.',
    apply: (p, env) => ({
      params: {
        ...p,
        hematocrit: Math.max(30, p.hematocrit - 5),
        oxygenSaturation: Math.min(100, Math.max(p.oxygenSaturation, 86)),
      },
      env: {
        ...env,
        mchcGdL: Math.max(30.5, Number((env.mchcGdL - 2.5).toFixed(1))),
      },
    }),
  },
  {
    id: 'hydroxyurea',
    label: 'Hidroksiurea',
    targetNote: 'Induksi HbF ~20%',
    mechanism:
      'Mengaktifkan ekspresi γ-globin (HbF ≥15–20%), menurunkan MCHC & menaikkan MCV sehingga menghambat nukleasi serat deoxy-HbS.',
    apply: (p, env) => ({
      params: {
        ...p,
        deformationSeverity: Math.max(18, Math.round(p.deformationSeverity * 0.52)),
        oxygenSaturation: Math.min(100, Math.max(p.oxygenSaturation, 92)),
      },
      env: {
        ...env,
        hbfPercent: Math.max(env.hbfPercent, 20),
        mchcGdL: Math.min(env.mchcGdL, 31.5),
      },
    }),
  },
];
