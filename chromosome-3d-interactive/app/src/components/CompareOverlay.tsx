import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StructuralMutationId } from '../types/chromosome';
import {
  COMPARE_PRESET_ORDER,
  type ComparePresetId,
  resolveSplitPreset,
} from '../utils/splitView';

interface CompareOverlayProps {
  preset: ComparePresetId;
  activeMutation: StructuralMutationId;
  onChangePreset: (preset: ComparePresetId) => void;
  onClose: () => void;
}

/**
 * Dual Chromosome Split View overlay (1 WebGLRenderer via setViewport/setScissor).
 * Tracks window aspect (`w < h`) identically to ChromosomeScene so divider & badges match!
 */
export const CompareOverlay: React.FC<CompareOverlayProps> = ({
  preset,
  activeMutation,
  onChangePreset,
  onClose,
}) => {
  const [portrait, setPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < window.innerHeight,
  );

  useEffect(() => {
    const sync = () => setPortrait(window.innerWidth < window.innerHeight);
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  if (preset === 'off') return null;
  const spec = resolveSplitPreset(preset, activeMutation);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none"
      aria-label="Perbandingan Kromosom Berdampingan"
    >
      {portrait ? (
        <div
          aria-hidden="true"
          className="fixed left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-indigo-400/55"
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-indigo-400/55"
        />
      )}

      {/* Primary half badge */}
      <div className="fixed top-[68px] left-3 sm:left-5 hud-surface-subtle rounded-xl px-3 py-1.5 max-w-[46vw]">
        <strong className="block text-[11px] sm:text-xs font-extrabold">{spec.left.label}</strong>
        <span className="block text-[10px] hud-muted">{spec.left.sublabel}</span>
      </div>

      {/* Compare half badge */}
      <div
        className={`fixed hud-surface-subtle rounded-xl px-3 py-1.5 max-w-[46vw] ${
          portrait ? 'top-[calc(50%+10px)] left-3' : 'top-[68px] right-5'
        }`}
      >
        <strong className="block text-[11px] sm:text-xs font-extrabold">{spec.right.label}</strong>
        <span className="block text-[10px] hud-muted">{spec.right.sublabel}</span>
      </div>

      {/* Preset Switcher + Exit (compact mobile labels prevent clipping at 360–390px) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-1 hud-surface-subtle rounded-2xl p-1 max-w-[96vw]">
        {COMPARE_PRESET_ORDER.map((id) => {
          const item = resolveSplitPreset(id, activeMutation);
          const tinyLabel =
            id === 'meta_vs_acro'
              ? 'Meta/Akro'
              : id === 'normal_vs_mut'
                ? 'Norm/Mut'
                : 'Meta/Ana';
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangePreset(id)}
              className={`px-2 py-1.5 sm:px-2.5 text-[10px] sm:text-[10.5px] rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                preset === id ? 'bg-indigo-600 text-white' : 'hud-card hover:opacity-85'
              }`}
            >
              <span className="sm:hidden">{tinyLabel}</span>
              <span className="hidden sm:inline">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-1.5 sm:px-2.5 text-[10px] sm:text-[10.5px] rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-0.5 sm:gap-1 whitespace-nowrap cursor-pointer shrink-0"
        >
          <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> Tutup
        </button>
      </div>
    </div>
  );
};
