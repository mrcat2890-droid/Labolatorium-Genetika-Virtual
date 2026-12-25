import { PerfusionStatus } from '../simulation/hemodynamics';

export interface PaletteTokens {
  normalHex: string;
  normalLightHex: string;
  impairedHex: string;
  occlusionHex: string;
  pressureHex: string;
  velocityHex: string;
  viscosityHex: string;
  theoryHex: string;
  statusColors: Record<PerfusionStatus, string>;
}

/**
 * Default biomedical palette (crimson-emerald-amber-sky).
 */
export const STANDARD_PALETTE: PaletteTokens = {
  normalHex: '#10b981',
  normalLightHex: '#34d399',
  impairedHex: '#f59e0b',
  occlusionHex: '#f43f5e',
  pressureHex: '#38bdf8',
  velocityHex: '#f43f5e',
  viscosityHex: '#f59e0b',
  theoryHex: '#64748b',
  statusColors: {
    optimal: '#34d399',
    impaired: '#fbbf24',
    occlusion: '#fb7185',
  },
};

/**
 * Scientifically validated Okabe-Ito colorblind-safe palette
 * (distinguishable under protanopia, deuteranopia, and tritanopia).
 */
export const OKABE_ITO_PALETTE: PaletteTokens = {
  normalHex: '#0072B2',       // Blue (replaces green)
  normalLightHex: '#56B4E9',  // Sky Blue
  impairedHex: '#E69F00',     // Orange-Amber
  occlusionHex: '#D55E00',    // Vermilion (replaces red)
  pressureHex: '#56B4E9',     // Sky Blue
  velocityHex: '#D55E00',     // Vermilion
  viscosityHex: '#E69F00',    // Orange-Amber
  theoryHex: '#64748b',       // Neutral Slate
  statusColors: {
    optimal: '#56B4E9',
    impaired: '#E69F00',
    occlusion: '#D55E00',
  },
};

export function getActivePalette(okabeIto: boolean): PaletteTokens {
  return okabeIto ? OKABE_ITO_PALETTE : STANDARD_PALETTE;
}
