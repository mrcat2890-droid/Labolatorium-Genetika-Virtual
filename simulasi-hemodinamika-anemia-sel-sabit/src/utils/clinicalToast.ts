import { HemodynamicMetrics, PerfusionStatus } from '../simulation/hemodynamics';

export interface OcclusionToastPayload {
  id: number;
  title: string;
  message: string;
  suggestion: string;
}

export interface ToastTransitionResult {
  action: 'show' | 'clear' | 'keep';
  nextId: number;
}

/**
 * Pure remaining-time helper for hover-paused auto-dismiss countdowns.
 */
export function computeRemainingAutoDismissMs(
  remainingMs: number,
  startedAtMs: number | null,
  nowMs: number,
): number {
  if (startedAtMs === null) {
    return Math.max(0, remainingMs);
  }
  const elapsed = Math.max(0, nowMs - startedAtMs);
  return Math.max(0, remainingMs - elapsed);
}

/**
 * Pure edge-triggered state transition rule for the vaso-occlusion clinical toast.
 * Fires once when entering 'occlusion', avoids duplicate spam on subsequent ticks,
 * and automatically clears once perfusion recovers to 'optimal'.
 */
export function evaluateOcclusionToastTransition(
  prevStatus: PerfusionStatus | null,
  nextStatus: PerfusionStatus,
  currentSequenceId: number,
): ToastTransitionResult {
  if (nextStatus === 'occlusion' && prevStatus !== 'occlusion') {
    return {
      action: 'show',
      nextId: currentSequenceId + 1,
    };
  }

  if (nextStatus === 'optimal' && prevStatus === 'occlusion') {
    return {
      action: 'clear',
      nextId: currentSequenceId,
    };
  }

  return {
    action: 'keep',
    nextId: currentSequenceId,
  };
}

/**
 * Builds concise, medically grounded Indonesian clinical alert copy tailored to
 * the primary hemodynamic driver behind the active vaso-occlusion crisis.
 */
export function buildOcclusionToastPayload(
  id: number,
  metrics: Pick<
    HemodynamicMetrics,
    'effectiveViscosity' | 'occlusionPercent' | 'flowVelocity' | 'polymerizationIndex'
  >,
): OcclusionToastPayload {
  let suggestion =
    'Naikkan saturasi oksigen (SpO₂) atau turunkan tingkat deformasi HbS untuk memulihkan perfusi kapiler.';

  if (metrics.effectiveViscosity >= 12) {
    suggestion =
      'Viskositas darah sangat tinggi; turunkan hematokrit atau naikkan SpO₂ untuk mengurai hambatan aliran.';
  } else if (metrics.polymerizationIndex >= 65) {
    suggestion =
      'Polimerisasi deoxy-HbS masif terdeteksi; tingkatkan SpO₂ untuk mencegah akumulasi trombus sel sabit.';
  }

  return {
    id,
    title: 'Peringatan Klinis: Krisis Vaso-Oklusi',
    message:
      'Penyumbatan eritrosit sabit di penyempitan mikrovaskular menurunkan aliran darah dan berisiko memicu iskemia jaringan.',
    suggestion,
  };
}
