import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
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
import { CURATED_RCSB_ENTRIES } from '../../science/pdbParser';
import type { ComparePresetId } from '../../utils/splitView';
import type {
  FilterId,
  MorphologyId,
  ParsedPdbStructure,
  StructuralMutationId,
  VisualModeId,
} from '../../types/chromosome';

interface StructureTabProps {
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  filterId: FilterId;
  comparePreset?: ComparePresetId;
  customPdb: ParsedPdbStructure | null;
  pdbLoading: boolean;
  pdbError: string | null;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
  onChangeCompare?: (preset: ComparePresetId) => void;
  onImportLocalFile: (file: File) => void;
  onFetchRcsb: (pdbId: string) => void;
  onClearCustomPdb: () => void;
}

export const StructureTab: React.FC<StructureTabProps> = ({
  visualMode,
  morphology,
  mutation,
  filterId,
  comparePreset = 'off',
  customPdb,
  pdbLoading,
  pdbError,
  onSelectVisualMode,
  onSelectMorphology,
  onSelectMutation,
  onSelectFilter,
  onChangeCompare,
  onImportLocalFile,
  onFetchRcsb,
  onClearCustomPdb,
}) => {
  const activeMorph = MORPHOLOGY_CONFIGS[morphology];
  const fileRef = useRef<HTMLInputElement>(null);
  const [pdbInput, setPdbInput] = useState('1AOI');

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

      {onChangeCompare && (
        <>
          <div className="hud-divider" />
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
              Perbandingan Split View (Dual 3D)
            </p>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'off', label: 'Tunggal' },
                  { id: 'meta_vs_acro', label: 'Meta vs Akro' },
                  { id: 'normal_vs_mut', label: 'Norm vs Mut' },
                  { id: 'meta_vs_ana', label: 'Meta vs Ana' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeCompare(p.id)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    comparePreset === p.id ? 'bg-indigo-600 text-white' : 'hud-card'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="hud-divider" />

      {/* 05. Import Local .JSON Report or Crystal .PDB (mirrors DNA 3D StructureTab) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted">
            05. Muat Laporan .JSON / Kristal .PDB
          </p>
          <span className="text-[9.5px] hud-muted">Drag-Drop</span>
        </div>

        <input
          ref={fileRef}
          id="local-structure-file"
          name="localStructureFile"
          type="file"
          accept=".pdb,.ent,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportLocalFile(file);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full hud-card rounded-xl py-2 px-3 text-[11px] font-bold flex items-center justify-center gap-1.5 hover:ring-1 hover:ring-sky-400 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-sky-400" /> Unggah .PDB / .JSON
        </button>

        <div className="flex gap-1">
          <input
            id="rcsb-pdb-input"
            name="rcsbPdbId"
            type="text"
            value={pdbInput}
            maxLength={4}
            onChange={(e) => setPdbInput(e.target.value.toUpperCase())}
            placeholder="1AOI"
            aria-label="ID RCSB PDB"
            className="flex-1 min-w-0 hud-card rounded-lg px-2.5 py-1.5 text-[11px] font-mono-num uppercase focus:outline-none focus:ring-1 focus:ring-indigo-400"
          />
          <button
            type="button"
            disabled={pdbLoading}
            onClick={() => onFetchRcsb(pdbInput)}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10.5px] font-bold cursor-pointer disabled:opacity-50"
          >
            {pdbLoading ? '...' : 'Muat PDB'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {CURATED_RCSB_ENTRIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              disabled={pdbLoading}
              onClick={() => {
                setPdbInput(entry.id);
                onFetchRcsb(entry.id);
              }}
              className={`text-left rounded-lg px-2 py-1.5 cursor-pointer ${
                customPdb?.id === entry.id ? 'bg-sky-600 text-white' : 'hud-card hover:opacity-90'
              }`}
              title={entry.subtitle}
            >
              <strong className="block text-[10px]">{entry.label}</strong>
              <span className="block text-[9px] opacity-80 truncate">{entry.reference}</span>
            </button>
          ))}
        </div>

        {pdbError && (
          <p className="text-[10px] text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-lg px-2 py-1.5">
            {pdbError}
          </p>
        )}

        {customPdb && (
          <div className="rounded-xl p-2 bg-sky-500/15 border border-sky-400/40 text-[10px] flex items-start justify-between gap-2">
            <div className="min-w-0">
              <strong className="block text-sky-200 truncate">
                Kristal {customPdb.id} aktif
              </strong>
              <span className="hud-muted block truncate">
                {customPdb.sampledAtomCount.toLocaleString('en-US')} atom ({customPdb.chains.length} rantai)
              </span>
            </div>
            <button
              type="button"
              onClick={onClearCustomPdb}
              className="px-1.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[9.5px] font-bold flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" /> Kromosom
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
