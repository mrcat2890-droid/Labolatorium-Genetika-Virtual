import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  HeartPulse,
  Image as ImageIcon,
  RotateCcw,
} from 'lucide-react';
import {
  BiophysicsEnvParams,
  CAPILLARY_TRANSIT_TIME_SEC,
  CLINICAL_INTERVENTIONS,
  DEFAULT_BIOPHYSICS_ENV,
  computeEffectiveP50,
  computePolymerizationDelayTime,
  pO2ToSpO2Pct,
  sampleDissociationCurve,
  spO2PctToPO2,
} from '../../simulation/biophysics';
import {
  HBA_P50_MMHG,
  HemodynamicMetrics,
  SimulationParams,
  TelemetrySample,
} from '../../simulation/hemodynamics';
import { getActivePalette } from '../../utils/colorPalette';
import {
  downloadLabReportJson,
  downloadTelemetryCsv,
} from '../../utils/labExport';
import { sliderStyle } from './dockTypes';

interface LabScienceTabProps {
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  history: TelemetrySample[];
  okabeIto?: boolean;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onApplyClinicalPreset?: (nextParams: SimulationParams) => void;
  onExportPng?: (scale: 1 | 2) => void;
}

function buildSvgPolyline(
  pts: ReadonlyArray<{ pO2: number; satPct: number }>,
  w: number,
  h: number,
  padL: number,
  padR: number,
  padT: number,
  padB: number,
): string {
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  return pts
    .map((p) => {
      const x = padL + (p.pO2 / 100) * iw;
      const y = h - padB - (p.satPct / 100) * ih;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const LabScienceTab: React.FC<LabScienceTabProps> = ({
  params,
  metrics,
  history,
  okabeIto = false,
  onParamChange,
  onApplyClinicalPreset,
  onExportPng,
}) => {
  const [env, setEnv] = useState<BiophysicsEnvParams>(DEFAULT_BIOPHYSICS_ENV);
  const [lastInterventionNote, setLastInterventionNote] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  const palette = getActivePalette(okabeIto);
  const p50 = useMemo(
    () => computeEffectiveP50(params.deformationSeverity, env),
    [params.deformationSeverity, env],
  );
  const activePO2 = useMemo(
    () => spO2PctToPO2(params.oxygenSaturation, p50),
    [params.oxygenSaturation, p50],
  );
  const delay = useMemo(
    () => computePolymerizationDelayTime(params, env),
    [params.deformationSeverity, params.oxygenSaturation, env],
  );

  const hbaPts = useMemo(() => sampleDissociationCurve(HBA_P50_MMHG, 32), []);
  const activePts = useMemo(() => sampleDissociationCurve(p50, 32), [p50]);

  // SVG dimensions
  const w = 310;
  const h = 132;
  const padL = 28;
  const padR = 10;
  const padT = 10;
  const padB = 22;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const hbaLine = buildSvgPolyline(hbaPts, w, h, padL, padR, padT, padB);
  const activeLine = buildSvgPolyline(activePts, w, h, padL, padR, padT, padB);
  const activeX = padL + (activePO2 / 100) * iw;
  const activeY = h - padB - (params.oxygenSaturation / 100) * ih;
  const p50X = padL + (p50 / 100) * iw;
  const p50Y = h - padB - 0.5 * ih;

  const updateSpO2FromPointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const normX = ((clientX - rect.left) / rect.width) * w;
    const pO2 = Math.max(15, Math.min(100, ((normX - padL) / iw) * 100));
    const nextSpO2 = pO2ToSpO2Pct(pO2, p50);
    onParamChange('oxygenSaturation', nextSpO2);
  };

  // Log-scale position of delay time (0.01s .. 100s)
  const toLogPct = (sec: number) => {
    const clamped = Math.max(0.01, Math.min(100, sec));
    return ((Math.log10(clamped) + 2) / 4) * 100;
  };
  const delayBarPct = toLogPct(delay.delaySec);
  const transitStartPct = toLogPct(0.5);
  const transitCenterPct = toLogPct(CAPILLARY_TRANSIT_TIME_SEC);
  const transitEndPct = toLogPct(1.5);

  const delayColorHex =
    delay.risk === 'high'
      ? palette.occlusionHex
      : delay.risk === 'critical'
        ? palette.impairedHex
        : palette.normalLightHex;

  const formatDelay = (s: number) =>
    s >= 100 ? '>100 dtk' : s >= 10 ? `${s.toFixed(1)} dtk` : `${s.toFixed(2)} dtk`;

  const applyIntervention = (id: 'oxygen' | 'hydration' | 'hydroxyurea') => {
    const item = CLINICAL_INTERVENTIONS.find((i) => i.id === id);
    if (!item) return;
    const next = item.apply(params, env);
    setEnv(next.env);
    setLastInterventionNote(`${item.label}: ${item.mechanism}`);
    if (onApplyClinicalPreset) {
      onApplyClinicalPreset(next.params);
    } else {
      onParamChange('oxygenSaturation', next.params.oxygenSaturation);
      onParamChange('hematocrit', next.params.hematocrit);
      onParamChange('deformationSeverity', next.params.deformationSeverity);
    }
  };

  return (
    <div
      data-testid="lab-science-tab"
      className="px-3.5 sm:px-4 py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch"
    >
      {/* Column 1: Interactive Hill + Bohr Hb–O₂ Dissociation Curve SVG */}
      <div className="lg:col-span-5 glass-well rounded-xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[11.5px] font-semibold text-white">
              Kurva Disosiasi Hb–O₂ (Hill + Bohr)
            </h3>
            <p className="text-[9.5px] text-slate-300">
              Klik/geser kurva untuk mengubah SpO₂ pembuluh 3D
            </p>
          </div>
          <span
            data-testid="science-p50-badge"
            className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-sky-300 whitespace-nowrap"
          >
            P₅₀ {p50.toFixed(1)} mmHg
          </span>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${w} ${h}`}
          data-testid="hbo2-curve-svg"
          role="slider"
          aria-label="Kurva Disosiasi Hemoglobin Oksigen interaktif"
          aria-valuemin={55}
          aria-valuemax={100}
          aria-valuenow={Math.round(params.oxygenSaturation)}
          className="w-full h-[112px] block cursor-ew-resize touch-none select-none"
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateSpO2FromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateSpO2FromPointer(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
        >
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map((v) => {
            const y = h - padB - (v / 100) * ih;
            const x = padL + (v / 100) * iw;
            return (
              <g key={v}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray={v === 0 ? undefined : '2 3'}
                />
                <text
                  x={padL - 4}
                  y={y + 3}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="8"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {v}
                </text>
                <text
                  x={x}
                  y={h - 6}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="8"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {v}
                </text>
              </g>
            );
          })}

          {/* P50 guide */}
          <line
            x1={p50X}
            y1={p50Y}
            x2={p50X}
            y2={h - padB}
            stroke={palette.impairedHex}
            strokeWidth="1"
            strokeDasharray="3 2"
            opacity="0.7"
          />

          {/* Reference HbA curve */}
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            points={hbaLine}
          />
          {/* Active shifted curve */}
          <polyline
            fill="none"
            stroke={palette.pressureHex}
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={activeLine}
          />

          {/* Active pO2 / SpO2 draggable dot + legible pill label */}
          <circle
            cx={activeX}
            cy={activeY}
            r="5.5"
            fill={palette.occlusionHex}
            stroke="#ffffff"
            strokeWidth="1.8"
          />
          {(() => {
            const labelText = `${Math.round(params.oxygenSaturation)}% @ ${activePO2.toFixed(0)}`;
            const pillW = 54;
            const pillX = Math.min(w - pillW - 4, Math.max(padL + 2, activeX - pillW / 2));
            const pillY = activeY > 30 ? activeY - 22 : activeY + 9;
            return (
              <g pointerEvents="none">
                <rect
                  x={pillX}
                  y={pillY}
                  width={pillW}
                  height={13}
                  rx={4}
                  fill="rgba(10, 14, 24, 0.78)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="0.7"
                />
                <text
                  x={pillX + pillW / 2}
                  y={pillY + 9.5}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="8"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {labelText}
                </text>
              </g>
            );
          })()}
        </svg>

        {/* Compact Bohr/HbF modifiers */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-2.5 text-[10px]">
          <label className="block space-y-1.5">
            <span className="flex justify-between font-mono text-slate-300">
              <span>pH</span>
              <span className="text-white">{env.pH.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={7.1}
              max={7.6}
              step={0.02}
              value={env.pH}
              style={sliderStyle(env.pH, 7.1, 7.6, palette.pressureHex, 'rgba(56,189,248,0.3)')}
              onChange={(e) => setEnv((s) => ({ ...s, pH: Number(e.target.value) }))}
              className="bio-slider block"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="flex justify-between font-mono text-slate-300">
              <span>Suhu</span>
              <span className="text-white">{env.temperatureC.toFixed(1)}°</span>
            </span>
            <input
              type="range"
              min={35}
              max={40}
              step={0.2}
              value={env.temperatureC}
              style={sliderStyle(env.temperatureC, 35, 40, palette.impairedHex, 'rgba(245,158,11,0.3)')}
              onChange={(e) => setEnv((s) => ({ ...s, temperatureC: Number(e.target.value) }))}
              className="bio-slider block"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="flex justify-between font-mono text-slate-300">
              <span>2,3-BPG</span>
              <span className="text-white">{env.bpgRatio.toFixed(1)}×</span>
            </span>
            <input
              type="range"
              min={0.7}
              max={1.8}
              step={0.1}
              value={env.bpgRatio}
              style={sliderStyle(env.bpgRatio, 0.7, 1.8, palette.occlusionHex, 'rgba(244,63,94,0.3)')}
              onChange={(e) => setEnv((s) => ({ ...s, bpgRatio: Number(e.target.value) }))}
              className="bio-slider block"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="flex justify-between font-mono text-slate-300">
              <span>HbF</span>
              <span className="text-emerald-300">{env.hbfPercent}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={env.hbfPercent}
              style={sliderStyle(env.hbfPercent, 0, 40, palette.normalLightHex, 'rgba(52,211,153,0.3)')}
              onChange={(e) => setEnv((s) => ({ ...s, hbfPercent: Number(e.target.value) }))}
              className="bio-slider block"
            />
          </label>
        </div>
      </div>

      {/* Column 2: Eaton & Hofrichter Polymerization Delay Time */}
      <div className="lg:col-span-4 glass-well rounded-xl p-2.5 flex flex-col justify-between gap-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[11.5px] font-semibold text-white">
              Delay Time HbS (Eaton-Hofrichter)
            </h3>
            <p className="text-[9.5px] text-slate-300">
              Bandingkan t_d nukleasi vs transit kapiler (~1,0 dtk)
            </p>
          </div>
          <span
            data-testid="delay-time-value"
            className="font-mono text-xs font-bold whitespace-nowrap"
            style={{ color: delayColorHex }}
          >
            {formatDelay(delay.delaySec)}
          </span>
        </div>

        {/* Log-scale timeline bar */}
        <div className="space-y-1">
          <div className="relative h-4 rounded-full bg-white/10 overflow-hidden">
            {/* Capillary transit window 0.5-1.5s */}
            <div
              aria-hidden="true"
              style={{
                left: `${transitStartPct}%`,
                width: `${transitEndPct - transitStartPct}%`,
              }}
              className="absolute inset-y-0 bg-amber-400/30 border-x border-amber-300/60"
            />
            {/* 1.0s nominal marker */}
            <div
              aria-hidden="true"
              style={{ left: `${transitCenterPct}%` }}
              className="absolute inset-y-0 w-0.5 bg-white/85"
            />
            {/* Active t_d indicator */}
            <div
              style={{
                width: `${delayBarPct}%`,
                backgroundColor: delayColorHex,
              }}
              className="h-full rounded-full opacity-80 transition-[width] duration-300"
            />
          </div>
          <div className="flex justify-between font-mono text-[9px] text-slate-400">
            <span>0.01s</span>
            <span>0.1s</span>
            <span className="text-amber-300 font-semibold">1.0s transit</span>
            <span>10s</span>
            <span>100s</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
          <div className="rounded-lg bg-white/5 border border-white/10 py-1 px-1">
            <div className="text-[8.5px] text-slate-400 font-sans">Rasio S=c/cₛ</div>
            <div className="font-bold text-white">{delay.supersaturation.toFixed(2)}</div>
          </div>
          <div className="rounded-lg bg-white/5 border border-white/10 py-1 px-1">
            <div className="text-[8.5px] text-slate-400 font-sans">Deoxy-HbS</div>
            <div className="font-bold text-amber-300">{delay.effectiveConcGdL.toFixed(1)} g/dL</div>
          </div>
          <div className="rounded-lg bg-white/5 border border-white/10 py-1 px-1">
            <div className="text-[8.5px] text-slate-400 font-sans">Kelarutan cₛ</div>
            <div className="font-bold text-sky-300">{delay.solubilityGdL.toFixed(1)} g/dL</div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="flex-1 block space-y-1.5 text-[10px]">
            <span className="flex justify-between font-mono text-slate-300">
              <span>MCHC Sel (hidrasi)</span>
              <span className="text-white">{env.mchcGdL.toFixed(1)} g/dL</span>
            </span>
            <input
              type="range"
              min={29}
              max={38}
              step={0.5}
              value={env.mchcGdL}
              style={sliderStyle(env.mchcGdL, 29, 38, palette.impairedHex, 'rgba(245,158,11,0.3)')}
              onChange={(e) => setEnv((s) => ({ ...s, mchcGdL: Number(e.target.value) }))}
              className="bio-slider block"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setEnv(DEFAULT_BIOPHYSICS_ENV);
              setLastInterventionNote(null);
            }}
            title="Reset variabel lingkungan biofisika"
            className="min-h-[30px] px-2 rounded-lg bg-white/10 border border-white/15 text-[10px] text-slate-200 hover:bg-white/20 inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div
          className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-center"
          style={{ color: delayColorHex }}
        >
          {delay.label}
        </div>
      </div>

      {/* Column 3: Clinical Interventions (NIH/ASH) + Export Studio */}
      <div className="lg:col-span-3 glass-well rounded-xl p-2.5 flex flex-col justify-between gap-2">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white">
            <HeartPulse className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
            <span>Intervensi Klinis (Edukasi)</span>
          </div>
          <div className="grid grid-cols-1 gap-1">
            {CLINICAL_INTERVENTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-intervention={item.id}
                onClick={() => applyIntervention(item.id)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-between gap-1 text-[10.5px] font-semibold text-slate-100 transition-colors"
                title={item.mechanism}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[9px] text-sky-300 font-normal whitespace-nowrap">
                  {item.targetNote}
                </span>
              </button>
            ))}
          </div>
          {lastInterventionNote && (
            <p className="text-[9.5px] leading-snug text-slate-300">
              {lastInterventionNote}
            </p>
          )}
        </div>

        {/* Studio Ekspor Mode Lab */}
        <div className="space-y-1.5 pt-1.5 border-t border-white/10">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-200">
            <Download className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>Studio Ekspor</span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              data-testid="export-png-1x"
              onClick={() => onExportPng?.(1)}
              className="min-h-[30px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-100"
            >
              <ImageIcon className="w-3 h-3 text-sky-300" aria-hidden="true" />
              <span>PNG 1×</span>
            </button>
            <button
              type="button"
              data-testid="export-png-2x"
              onClick={() => onExportPng?.(2)}
              className="min-h-[30px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-100"
            >
              <ImageIcon className="w-3 h-3 text-emerald-300" aria-hidden="true" />
              <span>PNG 2×</span>
            </button>
            <button
              type="button"
              data-testid="export-csv-btn"
              onClick={() => downloadTelemetryCsv(history, params)}
              className="min-h-[30px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-100"
            >
              <FileSpreadsheet className="w-3 h-3 text-amber-300" aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              data-testid="export-json-btn"
              onClick={() =>
                downloadLabReportJson({
                  params,
                  metrics,
                  history,
                  env,
                  p50MmHg: p50,
                  delayResult: delay,
                })
              }
              className="min-h-[30px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-100"
            >
              <FileJson className="w-3 h-3 text-rose-300" aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
