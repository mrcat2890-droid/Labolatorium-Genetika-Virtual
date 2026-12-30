import type { ChromosomePartId } from '../types/chromosome.ts';

export const COLORBLIND_STORAGE_KEY = 'kromo_lab_colorblind_mode';

/**
 * Color-blind-safe Okabe-Ito palette (universal distinguishability under
 * deuteranopia, protanopia, and tritanopia).
 */
export const OKABE_ITO_PART_HEX: Record<ChromosomePartId, string> = {
  centromere: '#E69F00', // Orange
  kinetochore: '#D55E00', // Vermilion
  telomere: '#F0E442', // Yellow
  parm: '#56B4E9', // Sky Blue
  qarm: '#0072B2', // Blue
  bands: '#CC79A7', // Reddish Purple
  satellite: '#009E73', // Bluish Green
  spindle: '#56B4E9', // Sky Blue
};

export const DEFAULT_PART_HEX: Record<ChromosomePartId, string> = {
  centromere: '#f59e0b',
  kinetochore: '#ef4444',
  telomere: '#eab308',
  parm: '#06b6d4',
  qarm: '#3b82f6',
  bands: '#94a3b8',
  satellite: '#10b981',
  spindle: '#38bdf8',
};

export function getPartColorHex(partId: ChromosomePartId, colorblind: boolean): string {
  return colorblind ? OKABE_ITO_PART_HEX[partId] : DEFAULT_PART_HEX[partId];
}

export function getPartColorNum(partId: ChromosomePartId, colorblind: boolean): number {
  return parseInt(getPartColorHex(partId, colorblind).slice(1), 16);
}

export function loadColorblindMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(COLORBLIND_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveColorblindMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COLORBLIND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
