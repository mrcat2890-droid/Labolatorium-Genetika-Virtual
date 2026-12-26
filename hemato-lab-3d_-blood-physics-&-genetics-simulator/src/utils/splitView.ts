import { BloodType } from '../data/bloodSystem';

export type SplitViewPreset = 'off' | 'safe-vs-lysis' | 'a-vs-b';

export interface SplitPaneSpec {
  title: string;
  subtitle: string;
  bloodType: BloodType;
  donorBloodType: BloodType | null;
  triggerHemolysis: boolean;
  status: 'safe' | 'lysis' | 'neutral';
}

export interface SplitViewPresetConfig {
  id: Exclude<SplitViewPreset, 'off'>;
  label: string;
  shortLabel: string;
  left: SplitPaneSpec;
  right: SplitPaneSpec;
}

export const SPLIT_VIEW_PRESETS: Record<Exclude<SplitViewPreset, 'off'>, SplitViewPresetConfig> = {
  'safe-vs-lysis': {
    id: 'safe-vs-lysis',
    label: 'Transfusi Aman (O− → A+) vs Lisis (AB+ → O−)',
    shortLabel: 'Aman vs Lisis',
    left: {
      title: 'Aman: O− → A+',
      subtitle: 'Sel donor O− polos + pasien A+ · aliran laminar',
      bloodType: 'A+',
      donorBloodType: 'O-',
      triggerHemolysis: false,
      status: 'safe',
    },
    right: {
      title: 'Lisis: AB+ → O−',
      subtitle: 'Aglutinasi IgM + komplemen C5b-9 pada sel donor AB+',
      bloodType: 'O-',
      donorBloodType: 'AB+',
      triggerHemolysis: true,
      status: 'lysis',
    },
  },
  'a-vs-b': {
    id: 'a-vs-b',
    label: 'Golongan A+ vs B+',
    shortLabel: 'A+ vs B+',
    left: {
      title: 'Golongan A+',
      subtitle: 'Epitop A (▲ GalNAc) + RhD (●)',
      bloodType: 'A+',
      donorBloodType: null,
      triggerHemolysis: false,
      status: 'neutral',
    },
    right: {
      title: 'Golongan B+',
      subtitle: 'Epitop B (⬡ D-Gal) + RhD (●)',
      bloodType: 'B+',
      donorBloodType: null,
      triggerHemolysis: false,
      status: 'neutral',
    },
  },
};

export interface ScissorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SplitViewportLayout {
  orientation: 'horizontal' | 'vertical';
  left: ScissorRect;
  right: ScissorRect;
}

/**
 * Computes WebGL bottom-left origin scissor/viewport rects for 1-renderer Dual Sample Split View.
 * Side-by-side on desktop/landscape (`width >= height`), stacked top/bottom on mobile portrait.
 */
export function computeSplitViewports(width: number, height: number): SplitViewportLayout {
  const safeW = Math.max(2, Math.floor(width));
  const safeH = Math.max(2, Math.floor(height));

  if (safeW >= safeH) {
    const halfW = Math.floor(safeW / 2);
    return {
      orientation: 'horizontal',
      left: { x: 0, y: 0, w: halfW, h: safeH },
      right: { x: halfW, y: 0, w: safeW - halfW, h: safeH },
    };
  }

  const halfH = Math.floor(safeH / 2);
  return {
    orientation: 'vertical',
    // Top pane is `left` (higher WebGL Y), bottom pane is `right` (y=0)
    left: { x: 0, y: halfH, w: safeW, h: safeH - halfH },
    right: { x: 0, y: 0, w: safeW, h: halfH },
  };
}