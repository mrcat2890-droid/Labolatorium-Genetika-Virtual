import React, { useId } from 'react';
import { Info } from 'lucide-react';
import {
  HemodynamicMetrics,
  OCCLUSION_CRISIS_THRESHOLD,
  TelemetrySample,
} from '../simulation/hemodynamics';
import { InteractiveTooltip } from './InteractiveTooltip';

interface RealtimeChartsProps {
  history: TelemetrySample[];
  metrics: HemodynamicMetrics;
  okabeIto?: boolean;
}

export function computeNiceCeiling(
  observedMax: number,
  minCeiling: number,
  step: number,
): number {
  const safeMax = Number.isFinite(observedMax) ? Math.max(0, observedMax) : 0;
  if (safeMax <= minCeiling) return minCeiling;
  return Math.ceil(safeMax / step) * step;
}

export function computeHistoryDeltaSeconds(history: ReadonlyArray<TelemetrySample>): number {
  if (history.length < 2) return 0;
  const first = history[0].time;
  const last = history[history.length - 1].time;
  if (!Number.isFinite(first) || !Number.isFinite(last)) return 0;
  return Math.max(0, last - first);
}

function buildPolyline(
  samples: TelemetrySample[],
  accessor: (s: TelemetrySample) => number,
  minVal: number,
  maxVal: number,
  width: number,
  height: number,
  padLeft: number,
  padRight: number,
  padY: number,
): string {
  if (samples.length < 2) return '';
  const innerW = width - padLeft - padRight;
  const innerH = height - padY * 2;
  const span = Math.max(0.001, maxVal - minVal);

  return samples
    .map((sample, idx) => {
      const x = padLeft + (idx / (samples.length - 1)) * innerW;
      const clamped = Math.min(maxVal, Math.max(minVal, accessor(sample)));
      const norm = (clamped - minVal) / span;
      const y = height - padY - norm * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildAreaPath(
  samples: TelemetrySample[],
  accessor: (s: TelemetrySample) => number,
  minVal: number,
  maxVal: number,
  width: number,
  height: number,
  padLeft: number,
  padRight: number,
  padY: number,
): string {
  const poly = buildPolyline(
    samples,
    accessor,
    minVal,
    maxVal,
    width,
    height,
    padLeft,
    padRight,
    padY,
  );
  if (!poly) return '';
  const baseY = (height - padY).toFixed(1);
  const startX = padLeft.toFixed(1);
  const endX = (width - padRight).toFixed(1);
  return `M ${startX},${baseY} L ${poly.replace(/ /g, ' L ')} L ${endX},${baseY} Z`;
}

export const RealtimeCharts: React.FC<RealtimeChartsProps> = ({
  history,
  metrics,
  okabeIto = false,
}) => {
  const uid = useId();
  const velGradId = `${uid}-velAreaGrad`;
  const occGradId = `${uid}-occAreaGrad`;
  const velColor = okabeIto ? '#D55E00' : '#f43f5e';
  const occColor = okabeIto ? '#D55E00' : '#fb7185';
  const pressColor = okabeIto ? '#56B4E9' : '#38bdf8';
  const viscColor = okabeIto ? '#E69F00' : '#f59e0b';

  const w = 420;
  const h = 114;
  const padLeft = 30;
  const padRight = 34;
  const padY = 12;

  let maxObservedVel = Math.max(metrics.flowVelocity, metrics.theoreticalVelocity);
  let maxObservedVisc = metrics.effectiveViscosity;
  for (let i = 0; i < history.length; i++) {
    const s = history[i];
    if (s.velocity > maxObservedVel) maxObservedVel = s.velocity;
    if (s.theoreticalVelocity > maxObservedVel) maxObservedVel = s.theoreticalVelocity;
    if (s.viscosity > maxObservedVisc) maxObservedVisc = s.viscosity;
  }

  const velMax = computeNiceCeiling(maxObservedVel, 48, 12);
  const viscMax = computeNiceCeiling(maxObservedVisc, 24, 6);
  const deltaTSec = computeHistoryDeltaSeconds(history);

  const pressureMin = 40;
  const pressureMax = 190;
  const pressureTicks = [190, 140, 90, 40] as const;

  const actualVelLine = buildPolyline(
    history,
    (s) => s.velocity,
    0,
    velMax,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );
  const actualVelArea = buildAreaPath(
    history,
    (s) => s.velocity,
    0,
    velMax,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );
  const theoryVelLine = buildPolyline(
    history,
    (s) => s.theoreticalVelocity,
    0,
    velMax,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );
  const pressureLine = buildPolyline(
    history,
    (s) => s.pressure,
    pressureMin,
    pressureMax,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );

  const viscLine = buildPolyline(
    history,
    (s) => s.viscosity,
    0,
    viscMax,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );
  const occLine = buildPolyline(
    history,
    (s) => s.occlusion,
    0,
    100,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );
  const occArea = buildAreaPath(
    history,
    (s) => s.occlusion,
    0,
    100,
    w,
    h,
    padLeft,
    padRight,
    padY,
  );

  const gridFractions = [0, 1 / 3, 2 / 3, 1] as const;

  return (
    <div className="space-y-3" data-testid="realtime-charts">
      {/* 2 Side-by-side Precision Scientific Time-Series Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Chart 1: Hemodynamic Velocity vs Theoretical Laminar & Pulse */}
        <div className="glass-well rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <InteractiveTooltip
              title="Aliran Darah & Gelombang Tekanan"
              description="Membandingkan kecepatan aliran aktual (mm/s), batas laminar teoretis Hagen-Poiseuille, dan gelombang tekanan pulsatil arteri secara real-time."
              hint="Garis merah: aktual · Biru: pulsatil · Putus-putus: teoretis"
              accent="sky"
            >
              <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 whitespace-nowrap cursor-help">
                <span>Aliran &amp; Gelombang Tekanan</span>
                <Info className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
              </h3>
            </InteractiveTooltip>
            <div className="flex items-center gap-2.5 text-[11px] font-mono whitespace-nowrap">
              <span className="text-rose-400 font-medium">
                {metrics.flowVelocity.toFixed(1)} mm/s
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-sky-400 font-medium">
                {metrics.instantPressure.toFixed(0)} mmHg
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-[94px] sm:h-[102px] block"
            role="img"
            aria-label="Grafik real-time kecepatan aliran darah dan tekanan pulsatil"
          >
            <defs>
              <linearGradient id={velGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={velColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={velColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {gridFractions.map((f, idx) => {
              const y = padY + f * (h - padY * 2);
              const velVal = Math.round(velMax * (1 - f));
              const mmHgVal = pressureTicks[idx];
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={w - padRight}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="1"
                    strokeDasharray={idx === 3 ? undefined : '2 3'}
                  />
                  <text
                    x={padLeft - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {velVal}
                  </text>
                  <text
                    x={w - padRight + 5}
                    y={y + 3}
                    textAnchor="start"
                    fill="#38bdf8"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {mmHgVal}
                  </text>
                </g>
              );
            })}

            {actualVelArea && <path d={actualVelArea} fill={`url(#${velGradId})`} />}
            {theoryVelLine && (
              <polyline
                fill="none"
                stroke="#64748b"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                points={theoryVelLine}
              />
            )}
            {pressureLine && (
              <polyline
                fill="none"
                stroke={pressColor}
                strokeWidth="1.4"
                opacity="0.85"
                points={pressureLine}
              />
            )}
            {actualVelLine && (
              <polyline
                fill="none"
                stroke={velColor}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={actualVelLine}
              />
            )}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400 mt-1.5 pt-1.5 border-t border-white/[0.05]">
            <div className="inline-flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-0.5 bg-rose-400 rounded-full" aria-hidden="true" />
                Aktual (0–{velMax} mm/s)
              </span>
              <span className="inline-flex items-center gap-1.5 text-sky-300">
                <span className="w-2.5 h-0.5 bg-sky-400 rounded-full" aria-hidden="true" />
                Tekanan ({pressureMin}–{pressureMax} mmHg)
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span
                  className="w-2.5 h-0 border-t border-dashed border-slate-500"
                  aria-hidden="true"
                />
                Teoretis
              </span>
            </div>
            <span data-testid="charts-delta-t">Δt {deltaTSec.toFixed(1)} s</span>
          </div>
        </div>

        {/* Chart 2: Effective Viscosity & Capillary Occlusion */}
        <div className="glass-well rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <InteractiveTooltip
              title="Viskositas Efektif & Oklusi Kapiler"
              description="Viskositas (cP) mengukur kekentalan darah non-Newtonian, sedangkan Oklusi (%) menunjukkan tingkat penyumbatan lumen kapiler akibat penumpukan sel sabit kaku."
              hint={`Oklusi ≥ ${OCCLUSION_CRISIS_THRESHOLD}% memicu krisis vaso-oklusi`}
              accent="amber"
            >
              <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 whitespace-nowrap cursor-help">
                <span>Viskositas &amp; Oklusi Kapiler</span>
                <Info className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
              </h3>
            </InteractiveTooltip>
            <div className="flex items-center gap-2.5 text-[11px] font-mono whitespace-nowrap">
              <span className="text-amber-300 font-medium">
                {metrics.effectiveViscosity.toFixed(2)} cP
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-rose-300 font-medium">
                Oklusi {metrics.occlusionPercent.toFixed(1)}%
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-[94px] sm:h-[102px] block"
            role="img"
            aria-label="Grafik real-time viskositas efektif darah dan persentase oklusi kapiler"
          >
            <defs>
              <linearGradient id={occGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={occColor} stopOpacity="0.24" />
                <stop offset="100%" stopColor={occColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {gridFractions.map((f, idx) => {
              const y = padY + f * (h - padY * 2);
              const occLabel = Math.round(100 * (1 - f));
              const viscLabel = Math.round(viscMax * (1 - f));
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={w - padRight}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="1"
                    strokeDasharray={idx === 3 ? undefined : '2 3'}
                  />
                  <text
                    x={padLeft - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {occLabel}%
                  </text>
                  <text
                    x={w - padRight + 5}
                    y={y + 3}
                    textAnchor="start"
                    fill="#fbbf24"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {viscLabel}
                  </text>
                </g>
              );
            })}

            {occArea && <path d={occArea} fill={`url(#${occGradId})`} />}
            {occLine && (
              <polyline
                fill="none"
                stroke={occColor}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={occLine}
              />
            )}
            {viscLine && (
              <polyline
                fill="none"
                stroke={viscColor}
                strokeWidth="1.9"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={viscLine}
              />
            )}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400 mt-1.5 pt-1.5 border-t border-white/[0.05]">
            <div className="inline-flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <span className="w-2.5 h-0.5 bg-amber-400 rounded-full" aria-hidden="true" />
                Viskositas (0–{viscMax} cP)
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-0.5 bg-rose-400 rounded-full" aria-hidden="true" />
                Oklusi (0–100%)
              </span>
            </div>
            <span>Non-Newtonian</span>
          </div>
        </div>
      </div>

      {/* Precision Secondary Hemodynamic KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-2 sm:gap-y-0 sm:divide-x sm:divide-white/[0.09] pt-2.5 border-t border-white/[0.09]">
        <InteractiveTooltip
          title="Tegangan Geser Dinding (WSS)"
          description="Gaya gesek aliran darah terhadap lapisan endotel pembuluh. Nilai terlalu tinggi dapat merusak sel endotel dan memicu adhesi sel sabit."
          hint="Satuan: Pascal (Pa)"
          accent="slate"
          className="block cursor-help"
        >
          <div className="sm:pr-3 px-1.5 py-0.5 rounded-lg hover:bg-white/[0.05] transition-colors">
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-300/85">
              <span>Tegangan Geser</span>
              <Info className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-mono text-base font-semibold text-slate-100 mt-0.5">
              {metrics.wallShearStress.toFixed(2)}
              <span className="text-[11px] font-normal text-slate-500 ml-1">Pa</span>
            </div>
          </div>
        </InteractiveTooltip>

        <InteractiveTooltip
          title="Indeks Polimerisasi Deoxy-HbS"
          description="Persentase pembentukan serat polimer hemoglobin S yang kaku di dalam eritrosit saat kadar oksigen turun dan proporsi HbS tinggi."
          hint="Mendorong transisi bikonkaf → sabit"
          accent="amber"
          className="block cursor-help"
        >
          <div className="sm:px-3 px-1.5 py-0.5 rounded-lg hover:bg-white/[0.03] transition-colors">
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <span>Polimerisasi HbS</span>
              <Info className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-mono text-base font-semibold text-amber-300 mt-0.5">
              {metrics.polymerizationIndex.toFixed(1)}
              <span className="text-[11px] font-normal text-amber-300/65 ml-0.5">%</span>
            </div>
          </div>
        </InteractiveTooltip>

        <InteractiveTooltip
          title="Eritrosit Tersangkut (Oklusi)"
          description="Jumlah sel darah merah kaku yang tertahan di zona penyempitan kapiler. Akumulasi sel tersangkut secara langsung menaikkan persentase oklusi."
          hint={`Oklusi saat ini: ${metrics.occlusionPercent.toFixed(1)}%`}
          accent="rose"
          className="block cursor-help"
        >
          <div className="sm:px-3 px-1.5 py-0.5 rounded-lg hover:bg-white/[0.03] transition-colors">
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <span>Eritrosit Tersangkut</span>
              <Info className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-mono text-base font-semibold text-rose-300 mt-0.5">
              {metrics.trappedCellCount}
              <span className="text-[11px] font-normal text-slate-500 ml-1">
                / {metrics.totalCellCount} sel
              </span>
            </div>
          </div>
        </InteractiveTooltip>

        <InteractiveTooltip
          title="Tekanan Arteri Rerata (MAP)"
          description="Rata-rata tekanan pendorong aliran darah selama satu siklus jantung (sistolik & diastolik) yang menentukan kecukupan perfusi jaringan."
          hint="Normal klinis: 70–100 mmHg"
          accent="sky"
          className="block cursor-help"
        >
          <div className="sm:pl-3 px-1.5 py-0.5 rounded-lg hover:bg-white/[0.03] transition-colors">
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <span>Tekanan Rerata (MAP)</span>
              <Info className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-mono text-base font-semibold text-sky-300 mt-0.5">
              {metrics.meanArterialPressure.toFixed(1)}
              <span className="text-[11px] font-normal text-sky-300/65 ml-1">mmHg</span>
            </div>
          </div>
        </InteractiveTooltip>
      </div>
    </div>
  );
};
