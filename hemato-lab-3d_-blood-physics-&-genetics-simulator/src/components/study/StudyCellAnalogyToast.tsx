import React from 'react';
import { FlaskConical, X } from 'lucide-react';
import { SelectedCellTelemetry } from '../../three/BloodSimulationScene';
import { getBloodCellAnalogyCard } from '../../data/studyContent';

interface StudyCellAnalogyToastProps {
  cell: SelectedCellTelemetry;
  onClose: () => void;
  onInspectInLab: () => void;
}

/**
 * Plain-Indonesian educational analogy card shown when a Mode Belajar student taps a 3D red blood cell.
 */
export const StudyCellAnalogyToast: React.FC<StudyCellAnalogyToastProps> = ({
  cell,
  onClose,
  onInspectInLab,
}) => {
  const card = getBloodCellAnalogyCard(cell);
  const accentText =
    card.tone === 'rose'
      ? 'text-red-500'
      : card.tone === 'amber'
        ? 'text-amber-500'
        : card.tone === 'sky'
          ? 'text-sky-500'
          : 'text-emerald-600';

  return (
    <aside
      data-testid="study-cell-analogy"
      role="status"
      aria-live="polite"
      className="hud-surface pointer-events-auto rounded-2xl p-3 max-w-xs w-full space-y-2 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-[10px] font-mono text-slate-400">
            Sel #{cell.id} · Gol. {cell.bloodType}
          </div>
          <h4 className={`text-xs font-bold leading-snug ${accentText}`}>
            {card.title}
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup kartu analogi sel"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-200">{card.analogy}</p>

      <div className="flex flex-wrap gap-1">
        {card.epitopeLabels.map((lbl) => (
          <span
            key={lbl}
            className="px-1.5 py-0.5 rounded-md font-mono text-[9.5px] font-semibold bg-white/10 border border-white/15 text-slate-200"
          >
            {lbl}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
        <span className="text-[10px] text-slate-400 leading-tight">{card.tip}</span>
        <button
          type="button"
          onClick={onInspectInLab}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-400/35 text-sky-300 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FlaskConical className="w-3 h-3" aria-hidden="true" />
          <span>Mode Lab</span>
        </button>
      </div>
    </aside>
  );
};
