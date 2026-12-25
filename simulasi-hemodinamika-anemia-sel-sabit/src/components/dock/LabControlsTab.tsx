import React from 'react';
import {
  Camera,
  Eye,
  Gauge,
  Info,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { AcousticParameters } from '../../audio/audioMapping';
import { CameraPresetId } from '../../scene/BloodVesselScene';
import {
  HemodynamicMetrics,
  SimulationParams,
} from '../../simulation/hemodynamics';
import {
  QUALITY_TIER_OPTIONS,
  QualityTier,
  ScenePerfStats,
  getFpsToneClass,
} from '../../utils/qualityTier';
import {
  BloodRenderPipelineTier,
  LabDetailMode,
  resolveBloodRenderPipeline,
} from '../../scene/renderTierConfig';
import { InteractiveTooltip } from '../InteractiveTooltip';
import {
  CAMERA_OPTIONS,
  TIME_SCALE_OPTIONS,
  sliderStyle,
} from './dockTypes';

interface LabControlsTabProps {
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  activeCamera: CameraPresetId;
  cutawayOpen: boolean;
  volumetricEnabled: boolean;
  microscopeEnabled: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  acousticParams: AcousticParameters;
  qualityTier?: QualityTier;
  labDetailMode?: LabDetailMode;
  activePipeline?: BloodRenderPipelineTier;
  perfStats?: ScenePerfStats | null;
  onQualityTierChange?: (tier: QualityTier) => void;
  onLabDetailModeChange?: (mode: LabDetailMode) => void;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleCutaway: () => void;
  onToggleVolumetric: () => void;
  onToggleMicroscope: () => void;
  onToggleAudio: () => void;
  onAudioVolumeChange: (volume: number) => void;
  onResetFlow: () => void;
}

export const LabControlsTab: React.FC<LabControlsTabProps> = ({
  params,
  metrics,
  activeCamera,
  cutawayOpen,
  volumetricEnabled,
  microscopeEnabled,
  audioEnabled,
  audioVolume,
  acousticParams,
  qualityTier = 'auto',
  labDetailMode = 'auto',
  activePipeline = 'three_procedural',
  perfStats,
  onQualityTierChange,
  onLabDetailModeChange,
  onParamChange,
  onSelectCamera,
  onToggleCutaway,
  onToggleVolumetric,
  onToggleMicroscope,
  onToggleAudio,
  onAudioVolumeChange,
  onResetFlow,
}) => {
  return (
    <div>
      {/* Tier 2 — Primary 4-Column Calibrated Parameter Stage */}
      <div className="px-3.5 sm:px-4 py-2 sm:py-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-2.5 sm:gap-y-4 sm:gap-x-5 lg:gap-x-0 lg:divide-x lg:divide-white/[0.15]">
          {/* Slider 1: Blood Pressure */}
          <div className="lg:pr-4">
            <InteractiveTooltip
              title="Tekanan Darah Sistolik (ΔP)"
              description="Mengatur gaya dorong aliran darah di dalam arteriol sesuai hukum Hagen-Poiseuille. Tekanan lebih tinggi mempercepat laju aliran, menaikkan tegangan dinding, serta meningkatkan tempo BPM dan frekuensi suara detak jantung."
              hint="Rentang: 60–180 mmHg · Normal: ~120 mmHg"
              accent="sky"
              className="block"
            >
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 min-h-[20px]">
                  <label
                    htmlFor="slider-pressure"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 cursor-help whitespace-nowrap"
                  >
                    <span>Tekanan Darah</span>
                    <Info
                      className="w-3 h-3 text-slate-300/85 hover:text-sky-300 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </label>
                  <span className="font-mono text-[13px] font-semibold text-sky-300 whitespace-nowrap">
                    {params.bloodPressure}{' '}
                    <span className="text-[10px] font-normal text-sky-200/65">mmHg</span>
                  </span>
                </div>
                <input
                  id="slider-pressure"
                  type="range"
                  min={60}
                  max={180}
                  step={1}
                  value={params.bloodPressure}
                  style={sliderStyle(
                    params.bloodPressure,
                    60,
                    180,
                    '#38bdf8',
                    'rgba(56, 189, 248, 0.36)',
                  )}
                  onChange={(e) =>
                    onParamChange('bloodPressure', Number(e.target.value))
                  }
                  className="bio-slider block"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-200/75 whitespace-nowrap">
                  <span>60 Hipotensi</span>
                  <span>120 Normal</span>
                  <span>180 Tinggi</span>
                </div>
              </div>
            </InteractiveTooltip>
          </div>

          {/* Slider 2: Deformation Severity */}
          <div className="lg:px-4">
            <InteractiveTooltip
              title="Keparahan Deformasi Sel Sabit (HbS)"
              description="Menentukan proporsi hemoglobin mutan HbS (substitusi Glu6Val). Semakin tinggi nilainya, semakin banyak eritrosit berubah dari cakram lentur menjadi sabit kaku yang mudah tersangkut dan memicu oklusi kapiler."
              hint="0% HbAA (Normal) · 35% HbAS · 100% HbSS"
              accent="rose"
              className="block"
            >
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 min-h-[20px]">
                  <label
                    htmlFor="slider-deformation"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 cursor-help whitespace-nowrap"
                  >
                    <span>Deformasi Sel</span>
                    <Info
                      className="w-3 h-3 text-slate-300/85 hover:text-rose-300 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </label>
                  <span className="font-mono text-[13px] font-semibold text-rose-300 whitespace-nowrap">
                    {params.deformationSeverity}%{' '}
                    <span className="text-[10px] font-normal text-rose-200/65">HbS</span>
                  </span>
                </div>
                <input
                  id="slider-deformation"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={params.deformationSeverity}
                  style={sliderStyle(
                    params.deformationSeverity,
                    0,
                    100,
                    '#f43f5e',
                    'rgba(244, 63, 94, 0.38)',
                  )}
                  onChange={(e) =>
                    onParamChange('deformationSeverity', Number(e.target.value))
                  }
                  className="bio-slider block"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-200/75 whitespace-nowrap">
                  <span>0% HbAA</span>
                  <span>35% HbAS</span>
                  <span>100% HbSS</span>
                </div>
              </div>
            </InteractiveTooltip>
          </div>

          {/* Slider 3: Oxygen Saturation */}
          <div className="lg:px-4">
            <InteractiveTooltip
              title="Saturasi Oksigen Darah (SpO₂)"
              description="Persentase hemoglobin yang mengikat oksigen. Penurunan SpO₂ (hipoksia) mempercepat polimerisasi serat deoxy-HbS di dalam sel sabit sehingga kekakuan membran dan risiko vaso-oklusi melonjak."
              hint="Rentang: 55–100% · Hipoksia < 80%"
              accent="emerald"
              className="block"
            >
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 min-h-[20px]">
                  <label
                    htmlFor="slider-oxygen"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 cursor-help whitespace-nowrap"
                  >
                    <span>Saturasi Oksigen</span>
                    <Info
                      className="w-3 h-3 text-slate-300/85 hover:text-emerald-300 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </label>
                  <span className="font-mono text-[13px] font-semibold text-emerald-300 whitespace-nowrap">
                    {params.oxygenSaturation}%{' '}
                    <span className="text-[10px] font-normal text-emerald-200/65">SpO₂</span>
                  </span>
                </div>
                <input
                  id="slider-oxygen"
                  type="range"
                  min={55}
                  max={100}
                  step={1}
                  value={params.oxygenSaturation}
                  style={sliderStyle(
                    params.oxygenSaturation,
                    55,
                    100,
                    '#34d399',
                    'rgba(52, 211, 153, 0.36)',
                  )}
                  onChange={(e) =>
                    onParamChange('oxygenSaturation', Number(e.target.value))
                  }
                  className="bio-slider block"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-200/75 whitespace-nowrap">
                  <span>55% Hipoksia</span>
                  <span>80% Rendah</span>
                  <span>100% Optimal</span>
                </div>
              </div>
            </InteractiveTooltip>
          </div>

          {/* Slider 4: Hematocrit (Viscosity Driver) */}
          <div className="lg:pl-4">
            <InteractiveTooltip
              title="Hematokrit & Viskositas Darah (cP)"
              description="Proporsi volume sel darah merah yang mengatur kekentalan fluida. Pada keberadaan sel sabit yang kaku, hematokrit tinggi menaikkan viskositas non-Newtonian secara eksponensial sehingga memperlambat aliran dan memperparah oklusi."
              hint={`Saat ini: ${metrics.effectiveViscosity.toFixed(1)} cP · Normal: ~3.5–5.0 cP`}
              accent="amber"
              className="block"
            >
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 min-h-[20px]">
                  <label
                    htmlFor="slider-hematocrit"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 cursor-help whitespace-nowrap"
                  >
                    <span>Hematokrit</span>
                    <Info
                      className="w-3 h-3 text-slate-300/85 hover:text-amber-300 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </label>
                  <span className="font-mono text-[13px] font-semibold text-amber-300 whitespace-nowrap">
                    {params.hematocrit}%{' '}
                    <span className="text-[10px] font-normal text-amber-200/70">
                      · {metrics.effectiveViscosity.toFixed(1)} cP
                    </span>
                  </span>
                </div>
                <input
                  id="slider-hematocrit"
                  type="range"
                  min={25}
                  max={60}
                  step={1}
                  value={params.hematocrit}
                  style={sliderStyle(
                    params.hematocrit,
                    25,
                    60,
                    '#fbbf24',
                    'rgba(251, 191, 36, 0.36)',
                  )}
                  onChange={(e) =>
                    onParamChange('hematocrit', Number(e.target.value))
                  }
                  className="bio-slider block"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-200/75 whitespace-nowrap">
                  <span>25% Anemia</span>
                  <span>42% Normal</span>
                  <span>60% Kental</span>
                </div>
              </div>
            </InteractiveTooltip>
          </div>
        </div>
      </div>

      {/* Tier 3 — Secondary Frosted Instrument Shelf: Camera Rail + TimeScale + Quality + Visual/Audio Tools */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 px-3 sm:px-4 py-1.5 border-t border-white/[0.15] bg-white/[0.04] rounded-b-2xl overflow-x-auto">
        {/* Left: Unified Camera Switcher + TimeScale Speed + Quality Tier */}
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 max-w-full min-w-0">
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1 max-w-full">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-200/80 whitespace-nowrap">
              <Camera className="w-3 h-3 text-slate-200/80" aria-hidden="true" />
              <span>Kamera</span>
            </span>
            <div
              role="group"
              aria-label="Sudut kamera 3D"
              className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl max-w-full overflow-x-auto"
            >
              {CAMERA_OPTIONS.map((cam) => (
                <InteractiveTooltip
                  key={cam.id}
                  title={`Kamera: ${cam.label}`}
                  description={cam.description}
                  accent="sky"
                >
                  <button
                    type="button"
                    aria-pressed={activeCamera === cam.id}
                    onClick={() => onSelectCamera(cam.id)}
                    className={`min-h-[40px] lg:min-h-0 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                      activeCamera === cam.id
                        ? 'bg-sky-500/22 text-sky-100 shadow-[inset_0_1px_0_rgba(186,230,253,0.28),inset_0_0_0_1px_rgba(56,189,248,0.48),0_0_12px_-4px_rgba(56,189,248,0.45)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    {cam.label}
                  </button>
                </InteractiveTooltip>
              ))}
            </div>
          </div>

          {/* TimeScale Multiplier Control */}
          <div className="flex items-center gap-1 max-w-full">
            <InteractiveTooltip
              title="Kecepatan Simulasi (Time Scale)"
              description="Mengatur laju waktu integrasi fisik eritrosit, partikel plasma, dan leukosit tanpa mengubah tekanan atau viskositas darah."
              hint="0.25× observasi lambat · 1× waktu riil · 2× cepat"
              accent="slate"
            >
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-200/80 cursor-help whitespace-nowrap">
                <Gauge className="w-3 h-3 text-slate-200/80" aria-hidden="true" />
                <span className="hidden 2xl:inline">Kecepatan</span>
              </span>
            </InteractiveTooltip>
            <div
              role="group"
              aria-label="Kecepatan simulasi"
              className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl overflow-x-auto"
            >
              {TIME_SCALE_OPTIONS.map((speed) => {
                const isSelected = Math.abs(params.timeScale - speed) < 0.01;
                return (
                  <button
                    key={speed}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onParamChange('timeScale', speed)}
                    className={`min-h-[40px] lg:min-h-0 px-1.5 py-1 text-[10.5px] font-mono font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                      isSelected
                        ? 'bg-white/[0.16] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_0_1px_rgba(255,255,255,0.24)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    {speed}×
                  </button>
                );
              })}
            </div>
          </div>

          {/* Adaptive Quality Tier + FPS pill */}
          {onQualityTierChange && (
            <div
              data-testid="quality-tier-control"
              className="flex items-center gap-1 max-w-full"
            >
              <div
                role="group"
                aria-label="Kualitas render 3D"
                className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl overflow-x-auto"
              >
                {QUALITY_TIER_OPTIONS.map((opt) => {
                  const active = qualityTier === opt.id;
                  return (
                    <InteractiveTooltip
                      key={opt.id}
                      title={`Kualitas: ${opt.label}`}
                      description={opt.description}
                      hint={
                        perfStats
                          ? `${perfStats.fps} FPS · DPR ${perfStats.effectiveDpr.toFixed(2)}× · ${perfStats.plasmaCount} partikel`
                          : undefined
                      }
                      accent="emerald"
                    >
                      <button
                        type="button"
                        data-quality-tier={opt.id}
                        aria-pressed={active}
                        onClick={() => onQualityTierChange(opt.id)}
                        className={`min-h-[40px] lg:min-h-0 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                          active
                            ? 'bg-emerald-500/22 text-emerald-100 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.45)]'
                            : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    </InteractiveTooltip>
                  );
                })}
              </div>
              {perfStats && perfStats.fps > 0 && (
                <span
                  data-testid="perf-fps-pill"
                  className={`font-mono text-[10px] font-semibold whitespace-nowrap ${getFpsToneClass(
                    perfStats.fps,
                  )}`}
                  title={`DPR ${perfStats.effectiveDpr.toFixed(2)}×`}
                >
                  {perfStats.fps} FPS
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Grouped Instrument Toggles + Reset */}
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
          <div className="glass-rail inline-flex flex-wrap xl:flex-nowrap items-center gap-0.5 p-0.5 rounded-xl">
            <InteractiveTooltip
              title="Lensa Perbesaran Mikroskopis"
              description="Membuka panel overlay perbesaran optik real-time (2×–5×) yang mengikuti area kursor atau sentuhan untuk melihat deformasi sel darah merah sabit secara mendetail."
              hint="Pintasan keyboard: tombol Z"
              accent="sky"
            >
              <button
                type="button"
                onClick={onToggleMicroscope}
                aria-pressed={microscopeEnabled}
                className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                  microscopeEnabled
                    ? 'bg-sky-500/22 text-sky-100 shadow-[inset_0_1px_0_rgba(186,230,253,0.28),inset_0_0_0_1px_rgba(56,189,248,0.48),0_0_12px_-4px_rgba(56,189,248,0.45)]'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                <ZoomIn
                  className={`w-3.5 h-3.5 ${microscopeEnabled ? 'text-sky-300' : ''}`}
                  aria-hidden="true"
                />
                <span>Mikro</span>
              </button>
            </InteractiveTooltip>

            <InteractiveTooltip
              title="Audio Detak Jantung & Aliran Darah"
              description="Mensintesis bunyi detak jantung (Lub-Dub) serta desiran aliran arteri pulsatil via Web Audio API dengan BPM dan frekuensi otomatis mengikuti tekanan darah."
              hint="Pintasan keyboard: tombol M"
              accent="emerald"
            >
              <button
                type="button"
                onClick={onToggleAudio}
                aria-pressed={audioEnabled}
                className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  audioEnabled
                    ? 'bg-emerald-500/20 text-emerald-100 shadow-[inset_0_1px_0_rgba(167,243,208,0.24),inset_0_0_0_1px_rgba(52,211,153,0.45),0_0_12px_-4px_rgba(52,211,153,0.40)]'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                {audioEnabled ? (
                  <Volume2
                    className="w-3.5 h-3.5 text-emerald-300"
                    aria-hidden="true"
                  />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{audioEnabled ? 'Aktif' : 'Audio'}</span>
              </button>
            </InteractiveTooltip>

            <InteractiveTooltip
              title="Penampang Dinding Pembuluh"
              description="Buka potongan longitudinal dinding arteri untuk melihat lumen dan sel darah di dalamnya, atau tutup penuh untuk melihat anatomi luar."
              accent="rose"
            >
              <button
                type="button"
                onClick={onToggleCutaway}
                aria-pressed={cutawayOpen}
                className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                  cutawayOpen
                    ? 'bg-rose-500/20 text-rose-100 shadow-[inset_0_1px_0_rgba(253,164,175,0.24),inset_0_0_0_1px_rgba(244,63,94,0.45)]'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{cutawayOpen ? 'Potong' : 'Utuh'}</span>
              </button>
            </InteractiveTooltip>

            <InteractiveTooltip
              title="Pencahayaan Volumetrik"
              description="Menampilkan atau menyembunyikan berkas cahaya hamburan Tyndall dan efek kedalaman plasma di dalam lumen pembuluh darah."
              accent="amber"
            >
              <button
                type="button"
                onClick={onToggleVolumetric}
                aria-pressed={volumetricEnabled}
                className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-1.5 py-1 text-[10.5px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  volumetricEnabled
                    ? 'bg-amber-500/20 text-amber-100 shadow-[inset_0_1px_0_rgba(253,230,138,0.24),inset_0_0_0_1px_rgba(245,158,11,0.44)]'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Volumetrik</span>
              </button>
            </InteractiveTooltip>
          </div>

          {audioEnabled && (
            <InteractiveTooltip
              title="Volume & Telemetri Akustik"
              description="Sesuaikan volume sintesis audio dan pantau tempo detak jantung (BPM) serta frekuensi pusat aliran darah (Hz) secara langsung."
              hint={`S1: ${Math.round(acousticParams.s1FreqHz)} Hz · S2: ${Math.round(acousticParams.s2FreqHz)} Hz`}
              accent="emerald"
            >
              <div
                data-testid="audio-telemetry"
                className="glass-rail inline-flex items-center gap-2 px-2 py-1 rounded-xl border-emerald-400/30"
              >
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(audioVolume * 100)}
                  style={sliderStyle(
                    Math.round(audioVolume * 100),
                    0,
                    100,
                    '#34d399',
                    'rgba(52, 211, 153, 0.34)',
                  )}
                  onChange={(e) =>
                    onAudioVolumeChange(Number(e.target.value) / 100)
                  }
                  aria-label="Volume Audio"
                  className="bio-slider w-12"
                />
                <span className="font-mono text-[10px] text-emerald-300 whitespace-nowrap">
                  {Math.round(acousticParams.bpm)} BPM
                </span>
              </div>
            </InteractiveTooltip>
          )}

          <InteractiveTooltip
            title="Reset Distribusi Aliran"
            description="Melepaskan sumbatan sel sementara dan mengembalikan distribusi eritrosit ke kondisi awal tanpa mengubah nilai parameter slider."
            accent="slate"
          >
            <button
              type="button"
              onClick={onResetFlow}
              className="min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium rounded-xl border border-white/[0.22] bg-white/[0.10] hover:bg-white/[0.18] text-slate-100 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.26)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </InteractiveTooltip>
        </div>
      </div>

      {/* Tier 4 — Dedicated Slim Asset Pipeline Bar (zero overlap at 1440/1280/mobile) */}
      {onLabDetailModeChange && (() => {
        const pipeInfo = resolveBloodRenderPipeline('lab', labDetailMode, qualityTier, {
          isSoftwareGl: false,
          isLowPowerGpu: false,
        });
        const isBlenderActive = activePipeline === 'blender_hd';
        return (
          <div className="px-3.5 sm:px-4 py-1.5 border-t border-white/[0.10] flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-300/90 whitespace-nowrap">
                Jalur Aset 3D:
              </span>
              <div
                role="group"
                aria-label="Jalur Aset 3D Mode Lab"
                className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
              >
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'standard', label: 'Three.js' },
                    { id: 'blender', label: 'Blender HD' },
                  ] as const
                ).map((opt) => {
                  const active = labDetailMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`lab-detail-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => onLabDetailModeChange(opt.id)}
                      className={`min-h-[30px] lg:min-h-0 px-2 py-0.5 text-[10.5px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? isBlenderActive && (opt.id === 'blender' || opt.id === 'auto')
                            ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                            : 'bg-white/[0.16] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]'
                          : 'text-slate-300/85 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] text-slate-300/75 hidden sm:inline">
                {qualityTier === 'low' && labDetailMode === 'auto'
                  ? 'Perangkat hemat daya terdeteksi — memakai jalur Three.js.'
                  : pipeInfo.reason}
              </span>
            </div>
            <span
              className={`font-mono text-[9.5px] font-semibold tracking-wider px-1.5 py-0.5 rounded border whitespace-nowrap ${
                isBlenderActive
                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                  : 'border-white/20 bg-white/8 text-slate-300'
              }`}
            >
              {isBlenderActive ? 'BLENDER HD AKTIF' : 'THREE.JS AKTIF'}
            </span>
          </div>
        );
      })()}
    </div>
  );
};
