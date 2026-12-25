import { SICKLED_DEFORMATION_THRESHOLD } from './morphology';

export interface SimulationParams {
  /** Systolic arterial pressure in mmHg (60 - 180) */
  bloodPressure: number;
  /** Genetic HbS deformation severity in % (0 = HbAA normal, 35 = HbAS carrier, 85+ = HbSS crisis) */
  deformationSeverity: number;
  /** Capillary oxygen saturation SpO2 in % (55 - 100) */
  oxygenSaturation: number;
  /** Hematocrit volume fraction in % (25 - 60) */
  hematocrit: number;
  /** Simulation playback speed multiplier (0.25 - 2.0) */
  timeScale: number;
}

export interface ClinicalPreset {
  id: string;
  label: string;
  genotype: string;
  description: string;
  params: SimulationParams;
}

export const CLINICAL_PRESETS: ClinicalPreset[] = [
  {
    id: 'normal',
    label: 'Normal (HbAA)',
    genotype: 'HbAA',
    description: 'Eritrosit bikonkaf elastis, aliran laminar Poiseuille optimal.',
    params: {
      bloodPressure: 120,
      deformationSeverity: 0,
      oxygenSaturation: 98,
      hematocrit: 42,
      timeScale: 1.0,
    },
  },
  {
    id: 'carrier',
    label: 'Carrier (HbAS)',
    genotype: 'HbAS',
    description: 'Heterozigot pembawa sifat (~35% HbS), hambatan ringan saat hipoksia.',
    params: {
      bloodPressure: 122,
      deformationSeverity: 36,
      oxygenSaturation: 90,
      hematocrit: 40,
      timeScale: 1.0,
    },
  },
  {
    id: 'crisis',
    label: 'Krisis HbSS',
    genotype: 'HbSS',
    description: 'Polimerisasi HbS masif, viskositas melonjak & vaso-oklusi kapiler.',
    params: {
      bloodPressure: 108,
      deformationSeverity: 86,
      oxygenSaturation: 72,
      hematocrit: 34,
      timeScale: 1.0,
    },
  },
  {
    id: 'hypertension_sickle',
    label: 'Hipertensi + HbS',
    genotype: 'HbSS',
    description: 'Tekanan tinggi mendorong eritrosit kaku dengan tegangan geser dinding ekstrem.',
    params: {
      bloodPressure: 165,
      deformationSeverity: 72,
      oxygenSaturation: 78,
      hematocrit: 46,
      timeScale: 1.0,
    },
  },
];

export type PerfusionStatus = 'optimal' | 'impaired' | 'occlusion';

export const OCCLUSION_CRISIS_THRESHOLD = 42;
export const IMPAIRED_OCCLUSION_THRESHOLD = 14;
export const IMPAIRED_VISCOSITY_THRESHOLD = 7.2;
export const IMPAIRED_SICKLED_THRESHOLD = 25;

export interface HemodynamicMetrics {
  /** Instantaneous pulsatile pressure (mmHg) */
  instantPressure: number;
  /** Mean arterial pressure (mmHg) */
  meanArterialPressure: number;
  /** Effective blood viscosity (cP / mPa·s) */
  effectiveViscosity: number;
  /** Actual mean blood flow velocity (mm/s, scales as R_eff^2 under Poiseuille) */
  flowVelocity: number;
  /** Theoretical laminar Newtonian velocity without occlusion (mm/s) */
  theoreticalVelocity: number;
  /** Relative volumetric flow rate index normalized to healthy=1.0 (scales as R_eff^4) */
  volumetricFlowRate: number;
  /** Vascular lumen occlusion percentage (0 - 96%) */
  occlusionPercent: number;
  /** Active sickled erythrocyte fraction (0 - 100%, based on SICKLED_DEFORMATION_THRESHOLD) */
  sickledPercent: number;
  /** Wall shear stress in stenosis zone (Pa, exact 4 * mu * v / R_eff, 0 when v = 0) */
  wallShearStress: number;
  /** Deoxy-HbS intracellular polymerization index (0 - 100%) */
  polymerizationIndex: number;
  /** Number of erythrocytes currently lodged in vaso-occlusive thrombus */
  trappedCellCount: number;
  /** Total erythrocytes simulated */
  totalCellCount: number;
  /** Clinical perfusion status */
  status: PerfusionStatus;
}

export interface TelemetrySample {
  time: number;
  pressure: number;
  velocity: number;
  theoreticalVelocity: number;
  viscosity: number;
  occlusion: number;
  shearStress: number;
}

