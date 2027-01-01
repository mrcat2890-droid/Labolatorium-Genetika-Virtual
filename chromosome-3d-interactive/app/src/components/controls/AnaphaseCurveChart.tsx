import React, { useMemo, useRef, useState } from 'react';
import { buildAnaphaseCurve, type AnaphaseCurvePoint } from '../../science/anaphasePhysics';

interface AnaphaseCurveChartProps {
  progress: number;
  onChangeProgress: (t: number) => void;
}

const SVG_W = 296;
const SVG_H = 136;
const PAD_L = 28;
const PAD_R = 10;
const PAD_T = 16;
const PAD_B = 22;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

const PHASE_STEPS: Array<{
  key: AnaphaseCurvePoint['phase'];
  label: string;
  targetT: number;
  note: string;
}> = [
  { key: 'Metafase', label: 'Meta', targetT: 0.08, note: 'Kromatid masih terikat kohesin di lempeng metafase.' },
  { key: 'Pemotongan Kohesin', label: 'Kohesin', targetT: 0.26, note: 'Separase memotong cincin RAD21–SMC1/3.' },
  { key: 'Anafase A', label: 'Ana A', targetT: 0.54, note: 'K-fiber memendek menarik kromatid ke kutub.' },
  { key: 'Anafase B', label: 'Ana B', targetT: 0.9, note: 'Kutub spindel menjauh memperbesar jarak akhir.' },
];

/**
 * Interactive SVG kinetics chart (parity with DNA 3D MeltingCurveChart.tsx):
 * Gradient area fill, cohesin integrity, velocity derivative (dv/dt), phase dividers,
 * 3-cell KPI summary, and clickable phase jump strip.
 */
