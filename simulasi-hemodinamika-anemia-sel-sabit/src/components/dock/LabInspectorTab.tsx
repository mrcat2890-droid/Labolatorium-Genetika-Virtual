import React, { useEffect, useRef } from 'react';
import { Microscope } from 'lucide-react';
import { SelectedCellInfo } from '../../scene/BloodVesselScene';
import { BloodRenderPipelineTier } from '../../scene/renderTierConfig';
import { MorphologyDistribution } from '../../simulation/morphology';
import { InteractiveTooltip } from '../InteractiveTooltip';
import { MorphologyAnalysisCard } from '../MorphologyAnalysisCard';

interface LabInspectorTabProps {
  selectedCell: SelectedCellInfo | null;
  morphology: MorphologyDistribution;
  okabeIto?: boolean;
  activePipeline?: BloodRenderPipelineTier;
  onHbsCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onClearSelectedCell: () => void;
}

export const LabInspectorTab: React.FC<LabInspectorTabProps> = ({
  selectedCell,
  morphology,
  okabeIto = false,
  activePipeline = 'three_procedural',
  onHbsCanvasReady,
  onClearSelectedCell,
}) => {
  const hbsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isBlenderHd = activePipeline === 'blender_hd';

  useEffect(() => {
    if (!onHbsCanvasReady) return;
    onHbsCanvasReady(isBlenderHd ? hbsCanvasRef.current : null);
    return () => {
      onHbsCanvasReady(null);
    };
  }, [isBlenderHd, onHbsCanvasReady]);

  return (
    <div
      className="px-3.5 sm:px-4 py-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch focus-visible:outline-none"
      data-testid="cell-inspector"
    >
      <div className="lg:col-span-5 flex flex-col">
        {selectedCell ? (
          <div className="glass-well h-full rounded-xl p-3 flex flex-col justify-between gap-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="text-[10.5px] font-mono text-slate-400">
                  Eritrosit Terpilih · ID #{selectedCell.id + 1}
                </div>
                <div className="text-[13px] font-semibold text-white leading-snug">
                  {selectedCell.genotypePhenotype}
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSelectedCell}
                className="min-h-[36px] lg:min-h-0 px-2 py-1 text-[10.5px] font-medium text-sky-300 hover:text-sky-100 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/25 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
              >
                Lepas Pilihan
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.14]">
              <InteractiveTooltip
                title="Indeks Deformasi Sel"
                description="Tingkat kelengkungan dan kekakuan membran sel akibat polimerisasi HbS (0% = bikonkaf normal, 100% = sabit kaku)."
                accent="rose"
                className="block cursor-help"
              >
                <div>
                  <div className="text-[10px] text-slate-400">Deformasi</div>
                  <div className="font-mono text-sm font-semibold text-rose-300 mt-0.5">
                    {selectedCell.deformation}
                    <span className="text-[10px] font-normal text-rose-300/70 ml-0.5">%</span>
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
                  <div className="text-[10px] text-slate-400">Oksigenasi</div>
                  <div className="font-mono text-sm font-semibold text-emerald-300 mt-0.5">
                    {selectedCell.oxygen}
                    <span className="text-[10px] font-normal text-emerald-300/70 ml-0.5">%</span>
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
                  <div className="text-[10px] text-slate-400">Kecepatan</div>
                  <div className="font-mono text-sm font-semibold text-sky-300 mt-0.5">
                    {selectedCell.velocityMmS}
                    <span className="text-[10px] font-normal text-sky-300/70 ml-0.5">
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
                  <div className="text-[10px] text-slate-400">Laminar</div>
                  <div className="font-mono text-sm font-semibold text-amber-300 mt-0.5">
                    {selectedCell.radialFrac}%
                    <span className="text-[10px] font-normal text-amber-300/70 ml-0.5">
                      r/R
                    </span>
                  </div>
                </div>
              </InteractiveTooltip>
            </div>
          </div>
        ) : (
          <div className="glass-well h-full flex flex-col justify-center gap-1.5 rounded-xl p-3.5">
            <div className="flex items-center gap-2 text-[13px] font-medium text-white">
              <Microscope
                className="w-4 h-4 text-sky-300 shrink-0"
                aria-hidden="true"
              />
              <span>Pilih sel darah merah pada viewport 3D</span>
            </div>
            <p className="text-[11px] text-slate-300/85 leading-relaxed">
              Klik atau ketuk langsung salah satu eritrosit di dalam lumen untuk membaca indeks deformasi HbS, oksigenasi lokal, kecepatan laminar, dan posisi radialnya.
            </p>
          </div>
        )}
      </div>

      <div className="lg:col-span-4">
        <MorphologyAnalysisCard morphology={morphology} okabeIto={okabeIto} />
      </div>

      {/* Schematic 14-strand deoxy-HbS polymer fiber preview (single WebGLRenderer, honestly labeled non-cryo-EM) */}
      <div
        className="lg:col-span-3 glass-well rounded-xl p-2.5 flex flex-col justify-between gap-1.5"
        data-testid="hbs-fiber-card"
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10.5px] font-semibold text-white leading-tight">
            Serat Deoxy-HbS 14-Untai
          </span>
          <span className="px-1.5 py-0.5 rounded font-mono text-[8.5px] font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200 whitespace-nowrap">
            SKEMATIS
          </span>
        </div>

        <div className="relative rounded-lg overflow-hidden bg-[#0d0509] border border-white/10 h-[76px] flex items-center justify-center">
          {isBlenderHd ? (
            <canvas
              ref={hbsCanvasRef}
              width={360}
              height={104}
              data-testid="hbs-fiber-canvas"
              aria-label="Pratinjau 3D skematis serat deoxy-HbS 14-untai (4 inti dan 10 luar)"
              className="w-full h-full block"
            />
          ) : (
            <p className="text-[10px] text-slate-400 text-center px-2 leading-snug">
              Aktifkan jalur <span className="font-mono text-sky-300">BLENDER HD</span> untuk pratinjau 3D serat 14-untai.
            </p>
          )}
        </div>

        <div className="text-[9.5px] text-slate-300/90 leading-snug">
          <span className="font-mono text-amber-200">4 inti</span> +{' '}
          <span className="font-mono text-rose-300">10 luar</span> · Ø ~20 nm · pitch ~270 nm.
          <span className="block text-[8.5px] text-slate-400 mt-0.5">
            Skema Dykes 1978 / Wishner 1975 — bukan peta kerapatan cryo-EM.
          </span>
        </div>
      </div>
    </div>
  );
};
