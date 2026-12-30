import React from 'react';
import {
  Compass,
  Expand,
  Eye,
  EyeOff,
  RotateCcw,
  Ruler,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  AssemblyState,
  MeasureMode,
  MeasurePresetId,
  MeasurementResult,
  MorphologyId,
} from '../../types/chromosome';
import { AnaphaseCurveChart } from './AnaphaseCurveChart';
import { IdeogramCalculatorSvg } from './IdeogramCalculatorSvg';

interface BiophysicsTabProps {
  assemblyState: AssemblyState;
  spindleVisible: boolean;
  thermalActive: boolean;
  labelsVisible: boolean;
  metricScaleVisible: boolean;
  anaphaseProgress: number;
  measureMode: MeasureMode;
  measurementResult: MeasurementResult | null;
  onAnaphase: () => void;
  onExplode: () => void;
  onResetAssembly: () => void;
  onScrubAnaphase: (t: number) => void;
  onToggleSpindle: () => void;
  onToggleThermal: () => void;
  onToggleLabels: () => void;
  onToggleMetricScale: () => void;
  onChangeMeasureMode: (mode: MeasureMode) => void;
  onApplyMeasurePreset: (preset: MeasurePresetId) => void;
  onClearMeasurements: () => void;
  onSelectMorphology: (morph: MorphologyId) => void;
}

export const BiophysicsTab: React.FC<BiophysicsTabProps> = ({
  assemblyState,
  spindleVisible,
  thermalActive,
  labelsVisible,
  metricScaleVisible,
  anaphaseProgress,
  measureMode,
  measurementResult,
  onAnaphase,
  onExplode,
  onResetAssembly,
  onScrubAnaphase,
  onToggleSpindle,
  onToggleThermal,
  onToggleLabels,
  onToggleMetricScale,
  onChangeMeasureMode,
  onApplyMeasurePreset,
  onClearMeasurements,
  onSelectMorphology,
}) => {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          01. Pemisahan &amp; Mitosis
        </p>
        <div className="grid gap-1.5 mb-2">
          {assemblyState === 'assembled' ? (
            <>
              <button
                type="button"
                onClick={onAnaphase}
                className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> Pisahkan Kromatid (Anafase)
              </button>
              <button
                type="button"
                onClick={onExplode}
                className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Expand className="w-3.5 h-3.5" /> Uraikan Bagian (Exploded View)
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onResetAssembly}
              className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Gabungkan Kembali Kromosom
            </button>
          )}
        </div>
        <AnaphaseCurveChart progress={anaphaseProgress} onChangeProgress={onScrubAnaphase} />
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          02. Aparatus Spindel &amp; Overlay
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleSpindle}
            className={`rounded-lg px-2 py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              spindleVisible ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <Sparkles className="w-3 h-3" /> Spindel
          </button>
          <button
            type="button"
            onClick={onToggleThermal}
            className={`rounded-lg px-2 py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              thermalActive ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <Compass className="w-3 h-3" /> Termal
          </button>
          <button
            type="button"
            onClick={onToggleLabels}
            className={`rounded-lg px-2 py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              labelsVisible ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            {labelsVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Label
          </button>
          <button
            type="button"
            onClick={onToggleMetricScale}
            className={`rounded-lg px-2 py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              metricScaleVisible ? 'bg-indigo-600 text-white' : 'hud-card'
            }`}
          >
            <Ruler className="w-3 h-3" /> Skala µm
          </button>
        </div>
      </div>

      <div className="hud-divider" />

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
            <Ruler className="w-3 h-3" /> 03. Alat Ukur 3D <span className="normal-case">(µm)</span>
          </p>
          {measureMode !== 'off' && (
            <button
              type="button"
              onClick={onClearMeasurements}
              className="text-[10px] font-bold text-indigo-400 hover:underline cursor-pointer"
            >
              Reset Titik
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 mb-2">
          {(
            [
              { id: 'off', label: 'Mati' },
              { id: 'distance', label: 'Jarak' },
              { id: 'angle', label: 'Sudut' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={measureMode === m.id}
              onClick={() => onChangeMeasureMode(m.id)}
              className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                measureMode === m.id ? 'bg-amber-500 text-slate-950' : 'hud-card'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <p className="text-[10px] hud-muted mb-1.5">Preset cepat (skala ~5 µm kromosom metafase):</p>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'p_arm', label: 'Lengan p' },
              { id: 'q_arm', label: 'Lengan q' },
              { id: 'total_length', label: 'Total (p + q)' },
              { id: 'centromere_width', label: 'Lebar Cen' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyMeasurePreset(preset.id)}
              className="hud-card rounded-lg py-1.5 px-2 text-[10.5px] font-semibold hover:ring-1 hover:ring-amber-400 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {measurementResult && measurementResult.mode !== 'off' && (
          <div className="hud-card rounded-xl p-2.5 mt-2 text-[10.5px] flex items-center justify-between">
            <span className="hud-muted">
              {measurementResult.presetLabel ||
                (measurementResult.mode === 'distance' ? 'Jarak A–B' : 'Sudut ∠ABC')}
            </span>
            <strong className="font-mono-num text-amber-400">
              {measurementResult.mode === 'distance'
                ? measurementResult.distanceUm !== null
                  ? `${measurementResult.distanceUm.toFixed(2)} µm`
                  : `${measurementResult.pointCount}/2 titik`
                : measurementResult.angleDeg !== null
                  ? `${measurementResult.angleDeg.toFixed(1)}°`
                  : `${measurementResult.pointCount}/3 titik`}
            </strong>
          </div>
        )}
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          04. Kalkulator ISCN 2020
        </p>
        <IdeogramCalculatorSvg onApplyPresetMorphology={onSelectMorphology} />
      </div>
    </div>
  );
};
