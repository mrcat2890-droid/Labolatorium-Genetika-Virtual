import React, { useRef, useState } from 'react';
import {
    AssemblyModeType,
    CameraControlMode,
    CameraStepAction,
    ClipPlaneState,
    ComparePresetType,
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
} from '../types/dna';
import { StructureTab } from './controls/StructureTab';
import { BiophysicsTab } from './controls/BiophysicsTab';
import { OpticsTab } from './controls/OpticsTab';
import { ExportTab } from './controls/ExportTab';

type PanelTab = 'structure' | 'biophysics' | 'optics' | 'export';

interface ControlsPanelProps {
    isOpen: boolean;
    isDesktopCollapsed: boolean;
    onClose: () => void;
    conformation: ConformationType;
    onSelectConformation: (c: ConformationType) => void;
    renderMode: RenderModeType;
    onSelectRenderMode: (m: RenderModeType) => void;
    condition: MolecularConditionType;
    onSelectCondition: (cond: MolecularConditionType) => void;
    sequence: string;
    sequenceStats: SequenceStats;
    onApplySequence: (seq: string) => void;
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
    onChangeBloomStrength: (s: number) => void;
    onChangeBloomThreshold: (t: number) => void;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
    onToggleDof: () => void;
    onChangeDofAperture: (a: number) => void;
    onChangeEnvReflectionIntensity: (v: number) => void;
    onExportFile: (format: ExportFormatType) => void;
    assemblyMode: AssemblyModeType;
    onChangeAssembly: (m: AssemblyModeType) => void;
    labelsVisible: boolean;
    onToggleLabels: () => void;
    filterComponent: FilterComponentType;
    onSelectFilter: (f: FilterComponentType) => void;
    autoRotate: boolean;
    onToggleRotate: () => void;
    cameraControlMode: CameraControlMode;
    onSelectCameraMode: (m: CameraControlMode) => void;
    onCameraStep: (a: CameraStepAction) => void;
    onResetCamera: () => void;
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
    customPdb: ParsedPdbStructure | null;
    pdbLoading: boolean;
    pdbError: string | null;
    onImportPdbFile: (file: File) => void;
    onFetchRcsb: (id: string) => void;
    onClearCustomPdb: () => void;
    onCopyShareLink?: () => void;
    comparePreset?: ComparePresetType;
    onChangeCompare?: (preset: ComparePresetType) => void;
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
    clipPlane?: ClipPlaneState;
    onChangeClipPlane?: (next: ClipPlaneState) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = (props) => {
    const [activeTab, setActiveTab] = useState<PanelTab>('structure');
    const dragStartY = useRef<number | null>(null);

    // Touch swipe-down gesture to dismiss drawer on mobile & tablet
    const onTouchStart = (e: React.TouchEvent) => {
        dragStartY.current = e.touches[0].clientY;
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        if (dragStartY.current === null) return;
        const delta = e.changedTouches[0].clientY - dragStartY.current;
        dragStartY.current = null;
        if (delta > 64) props.onClose();
    };

    return (
        <aside
            id="controls-panel"
            className={`glass-panel responsive-drawer ${props.isOpen ? 'drawer-open' : ''} ${props.isDesktopCollapsed ? 'desktop-collapsed' : ''}`}
            aria-label="Panel Kontrol Molekuler"
        >
            <div className="mobile-drawer-handle-zone" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <div className="mobile-drawer-handle" />
            </div>

            <div className="panel-top-header">
                <div className="panel-header-flex">
                    <div className="panel-title-wrap">
                        <span className="panel-kicker">GEN-OS BIO-CORE v3</span>
                        <h2 className="panel-main-title">Kontrol Molekuler</h2>
                    </div>
                    <button id="btn-close-controls" type="button" className="btn-icon-close" title="Tutup Panel" onClick={props.onClose}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="panel-category-tabs" role="tablist">
                    {[
                        { key: 'structure', label: 'Struktur' },
                        { key: 'biophysics', label: 'Biofisika' },
                        { key: 'optics', label: 'Optik/VR' },
                        { key: 'export', label: 'Ekspor' }
                    ].map(t => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === t.key}
                            className={`panel-cat-tab ${activeTab === t.key ? 'active' : ''}`}
                            onClick={() => setActiveTab(t.key as PanelTab)}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="panel-scroll-body">
                {activeTab === 'structure' && (
                    <StructureTab
                        conformation={props.conformation}
                        onSelectConformation={props.onSelectConformation}
                        renderMode={props.renderMode}
                        onSelectRenderMode={props.onSelectRenderMode}
                        sequence={props.sequence}
                        sequenceStats={props.sequenceStats}
                        onApplySequence={props.onApplySequence}
                        assemblyMode={props.assemblyMode}
                        onChangeAssembly={props.onChangeAssembly}
                        filterComponent={props.filterComponent}
                        onSelectFilter={props.onSelectFilter}
                        customPdb={props.customPdb}
                        pdbLoading={props.pdbLoading}
                        pdbError={props.pdbError}
                        onImportPdbFile={props.onImportPdbFile}
                        onFetchRcsb={props.onFetchRcsb}
                        onClearCustomPdb={props.onClearCustomPdb}
                        comparePreset={props.comparePreset}
                        onChangeCompare={props.onChangeCompare}
                        condition={props.condition}
                        highlightedPairRange={props.highlightedPairRange}
                        onHighlightPairRange={props.onHighlightPairRange}
                    />
                )}
                {activeTab === 'biophysics' && (
                    <BiophysicsTab
                        condition={props.condition}
                        onSelectCondition={props.onSelectCondition}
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
                {activeTab === 'optics' && (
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
                {activeTab === 'export' && (
                    <ExportTab renderMode={props.renderMode} onExportFile={props.onExportFile} onCopyShareLink={props.onCopyShareLink} />
                )}
            </div>
        </aside>
    );
};
