import React, { useMemo, useRef, useState } from 'react';
import { SequenceStats, SequenceStepStability } from '../../types/dna';

interface MeltingCurveChartProps {
    sequenceStats: SequenceStats;
    temperatureC: number;
    onChangeTemp: (t: number) => void;
}

const TEMP_MIN = 20;
const TEMP_MAX = 100;
const SVG_W = 312;
const SVG_H = 148;
const PAD_L = 30;
const PAD_R = 12;
const PAD_T = 18;
const PAD_B = 24;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

function tempToX(tempC: number): number {
    const clamped = Math.max(TEMP_MIN, Math.min(TEMP_MAX, tempC));
    return PAD_L + ((clamped - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * PLOT_W;
}

function alphaToY(alpha: number): number {
    const clamped = Math.max(0, Math.min(1, alpha));
    return PAD_T + (1 - clamped) * PLOT_H;
}

/**
 * Maps SantaLucia (1998) Table 1 dinucleotide ΔG°₃₇ (-0.58 to -2.24 kcal/mol)
 * onto a scientific coral (unstable) → amber → cyan/emerald (stable) color scale.
 */
function dgToColor(dg: number): { bg: string; border: string; text: string } {
    // Normalize 0 (weakest: -0.55) to 1 (strongest: -2.25)
    const t = Math.max(0, Math.min(1, (-dg - 0.55) / 1.7));
    if (t < 0.35) {
        const k = t / 0.35;
        const r = Math.round(239 + (245 - 239) * k);
        const g = Math.round(68 + (158 - 68) * k);
        const b = Math.round(68 + (11 - 68) * k);
        return {
            bg: `rgba(${r}, ${g}, ${b}, 0.24)`,
            border: `rgba(${r}, ${g}, ${b}, 0.55)`,
            text: `rgb(254, ${Math.round(215 + 15 * k)}, ${Math.round(190 - 20 * k)})`
        };
    }
    if (t < 0.7) {
        const k = (t - 0.35) / 0.35;
        const r = Math.round(245 + (34 - 245) * k);
        const g = Math.round(158 + (211 - 158) * k);
        const b = Math.round(11 + (238 - 11) * k);
        return {
            bg: `rgba(${r}, ${g}, ${b}, 0.22)`,
            border: `rgba(${r}, ${g}, ${b}, 0.52)`,
            text: `rgb(${Math.round(254 - 70 * k)}, ${Math.round(235 + 10 * k)}, ${Math.round(180 + 70 * k)})`
        };
    }
    const k = (t - 0.7) / 0.3;
    const r = Math.round(34 + (16 - 34) * k);
    const g = Math.round(211 + (185 - 211) * k);
    const b = Math.round(238 + (129 - 238) * k);
    return {
        bg: `rgba(${r}, ${g}, ${b}, 0.26)`,
        border: `rgba(${r}, ${g}, ${b}, 0.58)`,
        text: `rgb(${Math.round(165 - 10 * k)}, 243, ${Math.round(252 - 35 * k)})`
    };
}

export const MeltingCurveChart: React.FC<MeltingCurveChartProps> = ({
    sequenceStats,
    temperatureC,
    onChangeTemp
}) => {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const draggingRef = useRef(false);
    const [selectedStep, setSelectedStep] = useState<SequenceStepStability | null>(null);

    const chartData = useMemo(() => {
        const pts = sequenceStats.meltingCurve;
        let maxDeriv = 0.001;
        let peakTempC = sequenceStats.tmCelsius;
        for (const p of pts) {
            if (p.derivative > maxDeriv) {
                maxDeriv = p.derivative;
                peakTempC = p.tempC;
            }
        }

        const alphaPath = pts
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${tempToX(p.tempC).toFixed(1)},${alphaToY(p.fractionMelted).toFixed(1)}`)
            .join(' ');

        const firstX = pts.length > 0 ? tempToX(pts[0].tempC).toFixed(1) : PAD_L;
        const lastX = pts.length > 0 ? tempToX(pts[pts.length - 1].tempC).toFixed(1) : PAD_L + PLOT_W;
        const baseY = (PAD_T + PLOT_H).toFixed(1);
        const areaPath = `${alphaPath} L${lastX},${baseY} L${firstX},${baseY} Z`;

        const derivPath = pts
            .map((p, idx) => {
                const norm = p.derivative / maxDeriv;
                const y = PAD_T + (1 - norm * 0.88) * PLOT_H;
                return `${idx === 0 ? 'M' : 'L'}${tempToX(p.tempC).toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');

        // Lookup alpha & derivative at current temperatureC
        const nearestIdx = Math.max(0, Math.min(pts.length - 1, Math.round(temperatureC - TEMP_MIN)));
        const activePoint = pts[nearestIdx];

        return { alphaPath, areaPath, derivPath, maxDeriv, peakTempC, activePoint };
    }, [sequenceStats.meltingCurve, sequenceStats.tmCelsius, temperatureC]);

    const updateTempFromClientX = (clientX: number) => {
        const svg = svgRef.current;
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0) return;
        const relX = ((clientX - rect.left) / rect.width) * SVG_W;
        const ratio = Math.max(0, Math.min(1, (relX - PAD_L) / PLOT_W));
        const nextTemp = Math.round(TEMP_MIN + ratio * (TEMP_MAX - TEMP_MIN));
        onChangeTemp(nextTemp);
    };

    const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateTempFromClientX(e.clientX);
    };

    const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
        if (!draggingRef.current) return;
        updateTempFromClientX(e.clientX);
    };

    const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    const tmOutLow = sequenceStats.tmCelsius < TEMP_MIN;
    const tmOutHigh = sequenceStats.tmCelsius > TEMP_MAX;
    const tmX = tempToX(sequenceStats.tmCelsius);
    const curX = tempToX(temperatureC);
    const curY = alphaToY(sequenceStats.fractionDenaturedAtTemp);

    // Keep Tm label from clipping at chart edges
    const tmLabelAnchor = tmX > SVG_W - 58 ? 'end' : tmX < PAD_L + 42 ? 'start' : 'middle';
    const tmLabelX = tmLabelAnchor === 'end' ? tmX - 4 : tmLabelAnchor === 'start' ? tmX + 4 : tmX;

    const activeStep =
        selectedStep && sequenceStats.stepStabilities[selectedStep.stepIndex]?.dinucleotide === selectedStep.dinucleotide
            ? selectedStep
            : null;

    const dHSign = sequenceStats.deltaHKcal > 0 ? '+' : '';
    const dSSign = sequenceStats.deltaSEu > 0 ? '+' : '';
    const dGSign = sequenceStats.deltaG37Kcal > 0 ? '+' : '';

    return (
        <div className="melting-chart-card">
            <div className="melting-chart-head">
                <span className="melting-chart-title">Kurva Leleh van &apos;t Hoff &amp; dα/dT</span>
                <div className="melting-chart-legend">
                    <span className="mc-leg-item"><i className="mc-dot alpha" />α(T)</span>
                    <span className="mc-leg-item"><i className="mc-dot deriv" />dα/dT</span>
                </div>
            </div>

            <div className="melting-svg-wrap">
                <svg
                    ref={svgRef}
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    className="melting-svg"
                    role="img"
                    aria-label="Grafik kurva leleh DNA SantaLucia van 't Hoff. Klik atau geser untuk mengubah suhu."
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    <defs>
                        <linearGradient id="mcAlphaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
                            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                        </linearGradient>
                    </defs>

                    {/* Horizontal gridlines: 0%, 50%, 100% */}
                    {[0, 0.5, 1].map(frac => {
                        const y = alphaToY(frac);
                        return (
                            <g key={frac}>
                                <line
                                    x1={PAD_L}
                                    y1={y}
                                    x2={PAD_L + PLOT_W}
                                    y2={y}
                                    stroke={frac === 0.5 ? 'rgba(148,163,184,0.38)' : 'rgba(148,163,184,0.16)'}
                                    strokeDasharray={frac === 0.5 ? '3 3' : undefined}
                                    strokeWidth="1"
                                />
                                <text x={PAD_L - 4} y={y + 3} textAnchor="end" className="mc-axis-text">
                                    {Math.round(frac * 100)}%
                                </text>
                            </g>
                        );
                    })}

                    {/* Vertical temperature ticks */}
                    {[20, 40, 60, 80, 100].map(t => {
                        const x = tempToX(t);
                        return (
                            <g key={t}>
                                <line
                                    x1={x}
                                    y1={PAD_T}
                                    x2={x}
                                    y2={PAD_T + PLOT_H}
                                    stroke="rgba(148,163,184,0.10)"
                                    strokeWidth="1"
                                />
                                <text x={x} y={SVG_H - 7} textAnchor="middle" className="mc-axis-text">
                                    {t}°
                                </text>
                            </g>
                        );
                    })}

                    {/* Area + α(T) sigmoidal curve + UV-260 dα/dT derivative peak */}
                    <path d={chartData.areaPath} fill="url(#mcAlphaFill)" />
                    <path
                        d={chartData.derivPath}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="1.5"
                        strokeDasharray="3.5 2.5"
                        opacity="0.92"
                    />
                    <path
                        d={chartData.alphaPath}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />

                    {/* Tm vertical reference line */}
                    <line
                        x1={tmX}
                        y1={PAD_T}
                        x2={tmX}
                        y2={PAD_T + PLOT_H}
                        stroke="#34d399"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                    />
                    <text x={tmLabelX} y={PAD_T - 5} textAnchor={tmLabelAnchor} className="mc-tm-label">
                        {tmOutLow ? '◄ ' : ''}Tₘ {sequenceStats.tmCelsius.toFixed(1)}°C{tmOutHigh ? ' ►' : ''}
                    </text>

                    {/* Active temperature cursor */}
                    <line
                        x1={curX}
                        y1={PAD_T}
                        x2={curX}
                        y2={PAD_T + PLOT_H}
                        stroke="rgba(248,250,252,0.52)"
                        strokeWidth="1"
                    />
                    <circle cx={curX} cy={curY} r="7" fill="rgba(56,189,248,0.22)" />
                    <circle cx={curX} cy={curY} r="3.8" fill="#f8fafc" stroke="#0ea5e9" strokeWidth="1.8" />
                </svg>
            </div>

            <div className="melting-cursor-readout">
                <span>
                    T <b className="mono-val">{temperatureC}°C</b> · α{' '}
                    <b className="mono-val">{(sequenceStats.fractionDenaturedAtTemp * 100).toFixed(1)}%</b>
                </span>
                <span>
                    dα/dT <b className="mono-val">{chartData.activePoint ? chartData.activePoint.derivative.toFixed(3) : '0.000'} K⁻¹</b>
                </span>
            </div>

            {/* Thermodynamic parameters summary */}
            <div className="thermo-kpi-grid">
                <div className="thermo-kpi-cell">
                    <span>ΔH°</span>
                    <b>{dHSign}{sequenceStats.deltaHKcal.toFixed(1)}</b>
                    <small>kcal/mol</small>
                </div>
                <div className="thermo-kpi-cell">
                    <span>ΔS°ₑff</span>
                    <b>{dSSign}{sequenceStats.deltaSEu.toFixed(1)}</b>
                    <small>cal/mol·K</small>
                </div>
                <div className="thermo-kpi-cell">
                    <span>ΔG°₃₇</span>
                    <b>{dGSign}{sequenceStats.deltaG37Kcal.toFixed(2)}</b>
                    <small>kcal/mol</small>
                </div>
                <div className="thermo-kpi-cell">
                    <span>Tₘ (1M Na⁺)</span>
                    <b>{sequenceStats.tm1MCelsius.toFixed(1)}°C</b>
                    <small>Acuan NN</small>
                </div>
            </div>

            {/* Owczarzy salt regime + oligomer metadata */}
            <div className="thermo-meta-row">
                <span className="thermo-badge">{sequenceStats.saltModel}</span>
                <span className="thermo-badge subtle">
                    R = {Number.isFinite(sequenceStats.ionRatioR) ? sequenceStats.ionRatioR.toFixed(2) : '∞'}
                </span>
                <span className="thermo-badge subtle">Cₜ {sequenceStats.strandConcUm} µM</span>
                {sequenceStats.isSelfComplementary && (
                    <span className="thermo-badge sym" title="Dupleks palindromik: koreksi simetri C₂ ΔS° = −1.4 cal/(mol·K)">
                        C₂ Palindromik
                    </span>
                )}
            </div>

            {/* Nearest-Neighbor dinucleotide ΔG°₃₇ stability heatmap */}
            <div className="nn-heatmap-wrap">
                <div className="nn-heatmap-head">
                    <span className="nn-heatmap-title">ΔG°₃₇ NN (1M Na⁺)</span>
                    <span className="nn-heatmap-scale">
                        <i className="nn-grad-bar" /> −0.58 → −2.24
                    </span>
                </div>
                <div className="nn-heatmap-strip" role="list" aria-label="Peta panas stabilitas pasangan dinukleotida">
                    {sequenceStats.stepStabilities.map(step => {
                        const colors = dgToColor(step.deltaG37);
                        const isSelected = activeStep?.stepIndex === step.stepIndex;
                        return (
                            <button
                                key={`${step.stepIndex}-${step.dinucleotide}`}
                                type="button"
                                role="listitem"
                                className={`nn-cell ${isSelected ? 'active' : ''}`}
                                style={{
                                    background: colors.bg,
                                    borderColor: isSelected ? '#f8fafc' : colors.border,
                                    color: colors.text
                                }}
                                onClick={() => setSelectedStep(isSelected ? null : step)}
                                onMouseEnter={() => setSelectedStep(step)}
                                title={`5'-${step.dinucleotide}-3': ΔG°₃₇ = ${step.deltaG37.toFixed(2)} kcal/mol`}
                            >
                                <span className="nn-di">{step.dinucleotide}</span>
                                <span className="nn-dg">{step.deltaG37.toFixed(2)}</span>
                            </button>
                        );
                    })}
                </div>
                <div className="nn-step-detail">
                    {activeStep ? (
                        <>
                            Langkah #{activeStep.stepIndex + 1}: <b>5&prime;-{activeStep.dinucleotide}-3&prime;</b> / 3&prime;-{activeStep.complement}-5&prime; ·{' '}
                            ΔH° <b className="mono-val">{activeStep.deltaH.toFixed(1)}</b> · ΔS°{' '}
                            <b className="mono-val">{activeStep.deltaS.toFixed(1)}</b> · ΔG°₃₇{' '}
                            <b className="mono-val">{activeStep.deltaG37.toFixed(2)}</b> kcal/mol
                        </>
                    ) : (
                        <>Geser/klik kurva untuk mengubah suhu. Sentuh sel dinukleotida untuk detail ΔH°/ΔS°/ΔG°₃₇.</>
                    )}
                </div>
            </div>

            <div className="thermo-citation">
                SantaLucia (1998) PNAS 95:1460 · Owczarzy (2004/2008) Biochemistry · Klik/seret grafik
            </div>
        </div>
    );
};
