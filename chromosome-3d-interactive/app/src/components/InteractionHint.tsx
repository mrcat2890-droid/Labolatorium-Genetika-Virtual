import React from 'react';
import type { CameraControlMode } from '../three/types';

interface InteractionHintProps {
  visible: boolean;
  cameraControlMode: CameraControlMode;
  onSelectCameraMode: (mode: CameraControlMode) => void;
  onResetCamera: () => void;
}

/**
 * Interactive bottom hotkey pill mirroring DNA 3D InteractionHint.tsx.
 */
export const InteractionHint: React.FC<InteractionHintProps> = ({
  visible,
  cameraControlMode,
  onSelectCameraMode,
  onResetCamera,
}) => {
  if (!visible) return null;
  return (
    <footer className="fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden xl:block pointer-events-auto">
      <div className="hud-surface-subtle rounded-full px-3 py-1 text-[10.5px] hud-muted flex items-center gap-1.5 whitespace-nowrap">
        <div className="inline-flex items-center gap-0.5 rounded-full hud-card p-0.5">
          <button
            type="button"
            onClick={() => onSelectCameraMode('orbit')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
              cameraControlMode === 'orbit' ? 'bg-indigo-600 text-white' : 'hover:opacity-80'
            }`}
          >
            Rotasi
          </button>
          <button
            type="button"
            onClick={() => onSelectCameraMode('pan')}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
              cameraControlMode === 'pan' ? 'bg-indigo-600 text-white' : 'hover:opacity-80'
            }`}
          >
            Pan
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            className="px-2 py-0.5 rounded-full text-[10px] font-bold hover:opacity-80 cursor-pointer"
          >
            Reset (R)
          </button>
        </div>
        <span>·</span>
        <span>
          <b className="text-indigo-400">1/2/3:</b> Meta/Sub/Akro
        </span>
        <span>·</span>
        <span>
          <b className="text-indigo-400">Spasi:</b> Putar
        </span>
        <span>·</span>
        <span>
          <b className="text-indigo-400">Drop .PDB/.JSON:</b> Muat
        </span>
      </div>
    </footer>
  );
};
