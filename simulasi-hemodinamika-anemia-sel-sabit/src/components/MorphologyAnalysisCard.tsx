import React from 'react';
import { BarChart3, Info } from 'lucide-react';
import {
  MorphologyDistribution,
  SICKLED_DEFORMATION_THRESHOLD,
} from '../simulation/morphology';
import { InteractiveTooltip } from './InteractiveTooltip';

interface MorphologyAnalysisCardProps {
  morphology: MorphologyDistribution;
  okabeIto?: boolean;
}

const SICKLED_THRESHOLD_PCT = Math.round(SICKLED_DEFORMATION_THRESHOLD * 100);

export const MorphologyAnalysisCard: React.FC<MorphologyAnalysisCardProps> = ({
  morphology,
  okabeIto = false,
}) => {
  const {
    visibleCount,
    biconcaveCount,
    sickledCount,
    biconcavePercent,
    sickledPercent,
    scopedToViewport,
  } = morphology;

  return (
    <div
      data-testid="morphology-analysis"
      data-biconcave-pct={biconcavePercent.toFixed(1)}
      data-sickled-pct={sickledPercent.toFixed(1)}
      className="glass-well h-full rounded-xl p-3.5 flex flex-col justify-between gap-3"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <InteractiveTooltip
          title="Analisis Morfologi Viewport"
          description="Menghitung proporsi bentuk eritrosit secara otomatis dari sel darah merah yang sedang terlihat di dalam bidang pandang kamera 3D (bikonkaf elastis vs sabit terdeformasi HbS)."
          hint={`Ambang deformasi sabit ≥ ${SICKLED_THRESHOLD_PCT}%`}
          accent="rose"
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white cursor-help">
            <BarChart3 className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
            <span>Analisis Morfologi</span>
            <Info className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
          </div>
        </InteractiveTooltip>

        <span className="font-mono text-[10px] text-slate-300/80 whitespace-nowrap">
          {visibleCount} sel {scopedToViewport ? 'di viewport' : 'aktif'}
        </span>
      </div>

      {/* Mini Bar Chart: Biconcave vs Sickled */}
      <div
        role="img"
        aria-label={`Distribusi morfologi sel di viewport: Bikonkaf ${biconcavePercent.toFixed(1)} persen (${biconcaveCount} sel), Sabit ${sickledPercent.toFixed(1)} persen (${sickledCount} sel)`}
        className="space-y-2.5"
      >
        {/* Bar 1: Biconcave (Normal) */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="text-slate-100 font-medium">Bikonkaf (Normal)</span>
            <span className="font-mono text-emerald-300 font-semibold whitespace-nowrap">
              {biconcavePercent.toFixed(1)}%{' '}
              <span className="text-slate-400 font-normal">({biconcaveCount})</span>
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]">
            <div
              style={{
                width: `${Math.min(100, Math.max(0, biconcavePercent))}%`,
                background: okabeIto ? 'linear-gradient(90deg, #0072B2, #56B4E9)' : undefined,
              }}
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                okabeIto
                  ? 'shadow-[0_0_10px_rgba(86,180,233,0.45)]'
                  : 'bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.4)]'
              }`}
            />
          </div>
        </div>

        {/* Bar 2: Sickled (Deformed) */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="text-slate-100 font-medium">Sabit (Sickled)</span>
            <span className="font-mono text-rose-300 font-semibold whitespace-nowrap">
              {sickledPercent.toFixed(1)}%{' '}
              <span className="text-slate-400 font-normal">({sickledCount})</span>
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]">
            <div
              style={{
                width: `${Math.min(100, Math.max(0, sickledPercent))}%`,
                background: okabeIto ? 'linear-gradient(90deg, #D55E00, #E69F00)' : undefined,
              }}
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                okabeIto
                  ? 'shadow-[0_0_10px_rgba(213,94,0,0.45)]'
                  : 'bg-gradient-to-r from-rose-600 to-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.42)]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Subtle Scale Axis */}
      <div className="flex justify-between font-mono text-[9px] text-slate-400 pt-1.5 border-t border-white/[0.08]">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  );
};
