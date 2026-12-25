import { PerfusionStatus } from '../simulation/hemodynamics';

/** Clinical Stage 2 systolic hypertension threshold (mmHg). */
export const HIGH_BLOOD_PRESSURE_SYSTOLIC_MMHG = 140;

/** Instantaneous arterial peak threshold indicating hypertensive pulse load (mmHg). */
export const HIGH_BLOOD_PRESSURE_INSTANT_MMHG = 145;

export type TelemetryHudAlertMode = 'none' | 'hypertension' | 'occlusion' | 'critical';

export interface TelemetryHudAlertInput {
  status: PerfusionStatus;
  systolicPressure: number;
  instantPressure: number;
}

export interface TelemetryHudAlertState {
  mode: TelemetryHudAlertMode;
  shouldPulse: boolean;
  isHighBloodPressure: boolean;
  isOcclusionCrisis: boolean;
  pulseDurationSec: number;
}

/**
 * Classifies whether the top-left live telemetry HUD should display a subtle
 * clinical pulse animation due to elevated arterial blood pressure, active
 * vaso-occlusion crisis, or both simultaneously.
 */
export function evaluateTelemetryHudAlert(
  input: TelemetryHudAlertInput,
): TelemetryHudAlertState {
  const isHighBloodPressure =
    input.systolicPressure >= HIGH_BLOOD_PRESSURE_SYSTOLIC_MMHG ||
    input.instantPressure >= HIGH_BLOOD_PRESSURE_INSTANT_MMHG;
  const isOcclusionCrisis = input.status === 'occlusion';

  if (isOcclusionCrisis && isHighBloodPressure) {
    return {
      mode: 'critical',
      shouldPulse: true,
      isHighBloodPressure: true,
      isOcclusionCrisis: true,
      pulseDurationSec: 1.38,
    };
  }

  if (isOcclusionCrisis) {
    return {
      mode: 'occlusion',
      shouldPulse: true,
      isHighBloodPressure: false,
      isOcclusionCrisis: true,
      pulseDurationSec: 1.65,
    };
  }

  if (isHighBloodPressure) {
    return {
      mode: 'hypertension',
      shouldPulse: true,
      isHighBloodPressure: true,
      isOcclusionCrisis: false,
      pulseDurationSec: 1.95,
    };
  }

  return {
    mode: 'none',
    shouldPulse: false,
    isHighBloodPressure: false,
    isOcclusionCrisis: false,
    pulseDurationSec: 0,
  };
}
