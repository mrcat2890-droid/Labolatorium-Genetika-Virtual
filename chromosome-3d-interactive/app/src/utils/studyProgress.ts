const MISSIONS_KEY = 'kromo_lab_completed_missions';
const BUILDER_BEST_KEY = 'kromo_lab_builder_best';

export function readCompletedMissions(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function markMissionCompleted(id: number): number[] {
  const prev = readCompletedMissions();
  if (prev.includes(id)) return prev;
  const next = [...prev, id].sort((a, b) => a - b);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MISSIONS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function readBuilderBestAccuracy(): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(window.localStorage.getItem(BUILDER_BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

export function saveBuilderBestAccuracy(val: number): number {
  const prev = readBuilderBestAccuracy();
  const best = Math.max(prev, val);
  if (typeof window !== 'undefined' && best > prev) {
    try {
      window.localStorage.setItem(BUILDER_BEST_KEY, String(best));
    } catch {
      // ignore storage errors
    }
  }
  return best;
}
