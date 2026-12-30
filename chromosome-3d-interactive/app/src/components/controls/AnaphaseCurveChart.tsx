import React, { useMemo, useRef } from 'react';
import { buildAnaphaseCurve } from '../../science/anaphasePhysics';

interface AnaphaseCurveChartProps {
  progress: number;
  onChangeProgress: (t: number) => void;
}

const SVG_W = 280;
const SVG_H = 122;
const PAD_L = 26;
const PAD_R = 10;
const PAD_T = 14;
const PAD_B = 22;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

/**
 * Interactive SVG kinetics chart (mirrors DNA 3D MeltingCurveChart.tsx):
 * Scrub or click anywhere along the curve to preview Metafase → Cohesin Cleavage → Anafase A → B.
 */
export const AnaphaseCurveChart: React.FC<AnaphaseCurveChartProps> = ({
  progress,
  onChangeProgress,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const points = useMemo(() => buildAnaphaseCurve(40), []);

  const toX = (t: number) => PAD_L + t * PLOT_W;
  const maxSep = 12;
  const sepPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.t).toFixed(1)},${(PAD_T + (1 - p.separationUm / maxSep) * PLOT_H).toFixed(1)}`)
    .join(' ');
  const cohPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.t).toFixed(1)},${(PAD_T + (1 - p.cohesinIntegrity) * PLOT_H).toFixed(1)}`)
    .join(' ');

  const clamped = Math.max(0, Math.min(1, progress));
  const nearest = points[Math.min(points.length - 1, Math.round(clamped * (points.length - 1)))];

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * SVG_W;
    const t = Math.max(0, Math.min(1, (x - PAD_L) / PLOT_W));
    onChangeProgress(t);
  };

  return (
    <div className="hud-card rounded-xl p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px]">
        <strong className="text-[10.5px]">Kurva Pemisahan Anafase</strong>
        <span className="font-mono-num font-bold text-sky-400">{nearest.phase}</span>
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
          handlePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) handlePointer(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
        }}
      >
        <rect x={PAD_L} y={PAD_T} width={PLOT_W} height={PLOT_H} fill="rgba(15,23,42,0.45)" rx="4" />
        {/* Grid lines */}
        <line x1={PAD_L} y1={PAD_T + PLOT_H * 0.5} x2={SVG_W - PAD_R} y2={PAD_T + PLOT_H * 0.5} stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
        {/* Cohesin integrity (amber) */}
        <path d={cohPath} fill="none" stroke="#f59e0b" strokeWidth="2" opacity="0.9" />
        {/* Separation distance (sky) */}
        <path d={sepPath} fill="none" stroke="#38bdf8" strokeWidth="2.4" />
        {/* Active cursor */}
        <line x1={toX(clamped)} y1={PAD_T} x2={toX(clamped)} y2={PAD_T + PLOT_H} stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="2 2" />
        <circle
          cx={toX(clamped)}
          cy={PAD_T + (1 - nearest.separationUm / maxSep) * PLOT_H}
          r="4"
          fill="#38bdf8"
          stroke="#fff"
          strokeWidth="1.4"
        />
        <text x={PAD_L} y={SVG_H - 6} fontSize="8" fill="#94a3b8" fontFamily="monospace">
          0s (Meta)
        </text>
        <text x={SVG_W - PAD_R} y={SVG_H - 6} fontSize="8" fill="#94a3b8" fontFamily="monospace" textAnchor="end">
          240s (Ana B)
        </text>
      </svg>

      <div className="flex items-center justify-between text-[9.5px] font-mono-num">
        <span className="text-sky-400">● Jarak: {nearest.separationUm.toFixed(1)} µm</span>
        <span className="text-amber-400">● Kohesin: {Math.round(nearest.cohesinIntegrity * 100)}%</span>
      </div>
    </div>
  );
};
