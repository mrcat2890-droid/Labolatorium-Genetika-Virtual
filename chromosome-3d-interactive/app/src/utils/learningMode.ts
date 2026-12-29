import type { ExperienceMode, GlassTier } from '../types/chromosome';

export const MODE_STORAGE_KEY = 'kromo_lab_experience_mode';
export const GLASS_STORAGE_KEY = 'kromo_lab_glass_tier';

export interface GlassTierOption {
  id: GlassTier;
  label: string;
  hint: string;
}

export const GLASS_TIER_OPTIONS: GlassTierOption[] = [
  { id: 'clear', label: 'Bening', hint: 'Sangat transparan' },
  { id: 'medium', label: 'Sedang', hint: 'Seimbang (default)' },
  { id: 'solid', label: 'Jelas', hint: 'Kontras tinggi' },
];

export function parseModeParam(raw: string | null | undefined): ExperienceMode | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'learn' || v === 'belajar' || v === 'study') return 'learn';
  if (v === 'lab' || v === 'research' || v === 'pro') return 'lab';
  return null;
}

export function loadSavedGlassTier(): GlassTier {
  if (typeof window === 'undefined') return 'medium';
  try {
    const val = window.localStorage.getItem(GLASS_STORAGE_KEY);
    if (val === 'clear' || val === 'medium' || val === 'solid') return val;
  } catch {
    // ignore storage errors
  }
  return 'medium';
}

export function saveGlassTier(tier: GlassTier): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GLASS_STORAGE_KEY, tier);
  } catch {
    // ignore storage errors
  }
}

export function resolveInitialExperienceMode(search = ''): {
  mode: ExperienceMode;
  skipGate: boolean;
} {
  const params = new URLSearchParams(search);
  const fromUrl = parseModeParam(params.get('mode'));
  if (fromUrl) {
    return { mode: fromUrl, skipGate: true };
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = parseModeParam(window.localStorage.getItem(MODE_STORAGE_KEY));
      if (saved) return { mode: saved, skipGate: false };
    } catch {
      // ignore storage errors
    }
  }
  return { mode: 'learn', skipGate: false };
}

export function saveExperienceMode(mode: ExperienceMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}
