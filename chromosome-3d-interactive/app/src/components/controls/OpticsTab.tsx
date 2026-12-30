import React from 'react';
import { RotateCw, Scissors } from 'lucide-react';
import type {
  ClipAxis,
  ClipPlaneState,
  PerformanceStats,
  QualityTierSetting,
} from '../../types/chromosome';

interface OpticsTabProps {
  qualitySetting: QualityTierSetting;
  perfStats: PerformanceStats;
  clipPlane: ClipPlaneState;
  autoRotate: boolean;
  onChangeQualitySetting: (setting: QualityTierSetting) => void;
  onChangeClipPlane: (next: ClipPlaneState) => void;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
}

export const OpticsTab: React.FC<OpticsTabProps> = ({
  qualitySetting,
  perfStats,
  clipPlane,
  autoRotate,
  onChangeQualitySetting,
  onChangeClipPlane,
  onToggleAutoRotate,
  onResetCamera,
}) => {
  return (
    <div className="space-y-3">
      {/* 01. Adaptive Quality Tier (mirrors DNA 3D OpticsTab) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted">
            01. Kualitas Perangkat
          </p>
          <span className="font-mono-num text-[9.5px] text-indigo-400">
            {perfStats.deviceFormFactor.toUpperCase()} ·{' '}
            {perfStats.effectiveTier === 'high'
              ? 'ULTRA'
              : perfStats.effectiveTier === 'medium'
                ? 'SEDANG'
                : 'RINGAN'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { key: 'auto', label: 'Auto' },
              { key: 'high', label: 'Ultra' },
              { key: 'medium', label: 'Sedang' },
              { key: 'low', label: 'Ringan' },
            ] as const
          ).map((q) => (
            <button
              key={q.key}
              type="button"
              onClick={() => onChangeQualitySetting(q.key)}
              className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                qualitySetting === q.key ? 'bg-indigo-600 text-white' : 'hud-card'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1 mt-2 text-center">
          <div className="hud-card rounded-lg py-1.5">
            <span className="block text-[9px] hud-muted">FPS</span>
            <strong className="text-[11px] font-mono-num">{perfStats.fps}</strong>
          </div>
          <div className="hud-card rounded-lg py-1.5">
            <span className="block text-[9px] hud-muted">DPR</span>
            <strong className="text-[11px] font-mono-num">{perfStats.dpr}×</strong>
          </div>
          <div className="hud-card rounded-lg py-1.5">
            <span className="block text-[9px] hud-muted">Draw</span>
            <strong className="text-[11px] font-mono-num">{perfStats.drawCalls}</strong>
          </div>
          <div className="hud-card rounded-lg py-1.5">
            <span className="block text-[9px] hud-muted">Frame</span>
            <strong className="text-[11px] font-mono-num">{perfStats.frameMs}ms</strong>
          </div>
        </div>
      </div>

      <div className="hud-divider" />

      {/* 02. Real-Time Cross-Section ClipPlane (mirrors DNA 3D OpticsTab) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
            <Scissors className="w-3 h-3" /> 02. Potongan Melintang
          </p>
          <button
            type="button"
            onClick={() => onChangeClipPlane({ ...clipPlane, enabled: !clipPlane.enabled })}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
              clipPlane.enabled ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            {clipPlane.enabled ? 'Aktif' : 'Nonaktif'}
          </button>
        </div>

        <p className="text-[10px] hud-muted mb-2 leading-snug">
          Iris kromatid secara langsung (terbaik di mode <strong>Hierarki Kromatin</strong>) untuk
          mengamati perancah heliks kondensin di bagian dalam.
        </p>

        <div className="grid grid-cols-3 gap-1 mb-2">
          {(['x', 'y', 'z'] as ClipAxis[]).map((axis) => (
            <button
              key={axis}
              type="button"
              onClick={() => onChangeClipPlane({ ...clipPlane, enabled: true, axis })}
              className={`py-1 rounded-lg text-[10.5px] font-bold uppercase cursor-pointer ${
                clipPlane.enabled && clipPlane.axis === axis
                  ? 'bg-violet-600 text-white'
                  : 'hud-card'
              }`}
            >
              Sumbu {axis}
            </button>
          ))}
        </div>

        <label className="block text-[10.5px] hud-muted mb-1" htmlFor="clip-offset-slider">
          Posisi Irisan:{' '}
          <strong className="font-mono-num text-indigo-300">
            {(clipPlane.offset * 100).toFixed(0)}%
          </strong>
        </label>
        <input
          id="clip-offset-slider"
          type="range"
          min={-0.85}
          max={0.85}
          step={0.05}
          value={clipPlane.offset}
          onChange={(e) =>
            onChangeClipPlane({
              ...clipPlane,
              enabled: true,
              offset: Number(e.target.value),
            })
          }
          className="w-full accent-indigo-500 cursor-pointer"
        />
      </div>

      <div className="hud-divider" />

      {/* 03. Camera Navigation */}
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          03. Navigasi Kamera
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoRotate}
            className={`rounded-lg py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              autoRotate ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <RotateCw className="w-3 h-3" /> Putar Auto
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            className="rounded-lg py-1.5 text-[11px] font-semibold hud-card hover:opacity-85 cursor-pointer"
          >
            Reset Kamera
          </button>
        </div>
      </div>

      <p className="text-[10px] hud-muted leading-snug pt-1">
        Mode VR dilewati sesuai konfigurasi performa; fokus utama adalah ketajaman &amp; stabilitas
        render. Aset <strong>Blender 5.2.3 LTS HD</strong> akan aktif di fase B1–B5.
      </p>
    </div>
  );
};
