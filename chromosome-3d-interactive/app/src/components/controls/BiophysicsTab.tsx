import React from 'react';
import {
  Compass,
  Expand,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  AssemblyState,
  MeasureMode,
  MeasurePresetId,
  MeasureUnit,
  MeasurementResult,
  MorphologyId,
} from '../../types/chromosome';
import { AnaphaseCurveChart } from './AnaphaseCurveChart';
import { IdeogramCalculatorSvg } from './IdeogramCalculatorSvg';
import { MeasurementSection } from './MeasurementSection';

interface BiophysicsTabProps {
  morphology: MorphologyId;
  assemblyState: AssemblyState;
  spindleVisible: boolean;
  thermalActive: boolean;
  labelsVisible: boolean;
  metricScaleVisible: boolean;
  anaphaseProgress: number;
  measureMode: MeasureMode;
  measureUnit: MeasureUnit;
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
  onChangeMeasureUnit: (unit: MeasureUnit) => void;
  onApplyMeasurePreset: (preset: MeasurePresetId) => void;
  onClearMeasurements: () => void;
  onSelectMorphology: (morph: MorphologyId) => void;
}

export const BiophysicsTab: React.FC<BiophysicsTabProps> = ({
  morphology,
  assemblyState,
  spindleVisible,
  thermalActive,
  labelsVisible,
  metricScaleVisible,
  anaphaseProgress,
  measureMode,
  measureUnit,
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
  onChangeMeasureUnit,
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
            <Compass className="w-3 h-3" /> Skala µm
          </button>
        </div>
      </div>

      <div className="hud-divider" />

      <MeasurementSection
        morphology={morphology}
        measureMode={measureMode}
        measureUnit={measureUnit}
        measurementResult={measurementResult}
        onChangeMeasureMode={onChangeMeasureMode}
        onChangeMeasureUnit={onChangeMeasureUnit}
        onApplyPreset={onApplyMeasurePreset}
        onClear={onClearMeasurements}
      />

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
