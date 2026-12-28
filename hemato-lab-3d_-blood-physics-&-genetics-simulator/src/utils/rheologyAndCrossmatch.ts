import { BLOOD_DATA, BloodType } from '../data/bloodSystem';

/**
 * Standard physiological whole-blood rheology parameters (Hct = 45%, T = 37 °C)
 * References: Cho & Kensey (1991) Biorheology; Chien et al. (1966) Science.
 */
export const CARREAU_YASUDA_PARAMS = {
  mu0Cp: 56.0, // 0.056 Pa·s (zero-shear viscosity)
  muInfCp: 3.45, // 0.00345 Pa·s (infinite-shear viscosity)
  lambdaSec: 3.313, // relaxation time (s)
  n: 0.3568, // power-law index (shear-thinning)
  a: 2.0, // transition parameter
} as const;

export const CASSON_PARAMS = {
  yieldStressPa: 0.004, // 0.04 dyn/cm^2
  muCassonPaS: 0.0032, // 3.2 cP (mPa·s)
} as const;

/** Carreau-Yasuda apparent blood viscosity in cP (mPa·s) for shear rate γ̇ (s⁻¹). */
export function computeCarreauYasudaCp(shearRate: number): number {
  const g = Math.max(0.1, shearRate);
  const { mu0Cp, muInfCp, lambdaSec, n, a } = CARREAU_YASUDA_PARAMS;
  const term = Math.pow(1 + Math.pow(lambdaSec * g, a), (n - 1) / a);
  return muInfCp + (mu0Cp - muInfCp) * term;
}

/** Casson apparent blood viscosity in cP (mPa·s) for shear rate γ̇ (s⁻¹). */
export function computeCassonCp(shearRate: number): number {
  const g = Math.max(0.1, shearRate);
  const { yieldStressPa, muCassonPaS } = CASSON_PARAMS;
  const sqrtMu = Math.sqrt(yieldStressPa / g) + Math.sqrt(muCassonPaS);
  const muPaS = sqrtMu * sqrtMu;
  return muPaS * 1000; // Pa·s -> mPa·s (cP)
}

export function getFlowShearRegimeLabel(shearRate: number): {
  label: string;
  zone: 'stasis' | 'venous' | 'arterial';
} {
  if (shearRate < 10) {
    return { label: 'Stasis / Rouleaux', zone: 'stasis' };
  }
  if (shearRate < 100) {
    return { label: 'Venula / Arteri Besar', zone: 'venous' };
  }
  return { label: 'Arteriol / Kapiler', zone: 'arterial' };
}

/** Map shear rate (1–1000 s⁻¹ on log scale) to shearStressLevel slider (0–1). */
export function shearRateToSlider(shearRate: number): number {
  const clamped = Math.max(1, Math.min(1000, shearRate));
  const norm = Math.log10(clamped) / 3; // 0..1
  return Math.max(0, Math.min(1, Number(norm.toFixed(2))));
}

/** Map slider (0–1) to shear rate on log scale (1–1000 s⁻¹) for plotting. */
export function sliderToShearRate(slider: number): number {
  const clamped = Math.max(0, Math.min(1, slider));
  return Math.round(Math.pow(10, clamped * 3));
}

export interface ForwardReverseTypingReport {
  bloodType: BloodType;
  forward: {
    antiA: boolean;
    antiB: boolean;
    antiD: boolean;
    inferredAbo: 'A' | 'B' | 'AB' | 'O';
    inferredRh: '+' | '-';
  };
  reverseExpected: {
    cellA1: boolean;
    cellB: boolean;
    cellOControl: boolean;
    inferredAbo: 'A' | 'B' | 'AB' | 'O';
  };
  reverseObserved: {
    cellA1: boolean;
    cellB: boolean;
    cellOControl: boolean;
    inferredAbo: 'A' | 'B' | 'AB' | 'O' | 'TIDAK_VALID';
  };
  isConcordant: boolean;
  discrepancyType: 'NONE' | 'MISSING_ANTIBODY' | 'UNEXPECTED_REACTIVITY' | 'CONTROL_POSITIVE';
  summary: string;
  resolutionTip: string;
}

function inferAboFromReverse(cellA1: boolean, cellB: boolean): 'A' | 'B' | 'AB' | 'O' {
  if (cellA1 && cellB) return 'O';
  if (!cellA1 && cellB) return 'A';
  if (cellA1 && !cellB) return 'B';
  return 'AB';
}

/**
 * Standard blood-bank Forward Typing (Anti-A/B/D vs patient RBCs)
 * paired with Reverse / Serum Typing (patient plasma vs reagent A1, B, and O control RBCs).
 */
