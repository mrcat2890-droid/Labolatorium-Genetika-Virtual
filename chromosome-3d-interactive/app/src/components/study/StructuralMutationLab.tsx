import React from 'react';
import {
  STRUCTURAL_MUTATIONS,
  STRUCTURAL_MUTATION_ORDER,
} from '../../science/iscnCytogenetics';
import type { ChromosomePartId, StructuralMutationId } from '../../types/chromosome';

interface StructuralMutationLabProps {
  mutation: StructuralMutationId;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onFocusPart?: (partId: ChromosomePartId) => void;
  onSwitchToLab?: () => void;
}

const MUTATION_FOCUS_TARGET: Record<StructuralMutationId, ChromosomePartId | null> = {
  normal: null,
  del_5p: 'parm',
  inv_9: 'centromere',
  rob_14_21: 'centromere',
  t_9_22: 'qarm',
};

/**
 * Interactive Structural Mutation Mini-Lab inside Mode Belajar (mirrors CentralDogmaPanel in DNA 3D).
 * Switches the live 3D chromosome directly to canonical ISCN rearrangements and auto-focuses breakpoint.
 */
export const StructuralMutationLab: React.FC<StructuralMutationLabProps> = ({
  mutation,
  onSelectMutation,
  onFocusPart,
  onSwitchToLab,
}) => {
  const active = STRUCTURAL_MUTATIONS[mutation];

  return (
    <div className="space-y-3">
      <div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
          Lab Mini Mutasi Struktural
        </span>
        <h3 className="text-sm font-extrabold mt-0.5 leading-snug">
          Bandingkan Kelainan Kromosom
        </h3>
        <p className="text-[11.5px] hud-muted mt-1 leading-relaxed">
          Pilih salah satu kelainan di bawah untuk mengubah bentuk kromosom 3D secara langsung.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {STRUCTURAL_MUTATION_ORDER.map((id) => {
          const spec = STRUCTURAL_MUTATIONS[id];
          const isSelected = mutation === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectMutation(id);
                const target = MUTATION_FOCUS_TARGET[id];
                if (target && onFocusPart) {
                  setTimeout(() => onFocusPart(target), 120);
                }
              }}
              className={`rounded-xl px-2.5 py-2 text-left text-[11px] font-bold cursor-pointer transition-all ${
                id === 'normal' ? 'col-span-2' : ''
              } ${isSelected ? 'text-white shadow-sm' : 'hud-card hover:opacity-90'}`}
              style={
                isSelected
                  ? { backgroundColor: spec.accentHex }
                  : { borderLeft: `3px solid ${spec.accentHex}` }
              }
            >
              <span className="block">{spec.shortName}</span>
              <span
                className={`block text-[9.5px] font-normal mt-0.5 ${
                  isSelected ? 'text-white/90' : 'hud-muted'
                }`}
              >
                {spec.iscnNotation}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="rounded-xl p-3 border text-[11.5px] space-y-2"
        style={{
          borderColor: `${active.accentHex}55`,
          backgroundColor: `${active.accentHex}14`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
              {active.iscnNotation}
            </span>
            <h4 className="font-extrabold text-xs leading-snug">{active.title}</h4>
          </div>
          <span
            className="px-2 py-0.5 rounded-full text-[9.5px] font-bold text-white shrink-0"
            style={{ backgroundColor: active.accentHex }}
          >
            {active.category.toUpperCase()}
          </span>
        </div>

        <p className="leading-relaxed">{active.studyExplanation}</p>

        <div className="hud-card rounded-lg p-2.5 space-y-1 text-[10.5px]">
          <div>
            <span className="font-bold">Titik Patah: </span>
            <span className="hud-muted">{active.breakpoints}</span>
          </div>
          <div>
            <span className="font-bold">Jumlah Kromosom: </span>
            <span className="hud-muted">{active.chromosomeCountNote}</span>
          </div>
          <div>
            <span className="font-bold">Tanda Visual 3D: </span>
            <span className="hud-muted">{active.visualCue}</span>
          </div>
          <div>
            <span className="font-bold">Dampak Klinis: </span>
            <span className="hud-muted">{active.clinicalImpact}</span>
          </div>
        </div>

        {onSwitchToLab && mutation !== 'normal' && (
          <button
            type="button"
            onClick={onSwitchToLab}
            className="w-full py-1.5 rounded-lg text-[11px] font-bold bg-indigo-700 hover:bg-indigo-600 text-white cursor-pointer"
          >
            Analisis Molekuler di Mode Lab →
          </button>
        )}
      </div>
    </div>
  );
};
