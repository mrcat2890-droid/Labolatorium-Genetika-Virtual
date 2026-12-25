import React from 'react';
import { Columns2, X } from 'lucide-react';
import { HemodynamicMetrics } from '../simulation/hemodynamics';
import {
  SPLIT_VIEW_OPTIONS,
  SPLIT_VIEW_PRESETS,
  SplitViewMode,
} from '../utils/splitView';
import { getActivePalette } from '../utils/colorPalette';

interface SplitViewOverlayProps {
  mode: Exclude<SplitViewMode, 'off'>;
  leftMetrics: HemodynamicMetrics;
  rightMetrics: HemodynamicMetrics;
  okabeIto: boolean;
  onChangeMode: (mode: SplitViewMode) => void;
}

function statusText(status: HemodynamicMetrics['status']): string {
  if (status === 'occlusion') return '✖ Tersumbat';
  if (status === 'impaired') return '▲ Melambat';
  return '● Lancar';
}

/**
 * Clean translucent hairline divider & live comparison badges for the
 * 1-renderer Dual Vessel Split View (side-by-side on desktop/landscape, top-bottom on portrait).
 */
export const SplitViewOverlay: React.FC<SplitViewOverlayProps> = ({
  mode,
  leftMetrics,
  rightMetrics,
  okabeIto,
  onChangeMode,
}) => {
  const preset = SPLIT_VIEW_PRESETS[mode];
  const palette = getActivePalette(okabeIto);

  return (
    <div
      data-testid="split-view-overlay"
      data-split-mode={mode}
      className="fixed inset-0 z-15 pointer-events-none"
    >
      {/* Center Divider Hairline */}
      <div
        aria-hidden="true"
        className="hidden landscape:block fixed top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-white/45 shadow-[0_0_8px_rgba(255,255,255,0.45)]"
      />
      <div
        aria-hidden="true"
        className="block landscape:hidden fixed left-0 right-0 top-1/2 -translate-y-1/2 h-px bg-white/45 shadow-[0_0_8px_rgba(255,255,255,0.45)]"
      />

      {/* Panel A Badge (Left / Top) */}
      <div
        data-testid="split-badge-left"
        className="glass-hud fixed top-[calc(58px+env(safe-area-inset-top))] sm:top-[calc(66px+env(safe-area-inset-top))] left-3 sm:left-4 rounded-xl px-3 py-1.5 max-w-[calc(100vw-24px)] landscape:max-w-[calc(50vw-28px)] space-y-0.5"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-display font-bold text-white whitespace-nowrap">
            A · {preset.leftTitle}
          </span>
          <span
            className="text-[10.5px] font-bold whitespace-nowrap"
            style={{ color: palette.statusColors[leftMetrics.status] }}
          >
            {statusText(leftMetrics.status)}
          </span>
        </div>
        <div className="font-mono text-[10px] text-slate-200 whitespace-nowrap">
          {leftMetrics.flowVelocity.toFixed(1)} mm/s · {leftMetrics.effectiveViscosity.toFixed(1)} cP · Oklusi {leftMetrics.occlusionPercent.toFixed(1)}%
        </div>
      </div>

      {/* Panel B Badge (Right / Bottom) */}
      <div
        data-testid="split-badge-right"
        className="glass-hud fixed top-[calc(50%+10px)] left-3 landscape:left-auto landscape:top-[calc(58px+env(safe-area-inset-top))] sm:landscape:top-[calc(66px+env(safe-area-inset-top))] landscape:right-3 sm:landscape:right-4 rounded-xl px-3 py-1.5 max-w-[calc(100vw-24px)] landscape:max-w-[calc(50vw-28px)] space-y-0.5"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-display font-bold text-white whitespace-nowrap">
            B · {preset.rightTitle}
          </span>
          <span
            className="text-[10.5px] font-bold whitespace-nowrap"
            style={{ color: palette.statusColors[rightMetrics.status] }}
          >
            {statusText(rightMetrics.status)}
          </span>
        </div>
        <div className="font-mono text-[10px] text-slate-200 whitespace-nowrap">
          {rightMetrics.flowVelocity.toFixed(1)} mm/s · {rightMetrics.effectiveViscosity.toFixed(1)} cP · Oklusi {rightMetrics.occlusionPercent.toFixed(1)}%
        </div>
      </div>

      {/* Floating Split Mode Switcher & Exit Pill */}
      <div className="glass-hud pointer-events-auto fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-full max-w-[calc(100vw-24px)]">
        <Columns2 className="w-3.5 h-3.5 text-sky-300 ml-1 shrink-0" aria-hidden="true" />
        {SPLIT_VIEW_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-split-preset={opt.id}
              aria-pressed={active}
              onClick={() => onChangeMode(opt.id)}
              className={`min-h-[34px] px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
        <button
          type="button"
          data-testid="split-exit-btn"
          onClick={() => onChangeMode('off')}
          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white bg-gradient-to-b from-rose-500 to-rose-600 whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Tutup</span>
        </button>
      </div>
    </div>
  );
};
