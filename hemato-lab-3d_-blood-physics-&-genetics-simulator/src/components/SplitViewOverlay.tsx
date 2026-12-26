import React from 'react';
import { Columns2, X } from 'lucide-react';
import { SPLIT_VIEW_PRESETS, SplitPaneSpec, SplitViewPreset } from '../utils/splitView';
import { ColorPaletteMode } from '../utils/palette';

interface SplitViewOverlayProps {
  preset: Exclude<SplitViewPreset, 'off'>;
  isPortrait: boolean;
  colorPalette: ColorPaletteMode;
  onChangePreset: (p: Exclude<SplitViewPreset, 'off'>) => void;
  onClose: () => void;
}

const PaneBadge: React.FC<{ spec: SplitPaneSpec }> = ({ spec }) => {
  const toneClass =
    spec.status === 'safe'
      ? 'text-emerald-400 border-emerald-500/40'
      : spec.status === 'lysis'
        ? 'text-red-400 border-red-500/40'
        : 'text-sky-400 border-sky-500/40';

  return (
    <div
      className={`hud-surface-subtle px-2.5 py-1.5 rounded-xl border ${toneClass} max-w-[260px] pointer-events-auto`}
    >
      <div className={`text-[11px] font-display font-bold leading-tight ${toneClass.split(' ')[0]}`}>
        {spec.title}
      </div>
      <div className="text-[10px] font-mono text-slate-300 leading-snug mt-0.5">
        {spec.subtitle}
      </div>
    </div>
  );
};

export const SplitViewOverlay: React.FC<SplitViewOverlayProps> = ({
  preset,
  isPortrait,
  colorPalette,
  onChangePreset,
  onClose,
}) => {
  const cfg = SPLIT_VIEW_PRESETS[preset];

  return (
    <div
      data-testid="split-view-overlay"
      data-orientation={isPortrait ? 'vertical' : 'horizontal'}
      className="fixed inset-0 z-20 pointer-events-none"
    >
      {/* Crisp 1px divider separating the 2 scissor viewports */}
      {isPortrait ? (
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-white/45 shadow-sm"
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-white/45 shadow-sm"
        />
      )}

      {/* Left / Top Pane Badge */}
      <div
        data-testid="split-pane-left-badge"
        className={`fixed pointer-events-none ${
          isPortrait ? 'top-[58px] left-2.5' : 'top-[60px] left-3 md:left-5'
        }`}
      >
        <PaneBadge spec={cfg.left} />
      </div>

      {/* Right / Bottom Pane Badge */}
      <div
        data-testid="split-pane-right-badge"
        className={`fixed pointer-events-none ${
          isPortrait ? 'top-[calc(50%+10px)] left-2.5' : 'top-[60px] left-[calc(50%+12px)]'
        }`}
      >
        <PaneBadge spec={cfg.right} />
      </div>

      {/* Bottom Floating Switcher Bar */}
      <div className="fixed inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
        <div className="hud-surface pointer-events-auto rounded-2xl px-2 py-1.5 flex flex-wrap items-center justify-center gap-1.5 shadow-2xl">
          <span className="inline-flex items-center gap-1 px-2 text-[10.5px] font-mono font-bold text-slate-300 whitespace-nowrap">
            <Columns2 className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span className="hidden sm:inline">Split View (1 WebGL)</span>
          </span>

          {(['safe-vs-lysis', 'a-vs-b'] as const).map((id) => (
            <button
              key={id}
              type="button"
              data-split-preset={id}
              aria-pressed={preset === id}
              onClick={() => onChangePreset(id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                preset === id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900/70 text-slate-300 border border-slate-700/70 hover:text-white'
              }`}
            >
              {SPLIT_VIEW_PRESETS[id].shortLabel}
            </button>
          ))}

          {colorPalette === 'okabe-ito' && (
            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold bg-amber-500/20 border border-amber-400/35 text-amber-300 whitespace-nowrap">
              Okabe-Ito
            </span>
          )}

          <button
            type="button"
            data-testid="split-view-close-btn"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        </div>
      </div>
    </div>
  );
};