export interface ErythrocyteAgent {
  id: number;
  /** Position along vessel axis [-VESSEL_HALF_LENGTH, +VESSEL_HALF_LENGTH] */
  x: number;
  /** Radial offset y */
  y: number;
  /** Radial offset z */
  z: number;
  /** Preferred radial fraction [0, 0.88] */
  radialFrac: number;
  /** Polar angle around vessel centerline */
  theta: number;
  /** Target angular drift */
  thetaVel: number;
  /** Current axial velocity (units/s) */
  vx: number;
  /** Base genetic susceptibility to sickling [0, 1] */
  susceptibility: number;
  /** Instantaneous morphologic deformation [0 = biconcave, 1 = rigid crescent sickle] */
  deformation: number;
  /** Local oxygen binding [0 = deoxy, 1 = oxy] */
  oxygen: number;
  /** Euler rotation angles */
  rx: number;
  ry: number;
  rz: number;
  /** Tumbling angular velocity */
  vrx: number;
  vry: number;
  vrz: number;
  /** Uniform per-cell scale variance (0.88 - 1.12) */
  scale: number;
  /** Whether cell is currently adhered/lodged in vaso-occlusive clot */
  stuck: boolean;
  /** How strongly stuck [0..1] */
  adhesionStrength: number;
  /** Anchor coordinates when stuck */
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  /** Individual oscillation phase */
  phase: number;
}

export const VESSEL_LENGTH = 26;
export const VESSEL_HALF_LENGTH = VESSEL_LENGTH / 2;
export const VESSEL_BASE_RADIUS = 3.15;
export const STENOSIS_CENTER_X = 1.6;
export const STENOSIS_WIDTH = 3.6;
export const STENOSIS_DEPTH = 0.34; // 34% radial constriction at microvascular sphincter
export const ARTERIOLE_PHYSICAL_RADIUS_UM = 65; // physical resistance-arteriole radius in µm (130 µm diameter)
export const VENOUS_BACK_PRESSURE_MMHG = 12;
export const VELOCITY_WORLD_TO_MM = 3.6; // unified conversion factor: world units/s -> mm/s

// Hill oxyhemoglobin dissociation constants
export const HILL_COOPERATIVITY_N = 2.7;
export const HBA_P50_MMHG = 26.8;
export const HBS_P50_MMHG = 32.5;

