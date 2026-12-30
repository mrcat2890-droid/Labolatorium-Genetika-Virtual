import React from 'react';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  PART_ORDER,
  VISUAL_MODES,
} from '../../data/chromosomeData';
import {
  STRUCTURAL_MUTATIONS,
  STRUCTURAL_MUTATION_ORDER,
} from '../../science/iscnCytogenetics';
import type {
  FilterId,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../../types/chromosome';

interface StructureTabProps {
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  filterId: FilterId;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
}

export const StructureTab: React.FC<StructureTabProps> = ({
  visualMode,
  morphology,
  mutation,
  filterId,
  onSelectVisualMode,
  onSelectMorphology,
  onSelectMutation,
  onSelectFilter,
}) => {
  const activeMorph = MORPHOLOGY_CONFIGS[morphology];

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          01. Mode Representasi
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
                className={`block text-[10px] mt-0.5 ${
                  visualMode === m.id ? 'text-indigo-100' : 'hud-muted'
                }`}
              >
                {m.subtitle}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          02. Morfologi ISCN 2020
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
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          03. Mutasi Struktural
        </p>
        <div className="flex flex-wrap gap-1.5">
          {STRUCTURAL_MUTATION_ORDER.map((id) => {
            const spec = STRUCTURAL_MUTATIONS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectMutation(id)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer ${
                  mutation === id ? 'bg-rose-600 text-white' : 'hud-card hover:opacity-90'
                }`}
              >
                {spec.shortName}
              </button>
            );
          })}
        </div>
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          04. Isolasi Komponen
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
      </div>
    </div>
  );
};
