import React from 'react';
import {
    ConformationType,
    MeasureModeType,
    MeasurePresetType,
    MeasureUnitType,
    MeasurementResult
} from '../../types/dna';

interface MeasurementSectionProps {
    conformation: ConformationType;
    hasCustomPdb: boolean;
    measureMode: MeasureModeType;
    measureUnit: MeasureUnitType;
    measurementResult: MeasurementResult | null;
    onChangeMeasureMode: (mode: MeasureModeType) => void;
    onChangeMeasureUnit: (unit: MeasureUnitType) => void;
    onApplyPreset: (preset: MeasurePresetType) => void;
    onClear: () => void;
}

const REF_METRICS: Record<ConformationType, { ppDia: string; vdwDia: string; rise: string; c1c1: string; majorVdw: string; minorVdw: string }> = {
    B: { ppDia: '~20.0 Å', vdwDia: '~23.7 Å', rise: '3.38 Å', c1c1: '10.5–10.7 Å', majorVdw: '~11.7 Å', minorVdw: '~5.7 Å' },
    A: { ppDia: '~23.0 Å', vdwDia: '~25.5 Å', rise: '2.56 Å', c1c1: '11.5–12.0 Å', majorVdw: '~2.7 Å', minorVdw: '~11.2 Å' },
    Z: { ppDia: '~18.0 Å', vdwDia: '~18.4 Å', rise: '3.71 Å', c1c1: '11.0–11.6 Å', majorVdw: 'Datar (~0 Å)', minorVdw: '~5.8 Å' }
};

function fmtVal(angstrom: number, unit: MeasureUnitType): string {
    return unit === 'nm' ? `${(angstrom / 10).toFixed(2)} nm` : `${angstrom.toFixed(1)} Å`;
}

export const MeasurementSection: React.FC<MeasurementSectionProps> = ({
    conformation,
    hasCustomPdb,
    measureMode,
    measureUnit,
    measurementResult,
    onChangeMeasureMode,
    onChangeMeasureUnit,
    onApplyPreset,
    onClear
}) => {
    const ref = REF_METRICS[conformation];
    const pts = measurementResult?.points ?? [];
    const scaleBadge = hasCustomPdb ? 'Koordinat .PDB Eksak' : `Kalibrasi ${conformation}-DNA`;

    return (
        <div className="measure-section-card">
            <div className="measure-mode-row">
                {([
                    { key: 'off', label: 'Nonaktif' },
                    { key: 'distance', label: 'Jarak (2)' },
                    { key: 'angle', label: 'Sudut (3)' }
                ] as const).map(opt => (
                    <button
                        key={opt.key}
                        type="button"
                        className={`measure-seg-btn ${measureMode === opt.key ? 'active' : ''}`}
                        onClick={() => onChangeMeasureMode(opt.key)}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            <div className="measure-sub-row">
                <span className="measure-scale-badge">{scaleBadge}</span>
                <div className="measure-unit-toggle" role="group" aria-label="Satuan jarak">
                    {(['A', 'nm'] as const).map(u => (
                        <button
                            key={u}
                            type="button"
                            className={`measure-unit-btn ${measureUnit === u ? 'active' : ''}`}
                            onClick={() => onChangeMeasureUnit(u)}
                        >
                            {u === 'A' ? 'Å' : 'nm'}
                        </button>
                    ))}
                </div>
            </div>

            {!hasCustomPdb && (
                <div className="measure-preset-row">
                    <button type="button" className="measure-preset-btn" onClick={() => onApplyPreset('diameter')}>
                        Diameter P–P
                    </button>
                    <button type="button" className="measure-preset-btn" onClick={() => onApplyPreset('rise')}>
                        Rise (1 pb)
                    </button>
                    <button type="button" className="measure-preset-btn" onClick={() => onApplyPreset('pitch')}>
                        Pitch (1 putaran)
                    </button>
                </div>
            )}

            <div className="measure-readout-box">
                {measurementResult?.mode === 'distance' && measurementResult.distanceAngstrom !== null ? (
                    <div className="measure-result-main">
                        <div>
                            <div className="measure-result-label">
                                {measurementResult.presetLabel || 'Jarak 3D (A ↔ B)'}
                            </div>
                            <div className="measure-result-val">
                                {fmtVal(measurementResult.distanceAngstrom, measureUnit)}{' '}
                                <small>
                                    ({measureUnit === 'nm'
                                        ? `${measurementResult.distanceAngstrom.toFixed(1)} Å`
                                        : `${(measurementResult.distanceAngstrom / 10).toFixed(2)} nm`})
                                </small>
                            </div>
                        </div>
                        <button type="button" className="measure-clear-btn" onClick={onClear}>Hapus</button>
                    </div>
                ) : measurementResult?.mode === 'angle' && measurementResult.angleDeg !== null ? (
                    <div className="measure-result-main">
                        <div>
                            <div className="measure-result-label">Sudut ∠ABC (vertex B)</div>
                            <div className="measure-result-val">
                                {measurementResult.angleDeg.toFixed(1)}°
                                {measurementResult.distanceAB !== null && measurementResult.distanceBC !== null && (
                                    <small>
                                        {' · '}AB {fmtVal(measurementResult.distanceAB, measureUnit)} · BC {fmtVal(measurementResult.distanceBC, measureUnit)}
                                    </small>
                                )}
                            </div>
                        </div>
                        <button type="button" className="measure-clear-btn" onClick={onClear}>Hapus</button>
                    </div>
                ) : (
                    <div className="measure-empty-hint">
                        {measureMode === 'distance'
                            ? 'Klik 2 titik atom/basa pada DNA 3D untuk mengukur jarak.'
                            : measureMode === 'angle'
                              ? 'Klik 3 titik (A → vertex B → C) untuk mengukur sudut.'
                              : 'Aktifkan mode Jarak/Sudut atau pilih penggaris referensi di atas.'}
                    </div>
                )}

                {pts.length > 0 && (
                    <div className="measure-points-list">
                        {pts.map(p => (
                            <span key={p.slot} className={`measure-pt-chip chip-${p.slot.toLowerCase()}`}>
                                <b>{p.slot}</b> {p.label}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            <div className="measure-ref-card">
                <div className="measure-ref-head">Acuan Kristalografi ({conformation}-DNA)</div>
                <div className="measure-ref-grid">
                    <span>Diameter P–P</span><b>{ref.ppDia}</b>
                    <span>Envelope vdW</span><b>{ref.vdwDia}</b>
                    <span>Rise aksial</span><b>{ref.rise}</b>
                    <span>Jarak C1′–C1′</span><b>{ref.c1c1}</b>
                    <span>Ikatan H (N/O)</span><b>2.8–3.0 Å</b>
                    <span>Lekukan (vdW)</span><b>{ref.majorVdw} / {ref.minorVdw}</b>
                </div>
                <div className="measure-ref-cite">Saenger (1984) · Drew &amp; Dickerson (1981)</div>
            </div>
        </div>
    );
};
