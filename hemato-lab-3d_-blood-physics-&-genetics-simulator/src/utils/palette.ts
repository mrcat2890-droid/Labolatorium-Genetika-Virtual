export type ColorPaletteMode = 'default' | 'okabe-ito';

export interface HemoColorPalette {
  id: ColorPaletteMode;
  label: string;
  antigenA: { color: string; emissive: string; fc: string; fab: string; fabEmissive: string };
  antigenB: { color: string; emissive: string; fc: string; fab: string; fabEmissive: string };
  antigenD: { color: string; emissive: string; fc: string; fab: string; fabEmissive: string };
  wellColors: [string, string, string];
  laminarRgb: [number, number, number];
  turbulentRgb: [number, number, number];
  crossLinkColor: string;
  haloNormal: string;
  haloAgglutinated: string;
  haloHemolyzed: string;
  statusSafeHex: string;
  statusLysisHex: string;
  statusWarnHex: string;
}

export const HEMO_PALETTES: Record<ColorPaletteMode, HemoColorPalette> = {
  default: {
    id: 'default',
    label: 'Standar',
    antigenA: { color: '#38bdf8', emissive: '#0284c7', fc: '#2563eb', fab: '#60a5fa', fabEmissive: '#1d4ed8' },
    antigenB: { color: '#facc15', emissive: '#ca8a04', fc: '#d97706', fab: '#fde047', fabEmissive: '#b45309' },
    antigenD: { color: '#10b981', emissive: '#059669', fc: '#059669', fab: '#34d399', fabEmissive: '#047857' },
    wellColors: ['#3b82f6', '#eab308', '#10b981'],
    laminarRgb: [0.22, 0.74, 0.98],
    turbulentRgb: [0.98, 0.45, 0.12],
    crossLinkColor: '#fbbf24',
    haloNormal: '#38bdf8',
    haloAgglutinated: '#f59e0b',
    haloHemolyzed: '#ef4444',
    statusSafeHex: '#10b981',
    statusLysisHex: '#ef4444',
    statusWarnHex: '#f59e0b',
  },
  'okabe-ito': {
    id: 'okabe-ito',
    label: 'Okabe-Ito',
    // Universal color-blind-safe Okabe-Ito encoding:
    // A (▲ cone) = Sky Blue #56B4E9 / #0072B2
    // B (⬡ hex)  = Yellow #F0E442 / Orange #E69F00
    // D (● dome) = Reddish Purple #CC79A7 (separates cleanly from Safe Blue #0072B2)
    antigenA: { color: '#56b4e9', emissive: '#0072b2', fc: '#0072b2', fab: '#56b4e9', fabEmissive: '#0072b2' },
    antigenB: { color: '#f0e442', emissive: '#e69f00', fc: '#e69f00', fab: '#f0e442', fabEmissive: '#b37a00' },
    antigenD: { color: '#cc79a7', emissive: '#9c4e79', fc: '#9c4e79', fab: '#cc79a7', fabEmissive: '#7d3960' },
    wellColors: ['#0072b2', '#e69f00', '#cc79a7'],
    laminarRgb: [0.34, 0.71, 0.91], // #56B4E9
    turbulentRgb: [0.84, 0.37, 0.0], // #D55E00
    crossLinkColor: '#e69f00',
    haloNormal: '#56b4e9',
    haloAgglutinated: '#e69f00',
    haloHemolyzed: '#d55e00',
    statusSafeHex: '#0072b2',
    statusLysisHex: '#d55e00',
    statusWarnHex: '#e69f00',
  },
};

export const COLOR_PALETTE_KEY = 'hemato_color_palette_v1';

export function readStoredColorPalette(): ColorPaletteMode {
  try {
    const saved = localStorage.getItem(COLOR_PALETTE_KEY);
    if (saved === 'okabe-ito' || saved === 'default') return saved;
  } catch {
    // ignore storage errors
  }
  return 'default';
}

export function writeStoredColorPalette(mode: ColorPaletteMode): void {
  try {
    localStorage.setItem(COLOR_PALETTE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}