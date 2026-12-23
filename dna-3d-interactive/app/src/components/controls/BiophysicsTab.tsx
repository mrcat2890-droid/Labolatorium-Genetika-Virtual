import React from 'react';
import {
    AssemblyModeType,
    ConformationType,
    MeasureModeType,
    MeasurePresetType,
    MeasureUnitType,
    MeasurementResult,
    MolecularConditionType,
    SequenceStats
} from '../../types/dna';
import { MeltingCurveChart } from './MeltingCurveChart';
import { MeasurementSection } from './MeasurementSection';

interface BiophysicsTabProps {
    condition: MolecularConditionType;
    onSelectCondition: (cond: MolecularConditionType) => void;
    temperatureC: number;
    saltNaMm: number;
    mgMm: number;
    sequenceStats: SequenceStats;
    assemblyMode: AssemblyModeType;
    onChangeTemp: (t: number) => void;
    onChangeSaltNa: (na: number) => void;
    onChangeMg: (mg: number) => void;
    onEnableMelting: () => void;
    thermalDynamics: boolean;
    onToggleThermal: () => void;
    showIons: boolean;
    onToggleIons: () => void;
    metricScaleVisible: boolean;
    onToggleMetrics: () => void;
    labelsVisible: boolean;
    onToggleLabels: () => void;
    conformation?: ConformationType;
    hasCustomPdb?: boolean;
    measureMode?: MeasureModeType;
    measureUnit?: MeasureUnitType;
    measurementResult?: MeasurementResult | null;
    onChangeMeasureMode?: (m: MeasureModeType) => void;
    onChangeMeasureUnit?: (u: MeasureUnitType) => void;
    onApplyMeasurePreset?: (p: MeasurePresetType) => void;
    onClearMeasurements?: () => void;
}