export const AnaphaseCurveChart: React.FC<AnaphaseCurveChartProps> = ({
  progress,
  onChangeProgress,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const [selectedPhase, setSelectedPhase] = useState<AnaphaseCurvePoint['phase'] | null>(null);

  const chart = useMemo(() => {
    const pts = buildAnaphaseCurve(48);
    const maxSep = 12;
    const toX = (t: number) => PAD_L + t * PLOT_W;
    const toYSep = (sep: number) => PAD_T + (1 - sep / maxSep) * PLOT_H;
    const toYNorm = (n: number) => PAD_T + (1 - n) * PLOT_H;

    // Velocity derivative d(sep)/dt
    const derivs = pts.map((p, i) => {
      if (i === 0) return 0;
      const prev = pts[i - 1];
      return Math.max(0, (p.separationUm - prev.separationUm) / Math.max(0.001, p.t - prev.t));
    });
    const maxDeriv = Math.max(1, ...derivs);

    const sepPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.t).toFixed(1)},${toYSep(p.separationUm).toFixed(1)}`)
      .join(' ');
    const areaPath = `${sepPath} L${toX(1).toFixed(1)},${(PAD_T + PLOT_H).toFixed(1)} L${toX(0).toFixed(1)},${(PAD_T + PLOT_H).toFixed(1)} Z`;
    const cohPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.t).toFixed(1)},${toYNorm(p.cohesinIntegrity).toFixed(1)}`)
      .join(' ');
    const velPath = derivs
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(pts[i].t).toFixed(1)},${(PAD_T + (1 - (d / maxDeriv) * 0.85) * PLOT_H).toFixed(1)}`)
      .join(' ');

    return { pts, maxSep, derivs, sepPath, areaPath, cohPath, velPath, toX, toYSep };
  }, []);

  const clamped = Math.max(0, Math.min(1, progress));
  const nearestIdx = Math.min(chart.pts.length - 1, Math.round(clamped * (chart.pts.length - 1)));
  const nearest = chart.pts[nearestIdx];
  const activeStep = PHASE_STEPS.find((s) => s.key === (selectedPhase ?? nearest.phase)) ?? PHASE_STEPS[0];

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * SVG_W;
    const t = Math.max(0, Math.min(1, (x - PAD_L) / PLOT_W));
    setSelectedPhase(null);
    onChangeProgress(t);
  };

  return (
    <div className="hud-card rounded-xl p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <strong className="text-[10.5px]">Kurva Kinetika Anafase</strong>
        <div className="flex items-center gap-2 text-[9px] hud-muted">
          <span className="inline-flex items-center gap-1"><i className="w-2 h-0.5 bg-sky-400 inline-block" />d(µm)</span>
          <span className="inline-flex items-center gap-1"><i className="w-2 h-0.5 bg-amber-400 inline-block" />Kohesin</span>
          <span className="inline-flex items-center gap-1"><i className="w-2 h-0.5 bg-emerald-400 inline-block" />dv/dt</span>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-auto cursor-ew-resize select-none"
        role="slider"
        aria-label="Scrub progres anafase"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) handlePointer(e.clientX);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        <defs>
          <linearGradient id="anaSepFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <rect x={PAD_L} y={PAD_T} width={PLOT_W} height={PLOT_H} fill="rgba(15,23,42,0.45)" rx="4" />

        {/* Phase boundary dividers */}
        {[0.18, 0.34, 0.72].map((b) => (
          <line
            key={b}
            x1={chart.toX(b)}
            y1={PAD_T}
            x2={chart.toX(b)}
            y2={PAD_T + PLOT_H}
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="2 3"
          />
        ))}
        {/* Horizontal midline */}
        <line
          x1={PAD_L}
          y1={PAD_T + PLOT_H * 0.5}
          x2={SVG_W - PAD_R}
          y2={PAD_T + PLOT_H * 0.5}
          stroke="rgba(148,163,184,0.16)"
          strokeDasharray="3 3"
        />

        {/* Y axis labels */}
        <text x={PAD_L - 4} y={PAD_T + 4} fontSize="7.5" fill="#94a3b8" textAnchor="end" fontFamily="monospace">12µm</text>
        <text x={PAD_L - 4} y={PAD_T + PLOT_H} fontSize="7.5" fill="#94a3b8" textAnchor="end" fontFamily="monospace">0</text>

        {/* Gradient area + curves */}
        <path d={chart.areaPath} fill="url(#anaSepFill)" />
        <path d={chart.velPath} fill="none" stroke="#34d399" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.88" />
        <path d={chart.cohPath} fill="none" stroke="#f59e0b" strokeWidth="1.8" opacity="0.92" />
        <path d={chart.sepPath} fill="none" stroke="#38bdf8" strokeWidth="2.3" strokeLinecap="round" />

        {/* Active cursor */}
        <line x1={chart.toX(clamped)} y1={PAD_T} x2={chart.toX(clamped)} y2={PAD_T + PLOT_H} stroke="#f8fafc" strokeWidth="1.1" strokeDasharray="2 2" />
        <circle cx={chart.toX(clamped)} cy={chart.toYSep(nearest.separationUm)} r="6.5" fill="rgba(56,189,248,0.22)" />
        <circle cx={chart.toX(clamped)} cy={chart.toYSep(nearest.separationUm)} r="3.6" fill="#38bdf8" stroke="#fff" strokeWidth="1.4" />

        <text x={PAD_L} y={SVG_H - 6} fontSize="7.8" fill="#94a3b8" fontFamily="monospace">0s (Meta)</text>
        <text x={chart.toX(0.5)} y={SVG_H - 6} fontSize="7.8" fill="#94a3b8" fontFamily="monospace" textAnchor="middle">120s</text>
        <text x={SVG_W - PAD_R} y={SVG_H - 6} fontSize="7.8" fill="#94a3b8" fontFamily="monospace" textAnchor="end">240s (Ana B)</text>
      </svg>

      {/* 3-cell KPI summary */}
      <div className="grid grid-cols-3 gap-1 text-center font-mono-num">
        <div className="rounded-lg bg-slate-900/50 py-1 px-1">
          <span className="block text-[8.5px] hud-muted">Jarak</span>
          <strong className="text-[10.5px] text-sky-400">{nearest.separationUm.toFixed(1)} µm</strong>
        </div>
        <div className="rounded-lg bg-slate-900/50 py-1 px-1">
          <span className="block text-[8.5px] hud-muted">Kohesin</span>
          <strong className="text-[10.5px] text-amber-400">{Math.round(nearest.cohesinIntegrity * 100)}%</strong>
        </div>
        <div className="rounded-lg bg-slate-900/50 py-1 px-1">
          <span className="block text-[8.5px] hud-muted">Tegangan</span>
          <strong className="text-[10.5px] text-emerald-400">{Math.round(nearest.tensionNorm * 100)}%</strong>
        </div>
      </div>

      {/* Clickable phase jump strip */}
      <div className="grid grid-cols-4 gap-1">
        {PHASE_STEPS.map((st) => {
          const isCurr = nearest.phase === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => {
                setSelectedPhase(st.key);
                onChangeProgress(st.targetT);
              }}
              className={`py-1 rounded-md text-[9.5px] font-bold cursor-pointer transition-colors ${
                isCurr ? 'bg-sky-600 text-white' : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700/80'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      <p className="text-[9.5px] hud-muted leading-snug">{activeStep.note}</p>
    </div>
  );
};
