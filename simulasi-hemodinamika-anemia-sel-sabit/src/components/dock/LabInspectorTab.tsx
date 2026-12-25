import React from 'react';
import { Microscope } from 'lucide-react';
import { SelectedCellInfo } from '../../scene/BloodVesselScene';
import { MorphologyDistribution } from '../../simulation/morphology';
import { InteractiveTooltip } from '../InteractiveTooltip';
import { MorphologyAnalysisCard } from '../MorphologyAnalysisCard';

interface LabInspectorTabProps {
  selectedCell: SelectedCellInfo | null;
  morphology: MorphologyDistribution;
  okabeIto?: boolean;
  onClearSelectedCell: () => void;
}

export const LabInspectorTab: React.FC<LabInspectorTabProps> = ({
  selectedCell,
  morphology,
  okabeIto = false,
  onClearSelectedCell,
}) => {
  return (
    <div
      className="px-3.5 sm:px-5 py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch focus-visible:outline-none"
      data-testid="cell-inspector"
    >
      <div className="lg:col-span-7 flex flex-col">
        {selectedCell ? (
          <div className="glass-well h-full rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-[11px] font-mono text-slate-400">
                  Eritrosit Terpilih · ID #{selectedCell.id + 1}
                </div>
                <div className="text-sm font-semibold text-white">
                  {selectedCell.genotypePhenotype}
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSelectedCell}
                className="min-h-[40px] lg:min-h-0 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:text-sky-100 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/25 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
              >
                Lepas Pilihan
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2.5 border-t border-white/[0.14]">
              <InteractiveTooltip
                title="Indeks Deformasi Sel"
                description="Tingkat kelengkungan dan kekakuan membran sel akibat polimerisasi HbS (0% = bikonkaf normal, 100% = sabit kaku)."
                accent="rose"
                className="block cursor-help"
              >
                <div>
                  <div className="text-[11px] text-slate-400">Deformasi</div>
                  <div className="font-mono text-base font-semibold text-rose-300 mt-0.5">
                    {selectedCell.deformation}
                    <span className="text-xs font-normal text-rose-300/70 ml-0.5">%</span>
                  </div>
                </div>
              </InteractiveTooltip>
              <InteractiveTooltip
                title="Oksigenasi Lokal Sel"
                description="Kadar oksigen terikat pada eritrosit terpilih; oksigen rendah mempercepat transisi menjadi bentuk sabit."
                accent="emerald"
                className="block cursor-help"
              >
                <div>
                  <div className="text-[11px] text-slate-400">Oksigenasi</div>
                  <div className="font-mono text-base font-semibold text-emerald-300 mt-0.5">
                    {selectedCell.oxygen}
                    <span className="text-xs font-normal text-emerald-300/70 ml-0.5">%</span>
                  </div>
                </div>
              </InteractiveTooltip>
              <InteractiveTooltip
                title="Kecepatan Aliran Lokal"
                description="Laju gerak eritrosit di titik lumen saat ini; turun drastis bila tersangkut atau mendekati zona oklusi."
                accent="sky"
                className="block cursor-help"
              >
                <div>
                  <div className="text-[11px] text-slate-400">Kecepatan</div>
                  <div className="font-mono text-base font-semibold text-sky-300 mt-0.5">
                    {selectedCell.velocityMmS}
                    <span className="text-[11px] font-normal text-sky-300/70 ml-1">
                      mm/s
                    </span>
                  </div>
                </div>
              </InteractiveTooltip>
              <InteractiveTooltip
                title="Posisi Radial Laminar (r/R)"
                description="Jarak relatif sel dari sumbu tengah pembuluh. Nilai mendekati 0% bergerak paling cepat; mendekati 100% menyentuh dinding endotel."
                accent="amber"
                className="block cursor-help"
              >
                <div>
                  <div className="text-[11px] text-slate-400">Posisi Laminar</div>
                  <div className="font-mono text-base font-semibold text-amber-300 mt-0.5">
                    {selectedCell.radialFrac}%
                    <span className="text-[11px] font-normal text-amber-300/70 ml-1">
                      r/R
                    </span>
                  </div>
                </div>
              </InteractiveTooltip>
            </div>
          </div>
        ) : (
          <div className="glass-well h-full flex flex-col justify-center gap-2 rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Microscope
                className="w-4 h-4 text-sky-300 shrink-0"
                aria-hidden="true"
              />
              <span>Pilih sel darah merah pada viewport 3D untuk inspeksi detail</span>
            </div>
            <p className="text-xs text-slate-300/85 leading-relaxed">
              Klik atau ketuk langsung salah satu eritrosit di dalam lumen untuk membaca indeks deformasi HbS, oksigenasi lokal, kecepatan laminar, dan posisi radialnya secara real-time.
            </p>
          </div>
        )}
      </div>

      <div className="lg:col-span-5">
        <MorphologyAnalysisCard morphology={morphology} okabeIto={okabeIto} />
      </div>
    </div>
  );
};
