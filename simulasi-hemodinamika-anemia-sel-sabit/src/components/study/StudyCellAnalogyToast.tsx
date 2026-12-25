import React from 'react';
import { FlaskConical, X } from 'lucide-react';
import { SelectedCellInfo } from '../../scene/BloodVesselScene';
import { getCellAnalogyCard } from '../../data/studyContent';

interface StudyCellAnalogyToastProps {
  cell: SelectedCellInfo;
  offsetForToast?: boolean;
  offsetForTeacherBar?: boolean;
  shiftLeftForMicroscope?: boolean;
  onClose: () => void;
  onInspectInLab: () => void;
}

/**
 * Friendly Mode Belajar analogy popover shown when a student taps an erythrocyte
 * directly in the 3D bloodstream — keeps students inside the bright learning theme.
 */
export const StudyCellAnalogyToast: React.FC<StudyCellAnalogyToastProps> = ({
  cell,
  offsetForToast = false,
  offsetForTeacherBar = false,
  shiftLeftForMicroscope = false,
  onClose,
  onInspectInLab,
}) => {
  const card = getCellAnalogyCard(cell);

  // Avoid colliding with ClinicalToast or TeacherBar across breakpoints
  const positionClass = offsetForToast
    ? offsetForTeacherBar
      ? 'top-[calc(230px+env(safe-area-inset-top))] right-3 sm:top-[calc(112px+env(safe-area-inset-top))] sm:right-6 xl:top-[calc(158px+env(safe-area-inset-top))] xl:left-6 xl:right-auto'
      : 'top-[calc(182px+env(safe-area-inset-top))] right-3 sm:top-[calc(112px+env(safe-area-inset-top))] sm:right-6 xl:top-[calc(120px+env(safe-area-inset-top))] xl:left-6 xl:right-auto'
    : `top-[calc(94px+env(safe-area-inset-top))] sm:top-[calc(112px+env(safe-area-inset-top))] ${
        shiftLeftForMicroscope ? 'right-3 sm:right-6 xl:right-[332px]' : 'right-3 sm:right-6'
      }`;

  return (
    <div
      role="region"
      aria-label={card.title}
      data-testid="study-cell-analogy"
      className={`glass-surface panel-enter fixed ${positionClass} z-30 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl p-3.5 space-y-2 transition-[top,right,left] duration-200 ease-out`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="w-3 h-3 rounded-full shrink-0"
            style={{
              backgroundColor: card.accentHex,
              boxShadow: `0 0 10px ${card.accentHex}88`,
            }}
          />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">
              Sel #{cell.id} · {card.tag}
            </div>
            <h3 className="text-sm font-display font-bold text-white leading-tight">
              {card.title}
            </h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup kartu penjelasan sel"
          className="p-1 rounded-lg text-slate-300 hover:bg-white/10 shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-100">
        <strong>Analogi:</strong> {card.analogy}
      </p>
      <p className="text-[11px] leading-relaxed text-slate-300">
        {card.science}
      </p>

      <div className="flex items-center justify-between gap-2 pt-1 text-[10.5px] font-mono text-slate-200">
        <span>Deformasi: {Math.round(cell.deformation)}%</span>
        <span>O₂: {Math.round(cell.oxygen)}%</span>
        <button
          type="button"
          onClick={onInspectInLab}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-sans font-semibold text-sky-300 bg-white/10 hover:bg-white/20 border border-white/15"
        >
          <FlaskConical className="w-3 h-3" aria-hidden="true" />
          <span>Mode Lab</span>
        </button>
      </div>
    </div>
  );
};
