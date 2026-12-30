import type { MorphologyId, VisualModeId } from '../types/chromosome.ts';

export interface UserPreferences {
  visualMode?: VisualModeId;
  morphology?: MorphologyId;
  labelsVisible?: boolean;
  autoRotate?: boolean;
  spindleVisible?: boolean;
  thermalActive?: boolean;
  bloomEnabled?: boolean;
}

export const PREFS_STORAGE_KEY = 'kromo_user_preferences_v1';

const VALID_VIEWS: VisualModeId[] = ['sem', 'fluorescent', 'hierarchical'];
const VALID_MORPHS: MorphologyId[] = ['metacentric', 'submetacentric', 'acrocentric'];

export function loadUserPreferences(
  storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined'
    ? localStorage
    : null,
): UserPreferences {
  if (!storage) return {};
  try {
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: UserPreferences = {};
    if (typeof parsed.visualMode === 'string' && VALID_VIEWS.includes(parsed.visualMode as VisualModeId)) {
      out.visualMode = parsed.visualMode as VisualModeId;
    }
    if (typeof parsed.morphology === 'string' && VALID_MORPHS.includes(parsed.morphology as MorphologyId)) {
      out.morphology = parsed.morphology as MorphologyId;
    }
    for (const k of [
      'labelsVisible',
      'autoRotate',
      'spindleVisible',
      'thermalActive',
      'bloomEnabled',
    ] as const) {
      if (typeof parsed[k] === 'boolean') out[k] = parsed[k];
    }
    return out;
  } catch {
    return {};
  }
}

export function saveUserPreferences(
  prefs: UserPreferences,
  storage: Pick<Storage, 'setItem'> | null = typeof localStorage !== 'undefined'
    ? localStorage
    : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}
