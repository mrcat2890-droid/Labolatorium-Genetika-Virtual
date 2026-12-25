import { computeHeartRateBpm } from '../simulation/hemodynamics';

export interface AcousticInput {
  /** Systolic arterial pressure in mmHg (60 - 180) */
  bloodPressure: number;
  /** Current mean flow velocity in mm/s */
  flowVelocity: number;
  /** Vascular occlusion percentage (0 - 100) */
  occlusionPercent: number;
  /** Effective viscosity in cP */
  effectiveViscosity: number;
}

export interface AcousticParameters {
  /** Heart rate in beats per minute (58 - 108 BPM) */
  bpm: number;
  /** Beat-to-beat interval in seconds */
  beatIntervalSec: number;
  /** S1 ("Lub") fundamental frequency in Hz */
  s1FreqHz: number;
  /** S2 ("Dub") fundamental frequency in Hz */
  s2FreqHz: number;
  /** Delay between S1 and S2 heart sounds in seconds */
  s1ToS2DelaySec: number;
  /** Heartbeat pulse gain (0.28 - 0.85) */
  heartbeatGain: number;
  /** Primary arterial blood-flow bandpass center frequency in Hz */
  flowCenterHz: number;
  /** Systolic peak boost frequency for rhythmic arterial whoosh in Hz */
  flowPulseBoostHz: number;
  /** Primary arterial blood-flow filter Q */
  flowQ: number;
  /** Primary arterial blood-flow gain (0.04 - 0.36) */
  flowGain: number;
  /** High-frequency stenosis turbulent murmur (bruit) center frequency in Hz */
  bruitCenterHz: number;
  /** Stenosis turbulent murmur gain (0 - 0.16) */
  bruitGain: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Pure physiological acoustic mapping translating hemodynamic simulation state
 * (especially systolic blood pressure) into heart-sound and blood-flow Web Audio parameters.
 */
export function computeAcousticParameters(input: AcousticInput): AcousticParameters {
  const bp = clamp(input.bloodPressure, 60, 180);
  const bpNorm = (bp - 60) / 120; // 0 at 60 mmHg -> 1 at 180 mmHg

  const occNorm = clamp(input.occlusionPercent / 100, 0, 1);
  const velNorm = clamp(input.flowVelocity / 32, 0, 1.35);

  // Heart rate synchronized identically with visual cardiac pulse (58 - 108 BPM)
  const bpm = computeHeartRateBpm(input.bloodPressure);
  const beatIntervalSec = Number((60 / bpm).toFixed(4));

  // Higher pressure increases ventricular wall tension & valve closure pitch
  const s1FreqHz = Number((44 + bpNorm * 28).toFixed(1)); // 44 Hz -> 72 Hz
  const s2FreqHz = Number((64 + bpNorm * 38).toFixed(1)); // 64 Hz -> 102 Hz

  // Systole shortens slightly at higher heart rates (0.30s -> 0.21s)
  const s1ToS2DelaySec = Number((0.30 - bpNorm * 0.09).toFixed(3));

  // Heartbeat acoustic intensity scales strongly with blood pressure
  const heartbeatGain = Number((0.28 + bpNorm * 0.56).toFixed(3));

  // Doppler-style arterial blood-flow center frequency rises with pressure & flow speed
  const flowCenterHz = Number((125 + bpNorm * 310 + velNorm * 65).toFixed(1));
  const flowPulseBoostHz = Number((70 + bpNorm * 190).toFixed(1));
  const flowQ = Number((1.15 + occNorm * 1.45).toFixed(2));

  // Blood flow volume scales with pressure & active velocity (stays audible as low murmur even under partial stasis)
  const flowGain = Number(
    clamp(0.05 + bpNorm * 0.19 + velNorm * 0.11, 0.04, 0.36).toFixed(3),
  );

  // Vascular stenosis bruit (turbulent murmur) peaks during active partial stenosis and drops to 0 at stasis (v -> 0)
  const viscNorm = clamp((input.effectiveViscosity - 4.0) / 14.0, 0, 1);
  const flowActivity = clamp(input.flowVelocity / 10, 0, 1);
  const stenosisShape = Math.sin(Math.PI * Math.pow(occNorm, 0.72));
  const viscMod = viscNorm * (1 - occNorm * 0.5) * 0.25;
  const turbulence = clamp(
    (stenosisShape * 0.85 + viscMod) * flowActivity,
    0,
    1,
  );
  const bruitCenterHz = Number((420 + bpNorm * 280 + occNorm * 180).toFixed(1));
  const bruitGain = Number((turbulence * (0.04 + bpNorm * 0.12)).toFixed(3));

  return {
    bpm,
    beatIntervalSec,
    s1FreqHz,
    s2FreqHz,
    s1ToS2DelaySec,
    heartbeatGain,
    flowCenterHz,
    flowPulseBoostHz,
    flowQ,
    flowGain,
    bruitCenterHz,
    bruitGain,
  };
}
