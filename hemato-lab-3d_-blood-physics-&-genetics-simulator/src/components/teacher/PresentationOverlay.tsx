import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BLOOD_STUDY_MISSIONS } from '../../data/studyContent';

interface PresentationOverlayProps {
  slideIdx: number;
  onChangeSlide: (idx: number) => void;
  onExit: () => void;
}

/**
 * Projector-friendly presenter overlay driving the 6 BLOOD_STUDY_MISSIONS.
 * Supports keyboard/clicker navigation: ArrowLeft/PageUp, ArrowRight/PageDown, and Esc.
 */
export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  slideIdx,
  onChangeSlide,
  onExit,
}) => {
  const total = BLOOD_STUDY_MISSIONS.length;
  const mission = BLOOD_STUDY_MISSIONS[slideIdx] ?? BLOOD_STUDY_MISSIONS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        if (slideIdx < total - 1) onChangeSlide(slideIdx + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (slideIdx > 0) onChangeSlide(slideIdx - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideIdx, total, onChangeSlide, onExit]);

  return (
    <div
      role="region"
      aria-label="Mode Presentasi Guru"
      data-testid="presentation-overlay"
      className="fixed inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 bottom-[calc(0.875rem+env(safe-area-inset-bottom))] md:w-[min(780px,calc(100vw-2rem))] z-40 hud-surface rounded-2xl p-4 pointer-events-auto border border-sky-400/50 space-y-2.5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span
            data-testid="presentation-slide-counter"
            className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-sky-600 text-white"
          >
            Slide {slideIdx + 1} / {total}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-amber-500/20 border border-amber-400/35 text-amber-300">
            {mission.badge}
          </span>
        </div>

        <button
          type="button"
          data-testid="presentation-exit-btn"
          onClick={onExit}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-700/70 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Keluar [Esc]</span>
        </button>
      </div>

      <div className="space-y-1">
        <h3 className="text-base md:text-lg font-display font-bold text-white leading-snug">
          {mission.id}. {mission.title}
        </h3>
        <p className="text-xs md:text-sm text-slate-200 leading-snug">{mission.goal}</p>
        <p className="text-[11px] md:text-xs text-emerald-400 leading-snug">
          <strong>Inti Konsep:</strong> {mission.takeaway}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700/60">
        <button
          type="button"
          data-testid="presentation-prev-btn"
          disabled={slideIdx === 0}
          onClick={() => onChangeSlide(Math.max(0, slideIdx - 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-700/70 text-xs font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        <span className="hidden sm:inline text-[10.5px] font-mono text-slate-400">
          Clicker / Keyboard: ← → / PageUp PageDown / Esc
        </span>

        <button
          type="button"
          data-testid="presentation-next-btn"
          disabled={slideIdx >= total - 1}
          onClick={() => onChangeSlide(Math.min(total - 1, slideIdx + 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};