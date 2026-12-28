import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import { SimulationMetrics } from '../../three/BloodSimulationScene';
import {
  QUALITY_TIER_OPTIONS,
  QualityTier,
  ScenePerfStats,
  getFpsToneClass,
} from '../../utils/qualityTier';
import {
  HematoPipelineResolution,
  LAB_DETAIL_OPTIONS,
  LabDetailMode,
} from '../../three/renderTierConfig';
import { soundEngine } from '../../utils/soundEngine';
import { RheologyCurveSvg } from '../RheologyCurveSvg';

interface LabPhysicsTabProps {
  flowSpeedMultiplier: number;
  shearStressLevel: number;
  oxygenationLevel: number;
  showParticleTrails: boolean;
  triggerHemolysis: boolean;
  metrics: SimulationMetrics;
  qualityTier: QualityTier;
  labDetailMode?: LabDetailMode;
  pipelineInfo?: HematoPipelineResolution | null;
  perfStats: ScenePerfStats | null;
  onFlowSpeedChange: (val: number) => void;
  onShearStressChange: (val: number) => void;
  onOxygenationChange: (val: number) => void;
  onToggleParticleTrails: () => void;
  onToggleHemolysis: () => void;
  onQualityTierChange: (tier: QualityTier) => void;
  onLabDetailModeChange?: (mode: LabDetailMode) => void;
}

