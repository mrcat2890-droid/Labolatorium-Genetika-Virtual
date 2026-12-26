import React from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import { CameraCommand, ZoomPreset } from '../../three/BloodSimulationScene';
import { soundEngine } from '../../utils/soundEngine';

interface LabZoomTabProps {
  zoomPreset: ZoomPreset;
  onSelectZoom: (preset: ZoomPreset) => void;
  onCameraCommand: (type: CameraCommand['type']) => void;
}

const ZOOM_OPTIONS: { id: ZoomPreset; label: string }[] = [
  { id: '100x', label: '100x Makro Pembuluh' },
  { id: '400x', label: '400x Suspensi Seluler' },
  { id: '1000x', label: '1000x Imersi Klaster' },
  { id: '10000x', label: '10.000x Epitop Molekuler' },
];

export const LabZoomTab: React.FC<LabZoomTabProps> = ({
  zoomPreset,
  onSelectZoom,
  onCameraCommand,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <span className="text-xs font-mono text-slate-400">Perbesaran Mikroskop:</span>
        {ZOOM_OPTIONS.map((z, idx) => (
          <button
            key={z.id}
            type="button"
            onClick={() => {
              onSelectZoom(z.id);
              soundEngine.playZoomSound(idx);
            }}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
              zoomPreset === z.id
                ? 'bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            {z.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onCameraCommand('lock-cell')}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" /> Kunci Eritrosit Terdekat
        </button>
        <button
          type="button"
          onClick={() => onCameraCommand('reset')}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Sudut Pandang
        </button>
      </div>
    </div>
  );
};
