import React, { useEffect, useRef, useState } from 'react';
import {
    AssemblyModeType,
    BasePairSelectionInfo,
    CameraControlMode,
    CameraStepAction,
    ClipPlaneState,
    ComparePresetType,
    ComponentDetails,
    ConformationType,
    ExportFormatType,
    FilterComponentType,
    LabDetailMode,
    MeasureModeType,
    MeasurePresetType,
    MeasureUnitType,
    MeasurementResult,
    MolecularConditionType,
    ParsedPdbStructure,
    PerformanceStats,
    QualityTierSetting,
    RenderModeType,
    RenderPipelineTier,
    SequenceStats,
    VrGameTelemetry,
    VrLocomotionMode,
    WebXrSupportStatus
} from '../../types/dna';
import { QUICK_INSPECTOR_COMPONENTS } from '../../data/dnaData';
import { StructureTab } from '../controls/StructureTab';
import { BiophysicsTab } from '../controls/BiophysicsTab';
import { OpticsTab } from '../controls/OpticsTab';
import { ExportTab } from '../controls/ExportTab';
import { MobileHeader } from './MobileHeader';
import { MobileInspectorCard } from './MobileInspectorCard';

type DockCategory = 'shape' | 'mode' | 'process' | 'inspect' | 'menu';
type SheetDetent = 'closed' | 'half' | 'full';
type SheetTab = 'structure' | 'biophysics' | 'optics' | 'export' | 'detail';

interface MobileShellProps {
    conformation: ConformationType;
    onSelectConformation: (c: ConformationType) => void;
    renderMode: RenderModeType;
    onSelectRenderMode: (m: RenderModeType) => void;
    condition: MolecularConditionType;
    onSelectCondition: (c: MolecularConditionType) => void;
    assemblyMode: AssemblyModeType;
    onChangeAssembly: (m: AssemblyModeType) => void;
    filterComponent: FilterComponentType;
    onSelectFilter: (f: FilterComponentType) => void;
    sequence: string;
    sequenceStats: SequenceStats;
    onApplySequence: (s: string) => void;
    temperatureC: number;
    saltNaMm: number;
    mgMm: number;
    onChangeTemp: (t: number) => void;
    onChangeSaltNa: (na: number) => void;
    onChangeMg: (mg: number) => void;
    thermalDynamics: boolean;
    onToggleThermal: () => void;
    showIons: boolean;
    onToggleIons: () => void;
    metricScaleVisible: boolean;
    onToggleMetrics: () => void;
    labelsVisible: boolean;
    onToggleLabels: () => void;
    autoRotate: boolean;
    onToggleRotate: () => void;
    onResetCamera: () => void;
    qualitySetting: QualityTierSetting;
    labDetailMode?: LabDetailMode;
    activePipeline?: RenderPipelineTier;
    showEnzymes?: boolean;
    perfStats: PerformanceStats;
    onChangeQualitySetting: (q: QualityTierSetting) => void;
    onChangeLabDetailMode?: (m: LabDetailMode) => void;
    onToggleEnzymes?: () => void;
    bloomEnabled: boolean;
    bloomStrength: number;
    bloomThreshold: number;
    onToggleBloom: () => void;
    onChangeBloomStrength: (v: number) => void;
    onChangeBloomThreshold: (v: number) => void;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
    onToggleDof: () => void;
    onChangeDofAperture: (v: number) => void;
    onChangeEnvReflectionIntensity: (v: number) => void;
    cameraControlMode: CameraControlMode;
    onSelectCameraMode: (m: CameraControlMode) => void;
    onCameraStep: (a: CameraStepAction) => void;
    isVrModeActive: boolean;
    isStereoLensMode: boolean;
    webXrStatus: WebXrSupportStatus;
    vrLocomotionMode: VrLocomotionMode;
    isVrGameActive: boolean;
    isVrAudioMuted: boolean;
    vrGameTelemetry: VrGameTelemetry;
    onToggleVrMode: () => void;
    onToggleStereoLensMode: () => void;
    onChangeVrLocomotionMode: (m: VrLocomotionMode) => void;
    onToggleVrGame: () => void;
    onToggleVrAudioMute: () => void;
    onExportFile: (format: ExportFormatType) => void;
    customPdb: ParsedPdbStructure | null;
    pdbLoading: boolean;
    pdbError: string | null;
    onImportPdbFile: (file: File) => void;
    onFetchRcsb: (id: string) => void;
    onClearCustomPdb: () => void;
    selectedComponent: ComponentDetails | null;
    selectedComponentKey: string | null;
    selectedPairInfo: BasePairSelectionInfo | null;
    onSelectComponentKey: (key: string | null) => void;
    onOpenTutorial: () => void;
    isZenMode: boolean;
    onToggleZenMode: () => void;
    onBottomFractionChange: (fraction: number) => void;
    onSwitchToStudy?: () => void;
    measureMode?: MeasureModeType;
    measureUnit?: MeasureUnitType;
    measurementResult?: MeasurementResult | null;
    onChangeMeasureMode?: (m: MeasureModeType) => void;
    onChangeMeasureUnit?: (u: MeasureUnitType) => void;
    onApplyMeasurePreset?: (p: MeasurePresetType) => void;
    onClearMeasurements?: () => void;
    highlightedPairRange?: [number, number] | null;
    onHighlightPairRange?: (range: [number, number] | null) => void;
    colorblindMode?: boolean;
    onToggleColorblind?: () => void;
    comparePreset?: ComparePresetType;
    onChangeCompare?: (preset: ComparePresetType) => void;
    clipPlane?: ClipPlaneState;
    onChangeClipPlane?: (next: ClipPlaneState) => void;
}

