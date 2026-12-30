import React from 'react';
import { X } from 'lucide-react';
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
  mode?: 'sheet' | 'floating';
  onCycleNextPart: (partId: ChromosomePartId) => void;
  onExpandDetail?: () => void;
  onClose?: () => void;
}

/**
 * Dual-purpose mobile inspector:
 * - `mode="floating"`: Zero-backdrop compact mini-card above quick-strip (1:1 DNA 3D MobileInspectorCard.tsx).
 * - `mode="sheet"`: Full detail view inside the bottom sheet `Detail` tab.
 */
export const MobileInspectorCard: React.FC<MobileInspectorCardProps> = ({
  morphology,
  selectedPart,
  mode = 'sheet',
  onCycleNextPart,
  onExpandDetail,
  onClose,
}) => {
  const activeMorph = MORPHOLOGY_CONFIGS[morphology];
  const ci = calculateCentromereIndex(activeMorph.pLength, activeMorph.qLength);
  const ratio = calculateArmRatio(activeMorph.pLength, activeMorph.qLength);
  const partInfo = selectedPart ? CHROMOSOME_PARTS[selectedPart] : null;

  if (mode === 'floating') {
    if (!partInfo || !selectedPart) return null;
    return (
      <div
        role="region"
        aria-label={`Info ${partInfo.name}`}
        className="fixed bottom-[106px] left-2 right-2 z-30 flex justify-center pointer-events-none"
      >
        <div className="hud-surface rounded-2xl px-3 py-2 flex items-center gap-2.5 w-full max-w-sm pointer-events-auto shadow-xl">
          <span
            className="w-2.5 h-8 rounded-full shrink-0"
            style={{ backgroundColor: partInfo.colorHex }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <strong className="block text-xs font-extrabold truncate">{partInfo.shortLabel}</strong>
            <span className="block text-[10px] hud-muted truncate">
              CI {ci.toFixed(1)}% · {partInfo.location}
            </span>
          </div>
          {onExpandDetail && (
            <button
              type="button"
              onClick={onExpandDetail}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
            >
              Detail
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kartu"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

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
