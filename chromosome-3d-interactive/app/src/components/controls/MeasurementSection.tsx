import React from 'react';
import { Ruler } from 'lucide-react';
import {
  calculateArmRatio,
  calculateCentromereIndex,
  MORPHOLOGY_CONFIGS,
} from '../../data/chromosomeData';
import { formatMeasureLength, SCENE_UNITS_TO_UM } from '../../three/measurementTool';
import type {
  MeasureMode,
  MeasurePresetId,
  MeasureUnit,
  MeasurementResult,
  MorphologyId,
} from '../../types/chromosome';

interface MeasurementSectionProps {
  morphology: MorphologyId;
  measureMode: MeasureMode;
  measureUnit: MeasureUnit;
  measurementResult: MeasurementResult | null;
  onChangeMeasureMode: (mode: MeasureMode) => void;
  onChangeMeasureUnit: (unit: MeasureUnit) => void;
  onApplyPreset: (preset: MeasurePresetId) => void;
  onClear: () => void;
}

/**
 * 1:1 parity with DNA 3D MeasurementSection.tsx:
 * Mode selector, µm/nm toggle, quick cytogenetic presets, A/B/C point chips,
 * and Levan (1964) / ISCN 2020 quantitative reference card.
 */
export const MeasurementSection: React.FC<MeasurementSectionProps> = ({
  morphology,
  measureMode,
  measureUnit,
  measurementResult,
  onChangeMeasureMode,
  onChangeMeasureUnit,
  onApplyPreset,
  onClear,
}) => {
  const morph = MORPHOLOGY_CONFIGS[morphology];
  const ci = calculateCentromereIndex(morph.pLength, morph.qLength);
  const ratio = calculateArmRatio(morph.pLength, morph.qLength);
  const pUm = morph.pLength * SCENE_UNITS_TO_UM;
  const qUm = morph.qLength * SCENE_UNITS_TO_UM;
  const pts = measurementResult?.points ?? [];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
          <Ruler className="w-3 h-3" /> 03. Alat Ukur 3D
        </p>
        <div
          className="inline-flex rounded-lg hud-card p-0.5 text-[9.5px] font-bold"
          role="group"
          aria-label="Satuan jarak ukur"
        >
          {(['um', 'nm'] as MeasureUnit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => onChangeMeasureUnit(u)}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${
                measureUnit === u ? 'bg-indigo-600 text-white' : 'hud-muted'
              }`}
            >
              {u === 'um' ? 'µm' : 'nm'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {(
          [
            { id: 'off', label: 'Mati' },
            { id: 'distance', label: 'Jarak (2)' },
            { id: 'angle', label: 'Sudut (3)' },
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
            onClick={() => onApplyPreset(preset.id)}
            className="hud-card rounded-lg py-1.5 px-2 text-[10.5px] font-semibold hover:ring-1 hover:ring-amber-400 cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="hud-card rounded-xl p-2.5 text-[10.5px] space-y-1.5">
        {measurementResult?.mode === 'distance' && measurementResult.distanceUm !== null ? (
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="block text-[9.5px] hud-muted">
                {measurementResult.presetLabel || 'Jarak 3D (A ↔ B)'}
              </span>
              <strong className="font-mono-num text-amber-400 text-xs">
                {formatMeasureLength(measurementResult.distanceUm, measureUnit)}
              </strong>
            </div>
            <button
              type="button"
              onClick={onClear}
              className="px-2 py-0.5 rounded-md bg-slate-700/70 hover:bg-slate-600 text-[10px] font-bold cursor-pointer"
            >
              Hapus
            </button>
          </div>
        ) : measurementResult?.mode === 'angle' && measurementResult.angleDeg !== null ? (
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="block text-[9.5px] hud-muted">Sudut ∠ABC (vertex B)</span>
              <strong className="font-mono-num text-amber-400 text-xs">
                {measurementResult.angleDeg.toFixed(1)}°
              </strong>
              {measurementResult.distanceABUm !== null &&
                measurementResult.distanceBCUm !== null && (
                  <span className="block text-[9.5px] hud-muted font-mono-num">
                    AB {formatMeasureLength(measurementResult.distanceABUm, measureUnit)} · BC{' '}
                    {formatMeasureLength(measurementResult.distanceBCUm, measureUnit)}
                  </span>
                )}
            </div>
            <button
              type="button"
              onClick={onClear}
              className="px-2 py-0.5 rounded-md bg-slate-700/70 hover:bg-slate-600 text-[10px] font-bold cursor-pointer"
            >
              Hapus
            </button>
          </div>
        ) : (
          <p className="text-[10px] hud-muted leading-snug">
            {measureMode === 'distance'
              ? 'Ketuk 2 titik pada kromosom 3D untuk mengukur jarak.'
              : measureMode === 'angle'
                ? 'Ketuk 3 titik (A → vertex B → C) untuk mengukur sudut.'
                : 'Aktifkan mode Jarak/Sudut atau pilih preset penggaris di atas.'}
          </p>
        )}

        {pts.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {pts.map((p) => (
              <span
                key={p.slot}
                className="px-1.5 py-0.5 rounded-md bg-slate-800/80 text-[9.5px] font-mono-num text-slate-200 border border-slate-600/40"
              >
                <b className={p.slot === 'A' ? 'text-sky-400' : p.slot === 'B' ? 'text-amber-400' : 'text-emerald-400'}>
                  {p.slot}
                </b>{' '}
                {measureUnit === 'nm'
                  ? `(${Math.round(p.umCoords[0] * 1000).toLocaleString('en-US')}, ${Math.round(p.umCoords[1] * 1000).toLocaleString('en-US')} nm)`
                  : p.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Cytogenetic Reference Card (mirrors DNA 3D Saenger 1984 card) */}
      <div className="hud-card rounded-xl p-2.5 text-[10px] space-y-1">
        <div className="font-bold uppercase tracking-wider text-indigo-400 text-[9.5px]">
          Acuan Morfometri ({morph.shortName})
        </div>
        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono-num">
          <span className="hud-muted">Lengan p</span>
          <b className="text-right">{formatMeasureLength(pUm, measureUnit)}</b>
          <span className="hud-muted">Lengan q</span>
          <b className="text-right">{formatMeasureLength(qUm, measureUnit)}</b>
          <span className="hud-muted">Indeks CI</span>
          <b className="text-right">{ci.toFixed(1)}%</b>
          <span className="hud-muted">Rasio q / p</span>
          <b className="text-right">{ratio.toFixed(2)}</b>
          <span className="hud-muted">Serat inti</span>
          <b className="text-right">~10–11 nm</b>
        </div>
        <div className="text-[9px] hud-muted pt-0.5">
          Levan et al. (1964) · ISCN 2020 · Maeshima (2016)
        </div>
      </div>
    </div>
  );
};
