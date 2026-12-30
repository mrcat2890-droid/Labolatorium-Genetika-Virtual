import React from 'react';
import { ArrowLeft, BookOpen, Columns2, EyeOff, Palette } from 'lucide-react';

interface MobileHeaderProps {
  fps: number;
  colorblindMode: boolean;
  onToggleColorblind: () => void;
  onOpenCompare: () => void;
  onSwitchToStudy: () => void;
  onToggleZenMode: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  fps,
  colorblindMode,
  onToggleColorblind,
  onOpenCompare,
  onSwitchToStudy,
  onToggleZenMode,
}) => (
  <header className="fixed top-0 left-0 right-0 z-30 p-2 pointer-events-none">
    <div className="flex items-center justify-between gap-1.5">
      <div className="hud-surface-subtle rounded-xl px-2 py-1.5 flex items-center gap-1.5 pointer-events-auto min-w-0">
        <a
          href="../index.html"
          className="p-1 rounded-lg hud-card shrink-0"
          aria-label="Kembali ke Beranda"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </a>
        <span className="font-display text-[10.5px] font-extrabold tracking-wide truncate">
          KROMO-LAB
        </span>
        {fps > 0 && (
          <span className="font-mono-num text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
            {fps}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 pointer-events-auto shrink-0">
        <button
          type="button"
          aria-pressed={colorblindMode}
          onClick={onToggleColorblind}
          className={`hud-surface-subtle rounded-xl p-1.5 cursor-pointer ${
            colorblindMode ? 'hud-pill-active-amber' : ''
          }`}
          aria-label="Palet Okabe-Ito"
          title="Okabe-Ito"
        >
          <Palette className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onOpenCompare}
          className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
          aria-label="Bandingkan 2 Kromosom"
          title="Split View"
        >
          <Columns2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onSwitchToStudy}
          className="hud-surface-subtle rounded-xl px-2 py-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" /> Belajar
        </button>
        <button
          type="button"
          onClick={onToggleZenMode}
          className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
          aria-label="Mode Zen"
          title="Sembunyikan UI"
        >
          <EyeOff className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </header>
);