/**
 * Dedicated phone UI (Clear-View Quick-Strip + Zero-Backdrop Smart Split-Stage Sheet + Zen Mode).
 * Keeps >=80% of the 3D DNA viewport unobstructed during live scientific transitions!
 */
export const MobileShell: React.FC<MobileShellProps> = (props) => {
    const [activeDock, setActiveDock] = useState<DockCategory>('shape');
    const [sheetDetent, setSheetDetent] = useState<SheetDetent>('closed');
    const [sheetTab, setSheetTab] = useState<SheetTab>('structure');
    const dragStartY = useRef<number | null>(null);
    const { isZenMode } = props;

    // Inform DnaEngine how much of the bottom screen is occupied so the 3D DNA shifts upward cleanly!
    useEffect(() => {
        if (isZenMode) {
            props.onBottomFractionChange(0);
        } else if (sheetDetent === 'full') {
            props.onBottomFractionChange(0.42);
        } else if (sheetDetent === 'half') {
            props.onBottomFractionChange(0.36);
        } else {
            props.onBottomFractionChange(0.10);
        }
    }, [isZenMode, sheetDetent]);

    // Auto-collapse sheet right after triggering any 3D transition so the user sees it unfold!
    const runWithAutoClear = (fn: () => void) => {
        fn();
        if (sheetDetent !== 'closed') {
            setSheetDetent('closed');
        }
    };

    const handleDockTap = (cat: DockCategory) => {
        if (cat === 'menu') {
            if (sheetDetent === 'closed') {
                setActiveDock('menu');
                if (sheetTab === 'detail') setSheetTab('structure');
                setSheetDetent('half');
            } else {
                setSheetDetent('closed');
            }
            return;
        }
        setActiveDock(cat);
        setSheetDetent('closed');
    };

    const handleHandleTouchStart = (e: React.TouchEvent) => {
        dragStartY.current = e.touches[0].clientY;
    };

    const handleHandleTouchEnd = (e: React.TouchEvent) => {
        if (dragStartY.current === null) return;
        const dy = e.changedTouches[0].clientY - dragStartY.current;
        dragStartY.current = null;
        if (dy > 52) {
            setSheetDetent(prev => (prev === 'full' ? 'half' : 'closed'));
        } else if (dy < -52) {
            setSheetDetent('full');
        }
    };

    const showMiniInspector =
        !isZenMode &&
        sheetDetent === 'closed' &&
        props.selectedComponent !== null;

    return (
        <>
            <MobileHeader
                conformation={props.conformation}
                sequenceLength={props.sequenceStats.length}
                customPdb={props.customPdb}
                fps={props.perfStats.fps}
                isZenMode={isZenMode}
                onToggleZen={() => {
                    props.onToggleZenMode();
                    setSheetDetent('closed');
                }}
                onToggleVr={props.onToggleVrMode}
                onOpenTutorial={props.onOpenTutorial}
                onSwitchToStudy={props.onSwitchToStudy}
            />

            {!isZenMode && (
                <>
                    {/* Zero-Backdrop Compact Floating Inspector Card */}
                    {showMiniInspector && props.selectedComponent && (
                        <MobileInspectorCard
                            component={props.selectedComponent}
                            pairInfo={props.selectedPairInfo}
                            onExpandDetail={() => {
                                setSheetTab('detail');
                                setSheetDetent('half');
                            }}
                            onClose={() => props.onSelectComponentKey(null)}
                        />
                    )}

                    {/* Direct 1-Tap Quick-Strip (NO modal/backdrop needed for transitions!) */}
                    {sheetDetent === 'closed' && (
                        <div className="mob-quick-strip" role="toolbar" aria-label="Aksi Cepat DNA">
                            {activeDock === 'shape' && (
                                <>
                                    {(['B', 'A', 'Z'] as const).map(c => (
                                        <button
                                            key={c}
                                            type="button"
                                            className={`mob-chip mob-chip-accent ${props.conformation === c ? 'active' : ''}`}
                                            onClick={() => props.onSelectConformation(c)}
                                        >
                                            {c}-DNA
                                        </button>
                                    ))}
                                    <span className="mob-chip-sep" aria-hidden="true" />
                                    {[
                                        { key: 'normal', label: 'Normal' },
                                        { key: 'methylation', label: '5-mC' },
                                        { key: 'thymine_dimer', label: 'CPD' },
                                        { key: 'intercalation', label: 'Interkalasi' }
                                    ].map(c => (
                                        <button
                                            key={c.key}
                                            type="button"
                                            className={`mob-chip ${props.condition === c.key ? 'active' : ''}`}
                                            onClick={() => props.onSelectCondition(c.key as MolecularConditionType)}
                                        >
                                            {c.label}
                                        </button>
                                    ))}
                                </>
                            )}

                            {activeDock === 'mode' && (
                                <>
                                    {[
                                        { key: 'bio', label: 'BIO' },
                                        { key: 'cpk', label: 'CPK' },
                                        { key: 'ballstick', label: 'B&S' },
                                        { key: 'electrostatic', label: 'ESP' }
                                    ].map(m => (
                                        <button
                                            key={m.key}
                                            type="button"
                                            className={`mob-chip mob-chip-accent ${props.renderMode === m.key ? 'active' : ''}`}
                                            onClick={() => props.onSelectRenderMode(m.key as RenderModeType)}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                    <span className="mob-chip-sep" aria-hidden="true" />
                                    <button
                                        type="button"
                                        className={`mob-chip ${props.showIons ? 'active' : ''}`}
                                        onClick={props.onToggleIons}
                                    >
                                        Mg²⁺
                                    </button>
                                    <button
                                        type="button"
                                        className={`mob-chip ${props.labelsVisible ? 'active' : ''}`}
                                        onClick={props.onToggleLabels}
                                    >
                                        Label
                                    </button>
                                    {(['all', 'A', 'T', 'G', 'C', 'backbone', 'hbond'] as const).map(f => (
                                        <button
                                            key={f}
                                            type="button"
                                            className={`mob-chip ${props.filterComponent === f ? 'active' : ''}`}
                                            onClick={() => props.onSelectFilter(f)}
                                        >
                                            {f === 'all' ? 'Semua' : f === 'backbone' ? 'Pita' : f === 'hbond' ? 'H-Bond' : f}
                                        </button>
                                    ))}
                                </>
                            )}

                            {activeDock === 'process' && (
                                <>
                                    {[
                                        { key: 'assembled', label: 'Utuh' },
                                        { key: 'unzipped', label: 'Unzip' },
                                        { key: 'replication', label: 'Replikasi' },
                                        { key: 'transcription', label: 'Transkripsi' },
                                        { key: 'melting', label: 'Melt' },
                                        { key: 'exploded', label: 'Explode' }
                                    ].map(p => (
                                        <button
                                            key={p.key}
                                            type="button"
                                            className={`mob-chip mob-chip-accent ${props.assemblyMode === p.key ? 'active' : ''}`}
                                            onClick={() => props.onChangeAssembly(p.key as AssemblyModeType)}
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                    <span className="mob-chip-sep" aria-hidden="true" />
                                    <button
                                        type="button"
                                        className={`mob-chip ${props.autoRotate ? 'active' : ''}`}
                                        onClick={props.onToggleRotate}
                                    >
                                        {props.autoRotate ? 'Pause' : 'Putar'}
                                    </button>
                                    <button type="button" className="mob-chip" onClick={props.onResetCamera}>
                                        Reset
                                    </button>
                                </>
                            )}

                            {activeDock === 'inspect' && (
                                <>
                                    {QUICK_INSPECTOR_COMPONENTS.map(item => (
                                        <button
                                            key={item.key}
                                            type="button"
                                            className={`mob-chip ${props.selectedComponentKey === item.key ? 'active' : ''}`}
                                            onClick={() => props.onSelectComponentKey(item.key)}
                                        >
                                            <span className="mob-chip-dot" style={{ backgroundColor: item.color }} />
                                            {item.code}
                                        </button>
                                    ))}
                                </>
                            )}
                        </div>
                    )}

                    {/* Zero-Backdrop Smart Split-Stage Bottom Sheet (NO blurred dark overlay!) */}
                    {sheetDetent !== 'closed' && (
                        <section
                            className={`mob-sheet mob-sheet-${sheetDetent}`}
                            aria-label="Panel Lanjutan Mobile"
                        >
                            <div
                                className="mob-sheet-handle-bar"
                                onTouchStart={handleHandleTouchStart}
                                onTouchEnd={handleHandleTouchEnd}
                            >
                                <div className="mob-sheet-pill-handle" />
                            </div>

                            <div className="mob-sheet-topbar">
                                <div className="mob-sheet-tabs" role="tablist">
                                    {[
                                        { key: 'structure', label: 'Sekuens' },
                                        { key: 'biophysics', label: 'Suhu/Lesi' },
                                        { key: 'optics', label: 'Optik/VR' },
                                        { key: 'export', label: 'Ekspor' }
                                    ].map(t => (
                                        <button
                                            key={t.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={sheetTab === t.key}
                                            className={`mob-sheet-tab ${sheetTab === t.key ? 'active' : ''}`}
                                            onClick={() => setSheetTab(t.key as SheetTab)}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                    {props.selectedComponent && (
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={sheetTab === 'detail'}
                                            className={`mob-sheet-tab ${sheetTab === 'detail' ? 'active' : ''}`}
                                            onClick={() => setSheetTab('detail')}
                                        >
                                            Detail
                                        </button>
                                    )}
                                </div>

                                <div className="mob-sheet-win-btns">
                                    <button
                                        type="button"
                                        className="mob-sheet-detent-btn"
                                        onClick={() => setSheetDetent(d => (d === 'half' ? 'full' : 'half'))}
                                        aria-label={sheetDetent === 'half' ? 'Perbesar panel' : 'Ringkaskan panel'}
                                    >
                                        {sheetDetent === 'half' ? '⤢' : '⤡'}
                                    </button>
                                    <button
                                        type="button"
                                        className="mob-sheet-detent-btn"
                                        onClick={() => setSheetDetent('closed')}
                                        aria-label="Tutup panel"
                                    >
                                        ×
                                    </button>
                                </div>
                            </div>

                            <div className="mob-sheet-body">
                                {sheetTab === 'structure' && (
                                    <StructureTab
                                        conformation={props.conformation}
                                        onSelectConformation={(c) => runWithAutoClear(() => props.onSelectConformation(c))}
                                        renderMode={props.renderMode}
                                        onSelectRenderMode={(m) => runWithAutoClear(() => props.onSelectRenderMode(m))}
                                        sequence={props.sequence}
                                        sequenceStats={props.sequenceStats}
                                        onApplySequence={(s) => runWithAutoClear(() => props.onApplySequence(s))}
                                        assemblyMode={props.assemblyMode}
                                        onChangeAssembly={(m) => runWithAutoClear(() => props.onChangeAssembly(m))}
                                        filterComponent={props.filterComponent}
                                        onSelectFilter={props.onSelectFilter}
                                        customPdb={props.customPdb}
                                        pdbLoading={props.pdbLoading}
                                        pdbError={props.pdbError}
                                        onImportPdbFile={props.onImportPdbFile}
                                        onFetchRcsb={props.onFetchRcsb}
                                        onClearCustomPdb={props.onClearCustomPdb}
                                        condition={props.condition}
                                        highlightedPairRange={props.highlightedPairRange}
                                        onHighlightPairRange={props.onHighlightPairRange}
                                        comparePreset={props.comparePreset}
                                        onChangeCompare={props.onChangeCompare ? (preset) => {
                                            props.onChangeCompare?.(preset);
                                            if (preset !== 'off') setSheetDetent('closed');
                                        } : undefined}
                                    />
                                )}
                                {sheetTab === 'biophysics' && (
                                    <BiophysicsTab
                                        condition={props.condition}
                                        onSelectCondition={(c) => runWithAutoClear(() => props.onSelectCondition(c))}
                                        temperatureC={props.temperatureC}
                                        saltNaMm={props.saltNaMm}
                                        mgMm={props.mgMm}
                                        sequenceStats={props.sequenceStats}
                                        assemblyMode={props.assemblyMode}
                                        onChangeTemp={props.onChangeTemp}
                                        onChangeSaltNa={props.onChangeSaltNa}
                                        onChangeMg={props.onChangeMg}
                                        onEnableMelting={() => props.onChangeAssembly('melting')}
                                        thermalDynamics={props.thermalDynamics}
                                        onToggleThermal={props.onToggleThermal}
                                        showIons={props.showIons}
                                        onToggleIons={props.onToggleIons}
                                        metricScaleVisible={props.metricScaleVisible}
                                        onToggleMetrics={props.onToggleMetrics}
                                        labelsVisible={props.labelsVisible}
                                        onToggleLabels={props.onToggleLabels}
                                        conformation={props.conformation}
                                        hasCustomPdb={Boolean(props.customPdb)}
                                        measureMode={props.measureMode}
                                        measureUnit={props.measureUnit}
                                        measurementResult={props.measurementResult}
                                        onChangeMeasureMode={props.onChangeMeasureMode}
                                        onChangeMeasureUnit={props.onChangeMeasureUnit}
                                        onApplyMeasurePreset={props.onApplyMeasurePreset}
                                        onClearMeasurements={props.onClearMeasurements}
                                    />
                                )}
                                {sheetTab === 'optics' && (
                                    <OpticsTab
                                        qualitySetting={props.qualitySetting}
                                        labDetailMode={props.labDetailMode}
                                        activePipeline={props.activePipeline}
                                        showEnzymes={props.showEnzymes}
                                        perfStats={props.perfStats}
                                        onChangeQualitySetting={props.onChangeQualitySetting}
                                        onChangeLabDetailMode={props.onChangeLabDetailMode}
                                        onToggleEnzymes={props.onToggleEnzymes}
                                        bloomEnabled={props.bloomEnabled}
                                        bloomStrength={props.bloomStrength}
                                        bloomThreshold={props.bloomThreshold}
                                        onToggleBloom={props.onToggleBloom}
                                        onChangeBloomStrength={props.onChangeBloomStrength}
                                        onChangeBloomThreshold={props.onChangeBloomThreshold}
                                        dofEnabled={props.dofEnabled}
                                        dofAperture={props.dofAperture}
                                        envReflectionIntensity={props.envReflectionIntensity}
                                        onToggleDof={props.onToggleDof}
                                        onChangeDofAperture={props.onChangeDofAperture}
                                        onChangeEnvReflectionIntensity={props.onChangeEnvReflectionIntensity}
                                        autoRotate={props.autoRotate}
                                        onToggleRotate={props.onToggleRotate}
                                        cameraControlMode={props.cameraControlMode}
                                        onSelectCameraMode={props.onSelectCameraMode}
                                        onCameraStep={props.onCameraStep}
                                        onResetCamera={props.onResetCamera}
                                        isVrModeActive={props.isVrModeActive}
                                        isStereoLensMode={props.isStereoLensMode}
                                        webXrStatus={props.webXrStatus}
                                        vrLocomotionMode={props.vrLocomotionMode}
                                        isVrGameActive={props.isVrGameActive}
                                        isVrAudioMuted={props.isVrAudioMuted}
                                        vrGameTelemetry={props.vrGameTelemetry}
                                        onToggleVrMode={props.onToggleVrMode}
                                        onToggleStereoLensMode={props.onToggleStereoLensMode}
                                        onChangeVrLocomotionMode={props.onChangeVrLocomotionMode}
                                        onToggleVrGame={props.onToggleVrGame}
                                        onToggleVrAudioMute={props.onToggleVrAudioMute}
                                        colorblindMode={props.colorblindMode}
                                        onToggleColorblind={props.onToggleColorblind}
                                        clipPlane={props.clipPlane}
                                        onChangeClipPlane={props.onChangeClipPlane}
                                    />
                                )}
                                {sheetTab === 'export' && (
                                    <ExportTab renderMode={props.renderMode} onExportFile={props.onExportFile} />
                                )}
                                {sheetTab === 'detail' && props.selectedComponent && (
                                    <div className="panel-module">
                                        <div className="component-header">
                                            <div
                                                className="component-color-indicator"
                                                style={{ backgroundColor: props.selectedComponent.colorHex }}
                                            />
                                            <div className="component-title-block">
                                                <h2 id="detail-title">{props.selectedComponent.name}</h2>
                                                <span className="meta-tag">{props.selectedComponent.class}</span>
                                            </div>
                                        </div>
                                        {props.selectedPairInfo && (
                                            <div className="detail-card pair-telemetry-card">
                                                <div className="detail-card-kicker">
                                                    PASANGAN #{props.selectedPairInfo.pairIndex + 1} · {props.selectedPairInfo.senseBase}{props.selectedPairInfo.hBonds === 3 ? '≡' : '='}{props.selectedPairInfo.antisenseBase}
                                                </div>
                                                <div className="detail-row">
                                                    <span className="label">Posisi Z / Puntir</span>
                                                    <span className="value code-font">{props.selectedPairInfo.zAngstrom} Å · {props.selectedPairInfo.twistDeg}°</span>
                                                </div>
                                            </div>
                                        )}
                                        <div className="detail-card">
                                            <div className="detail-row"><span className="label">Rumus</span><span className="value code-font">{props.selectedComponent.formula}</span></div>
                                            <div className="detail-row"><span className="label">Massa</span><span className="value code-font">{props.selectedComponent.weight}</span></div>
                                            <div className="detail-row"><span className="label">Pasangan</span><span className="value highlight-text">{props.selectedComponent.partner}</span></div>
                                        </div>
                                        <div className="detail-section"><h4>Struktur</h4><p>{props.selectedComponent.desc}</p></div>
                                        <div className="detail-section"><h4>Fungsi Biokimia</h4><p>{props.selectedComponent.func}</p></div>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    {/* 5-Button Thumb-Zone Bottom Dock */}
                    <nav className="mob-dock" aria-label="Navigasi Utama HP">
                        {[
                            {
                                key: 'shape',
                                label: 'Bentuk',
                                icon: (
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M4 4c5.5 0 10.5 16 16 16" />
                                        <path d="M20 4c-5.5 0-10.5 16-16 16" />
                                        <line x1="7" y1="8" x2="17" y2="8" />
                                        <line x1="7" y1="16" x2="17" y2="16" />
                                    </svg>
                                )
                            },
                            {
                                key: 'mode',
                                label: 'Mode',
                                icon: (
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="9" />
                                        <circle cx="12" cy="12" r="3" />
                                    </svg>
                                )
                            },
                            {
                                key: 'process',
                                label: 'Proses',
                                icon: (
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <polygon points="5 3 19 12 5 21 5 3" />
                                    </svg>
                                )
                            },
                            {
                                key: 'inspect',
                                label: 'Inspek',
                                icon: (
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <polygon points="12 2 20 7 20 17 12 22 4 17 4 7 12 2" />
                                        <circle cx="12" cy="12" r="2.5" />
                                    </svg>
                                )
                            },
                            {
                                key: 'menu',
                                label: sheetDetent !== 'closed' ? 'Tutup' : 'Menu',
                                icon: (
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="4" y1="7" x2="20" y2="7" />
                                        <line x1="4" y1="12" x2="20" y2="12" />
                                        <line x1="4" y1="17" x2="20" y2="17" />
                                    </svg>
                                )
                            }
                        ].map(item => (
                            <button
                                key={item.key}
                                type="button"
                                className={`mob-dock-btn ${(item.key === 'menu' ? sheetDetent !== 'closed' : activeDock === item.key && sheetDetent === 'closed') ? 'active' : ''}`}
                                onClick={() => handleDockTap(item.key as DockCategory)}
                            >
                                {item.icon}
                                <span>{item.label}</span>
                            </button>
                        ))}
                    </nav>
                </>
            )}
        </>
    );
};