export function computeTypingConfirmation(
  bloodType: BloodType,
  observedOverride?: { cellA1?: boolean; cellB?: boolean; cellOControl?: boolean },
): ForwardReverseTypingReport {
  const spec = BLOOD_DATA[bloodType];
  const antiA = spec.antigens.includes('A');
  const antiB = spec.antigens.includes('B');
  const antiD = spec.antigens.includes('D');

  const expCellA1 = spec.antibodies.includes('Anti-A');
  const expCellB = spec.antibodies.includes('Anti-B');

  const obsCellA1 = observedOverride?.cellA1 ?? expCellA1;
  const obsCellB = observedOverride?.cellB ?? expCellB;
  const obsCellO = observedOverride?.cellOControl ?? false;

  const expRevAbo = inferAboFromReverse(expCellA1, expCellB);
  const obsRevAbo = obsCellO ? 'TIDAK_VALID' : inferAboFromReverse(obsCellA1, obsCellB);

  const isConcordant = !obsCellO && obsCellA1 === expCellA1 && obsCellB === expCellB;

  if (obsCellO) {
    return {
      bloodType,
      forward: { antiA, antiB, antiD, inferredAbo: spec.aboPheno, inferredRh: spec.rh },
      reverseExpected: { cellA1: expCellA1, cellB: expCellB, cellOControl: false, inferredAbo: expRevAbo },
      reverseObserved: { cellA1: obsCellA1, cellB: obsCellB, cellOControl: true, inferredAbo: 'TIDAK_VALID' },
      isConcordant: false,
      discrepancyType: 'CONTROL_POSITIVE',
      summary: 'Kontrol Sel O positif (+): diduga autoantibodi dingin (Anti-I/IH) atau rouleaux protein plasma.',
      resolutionTip: 'Lakukan teknik pre-warming (37°C) atau saline replacement dan tunda rilis darah non-O sampai terselesaikan.',
    };
  }

  if (isConcordant) {
    return {
      bloodType,
      forward: { antiA, antiB, antiD, inferredAbo: spec.aboPheno, inferredRh: spec.rh },
      reverseExpected: { cellA1: expCellA1, cellB: expCellB, cellOControl: false, inferredAbo: expRevAbo },
      reverseObserved: { cellA1: obsCellA1, cellB: obsCellB, cellOControl: false, inferredAbo: obsRevAbo },
      isConcordant: true,
      discrepancyType: 'NONE',
      summary: `Konkordan: Forward (${spec.aboPheno}${spec.rh}) sesuai dengan Reverse serum (${obsRevAbo}).`,
      resolutionTip: 'Konfirmasi ganda bank darah terpenuhi sesuai Hukum Landsteiner. Siap uji silang mayor (crossmatch).',
    };
  }

  const missingAb =
    (expCellA1 && !obsCellA1) || (expCellB && !obsCellB);

  return {
    bloodType,
    forward: { antiA, antiB, antiD, inferredAbo: spec.aboPheno, inferredRh: spec.rh },
    reverseExpected: { cellA1: expCellA1, cellB: expCellB, cellOControl: false, inferredAbo: expRevAbo },
    reverseObserved: { cellA1: obsCellA1, cellB: obsCellB, cellOControl: false, inferredAbo: obsRevAbo },
    isConcordant: false,
    discrepancyType: missingAb ? 'MISSING_ANTIBODY' : 'UNEXPECTED_REACTIVITY',
    summary: missingAb
      ? `Diskrepansi Grup I (Antibodi hilang/lemah): Forward ${spec.aboPheno}, sedangkan Reverse terbaca ${obsRevAbo}.`
      : `Diskrepansi Reaktivitas Tak Terduga: Forward ${spec.aboPheno}, sedangkan Reverse bereaksi menjadi ${obsRevAbo}.`,
    resolutionTip: missingAb
      ? 'Periksa usia (neonatus/lansia) atau hipogamaglobulinemia; inkubasi suhu ruang/4°C disertai kontrol Sel O & autokontrol. Darurat: PRC O−.'
      : 'Pertimbangkan subgrup A₂ dengan Anti-A₁ alami atau aloantibodi dingin; uji ulang dengan lektin Anti-A₁ & Sel A₂.',
  };
}

export interface HdnRiskCalibration {
  level: 'NONE' | 'MODERATE' | 'HIGH';
  scorePct: number;
  milestones: { timing: string; action: string }[];
  antiDNote: string;
}

export function calibrateHdnRisk(
  motherRhNeg: boolean,
  fatherRhGeno: 'DD' | 'Dd' | 'dd',
): HdnRiskCalibration {
  if (!motherRhNeg || fatherRhGeno === 'dd') {
    return {
      level: 'NONE',
      scorePct: 0,
      milestones: [
        { timing: 'Trimester 1', action: 'Skrining ABO/Rh & tes Coombs indirek (IAT) rutin.' },
      ],
      antiDNote: 'Tidak diperlukan profilaksis RhoGAM rutin karena tidak ada inkompatibilitas antigen D.',
    };
  }

  const isHomozygous = fatherRhGeno === 'DD';
  return {
    level: isHomozygous ? 'HIGH' : 'MODERATE',
    scorePct: isHomozygous ? 100 : 50,
    milestones: [
      { timing: 'Minggu 12–16', action: 'Skrining antibodi maternal (IAT) untuk memastikan belum tersensitisasi.' },
      { timing: 'Minggu 28', action: 'Injeksi profilaksis RhoGAM (300 μg IgG Anti-D pasif) antenatal rutin.' },
      { timing: '≤72 Jam Pasca Lahir', action: 'Dosis ulang RhoGAM bila bayi terbukti Rh+ (atau setelah trauma/amniosentesis).' },
    ],
    antiDNote: isHomozygous
      ? 'Ayah homozigot DD → 100% janin Rh+. Pengawasan profilaksis RhoGAM wajib ketat.'
      : 'Ayah heterozigot Dd → 50% peluang janin Rh+. Konfirmasi golongan Rh bayi saat lahir untuk dosis pascapersalinan.',
  };
}