export const BiophysicsTab: React.FC<BiophysicsTabProps> = ({
    condition,
    onSelectCondition,
    temperatureC,
    saltNaMm,
    mgMm,
    sequenceStats,
    assemblyMode,
    onChangeTemp,
    onChangeSaltNa,
    onChangeMg,
    onEnableMelting,
    thermalDynamics,
    onToggleThermal,
    showIons,
    onToggleIons,
    metricScaleVisible,
    onToggleMetrics,
    labelsVisible,
    onToggleLabels,
    conformation = 'B',
    hasCustomPdb = false,
    measureMode = 'off',
    measureUnit = 'A',
    measurementResult = null,
    onChangeMeasureMode,
    onChangeMeasureUnit,
    onApplyMeasurePreset,
    onClearMeasurements
}) => {
    const denatPct = Math.round(sequenceStats.fractionDenaturedAtTemp * 100);

    return (
        <div className="panel-module">
            <div className="panel-section-header">
                <span className="panel-section-title">01. Kondisi &amp; Lesi Molekuler</span>
                <span className="panel-section-meta">Epigenetika &amp; UV</span>
            </div>
            <div className="condition-selector-grid">
                {[
                    { key: 'normal', tag: 'WT', title: 'Normal (Utuh)', sub: 'Pasangan kanonik' },
                    { key: 'methylation', tag: '5mC', title: 'Metilasi 5-mC', sub: '-CH₃ pada C5 Sitosin' },
                    { key: 'thymine_dimer', tag: 'CPD', title: 'Dimer Timin UV', sub: 'Tekukan heliks 30° asli' },
                    { key: 'intercalation', tag: 'INT', title: 'Interkalasi Obat', sub: 'Sisipan planar & unwinding' }
                ].map(item => (
                    <button
                        key={item.key}
                        type="button"
                        className={`condition-btn ${condition === item.key ? 'active' : ''}`}
                        onClick={() => onSelectCondition(item.key as MolecularConditionType)}
                    >
                        <div className="mode-top-row">
                            <span className="cond-code-tag">{item.tag}</span>
                            <span className="cond-title">{item.title}</span>
                        </div>
                        <span className="cond-sub">{item.sub}</span>
                    </button>
                ))}
            </div>

            <div className="divider" />

            <div className="panel-section-header">
                <span className="panel-section-title">02. Termodinamika &amp; Denaturasi</span>
                <span className="panel-section-meta">SantaLucia / Owczarzy</span>
            </div>
            <div className="bloom-calibration-box">
                <div className="bloom-row">
                    <span className="bloom-label">Suhu <b className="mono-val">{temperatureC}°C</b></span>
                    <input
                        id="bio-temp-slider"
                        name="temperatureC"
                        type="range"
                        min={20}
                        max={100}
                        step={1}
                        value={temperatureC}
                        onChange={(e) => {
                            onChangeTemp(Number(e.target.value));
                            if (assemblyMode === 'assembled' && Number(e.target.value) >= sequenceStats.tmCelsius - 12) {
                                onEnableMelting();
                            }
                        }}
                        className="bloom-slider"
                    />
                </div>
                <div className="bloom-row">
                    <span className="bloom-label">[Na⁺] <b className="mono-val">{saltNaMm} mM</b></span>
                    <input
                        id="bio-na-slider"
                        name="saltNaMm"
                        type="range"
                        min={10}
                        max={1000}
                        step={10}
                        value={saltNaMm}
                        onChange={(e) => onChangeSaltNa(Number(e.target.value))}
                        className="bloom-slider"
                    />
                </div>
                <div className="bloom-row">
                    <span className="bloom-label">[Mg²⁺] <b className="mono-val">{mgMm.toFixed(1)} mM</b></span>
                    <input
                        id="bio-mg-slider"
                        name="mgMm"
                        type="range"
                        min={0}
                        max={20}
                        step={0.5}
                        value={mgMm}
                        onChange={(e) => onChangeMg(Number(e.target.value))}
                        className="bloom-slider"
                    />
                </div>
                <div className="melt-meter-wrap">
                    <div className="melt-meter-bar">
                        <div className="melt-meter-fill" style={{ width: `${denatPct}%` }} />
                    </div>
                    <div className="melt-meter-labels">
                        <span>{denatPct >= 80 ? 'Terdenaturasi' : denatPct >= 20 ? 'Transisi Leleh' : 'Dupleks Utuh'}</span>
                        <b>Tₘ {sequenceStats.tm} · {denatPct}% Terbuka</b>
                    </div>
                </div>
                <MeltingCurveChart
                    sequenceStats={sequenceStats}
                    temperatureC={temperatureC}
                    onChangeTemp={(t) => {
                        onChangeTemp(t);
                        if (assemblyMode === 'assembled' && t >= sequenceStats.tmCelsius - 12) {
                            onEnableMelting();
                        }
                    }}
                />
                {assemblyMode !== 'melting' && (
                    <button type="button" className="ctrl-btn" onClick={onEnableMelting} style={{ justifyContent: 'center' }}>
                        <span>Aktifkan Simulasi Denaturasi 3D</span>
                    </button>
                )}
            </div>

            <div className="divider" />

            <div className="panel-section-header">
                <span className="panel-section-title">03. Lapisan Biofisika &amp; Anotasi</span>
                <span className="panel-section-meta">Fisiologi Seluler</span>
            </div>
            <div className="toggle-group">
                <button type="button" className={`ctrl-btn ${thermalDynamics ? 'active' : ''}`} onClick={onToggleThermal}>
                    <span className="ctrl-btn-label">Vibrasi Termal Brownian</span>
                    <span className={`status-pill ${thermalDynamics ? 'on' : 'off'}`}>{thermalDynamics ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" className={`ctrl-btn ${showIons ? 'active' : ''}`} onClick={onToggleIons}>
                    <span className="ctrl-btn-label">Solvasi Air &amp; Ion Mg²⁺</span>
                    <span className={`status-pill ${showIons ? 'on' : 'off'}`}>{showIons ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" className={`ctrl-btn ${metricScaleVisible ? 'active' : ''}`} onClick={onToggleMetrics}>
                    <span className="ctrl-btn-label">Skala Metrik (nm / Å)</span>
                    <span className={`status-pill ${metricScaleVisible ? 'on' : 'off'}`}>{metricScaleVisible ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" className={`ctrl-btn ${labelsVisible ? 'active' : ''}`} onClick={onToggleLabels}>
                    <span className="ctrl-btn-label">Anotasi Struktur 3D</span>
                    <span className={`status-pill ${labelsVisible ? 'on' : 'off'}`}>{labelsVisible ? 'ON' : 'OFF'}</span>
                </button>
            </div>

            {onChangeMeasureMode && onChangeMeasureUnit && onApplyMeasurePreset && onClearMeasurements && (
                <>
                    <div className="divider" />
                    <div className="panel-section-header">
                        <span className="panel-section-title">04. Pengukuran 3D (Jarak &amp; Sudut)</span>
                        <span className="panel-section-meta">Å / nm</span>
                    </div>
                    <MeasurementSection
                        conformation={conformation}
                        hasCustomPdb={hasCustomPdb}
                        measureMode={measureMode}
                        measureUnit={measureUnit}
                        measurementResult={measurementResult}
                        onChangeMeasureMode={onChangeMeasureMode}
                        onChangeMeasureUnit={onChangeMeasureUnit}
                        onApplyPreset={onApplyMeasurePreset}
                        onClear={onClearMeasurements}
                    />
                </>
            )}
        </div>
    );
};