function clampVal(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Shared heart rate mapping (58 - 108 BPM) synchronized across visual pulsatility and Web Audio.
 */
export function computeHeartRateBpm(systolicMmHg: number): number {
  const bp = clampVal(systolicMmHg, 60, 180);
  const bpNorm = (bp - 60) / 120;
  return Number((58 + bpNorm * 50).toFixed(1));
}

/**
 * Shared vaso-occlusive clot capacity used consistently by both metrics & engine trapping.
 */
export function computeMaxClotCapacity(totalCellCount: number): number {
  return Math.max(12, Math.round(totalCellCount * 0.35));
}

/**
 * Hill oxyhemoglobin dissociation curve: S(pO2) = pO2^n / (pO2^n + P50^n).
 */
export function computeHillOxygenSaturation(
  pO2MmHg: number,
  p50MmHg = HBA_P50_MMHG,
  hillN = HILL_COOPERATIVITY_N,
): number {
  if (pO2MmHg <= 0) return 0;
  const pO2n = Math.pow(pO2MmHg, hillN);
  const p50n = Math.pow(Math.max(1e-3, p50MmHg), hillN);
  return clampVal(pO2n / (pO2n + p50n), 0, 1);
}

/**
 * Inverse Hill curve converting fractional saturation S in (0, 1) to local pO2 (mmHg).
 */
export function computeInverseHillPO2(
  saturationFrac: number,
  p50MmHg = HBA_P50_MMHG,
  hillN = HILL_COOPERATIVITY_N,
): number {
  const s = clampVal(saturationFrac, 0.01, 0.995);
  return Math.max(1e-3, p50MmHg) * Math.pow(s / (1 - s), 1 / hillN);
}

/**
 * Returns local inner lumen radius at axial coordinate x.
 * Models a realistic smooth microvascular precapillary constriction.
 */
export function vesselRadiusAt(x: number): number {
  const dx = (x - STENOSIS_CENTER_X) / STENOSIS_WIDTH;
  const constriction = STENOSIS_DEPTH * Math.exp(-dx * dx);
  return VESSEL_BASE_RADIUS * (1 - constriction);
}

/**
 * Computes instantaneous pulsatile cardiac pressure wave (mmHg)
 * with realistic systolic upstroke and dicrotic notch.
 * Supports either elapsed time (s) or continuous accumulated normalized phase [0..1).
 */
export function computePulsatilePressure(
  systolicMmHg: number,
  timeSecOrPhase: number,
  isNormalizedPhase = false,
): {
  instant: number;
  map: number;
  diastolic: number;
  pulseFactor: number;
  bpm: number;
  phase: number;
} {
  const diastolic = Math.max(40, systolicMmHg * 0.65);
  const pulsePressure = systolicMmHg - diastolic;
  const map = diastolic + pulsePressure / 3;

  const bpm = computeHeartRateBpm(systolicMmHg);
  const heartRateHz = bpm / 60;
  const rawPhase = isNormalizedPhase ? timeSecOrPhase : timeSecOrPhase * heartRateHz;
  const phase = ((rawPhase % 1) + 1) % 1;

  // Two-harmonic arterial pulse contour with dicrotic notch around phase ~0.38
  const systolicPeak = Math.exp(-Math.pow((phase - 0.16) / 0.11, 2));
  const dicroticWave = 0.34 * Math.exp(-Math.pow((phase - 0.44) / 0.18, 2));
  const wave = Math.min(1, Math.max(0, systolicPeak + dicroticWave));

  const instant = diastolic + pulsePressure * wave;
  const pulseFactor = 0.72 + 0.52 * wave;

  return { instant, map, diastolic, pulseFactor, bpm, phase };
}

/**
 * Computes intracellular deoxy-HbS polymerization fraction [0..1]
 * using the Hill oxyhemoglobin dissociation curve (HbA P50 = 26.8 mmHg -> HbS P50 = 32.5 mmHg)
 * with physiological Bohr (pH), MCHC hydration, and HbF modulation.
 */
export function computePolymerizationFraction(
  deformationSeverity: number,
  oxygenSaturation: number,
  pH = 7.4,
  hydrationFactor = 1.0,
  hbfFraction = 0,
): number {
  const sev = clampVal(deformationSeverity / 100, 0, 1);
  if (sev <= 0.001) return 0;

  // 1. Convert systemic SpO2 to local capillary pO2 using HbA Hill dissociation reference
  const pO2 = computeInverseHillPO2(
    oxygenSaturation / 100,
    HBA_P50_MMHG,
    HILL_COOPERATIVITY_N,
  );

  // 2. Compute HbS-shifted effective P50 with Bohr & HbF modifiers
  const hbf = clampVal(hbfFraction, 0, 0.45);
  const effectiveSev = sev * (1 - 0.85 * hbf);
  const bohrShift = (7.4 - pH) * 24;
  const p50Eff = Math.max(
    18,
    HBA_P50_MMHG + (HBS_P50_MMHG - HBA_P50_MMHG) * effectiveSev + bohrShift - hbf * 6.5,
  );

  // 3. Evaluate deoxy-Hb fraction at local pO2
  const deoxyFrac = 1 - computeHillOxygenSaturation(pO2, p50Eff, HILL_COOPERATIVITY_N);

  // 4. Nonlinear polymer nucleation modulated by effective HbS concentration & MCHC hydration
  const hydration = clampVal(hydrationFactor, 0.75, 1.35);
  const nucleation = (0.28 + 0.95 * Math.pow(deoxyFrac / 0.48, 1.35)) * hydration;
  return clampVal(effectiveSev * nucleation, 0, 1);
}

/**
 * Computes effective apparent whole-blood viscosity in centipoise (cP = mPa·s).
 * Combines Quemada hematocrit/shear-thinning rheology (0.5 * k * H) with
 * microvascular Fahraeus-Lindqvist plasma-layer modulation (~130 µm arteriole).
 */
export function computeEffectiveViscosity(params: SimulationParams): number {
  const hct = clampVal(params.hematocrit / 100, 0.2, 0.65);
  const plasmaViscosity = 1.25; // cP at 37°C

  const poly = computePolymerizationFraction(
    params.deformationSeverity,
    params.oxygenSaturation,
  );

  // Relative microvascular shear rate ratio
  const shearRel = Math.max(0.25, (params.bloodPressure - VENOUS_BACK_PRESSURE_MMHG) / 108);

  // Intrinsic Quemada viscosity parameter k(H, shear, poly)
  const kNormal = 1.95 + 0.65 / (1 + Math.pow(shearRel, 0.75));
  const kSickle = kNormal + 2.25 * Math.pow(poly, 1.35);

  // Quemada bulk viscosity clamping half-packing term 0.5 * k * H <= 0.80
  const muBulk = plasmaViscosity * Math.pow(1 - Math.min(0.8, 0.5 * kSickle * hct), -2);

  // Fahraeus-Lindqvist microvascular reduction: cell-free plasma layer vanishes as rigid sickled cells marginate
  const flFactor = 0.88 + 0.12 * poly;

  return Number((muBulk * flFactor).toFixed(2));
}

/**
 * Computes Hagen-Poiseuille wall shear stress in Pascals (Pa):
 * tau_w = 4 * mu_SI * v_SI / R_SI (returns 0 when flowVelocityMmS <= 0 or effectiveRadiusUm <= 0).
 */
export function computeWallShearStress(
  effectiveViscosityCp: number,
  flowVelocityMmS: number,
  effectiveRadiusUm: number,
): number {
  if (flowVelocityMmS <= 0 || effectiveRadiusUm <= 0) return 0;
  const muSI = effectiveViscosityCp * 1e-3;
  const vSI = flowVelocityMmS * 1e-3;
  const rSI = effectiveRadiusUm * 1e-6;
  return Number(((4 * muSI * vSI) / rSI).toFixed(2));
}

/**
 * Computes theoretical and actual microvascular flow metrics using Hagen-Poiseuille scaling
 * (Q ~ R_eff^4, mean v ~ R_eff^2) and exact wall shear stress tau_w = 4 * mu * v / R_eff.
 */
export function computeHemodynamicMetrics(
  params: SimulationParams,
  timeSecOrPhase: number,
  trappedCellCount: number,
  totalCellCount: number,
  sickledFraction: number,
  isNormalizedPhase = false,
): HemodynamicMetrics {
  const pulse = computePulsatilePressure(
    params.bloodPressure,
    timeSecOrPhase,
    isNormalizedPhase,
  );
  const effectiveViscosity = computeEffectiveViscosity(params);
  const polyFrac = computePolymerizationFraction(
    params.deformationSeverity,
    params.oxygenSaturation,
  );

  // Effective precapillary driving pressure deltaP = max(8, P_instant - P_venous)
  const deltaP = Math.max(8, pulse.instant - VENOUS_BACK_PRESSURE_MMHG);
  const baselineDeltaP = 88; // healthy reference driving pressure (mmHg)
  const baselineViscosity = 4.1;
  const theoreticalVelocity =
    26.0 * (deltaP / baselineDeltaP) * (baselineViscosity / Math.max(1.5, effectiveViscosity));

  // Lumen area reduction from trapped erythrocytes at the stenosis
  const maxClotCapacity = computeMaxClotCapacity(totalCellCount);
  const rawOcclusion = Math.min(1, Math.max(0, trappedCellCount / maxClotCapacity));
  const occlusionPercent = Math.min(96, rawOcclusion * 96);

  // Effective open lumen radius fraction f = R_eff / R_0; Hagen-Poiseuille: v ~ f^2, Q ~ f^4
  const openFraction = Math.max(0.14, 1 - rawOcclusion * 0.84);
  const rawFlowVelocity = theoreticalVelocity * (openFraction * openFraction);
  const flowVelocity = Number(Math.max(0, rawFlowVelocity).toFixed(2));
  const volumetricFlowRate = Number(
    ((theoreticalVelocity / 26.0) * Math.pow(openFraction, 4)).toFixed(5),
  );

  // Exact Hagen-Poiseuille wall shear stress: tau_w = 4 * mu_SI * v_SI / R_SI (0 when v <= 0)
  const wallShearStress = computeWallShearStress(
    effectiveViscosity,
    flowVelocity,
    ARTERIOLE_PHYSICAL_RADIUS_UM * openFraction,
  );

  const sickledPercent = clampVal(sickledFraction * 100, 0, 100);

  let status: PerfusionStatus = 'optimal';
  if (occlusionPercent >= OCCLUSION_CRISIS_THRESHOLD || flowVelocity < 6.5) {
    status = 'occlusion';
  } else if (
    occlusionPercent >= IMPAIRED_OCCLUSION_THRESHOLD ||
    effectiveViscosity > IMPAIRED_VISCOSITY_THRESHOLD ||
    sickledPercent >= IMPAIRED_SICKLED_THRESHOLD
  ) {
    status = 'impaired';
  }

  return {
    instantPressure: Number(pulse.instant.toFixed(1)),
    meanArterialPressure: Number(pulse.map.toFixed(1)),
    effectiveViscosity,
    flowVelocity,
    theoreticalVelocity: Number(theoreticalVelocity.toFixed(2)),
    volumetricFlowRate,
    occlusionPercent: Number(occlusionPercent.toFixed(1)),
    sickledPercent: Number(sickledPercent.toFixed(1)),
    wallShearStress,
    polymerizationIndex: Number((polyFrac * 100).toFixed(1)),
    trappedCellCount,
    totalCellCount,
    status,
  };
}

/**
 * Deterministic PRNG (Mulberry32) so initial cell distributions and tests are reproducible.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cellEffectiveHalfExtent(cell: ErythrocyteAgent): number {
  return 0.56 * (0.86 + cell.deformation * 0.42) * cell.scale;
}

function clampCellToVesselWall(cell: ErythrocyteAgent): void {
  const maxR = Math.max(0.25, vesselRadiusAt(cell.x) - cellEffectiveHalfExtent(cell));
  const curR = Math.hypot(cell.y, cell.z);
  if (curR > maxR && curR > 1e-6) {
    const scale = maxR / curR;
    cell.y *= scale;
    cell.z *= scale;
  }
}

/**
 * Pure 3D Hemodynamics Simulation Engine managing erythrocyte trajectories,
 * sickling morphing kinetics, and vaso-occlusion formation/clearance.
 */
export class HemodynamicsEngine {
  public readonly cells: ErythrocyteAgent[] = [];
  public readonly history: TelemetrySample[] = [];
  public elapsedTime = 0;
  public cardiacPhase = 0;
  private readonly maxHistory = 140;
  private readonly initialSeed: number;
  private sampleAccumulator = 0;
  private rng: () => number;

  constructor(cellCount = 96, seed = 202605) {
    this.initialSeed = seed;
    this.rng = createSeededRandom(seed);
    this.initCells(cellCount);
  }

  private initCells(count: number): void {
    this.cells.length = 0;
    for (let i = 0; i < count; i++) {
      const frac = i / count;
      const x = -VESSEL_HALF_LENGTH + frac * VESSEL_LENGTH + (this.rng() - 0.5) * 0.6;
      const radialFrac = Math.sqrt(this.rng()) * 0.78;
      const theta = this.rng() * Math.PI * 2;
      const localR = vesselRadiusAt(x) - 0.45;
      const r = radialFrac * localR;

      this.cells.push({
        id: i,
        x,
        y: Math.sin(theta) * r,
        z: Math.cos(theta) * r,
        radialFrac,
        theta,
        thetaVel: (this.rng() - 0.5) * 0.45,
        vx: 3.5,
        susceptibility: this.rng(),
        deformation: 0,
        oxygen: 0.95,
        rx: this.rng() * Math.PI * 2,
        ry: this.rng() * Math.PI * 2,
        rz: this.rng() * Math.PI * 2,
        vrx: (this.rng() - 0.5) * 1.4,
        vry: (this.rng() - 0.5) * 1.1,
        vrz: (this.rng() - 0.5) * 1.3,
        scale: 0.88 + this.rng() * 0.24,
        stuck: false,
        adhesionStrength: 0,
        anchorX: 0,
        anchorY: 0,
        anchorZ: 0,
        phase: this.rng() * Math.PI * 2,
      });
      clampCellToVesselWall(this.cells[this.cells.length - 1]);
    }
  }

  public reset(params: SimulationParams): HemodynamicMetrics {
    this.elapsedTime = 0;
    this.cardiacPhase = 0;
    this.sampleAccumulator = 0;
    this.history.length = 0;
    this.rng = createSeededRandom(this.initialSeed);
    this.initCells(this.cells.length);
    return this.step(0.016, params);
  }

  /**
   * Evaluates current hemodynamic metrics without advancing simulation time,
   * cell trajectories, or telemetry history (safe to call while paused).
   */
  public peekMetrics(params: SimulationParams): HemodynamicMetrics {
    let trappedCount = 0;
    let sickledCount = 0;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (c.stuck) trappedCount++;
      if (c.deformation >= SICKLED_DEFORMATION_THRESHOLD) sickledCount++;
    }
    const sickledFraction =
      this.cells.length > 0 ? sickledCount / this.cells.length : 0;
    return computeHemodynamicMetrics(
      params,
      this.cardiacPhase,
      trappedCount,
      this.cells.length,
      sickledFraction,
      true,
    );
  }

  public step(rawDt: number, params: SimulationParams): HemodynamicMetrics {
    const timeScale = clampVal(params.timeScale ?? 1.0, 0.25, 2.0);
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05) * timeScale;
    this.elapsedTime += dt;

    const bpm = computeHeartRateBpm(params.bloodPressure);
    this.cardiacPhase = (this.cardiacPhase + dt * (bpm / 60)) % 1;

    const pulse = computePulsatilePressure(
      params.bloodPressure,
      this.cardiacPhase,
      true,
    );
    const viscosity = computeEffectiveViscosity(params);
    const polyFrac = computePolymerizationFraction(
      params.deformationSeverity,
      params.oxygenSaturation,
    );

    // Count currently stuck cells & find clot upstream boundary
    let trappedCount = 0;
    let clotUpstreamX = STENOSIS_CENTER_X + 1.5;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (c.stuck) {
        trappedCount++;
        if (c.x < clotUpstreamX) clotUpstreamX = c.x;
      }
    }

    const maxClotCells = computeMaxClotCapacity(this.cells.length);
    const rawOcclusion = Math.min(1, trappedCount / maxClotCells);
    const clotRatio = rawOcclusion;
    const openFraction = Math.max(0.14, 1 - rawOcclusion * 0.84);

    // Coherent Poiseuille axial speed aligned with flowVelocity / VELOCITY_WORLD_TO_MM
    const deltaP = Math.max(8, pulse.instant - VENOUS_BACK_PRESSURE_MMHG);
    const theoreticalVelocity =
      26.0 * (deltaP / 88) * (4.1 / Math.max(1.5, viscosity));
    const baseSpeed =
      (theoreticalVelocity * (openFraction * openFraction)) / VELOCITY_WORLD_TO_MM;

    // Dislodging hydrodynamic washout force rises when blood pressure is high or sickling reverses
    const washoutRate =
      Math.max(0, (params.bloodPressure - 135) / 140) * 0.55 +
      (polyFrac < 0.25 ? 2.2 : 0);

    // Upstream/downstream spatial limits for vaso-occlusive thrombus formation
    const minClotX = STENOSIS_CENTER_X - STENOSIS_WIDTH * 1.15;
    const maxClotX = STENOSIS_CENTER_X + STENOSIS_WIDTH * 0.65;

    let newTrappedCount = 0;

    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];

      // Local capillary oxygen drops along vessel & downstream of stenosis stasis (metabolic extraction)
      const axialProgress = Math.max(
        0,
        (cell.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH,
      );
      const downstreamStasisBoost =
        cell.x > STENOSIS_CENTER_X - STENOSIS_WIDTH * 0.5 ? clotRatio * 0.08 : 0;
      const axialO2Drop = axialProgress * 0.14 + downstreamStasisBoost;
      const targetO2 = Math.min(
        1,
        Math.max(0.28, params.oxygenSaturation / 100 - axialO2Drop),
      );
      cell.oxygen += (targetO2 - cell.oxygen) * Math.min(1, dt * 3.5);

      // Local deoxy-HbS polymerization coupled directly to each cell's local oxygen level
      const localPolyFrac = computePolymerizationFraction(
        params.deformationSeverity,
        cell.oxygen * 100,
      );

      // Determine each cell's target morphologic deformation based on susceptibility & local polymerization
      let targetDeform = 0;
      if (localPolyFrac > 0.02) {
        if (cell.susceptibility < localPolyFrac) {
          targetDeform = Math.min(
            1,
            0.55 +
              0.45 *
                ((localPolyFrac - cell.susceptibility) /
                  Math.max(0.15, localPolyFrac)),
          );
        } else {
          // Slight membrane stiffness even in mildly affected cells
          targetDeform = Math.max(
            0,
            (localPolyFrac - cell.susceptibility + 0.18) * 1.1,
          );
        }
      }
      // Smooth biological deformation kinetics
      const deformRate = targetDeform > cell.deformation ? 2.6 : 3.2;
      cell.deformation +=
        (targetDeform - cell.deformation) * Math.min(1, dt * deformRate);

      const localR = Math.max(
        0.25,
        vesselRadiusAt(cell.x) - cellEffectiveHalfExtent(cell),
      );

      if (cell.stuck) {
        // Check whether depolymerization or high blood pressure shears the cell free
        const releaseThreshold = washoutRate + (cell.deformation < 0.34 ? 3.5 : 0);
        cell.adhesionStrength -= releaseThreshold * dt * 0.45;

        if (cell.adhesionStrength <= 0 || params.deformationSeverity < 8) {
          cell.stuck = false;
          cell.adhesionStrength = 0;
        } else {
          newTrappedCount++;
          // Subtle hydrodynamic pulsatile shudder while trapped in thrombus
          const shudder = 0.032 * pulse.pulseFactor;
          cell.x = clampVal(
            cell.anchorX + Math.sin(this.elapsedTime * 11 + cell.phase) * shudder,
            minClotX,
            maxClotX,
          );
          cell.y =
            cell.anchorY + Math.cos(this.elapsedTime * 9 + cell.phase) * shudder;
          cell.z =
            cell.anchorZ +
            Math.sin(this.elapsedTime * 8 + cell.phase * 1.3) * shudder;
          clampCellToVesselWall(cell);
          cell.vx = 0;
          continue;
        }
      }

      // Area-normalized parabolic Hagen-Poiseuille velocity profile
      const poiseuilleProfile =
        (1 - 0.62 * cell.radialFrac * cell.radialFrac) / 0.69;

      // Clot-moderated local stenosis continuity acceleration
      const radiusRatio =
        VESSEL_BASE_RADIUS / Math.max(1.2, vesselRadiusAt(cell.x));
      const continuityBoost =
        1 + (radiusRatio * radiusRatio - 1) * (1 - clotRatio * 0.9);

      // Upstream slowdown when approaching an active vaso-occlusive thrombus
      let upstreamBrake = 1.0;
      if (trappedCount >= 3 && cell.x < clotUpstreamX + 0.8) {
        const distToClot = Math.max(0, clotUpstreamX - cell.x);
        const jamFactor = Math.min(0.86, clotRatio * 0.92);
        const proximity = Math.exp(-distToClot / 5.5);
        upstreamBrake = Math.max(0.12, 1 - jamFactor * proximity);
      }

      // Rigid sickled cells move slightly slower due to tumbling drag
      const shapeDrag = 1 - cell.deformation * 0.24;

      cell.vx =
        baseSpeed *
        poiseuilleProfile *
        continuityBoost *
        upstreamBrake *
        shapeDrag;
      cell.x += cell.vx * dt;

      // Radial migration & soft endothelial wall containment
      cell.theta += cell.thetaVel * dt * (0.6 + cell.deformation * 1.1);
      // Sickled cells migrate slightly outward (margination toward endothelial wall)
      const targetRadial = Math.min(
        0.84,
        Math.max(
          0.08,
          cell.radialFrac + (cell.deformation > 0.55 ? 0.08 : -0.02) * dt,
        ),
      );
      cell.radialFrac = targetRadial;
      const r = cell.radialFrac * localR;
      const wobble = Math.sin(this.elapsedTime * 2.4 + cell.phase) * 0.08;
      cell.y = Math.sin(cell.theta) * r + wobble;
      cell.z = Math.cos(cell.theta) * r;
      clampCellToVesselWall(cell);

      // Realistic rotation: normal RBCs align & tank-tread along flow; sickled cells tumble erratically
      const tumbleScale = 0.35 + cell.deformation * 1.8;
      cell.rx += cell.vrx * tumbleScale * dt;
      cell.ry += cell.vry * tumbleScale * dt;
      cell.rz += cell.vrz * tumbleScale * dt;

      // Check adhesion / vaso-occlusion inside bounded stenosis zone or against existing clot
      const inStenosis =
        Math.abs(cell.x - STENOSIS_CENTER_X) < STENOSIS_WIDTH * 0.72;
      const hittingClot =
        trappedCount > 0 &&
        cell.x >= Math.max(minClotX, clotUpstreamX - 1.35) &&
        cell.x <= maxClotX;

      if (
        cell.deformation >= SICKLED_DEFORMATION_THRESHOLD &&
        cell.x >= minClotX &&
        cell.x <= maxClotX &&
        (inStenosis || hittingClot) &&
        trappedCount + newTrappedCount < maxClotCells
      ) {
        const pressureResistance = Math.max(
          0.35,
          1.35 - params.bloodPressure / 200,
        );
        const wallProximityBoost = 0.5 + cell.radialFrac * 0.9;
        const stickProb =
          (hittingClot ? 3.8 : 2.1) *
          Math.max(0.06, cell.deformation - 0.32) *
          localPolyFrac *
          wallProximityBoost *
          pressureResistance *
          dt;

        if (this.rng() < stickProb) {
          // Anchor near wall or clot rim inside lumen, clamped to [minClotX, maxClotX]
          let anchorX = clampVal(cell.x, minClotX + 0.04, maxClotX - 0.04);
          const anchorMaxR = Math.max(
            0.25,
            vesselRadiusAt(anchorX) - cellEffectiveHalfExtent(cell),
          );
          const clampedR = Math.min(
            anchorMaxR * 0.92,
            Math.max(
              anchorMaxR * (trappedCount > 5 ? 0.15 : 0.45),
              Math.hypot(cell.y, cell.z),
            ),
          );
          const angle = Math.atan2(cell.y, cell.z);
          let anchorY = Math.sin(angle) * clampedR;
          let anchorZ = Math.cos(angle) * clampedR;

          // Nudge anchor away from already-stuck cells so thrombus packs side-by-side without overlap
          for (let iter = 0; iter < 3; iter++) {
            for (let k = 0; k < this.cells.length; k++) {
              const other = this.cells[k];
              if (!other.stuck || other === cell) continue;
              const dx = anchorX - other.anchorX;
              const dy = anchorY - other.anchorY;
              const dz = anchorZ - other.anchorZ;
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq < 0.85 * 0.85) {
                const d = Math.sqrt(Math.max(1e-6, dSq));
                const push = 0.86 - d;
                anchorX = clampVal(
                  anchorX + (dx / d) * push,
                  minClotX + 0.04,
                  maxClotX - 0.04,
                );
                anchorY += (dy / d) * push;
                anchorZ += (dz / d) * push;
                const localMaxR = Math.max(
                  0.25,
                  vesselRadiusAt(anchorX) - cellEffectiveHalfExtent(cell),
                );
                const rNow = Math.hypot(anchorY, anchorZ);
                if (rNow > localMaxR && rNow > 1e-6) {
                  anchorY *= localMaxR / rNow;
                  anchorZ *= localMaxR / rNow;
                }
              }
            }
          }

          cell.stuck = true;
          cell.adhesionStrength = 0.75 + cell.deformation * 0.6;
          cell.anchorX = anchorX;
          cell.anchorY = anchorY;
          cell.anchorZ = anchorZ;
          cell.x = anchorX;
          cell.y = anchorY;
          cell.z = anchorZ;
          clampCellToVesselWall(cell);
          newTrappedCount++;
        }
      }

      // Recycle cell seamlessly to arterial inlet when exiting outlet
      if (cell.x > VESSEL_HALF_LENGTH + 0.8) {
        cell.x = -VESSEL_HALF_LENGTH - 0.6;
        cell.radialFrac = Math.sqrt(this.rng()) * 0.78;
        cell.theta = this.rng() * Math.PI * 2;
        cell.stuck = false;
        cell.adhesionStrength = 0;
        const recycleR =
          cell.radialFrac *
          Math.max(0.25, vesselRadiusAt(cell.x) - cellEffectiveHalfExtent(cell));
        cell.y = Math.sin(cell.theta) * recycleR;
        cell.z = Math.cos(cell.theta) * recycleR;
      }
    }

    // Bounded pairwise steric collision avoidance (prevents free-cell overlap without displacing stuck clot)
    const minCenterDist = 0.82;
    const minCenterDistSq = minCenterDist * minCenterDist;
    const n = this.cells.length;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < n; i++) {
        const a = this.cells[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.cells[j];
          if (a.stuck && b.stuck) continue;
          const dx = b.x - a.x;
          if (Math.abs(dx) >= minCenterDist) continue;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq >= minCenterDistSq) continue;

          let nx: number;
          let ny: number;
          let nz: number;
          let overlap: number;
          if (distSq < 1e-8) {
            const angle = ((a.id * 1.7 + b.id * 2.3) % (Math.PI * 2));
            nx = 0.25;
            ny = Math.sin(angle) * 0.68;
            nz = Math.cos(angle) * 0.68;
            const len = Math.hypot(nx, ny, nz);
            nx /= len;
            ny /= len;
            nz /= len;
            overlap = minCenterDist;
          } else {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            ny = dy / dist;
            nz = dz / dist;
            overlap = minCenterDist - dist;
          }

          if (!a.stuck && !b.stuck) {
            const push = overlap * 0.52;
            a.x -= nx * push;
            a.y -= ny * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.y += ny * push;
            b.z += nz * push;
          } else if (a.stuck && !b.stuck) {
            b.x += nx * overlap;
            b.y += ny * overlap;
            b.z += nz * overlap;
          } else if (!a.stuck && b.stuck) {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            a.z -= nz * overlap;
          }
        }
      }
      // Enforce wall containment and axial bounds after each collision pass
      for (let i = 0; i < n; i++) {
        const c = this.cells[i];
        c.x = clampVal(c.x, -VESSEL_HALF_LENGTH - 0.6, VESSEL_HALF_LENGTH + 0.8);
        clampCellToVesselWall(c);
      }
    }

    // Unified sickled & trapped counts for telemetry
    let sickledCount = 0;
    let finalTrappedCount = 0;
    for (let i = 0; i < n; i++) {
      const c = this.cells[i];
      if (c.deformation >= SICKLED_DEFORMATION_THRESHOLD) sickledCount++;
      if (c.stuck) finalTrappedCount++;
    }
    const sickledFraction = n > 0 ? sickledCount / n : 0;

    const metrics = computeHemodynamicMetrics(
      params,
      this.cardiacPhase,
      finalTrappedCount,
      n,
      sickledFraction,
      true,
    );

    // Record telemetry history at ~8 Hz for crisp real-time statistical charts
    this.sampleAccumulator += dt;
    if (this.history.length === 0 || this.sampleAccumulator >= 0.12) {
      this.sampleAccumulator = 0;
      this.history.push({
        time: Number(this.elapsedTime.toFixed(2)),
        pressure: metrics.instantPressure,
        velocity: metrics.flowVelocity,
        theoreticalVelocity: metrics.theoreticalVelocity,
        viscosity: metrics.effectiveViscosity,
        occlusion: metrics.occlusionPercent,
        shearStress: metrics.wallShearStress,
      });
      if (this.history.length > this.maxHistory) {
        this.history.shift();
      }
    }

    return metrics;
  }
}
