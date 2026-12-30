import React from 'react';
import {
  Move,
  Palette,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {
  type LabDetailMode,
  type RenderPipelineTier,
  resolveRenderPipeline,
} from '../../three/renderTierConfig';
import {
  BLOOM_PRESETS,
  type BloomPresetType,
  type CameraControlMode,
  type CameraStepAction,
  type CameraViewPreset,
} from '../../three/types';
import type {
  ClipAxis,
  ClipPlaneState,
  PerformanceStats,
  QualityTierSetting,
} from '../../types/chromosome';

interface OpticsTabProps {
  qualitySetting: QualityTierSetting;
  labDetailMode: LabDetailMode;
  activePipeline: RenderPipelineTier;
  perfStats: PerformanceStats;
  clipPlane: ClipPlaneState;
  autoRotate: boolean;
  cameraControlMode: CameraControlMode;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  dofEnabled: boolean;
  dofAperture: number;
  envReflectionIntensity: number;
  colorblindMode: boolean;
  onToggleColorblind: () => void;
  onChangeQualitySetting: (setting: QualityTierSetting) => void;
  onChangeLabDetailMode: (mode: LabDetailMode) => void;
  onChangeClipPlane: (next: ClipPlaneState) => void;
  onToggleAutoRotate: () => void;
  onSelectCameraMode: (mode: CameraControlMode) => void;
  onCameraPreset: (preset: CameraViewPreset) => void;
  onCameraStep: (action: CameraStepAction) => void;
  onResetCamera: () => void;
  onToggleBloom: () => void;
  onChangeBloomPreset: (preset: 'subtle' | 'cinematic' | 'extreme') => void;
  onChangeBloomStrength: (v: number) => void;
  onChangeBloomThreshold: (v: number) => void;
  onToggleDof: () => void;
  onChangeDofAperture: (v: number) => void;
  onChangeEnvReflection: (v: number) => void;
}

export const OpticsTab: React.FC<OpticsTabProps> = ({
  qualitySetting,
  labDetailMode,
  activePipeline,
  perfStats,
  clipPlane,
  autoRotate,
  cameraControlMode,
  bloomEnabled,
  bloomStrength,
  bloomThreshold,
  dofEnabled,
  dofAperture,
  envReflectionIntensity,
  colorblindMode,
  onToggleColorblind,
  onChangeQualitySetting,
  onChangeLabDetailMode,
  onChangeClipPlane,
  onToggleAutoRotate,
  onSelectCameraMode,
  onCameraPreset,
  onCameraStep,
  onResetCamera,
  onToggleBloom,
  onChangeBloomPreset,
  onChangeBloomStrength,
  onChangeBloomThreshold,
  onToggleDof,
  onChangeDofAperture,
  onChangeEnvReflection,
}) => {
  const currentBloomPreset: BloomPresetType = (() => {
    for (const k of ['subtle', 'cinematic', 'extreme'] as const) {
      if (
        Math.abs(bloomStrength - BLOOM_PRESETS[k].strength) < 0.015 &&
        Math.abs(bloomThreshold - BLOOM_PRESETS[k].threshold) < 0.015
      ) {
        return k;
      }
    }
    return 'custom';
  })();

  return (
    <div className="space-y-3">
      {/* 01. Adaptive Quality Tier */}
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

        {/* Dual-Pipeline Asset Selector (mirrors DNA 3D v3.0+ Mode Lab separation) */}
        {(() => {
          const pipeInfo = resolveRenderPipeline('lab', labDetailMode, perfStats.effectiveTier);
          return (
            <div className="mt-2.5 hud-card rounded-xl p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold hud-muted">Jalur Aset 3D Mode Lab</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-bold text-[9px] ${
                    activePipeline === 'blender_hd'
                      ? 'bg-amber-500/25 text-amber-300'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  {activePipeline === 'blender_hd' ? 'BLENDER HD' : 'THREE.JS'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { key: 'auto', label: 'Auto' },
                    { key: 'three', label: 'Three.js' },
                    { key: 'blender', label: 'Blender HD' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={labDetailMode === opt.key}
                    onClick={() => onChangeLabDetailMode(opt.key)}
                    className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      labDetailMode === opt.key
                        ? opt.key === 'blender'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-indigo-600 text-white'
                        : 'bg-slate-800/60 text-slate-200 hover:bg-slate-700/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[9.5px] hud-muted leading-snug">{pipeInfo.reason}</p>
            </div>
          );
        })()}
      </div>

      <div className="hud-divider" />

      {/* 02. Post-Processing Studio (Bloom, DoF, Env Reflections) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> 02. Studio Bloom &amp; DoF
          </p>
          <button
            type="button"
            aria-pressed={bloomEnabled}
            onClick={onToggleBloom}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
              bloomEnabled ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            Bloom {bloomEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(['subtle', 'cinematic', 'extreme'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChangeBloomPreset(p)}
              className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                bloomEnabled && currentBloomPreset === p
                  ? 'bg-violet-600 text-white'
                  : 'hud-card'
              }`}
            >
              {BLOOM_PRESETS[p].label}
            </button>
          ))}
        </div>
        {bloomEnabled && currentBloomPreset === 'custom' && (
          <div className="text-[9.5px] font-semibold text-amber-300 text-right">
            Preset: Custom
          </div>
        )}

        {bloomEnabled && (
          <div className="grid grid-cols-2 gap-2 text-[10px] hud-muted">
            <label>
              Glow <strong className="font-mono-num">{bloomStrength.toFixed(2)}</strong>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.02}
                value={bloomStrength}
                onChange={(e) => onChangeBloomStrength(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </label>
            <label>
              Ambang <strong className="font-mono-num">{bloomThreshold.toFixed(2)}</strong>
              <input
                type="range"
                min={0.3}
                max={1.0}
                step={0.02}
                value={bloomThreshold}
                onChange={(e) => onChangeBloomThreshold(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </label>
          </div>
        )}

        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[10.5px] hud-muted">Depth-of-Field (Bokeh)</span>
          <button
            type="button"
            aria-pressed={dofEnabled}
            onClick={onToggleDof}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
              dofEnabled ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            {dofEnabled ? 'Aktif' : 'Nonaktif'}
          </button>
        </div>

        {dofEnabled && (
          <label className="block text-[10px] hud-muted">
            Bukaan (Aperture){' '}
            <strong className="font-mono-num">{(dofAperture * 10000).toFixed(1)}</strong>
            <input
              type="range"
              min={0.0001}
              max={0.0008}
              step={0.00005}
              value={dofAperture}
              onChange={(e) => onChangeDofAperture(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </label>
        )}

        <label className="block text-[10px] hud-muted">
          Refleksi Lingkungan Studio:{' '}
          <strong className="font-mono-num">{envReflectionIntensity.toFixed(2)}×</strong>
          <input
            type="range"
            min={0.2}
            max={1.8}
            step={0.05}
            value={envReflectionIntensity}
            onChange={(e) => onChangeEnvReflection(Number(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
        </label>

        <button
          type="button"
          aria-pressed={colorblindMode}
          onClick={onToggleColorblind}
          className={`w-full rounded-xl px-2.5 py-1.5 text-[10.5px] font-bold flex items-center justify-between cursor-pointer ${
            colorblindMode ? 'hud-pill-active-amber hud-card' : 'hud-card'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" /> Palet Buta Warna (Okabe-Ito)
          </span>
          <span className="text-[9.5px]">{colorblindMode ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div className="hud-divider" />

      {/* 03. Real-Time Cross-Section ClipPlane */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
            <Scissors className="w-3 h-3" /> 03. Potongan Melintang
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
            onChangeClipPlane({ ...clipPlane, enabled: true, offset: Number(e.target.value) })
          }
          className="w-full accent-indigo-500 cursor-pointer"
        />
        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
          <button
            type="button"
            onClick={() => onChangeClipPlane({ ...clipPlane, enabled: true, flipped: !clipPlane.flipped })}
            className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
              clipPlane.flipped ? 'bg-violet-600 text-white' : 'hud-card'
            }`}
          >
            {clipPlane.flipped ? 'Sisi: Dibalik' : 'Balik Sisi'}
          </button>
          <button
            type="button"
            onClick={() => onChangeClipPlane({ ...clipPlane, offset: 0, flipped: false })}
            className="py-1 rounded-lg text-[10px] font-semibold hud-card cursor-pointer"
          >
            Reset Irisan
          </button>
        </div>
      </div>

      <div className="hud-divider" />

      {/* 04. Camera Controller (Orbit / Pan, Presets, Step Zoom) */}
      <div className="space-y-1.5">
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted">
          04. Kontrol Kamera
        </p>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectCameraMode('orbit')}
            className={`py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
              cameraControlMode === 'orbit' ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <RotateCw className="w-3 h-3" /> Orbit
          </button>
          <button
            type="button"
            onClick={() => onSelectCameraMode('pan')}
            className={`py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
              cameraControlMode === 'pan' ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <Move className="w-3 h-3" /> Geser (Pan)
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'front', label: 'Depan' },
              { id: 'side', label: 'Samping' },
              { id: 'top', label: 'Atas' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onCameraPreset(p.id)}
              className="py-1 rounded-lg text-[10.5px] font-semibold hud-card hover:ring-1 hover:ring-indigo-400 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 hud-card rounded-xl p-2">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider hud-muted text-center mb-1">
              PAN (X / Y)
            </div>
            <div className="grid grid-cols-3 gap-1">
              <span />
              <button type="button" aria-label="Pan Atas" onClick={() => onCameraStep('pan_up')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">↑</button>
              <span />
              <button type="button" aria-label="Pan Kiri" onClick={() => onCameraStep('pan_left')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">←</button>
              <button type="button" aria-label="Pusatkan Pan" onClick={() => onCameraStep('center_pan')} className="py-1 rounded-md bg-indigo-600/50 hover:bg-indigo-600 text-[9px] font-bold cursor-pointer">0,0</button>
              <button type="button" aria-label="Pan Kanan" onClick={() => onCameraStep('pan_right')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">→</button>
              <span />
              <button type="button" aria-label="Pan Bawah" onClick={() => onCameraStep('pan_down')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">↓</button>
              <span />
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider hud-muted text-center mb-1">
              ORBIT (15°)
            </div>
            <div className="grid grid-cols-3 gap-1">
              <span />
              <button type="button" aria-label="Orbit Atas" onClick={() => onCameraStep('rotate_up')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">⤒</button>
              <span />
              <button type="button" aria-label="Orbit Kiri" onClick={() => onCameraStep('rotate_left')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">⟲</button>
              <button type="button" aria-label="Zoom In" onClick={() => onCameraStep('zoom_in')} className="py-1 rounded-md bg-indigo-600/50 hover:bg-indigo-600 text-[10px] font-bold cursor-pointer">＋</button>
              <button type="button" aria-label="Orbit Kanan" onClick={() => onCameraStep('rotate_right')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">⟳</button>
              <span />
              <button type="button" aria-label="Orbit Bawah" onClick={() => onCameraStep('rotate_down')} className="py-1 rounded-md bg-slate-800/70 hover:bg-indigo-600/70 text-[10px] font-bold cursor-pointer">⤓</button>
              <button type="button" aria-label="Zoom Out" onClick={() => onCameraStep('zoom_out')} className="py-1 rounded-md bg-indigo-600/50 hover:bg-indigo-600 text-[10px] font-bold cursor-pointer">－</button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={onToggleAutoRotate}
            className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
              autoRotate ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            Auto Putar: {autoRotate ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            aria-label="Reset Kamera"
            onClick={onResetCamera}
            className="py-1.5 rounded-lg hud-card flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset Kamera
          </button>
        </div>
      </div>
    </div>
  );
};
