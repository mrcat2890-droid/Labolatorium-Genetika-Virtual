import React, { useRef } from 'react';
import { Microscope, X } from 'lucide-react';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  QUICK_INSPECTOR_COMPONENTS,
  calculateArmRatio,
  calculateCentromereIndex,
  classifyLevanMorphology,
} from '../data/chromosomeData';
import { STRUCTURAL_MUTATIONS } from '../science/iscnCytogenetics';
import type { RenderPipelineTier } from '../three/renderTierConfig';
import type {
  ChromosomePartId,
  MorphologyId,
  StructuralMutationId,
} from '../types/chromosome';
import { BioinformaticsSection } from './controls/BioinformaticsSection';

interface InspectorPanelProps {
  open: boolean;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  selectedPart: ChromosomePartId | null;
  highlightedBand: string | null;
  activePipeline: RenderPipelineTier;
  colorblindMode: boolean;
  onSelectPartAndFocus: (partId: ChromosomePartId) => void;
  onCyclePartFocus: (partId: ChromosomePartId) => void;
  onHighlightBand: (label: string | null) => void;
  onResetFocusAndCamera: () => void;
  onLoadNucleosome: () => Promise<boolean>;
  onRenderNucleosome: (canvas: HTMLCanvasElement, yawRad: number, pitchRad: number) => boolean;
  onClose: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  morphology,
  mutation,
  selectedPart,
  highlightedBand,
  activePipeline,
  colorblindMode,
  onSelectPartAndFocus,
  onCyclePartFocus,
  onHighlightBand,
  onResetFocusAndCamera,
  onLoadNucleosome,
  onRenderNucleosome,
  onClose,
}) => {
  const dragStartY = useRef<number | null>(null);

  if (!open) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    const dy = e.changedTouches[0].clientY - dragStartY.current;
    dragStartY.current = null;
    if (dy > 60) onClose();
  };

  const activeMorph = MORPHOLOGY_CONFIGS[morphology];
  const mutSpec = STRUCTURAL_MUTATIONS[mutation];
  const ciValue = calculateCentromereIndex(activeMorph.pLength, activeMorph.qLength);
  const ratioValue = calculateArmRatio(activeMorph.pLength, activeMorph.qLength);
  const levanLabelId: Record<string, string> = {
    metacentric: 'Metasentris',
    submetacentric: 'Submetasentris',
    subtelocentric: 'Subtelosentris',
    acrocentric: 'Akrosentris',
    telocentric: 'Telosentris',
  };
  const levanClass = levanLabelId[classifyLevanMorphology(activeMorph.pLength, activeMorph.qLength)] ?? 'Metasentris';
  const partInfo = selectedPart ? CHROMOSOME_PARTS[selectedPart] : null;

  return (
    <aside
      aria-label="Inspektor Sitogenetika"
      className="hud-surface fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[58vh] lg:left-auto lg:top-[76px] lg:bottom-4 lg:w-[324px] lg:max-h-none flex flex-col overflow-hidden rounded-2xl"
    >
      <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 border-b border-indigo-400/15">
        <div
          className="flex justify-center pb-2 lg:hidden cursor-grab"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-slate-400/50" />
        </div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold tracking-wider uppercase text-indigo-400">
            Inspektor Sitogenetika
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
            aria-label="Tutup inspektor"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Component Focus Strip (mirrors DNA 3D InspectorPanel) */}
        <div className="flex flex-wrap gap-[3px]">
          {QUICK_INSPECTOR_COMPONENTS.filter(
            (item) =>
              item.key !== 'satellite' || (activeMorph.hasSatellite && mutation !== 'rob_14_21'),
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectPartAndFocus(item.key)}
              className={`px-1.5 py-1 rounded-lg text-[9.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                selectedPart === item.key ? 'bg-indigo-600 text-white' : 'hud-card hover:opacity-90'
              }`}
              title={`Fokus 3D ke ${item.label}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              {item.code}
            </button>
          ))}
        </div>
      </div>

      <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3.5 pr-1.5 mr-1 my-1 pt-2.5 pb-3">

      {/* Active Quantitative Readout */}
      <div className="hud-card rounded-xl p-3 mb-2.5">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-bold">Indeks Sentromer (CI)</span>
          <span className="font-mono-num font-bold text-indigo-400">{ciValue.toFixed(1)}%</span>
        </div>
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="hud-muted">Rasio Lengan (q / p)</span>
          <span className="font-mono-num font-semibold">{ratioValue.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="hud-muted">Klasifikasi Levan</span>
          <span className="font-semibold">{levanClass}</span>
        </div>
        <p className="text-[10px] hud-muted mt-1.5 leading-snug">{activeMorph.referenceNote}</p>
      </div>

      {/* ISCN G-Band Locus Spotlight (mirrors DNA 3D highlightedPairRange) */}
      <div className="hud-card rounded-xl p-2.5 mb-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <strong className="uppercase tracking-wider hud-muted">Sorot Pita Lokus ISCN</strong>
          {highlightedBand && (
            <button
              type="button"
              onClick={() => onHighlightBand(null)}
              className="text-indigo-400 font-bold hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {[...activeMorph.pBands, ...activeMorph.qBands]
            .filter((b) => b.stain !== 'gneg')
            .map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => onHighlightBand(highlightedBand === b.label ? null : b.label)}
                className={`px-1.5 py-0.5 rounded-md font-mono-num text-[9.5px] font-bold cursor-pointer ${
                  highlightedBand === b.label ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/70 text-slate-200 hover:bg-indigo-600/60'
                }`}
              >
                {b.label}
              </button>
            ))}
        </div>
      </div>

      {mutation !== 'normal' && (
        <div
          className="rounded-xl p-3 mb-2.5 border text-[11px]"
          style={{
            borderColor: `${mutSpec.accentHex}66`,
            backgroundColor: `${mutSpec.accentHex}18`,
          }}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider mb-0.5">
            Kelainan Aktif · {mutSpec.iscnNotation}
          </span>
          <strong className="block text-xs">{mutSpec.title}</strong>
          <p className="hud-muted mt-1 leading-snug">{mutSpec.molecularNote}</p>
        </div>
      )}

      {!partInfo ? (
        <div className="hud-card rounded-xl p-3 space-y-2.5">
          <div className="text-center">
            <Microscope className="w-6 h-6 mx-auto text-indigo-400 mb-1" />
            <h3 className="text-xs font-bold">
              Indeks Komponen (
              {
                QUICK_INSPECTOR_COMPONENTS.filter(
                  (item) =>
                    item.key !== 'satellite' ||
                    (activeMorph.hasSatellite && mutation !== 'rob_14_21'),
                ).length
              }
              )
            </h3>
            <p className="text-[10.5px] hud-muted mt-0.5 leading-snug">
              Ketuk kromosom 3D atau pilih komponen di bawah untuk fokus otomatis.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_INSPECTOR_COMPONENTS.filter(
              (item) =>
                item.key !== 'satellite' ||
                (activeMorph.hasSatellite && mutation !== 'rob_14_21'),
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectPartAndFocus(item.key)}
                className="rounded-lg bg-slate-800/65 hover:bg-indigo-600/45 border border-slate-500/20 px-2 py-1.5 text-left flex items-center gap-1.5 cursor-pointer"
              >
                <span
                  className="text-[9px] font-mono-num font-bold px-1 py-0.5 rounded border shrink-0"
                  style={{ color: item.color, borderColor: `${item.color}66` }}
                >
                  {item.code}
                </span>
                <span className="text-[10px] font-semibold truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-2.5 py-1">
            <span className="text-[9.5px] font-bold tracking-wider uppercase text-indigo-300">
              Auto-Fokus 3D Aktif
            </span>
            {selectedPart && (
              <button
                type="button"
                onClick={() => onCyclePartFocus(selectedPart)}
                className="text-[9.5px] font-bold text-sky-300 hover:underline cursor-pointer"
                title="Pindah fokus ke instans bagian berikutnya"
              >
                Berikutnya →
              </button>
            )}
          </div>

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-full mt-1 shrink-0"
                style={{
                  backgroundColor: partInfo.colorHex,
                  boxShadow: `0 0 12px ${partInfo.colorHex}`,
                }}
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-snug">{partInfo.name}</h2>
                <p className="text-[10.5px] hud-muted">{partInfo.classification}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 text-center font-mono-num">
            <div className="hud-card rounded-lg py-1 px-1">
              <span className="block text-[8.5px] hud-muted">CI</span>
              <strong className="text-[10.5px] text-indigo-300">{ciValue.toFixed(1)}%</strong>
            </div>
            <div className="hud-card rounded-lg py-1 px-1">
              <span className="block text-[8.5px] hud-muted">q / p</span>
              <strong className="text-[10.5px]">{ratioValue.toFixed(2)}</strong>
            </div>
            <div className="hud-card rounded-lg py-1 px-1">
              <span className="block text-[8.5px] hud-muted">Est. L</span>
              <strong className="text-[10.5px]">
                {((activeMorph.pLength + activeMorph.qLength) * 0.2).toFixed(1)}µm
              </strong>
            </div>
          </div>

          <div className="hud-card rounded-xl p-3 space-y-2 text-[11px]">
            <div>
              <span className="block text-[10px] hud-muted">Komposisi Molekuler</span>
              <span className="font-semibold">{partInfo.composition}</span>
            </div>
            <div>
              <span className="block text-[10px] hud-muted">Lokasi Sitologis</span>
              <span className="font-semibold">{partInfo.location}</span>
            </div>
            <div>
              <span className="block text-[10px] hud-muted">Signifikansi Klinis</span>
              <span className="font-semibold">{partInfo.clinical}</span>
            </div>
          </div>

          <div className="hud-card rounded-xl p-3 text-[11px] leading-relaxed">
            <h4 className="font-bold text-indigo-400 text-[10px] uppercase tracking-wider mb-1">
              Morfologi Modern
            </h4>
            <p className="hud-muted">{partInfo.description}</p>
            <h4 className="font-bold text-indigo-400 text-[10px] uppercase tracking-wider mt-2.5 mb-1">
              Peran Mitosis
            </h4>
            <p className="hud-muted">{partInfo.functionText}</p>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => selectedPart && onSelectPartAndFocus(selectedPart)}
              className="py-1.5 rounded-xl bg-indigo-600/85 hover:bg-indigo-500 text-white text-[10.5px] font-bold cursor-pointer"
            >
              Pusatkan Ulang
            </button>
            <button
              type="button"
              onClick={onResetFocusAndCamera}
              className="py-1.5 rounded-xl hud-card hover:ring-1 hover:ring-indigo-400 text-[10.5px] font-bold cursor-pointer"
            >
              Semua Indeks
            </button>
          </div>
        </div>
      )}

      <div className="hud-divider" />
      <BioinformaticsSection
        morphology={morphology}
        activePipeline={activePipeline}
        colorblindMode={colorblindMode}
        onFocusPart={onSelectPartAndFocus}
        onLoadNucleosome={onLoadNucleosome}
        onRenderNucleosome={onRenderNucleosome}
      />
      </div>
    </aside>
  );
};
