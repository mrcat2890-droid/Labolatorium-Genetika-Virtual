import React from 'react';
import {
  Compass,
  Expand,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  RotateCw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  PART_ORDER,
  VISUAL_MODES,
} from '../data/chromosomeData';
import {
  STRUCTURAL_MUTATIONS,
  STRUCTURAL_MUTATION_ORDER,
} from '../science/iscnCytogenetics';
import type {
  AssemblyState,
  FilterId,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../types/chromosome';

interface ControlsPanelProps {
  open: boolean;
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  assemblyState: AssemblyState;
  filterId: FilterId;
  spindleVisible: boolean;
  thermalActive: boolean;
  labelsVisible: boolean;
  autoRotate: boolean;
  onClose: () => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
  onAnaphase: () => void;
  onExplode: () => void;
  onResetAssembly: () => void;
  onToggleSpindle: () => void;
  onToggleThermal: () => void;
  onToggleLabels: () => void;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  open,
  visualMode,
  morphology,
  mutation,
  assemblyState,
  filterId,
  spindleVisible,
  thermalActive,
  labelsVisible,
  autoRotate,
  onClose,
  onSelectVisualMode,
  onSelectMorphology,
  onSelectMutation,
  onSelectFilter,
  onAnaphase,
  onExplode,
  onResetAssembly,
  onToggleSpindle,
  onToggleThermal,
  onToggleLabels,
  onToggleAutoRotate,
  onResetCamera,
}) => {
  if (!open) return null;
  const activeMorph = MORPHOLOGY_CONFIGS[morphology];

  return (
    <aside
      aria-label="Panel Kontrol Sitogenetika"
      className="hud-surface thin-scroll fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[58vh] lg:right-auto lg:top-[76px] lg:bottom-4 lg:w-[300px] lg:max-h-none overflow-y-auto rounded-2xl p-3.5"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 text-indigo-400">
          <Layers className="w-3.5 h-3.5" /> Kontrol Sitogenetika
        </span>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Mode Representasi
      </p>
      <div className="grid gap-1.5">
        {VISUAL_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelectVisualMode(m.id)}
            className={`w-full text-left rounded-xl px-3 py-2 cursor-pointer transition-all ${
              visualMode === m.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'hud-card hover:opacity-90'
            }`}
          >
            <span className="block text-xs font-bold">{m.name}</span>
            <span
              className={`block text-[10.5px] mt-0.5 ${
                visualMode === m.id ? 'text-indigo-100' : 'hud-muted'
              }`}
            >
              {m.subtitle}
            </span>
          </button>
        ))}
      </div>

      <div className="hud-divider" />

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Morfologi ISCN 2020 (Levan 1964)
      </p>
      <div className="grid gap-1.5">
        {(['metacentric', 'submetacentric', 'acrocentric'] as MorphologyId[]).map((mId) => {
          const cfg = MORPHOLOGY_CONFIGS[mId];
          return (
            <button
              key={mId}
              type="button"
              onClick={() => onSelectMorphology(mId)}
              className={`w-full text-left rounded-xl px-3 py-2 cursor-pointer transition-all ${
                morphology === mId
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'hud-card hover:opacity-90'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{cfg.shortName}</span>
                <span
                  className={`font-mono-num text-[10px] ${
                    morphology === mId ? 'text-violet-100' : 'hud-muted'
                  }`}
                >
                  {cfg.iscnGroup}
                </span>
              </div>
              <span
                className={`block text-[10px] mt-0.5 ${
                  morphology === mId ? 'text-violet-100' : 'hud-muted'
                }`}
              >
                {cfg.ratioHint} · {cfg.exampleChromosomes}
              </span>
            </button>
          );
        })}
      </div>

      <div className="hud-divider" />

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Mutasi Struktural ISCN
      </p>
      <div className="flex flex-wrap gap-1.5">
        {STRUCTURAL_MUTATION_ORDER.map((id) => {
          const spec = STRUCTURAL_MUTATIONS[id];
          const active = mutation === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectMutation(id)}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer ${
                active ? 'bg-rose-600 text-white' : 'hud-card hover:opacity-90'
              }`}
            >
              {spec.shortName}
            </button>
          );
        })}
      </div>

      <div className="hud-divider" />

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Pemisahan &amp; Mitosis
      </p>
      <div className="grid gap-1.5">
        {assemblyState === 'assembled' ? (
          <>
            <button
              type="button"
              onClick={onAnaphase}
              className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> Pisahkan Kromatid (Anafase)
            </button>
            <button
              type="button"
              onClick={onExplode}
              className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Expand className="w-3.5 h-3.5" /> Uraikan Bagian (Exploded View)
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onResetAssembly}
            className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Gabungkan Kembali Kromosom
          </button>
        )}
      </div>

      <div className="hud-divider" />

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Biofisika &amp; Tampilan
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onToggleSpindle}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            spindleVisible ? 'bg-indigo-600/90 text-white' : 'hud-card'
          }`}
        >
          <Sparkles className="w-3 h-3" /> Spindel
        </button>
        <button
          type="button"
          onClick={onToggleThermal}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            thermalActive ? 'bg-indigo-600/90 text-white' : 'hud-card'
          }`}
        >
          <Compass className="w-3 h-3" /> Termal
        </button>
        <button
          type="button"
          onClick={onToggleLabels}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            labelsVisible ? 'bg-indigo-600/90 text-white' : 'hud-card'
          }`}
        >
          {labelsVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Label
        </button>
        <button
          type="button"
          onClick={onToggleAutoRotate}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            autoRotate ? 'bg-indigo-600/90 text-white' : 'hud-card'
          }`}
        >
          <RotateCw className="w-3 h-3" /> Putar
        </button>
      </div>
      <button
        type="button"
        onClick={onResetCamera}
        className="w-full mt-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold hud-card hover:opacity-85 cursor-pointer"
      >
        Reset Sudut Pandang Kamera
      </button>

      <div className="hud-divider" />

      <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
        Isolasi Komponen
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelectFilter('all')}
          className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer ${
            filterId === 'all' ? 'bg-indigo-600 text-white' : 'hud-card'
          }`}
        >
          Semua
        </button>
        {PART_ORDER.filter(
          (id) => id !== 'satellite' || (activeMorph.hasSatellite && mutation !== 'rob_14_21'),
        ).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectFilter(id)}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer flex items-center gap-1 ${
              filterId === id ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: CHROMOSOME_PARTS[id].colorHex }}
            />
            {CHROMOSOME_PARTS[id].shortLabel}
          </button>
        ))}
      </div>
    </aside>
  );
};
