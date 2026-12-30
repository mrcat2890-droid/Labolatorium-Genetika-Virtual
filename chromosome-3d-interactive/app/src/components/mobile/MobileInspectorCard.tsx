import React from 'react';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  calculateArmRatio,
  calculateCentromereIndex,
} from '../../data/chromosomeData';
import type { ChromosomePartId, MorphologyId } from '../../types/chromosome';

interface MobileInspectorCardProps {
  morphology: MorphologyId;
  selectedPart: ChromosomePartId | null;
  onCycleNextPart: (partId: ChromosomePartId) => void;
}

export const MobileInspectorCard: React.FC<MobileInspectorCardProps> = ({
  morphology,
  selectedPart,
  onCycleNextPart,
}) => {
  const activeMorph = MORPHOLOGY_CONFIGS[morphology];
  const ci = calculateCentromereIndex(activeMorph.pLength, activeMorph.qLength);
  const ratio = calculateArmRatio(activeMorph.pLength, activeMorph.qLength);
  const partInfo = selectedPart ? CHROMOSOME_PARTS[selectedPart] : null;

  return (
    <div className="space-y-2.5 text-[11px]">
      <div className="hud-card rounded-xl p-2.5 flex items-center justify-between font-mono-num">
        <span>CI: {ci.toFixed(1)}%</span>
        <span>q/p: {ratio.toFixed(2)}</span>
      </div>
      {partInfo && selectedPart ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-xs">{partInfo.name}</strong>
            <button
              type="button"
              onClick={() => onCycleNextPart(selectedPart)}
              className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
          <p className="hud-muted leading-relaxed">{partInfo.description}</p>
          <p className="hud-muted leading-relaxed">
            <strong>Klinis: </strong>
            {partInfo.clinical}
          </p>
        </div>
      ) : (
        <p className="hud-muted text-center py-3">
          Ketuk bagian kromosom 3D untuk melihat detail sitogenetikanya.
        </p>
      )}
    </div>
  );
};
