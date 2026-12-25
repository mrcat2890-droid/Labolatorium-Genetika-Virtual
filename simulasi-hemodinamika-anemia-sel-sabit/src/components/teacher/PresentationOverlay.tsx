import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { STUDY_MISSIONS, StudyMission } from '../../data/studyContent';

interface PresentationOverlayProps {
  slideIdx: number;
  onSlideChange: (idx: number) => void;
  onExit: () => void;
  onApplyMission: (mission: StudyMission) => void;
}

/**
 * Fullscreen-friendly projector overlay driven by keyboard clickers
 * (`ArrowLeft` / `ArrowRight` / `PageUp` / `PageDown` / `Escape`)
 * keeping the live 3D blood vessel brightly visible above the slide card.
 */
export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  slideIdx,
  onSlideChange,
  onExit,
  onApplyMission,
}) => {
  const mission = STUDY_MISSIONS[slideIdx] ?? STUDY_MISSIONS[0];

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(STUDY_MISSIONS.length - 1, next));
    if (clamped !== slideIdx) {
      onSlideChange(clamped);
      onApplyMission(STUDY_MISSIONS[clamped]);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        go(slideIdx + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(slideIdx - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideIdx]);

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Mode Presentasi Kelas"
      data-testid="presentation-overlay"
      className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 px-4 sm:px-8 flex justify-center pointer-events-none"
    >
      <div className="glass-surface pointer-events-auto w-full max-w-[1040px] rounded-3xl px-5 sm:px-8 py-4 sm:py-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full font-mono text-xs font-bold bg-sky-500/20 border border-sky-400/50 text-sky-200">
              Slide {slideIdx + 1} / {STUDY_MISSIONS.length}
            </span>
            <span className="text-xs font-medium text-slate-300 hidden sm:inline">
              Gunakan ← / → / PageUp / PageDown / Esc
            </span>
          </div>

          <button
            type="button"
            data-testid="presentation-exit-btn"
            onClick={onExit}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 border border-white/20 text-slate-100 hover:bg-white/20"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Keluar Presentasi</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-3xl font-display font-bold tracking-tight text-white">
            {mission.title}
          </h2>
          <p className="text-sm sm:text-lg leading-relaxed text-slate-100 max-w-[68ch]">
            {mission.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs sm:text-sm text-amber-300 font-medium">
            Fakta Sains: {mission.funFact}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => go(slideIdx - 1)}
              className="min-h-[42px] inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-sm font-semibold bg-white/10 border border-white/20 text-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={slideIdx === STUDY_MISSIONS.length - 1}
              onClick={() => go(slideIdx + 1)}
              className="min-h-[42px] inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 disabled:opacity-40"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