export const LabPhysicsTab: React.FC<LabPhysicsTabProps> = ({
  flowSpeedMultiplier,
  shearStressLevel,
  oxygenationLevel,
  showParticleTrails,
  triggerHemolysis,
  metrics,
  qualityTier,
  labDetailMode = 'auto',
  pipelineInfo,
  perfStats,
  onFlowSpeedChange,
  onShearStressChange,
  onOxygenationChange,
  onToggleParticleTrails,
  onToggleHemolysis,
  onQualityTierChange,
  onLabDetailModeChange,
}) => {
  const [showRheologyCurve, setShowRheologyCurve] = useState(false);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-center">
        <div>
          <div className="flex justify-between text-xs font-mono mb-1">
            <span className="text-slate-400">Kecepatan Aliran:</span>
            <span className="text-white font-bold">{flowSpeedMultiplier.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="2.5"
            step="0.1"
            value={flowSpeedMultiplier}
            onChange={(e) => onFlowSpeedChange(parseFloat(e.target.value))}
            className="w-full accent-red-500 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-mono mb-1">
            <span className="text-slate-400">Deformasi Geser (Shear):</span>
            <span className="text-white font-bold">{Math.round(shearStressLevel * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.0"
            max="1.0"
            step="0.05"
            value={shearStressLevel}
            onChange={(e) => onShearStressChange(parseFloat(e.target.value))}
            className="w-full accent-sky-500 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-mono mb-1">
            <span className="text-slate-400">Saturasi Oksigen (SpO₂):</span>
            <span className="text-white font-bold">{Math.round(oxygenationLevel * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.2"
            max="1.0"
            step="0.05"
            value={oxygenationLevel}
            onChange={(e) => onOxygenationChange(parseFloat(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <div className="sm:col-span-3 lg:col-span-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleParticleTrails();
              soundEngine.playZoomSound(1);
            }}
            className={`w-full py-2 px-2.5 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              showParticleTrails
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-900 text-sky-400 border-sky-500/30 hover:bg-slate-800'
            }`}
            title="Biru Sian = Aliran Laminar Poiseuille · Oranye/Merah = Pusaran Turbulen & Aglutinasi"
          >
            {showParticleTrails ? '✓ Trails: ON' : 'Trails: OFF'}
          </button>

          <button
            type="button"
            onClick={onToggleHemolysis}
            className={`w-full py-2 px-2.5 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              triggerHemolysis
                ? 'bg-red-600 text-white border-red-400'
                : 'bg-slate-900 text-red-400 border-red-500/30 hover:bg-red-950/50'
            }`}
          >
            {triggerHemolysis ? '⚡ Lisis Aktif' : 'Lisis (MAC)'}
          </button>
        </div>
      </div>

      {/* Adaptive Quality Tier + Live Hemodynamics Biophysics Readout */}
      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10.5px] font-display font-bold text-sky-400 tracking-wider">
            HEMODYNAMICS
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${
              metrics.flowRegime === 'TURBULENT'
                ? 'bg-red-950/80 text-red-400 border border-red-500/40'
                : metrics.flowRegime === 'TRANSITIONAL'
                  ? 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
            }`}
          >
            {metrics.flowRegime === 'TURBULENT'
              ? '⚡ TURBULENT / VORTEX'
              : metrics.flowRegime === 'TRANSITIONAL'
                ? '≈ TRANSITIONAL FLOW'
                : 'LAMINAR POISEUILLE'}
          </span>

          {/* Quality Tier Switcher + FPS */}
          <div
            data-testid="quality-tier-control"
            role="group"
            aria-label="Kualitas render 3D"
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800"
          >
            {QUALITY_TIER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-quality-tier={opt.id}
                aria-pressed={qualityTier === opt.id}
                title={opt.description}
                onClick={() => onQualityTierChange(opt.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  qualityTier === opt.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {perfStats && (
            <span
              data-testid="perf-fps-badge"
              className={`text-[10.5px] font-bold whitespace-nowrap ${getFpsToneClass(perfStats.fps)}`}
              title={`DPR efektif ${perfStats.effectiveDpr.toFixed(2)}×`}
            >
              {perfStats.fps} FPS
            </span>
          )}

          {/* Dual-Pipeline Asset Switcher (THREE.JS vs BLENDER HD) */}
          {onLabDetailModeChange && (
            <div
              data-testid="render-pipeline-control"
              role="group"
              aria-label="Jalur aset 3D Mode Lab"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800"
            >
              {LAB_DETAIL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-lab-detail={opt.id}
                  aria-pressed={labDetailMode === opt.id}
                  title={opt.title}
                  onClick={() => onLabDetailModeChange(opt.id)}
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    labDetailMode === opt.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {pipelineInfo && (
            <span
              data-testid="render-pipeline-badge"
              title={pipelineInfo.reason}
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border whitespace-nowrap ${
                pipelineInfo.pipeline === 'blender_hd'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {pipelineInfo.shortBadge}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <div title="Bilangan Reynolds (Re = ρ·v·D / μ)">
            <span className="text-slate-400">Re: </span>
            <strong
              className={
                metrics.reynoldsNumber > 310
                  ? 'text-red-400'
                  : metrics.reynoldsNumber > 180
                    ? 'text-amber-300'
                    : 'text-sky-300'
              }
            >
              {metrics.reynoldsNumber}
            </strong>
          </div>
          <span className="text-slate-700">|</span>
          <div title="Wall Shear Stress (τ_w = 4·μ·v / R)">
            <span className="text-slate-400">WSS: </span>
            <strong className="text-amber-300">
              {metrics.wallShearStressDynCm2.toFixed(1)} dyn/cm²
            </strong>{' '}
            <span className="text-slate-500">({metrics.wallShearStressPa.toFixed(2)} Pa)</span>
          </div>
          <span className="text-slate-700">|</span>
          <div title="Viskositas Darah Non-Newtonian">
            <span className="text-slate-400">μ: </span>
            <strong className="text-emerald-300">
              {metrics.bloodViscosityCp.toFixed(2)} cP
            </strong>
          </div>
          <span className="text-slate-700">|</span>
          <div title="Laju Geser Vaskular (Shear Rate γ̇)">
            <span className="text-slate-400">γ̇: </span>
            <strong className="text-white">{metrics.shearRateInverseSec} s⁻¹</strong>
          </div>
          <button
            type="button"
            data-testid="toggle-rheology-curve-btn"
            aria-pressed={showRheologyCurve}
            onClick={() => setShowRheologyCurve((p) => !p)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors whitespace-nowrap ${
              showRheologyCurve
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-900 text-sky-300 border-slate-700 hover:border-sky-500/50'
            }`}
          >
            <Activity className="w-3 h-3" aria-hidden="true" />
            <span>{showRheologyCurve ? 'Tutup Kurva' : 'Kurva μ(γ̇)'}</span>
          </button>
        </div>
      </div>

      {showRheologyCurve && (
        <RheologyCurveSvg
          shearRate={metrics.shearRateInverseSec}
          simViscosityCp={metrics.bloodViscosityCp}
          onSelectShearRate={(_g, stressSlider) => onShearStressChange(stressSlider)}
        />
      )}
    </div>
  );
};
