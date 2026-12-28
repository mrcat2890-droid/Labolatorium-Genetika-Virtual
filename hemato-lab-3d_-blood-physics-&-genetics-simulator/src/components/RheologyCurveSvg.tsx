import React, { useMemo, useRef } from 'react';
import {
  computeCarreauYasudaCp,
  computeCassonCp,
  getFlowShearRegimeLabel,
  shearRateToSlider,
} from '../utils/rheologyAndCrossmatch';

interface RheologyCurveSvgProps {
  shearRate: number;
  simViscosityCp: number;
  onSelectShearRate: (shearRate: number, stressSlider: number) => void;
}

const SVG_W = 360;
const SVG_H = 136;
const PAD_L = 34;
const PAD_R = 16;
const PAD_T = 14;
const PAD_B = 30;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;
const MIN_LOG_G = 0; // 1 s^-1
const MAX_LOG_G = 3; // 1000 s^-1
const MIN_MU = 0;
const MAX_MU = 48;

function xForShear(g: number): number {
  const lg = Math.max(MIN_LOG_G, Math.min(MAX_LOG_G, Math.log10(Math.max(1, g))));
  return PAD_L + ((lg - MIN_LOG_G) / (MAX_LOG_G - MIN_LOG_G)) * PLOT_W;
}

function yForViscosity(mu: number): number {
  const clamped = Math.max(MIN_MU, Math.min(MAX_MU, mu));
  return PAD_T + PLOT_H - ((clamped - MIN_MU) / (MAX_MU - MIN_MU)) * PLOT_H;
}

function shearForSvgX(clientX: number, rect: DOMRect): number {
  const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * SVG_W;
  const frac = Math.max(0, Math.min(1, (svgX - PAD_L) / PLOT_W));
  const lg = MIN_LOG_G + frac * (MAX_LOG_G - MIN_LOG_G);
  return Math.round(Math.pow(10, lg));
}

export const RheologyCurveSvg: React.FC<RheologyCurveSvgProps> = ({
  shearRate,
  simViscosityCp,
  onSelectShearRate,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const { cyPath, cassonPath } = useMemo(() => {
    const cyPts: string[] = [];
    const caPts: string[] = [];
    const steps = 42;
    for (let i = 0; i <= steps; i++) {
      const g = Math.pow(10, (i / steps) * 3);
      const x = xForShear(g).toFixed(1);
      cyPts.push(`${i === 0 ? 'M' : 'L'}${x},${yForViscosity(computeCarreauYasudaCp(g)).toFixed(1)}`);
      caPts.push(`${i === 0 ? 'M' : 'L'}${x},${yForViscosity(computeCassonCp(g)).toFixed(1)}`);
    }
    return { cyPath: cyPts.join(' '), cassonPath: caPts.join(' ') };
  }, []);

  const handlePointer = (clientX: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const g = shearForSvgX(clientX, rect);
    onSelectShearRate(g, shearRateToSlider(g));
  };

  const markerG = Math.max(1, Math.min(1000, shearRate));
  const markerX = xForShear(markerG);
  const cyVal = computeCarreauYasudaCp(markerG);
  const cassonVal = computeCassonCp(markerG);
  const markerY = yForViscosity(cyVal);
  const regime = getFlowShearRegimeLabel(markerG);

  return (
    <div
      data-testid="rheology-curve-card"
      className="hud-card rounded-xl p-2 space-y-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-2">
          <span className="font-display font-bold text-sky-400">
            Kurva Non-Newtonian (Hct 45%, 37°C)
          </span>
          <span className="text-slate-400">{regime.label}</span>
        </div>
        <div className="flex items-center gap-2 text-[9.5px]">
          <span className="text-sky-300">― CY: {cyVal.toFixed(2)} cP</span>
          <span className="text-amber-300">┄ Casson: {cassonVal.toFixed(2)} cP</span>
          <span className="text-emerald-300">● Sim: {simViscosityCp.toFixed(2)} cP</span>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        role="slider"
        tabIndex={0}
        aria-label="Kurva viskositas darah non-Newtonian terhadap laju geser; klik atau geser untuk mengatur shear stress"
        aria-valuemin={1}
        aria-valuemax={1000}
        aria-valuenow={markerG}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = Math.min(1000, Math.round(markerG * 1.45));
            onSelectShearRate(next, shearRateToSlider(next));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = Math.max(1, Math.round(markerG / 1.45));
            onSelectShearRate(next, shearRateToSlider(next));
          }
        }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          handlePointer(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        className="w-full h-[96px] sm:h-[112px] cursor-ew-resize touch-none select-none"
      >
        {/* Horizontal gridlines */}
        {[0, 12, 24, 36, 48].map((mu) => {
          const y = yForViscosity(mu);
          return (
            <g key={mu}>
              <line
                x1={PAD_L}
                y1={y}
                x2={SVG_W - PAD_R}
                y2={y}
                stroke="rgba(148,163,184,0.18)"
                strokeDasharray={mu === 0 ? undefined : '2 3'}
              />
              <text
                x={PAD_L - 4}
                y={y + 3}
                textAnchor="end"
                fontSize="8"
                fill="#94a3b8"
                fontFamily="JetBrains Mono, monospace"
              >
                {mu}
              </text>
            </g>
          );
        })}

        {/* Vertical log shear ticks */}
        {[1, 10, 100, 1000].map((g) => {
          const x = xForShear(g);
          return (
            <g key={g}>
              <line
                x1={x}
                y1={PAD_T}
                x2={x}
                y2={SVG_H - PAD_B}
                stroke="rgba(148,163,184,0.16)"
              />
              <text
                x={x}
                y={SVG_H - 16}
                textAnchor="middle"
                fontSize="8"
                fill="#94a3b8"
                fontFamily="JetBrains Mono, monospace"
              >
                {g}
              </text>
            </g>
          );
        })}

        {/* Axis labels */}
        <text x={PAD_L + 3} y={PAD_T - 4} fontSize="7.5" fill="#cbd5e1" fontFamily="JetBrains Mono, monospace">
          μ (cP / mPa·s)
        </text>
        <text
          x={PAD_L + PLOT_W / 2}
          y={SVG_H - 4}
          textAnchor="middle"
          fontSize="7.5"
          fill="#cbd5e1"
          fontFamily="JetBrains Mono, monospace"
        >
          Laju Geser γ̇ (s⁻¹) · skala log
        </text>

        {/* Casson dashed curve */}
        <path
          d={cassonPath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1.75"
          strokeDasharray="4 3"
          opacity="0.9"
        />

        {/* Carreau-Yasuda solid curve */}
        <path
          d={cyPath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.2"
        />

        {/* Interactive Crosshair */}
        <line
          x1={markerX}
          y1={PAD_T}
          x2={markerX}
          y2={SVG_H - PAD_B}
          stroke="rgba(255,255,255,0.45)"
          strokeDasharray="2 2"
        />
        <circle cx={markerX} cy={markerY} r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx={markerX} cy={yForViscosity(simViscosityCp)} r="3.5" fill="#10b981" stroke="#0f172a" strokeWidth="1" />
      </svg>

      <div className="text-[9.5px] font-mono text-slate-400">
        Klik atau geser kurva untuk mengatur laju geser pembuluh 3D (γ̇ = <strong className="text-white">{markerG} s⁻¹</strong>).
      </div>
    </div>
  );
};