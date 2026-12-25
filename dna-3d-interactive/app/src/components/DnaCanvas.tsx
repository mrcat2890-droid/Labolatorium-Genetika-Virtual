import React, { useEffect, useRef, useState } from 'react';
import {
    AssemblyModeType,
    BasePairSelectionInfo,
    CameraControlMode,
    CameraStepCommand,
    ClipPlaneState,
    ComparePresetType,
    ConformationType,
    EffectiveQualityTier,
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
    VrGameTelemetry,
    VrLocomotionMode,
    VrPointerTelemetry,
    WebXrSupportStatus
} from '../types/dna';
import { DnaEngine } from '../three/DnaEngine';
import { AnnotationDomUpdater, MeasurementOverlayUpdater, TransitionDomUpdater } from '../three/types';

interface DnaCanvasProps {
    conformation: ConformationType;
    renderMode: RenderModeType;
    condition: MolecularConditionType;
    assemblyMode: AssemblyModeType;
    sequence: string;
    filterComponent: FilterComponentType;
    autoRotate: boolean;
    thermalDynamics: boolean;
    showIons: boolean;
    metricScaleVisible: boolean;
    labelsVisible: boolean;
    temperatureC: number;
    saltNaMm: number;
    mgMm: number;
    qualitySetting: QualityTierSetting;
    labDetailMode?: LabDetailMode;
    showEnzymes?: boolean;
    bloomEnabled: boolean;
    bloomStrength: number;
    bloomThreshold: number;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
    snapshotRequest: { id: number; scale: number } | null;
    onSnapshotCaptured: (dataUrl: string, scale: number) => void;
    exportModelRequest?: { id: number; format: 'glb' | 'stl'; filename: string } | null;
    onExportModelDone?: (ok: boolean, format: 'glb' | 'stl', filename: string) => void;
    highlightedCodonIndex?: number | null;
    focusCodonTrigger?: number;
    highlightedPairRange?: [number, number] | null;
    focusPairRangeTrigger?: number;
    cameraControlMode: CameraControlMode;
    cameraStepCommand: CameraStepCommand | null;
    isVrModeActive: boolean;
    isStereoLensMode: boolean;
    vrLocomotionMode: VrLocomotionMode;
    isVrGameActive: boolean;
    isVrAudioMuted: boolean;
    onVrModeChange: (active: boolean) => void;
    onToggleVrGame: () => void;
    onWebXrSupportDetected: (status: WebXrSupportStatus) => void;
    onUpdateVrPerformance: (metrics: { latencyMs: number; fps: number }) => void;
    onUpdateVrPointer: (pointer: VrPointerTelemetry) => void;
    onUpdateVrGameTelemetry: (telemetry: VrGameTelemetry) => void;
    onUpdatePerfStats: (stats: PerformanceStats) => void;
    onQualityTierChanged: (tier: EffectiveQualityTier) => void;
    onPipelineChanged?: (pipeline: RenderPipelineTier) => void;
    selectedComponentKey: string | null;
    focusComponentTrigger: number;
    onSelectComponent: (type: string | null, pairInfo?: BasePairSelectionInfo | null) => void;
    annotationUpdaterRef: React.MutableRefObject<AnnotationDomUpdater | null>;
    transitionUpdaterRef: React.MutableRefObject<TransitionDomUpdater | null>;
    bottomSheetFraction?: number;
    sideOffsetActive?: boolean;
    sideOffsetDir?: -1 | 0 | 1;
    annotationInsets?: { left: number; right: number } | null;
    resetCameraTrigger: number;
    customPdb: ParsedPdbStructure | null;
    onDropPdbFile: (file: File) => void;
    sceneTheme?: 'lab' | 'study';
    builderFilledCount?: number | null;
    builderWrongTrigger?: number;
    colorblindMode?: boolean;
    comparePreset?: ComparePresetType;
    measureMode?: MeasureModeType;
    measureUnit?: MeasureUnitType;
    measureClearTrigger?: number;
    measurePresetRequest?: { id: number; preset: MeasurePresetType } | null;
    measurementUpdaterRef?: React.MutableRefObject<MeasurementOverlayUpdater | null>;
    onMeasurementUpdate?: (result: MeasurementResult) => void;
    clipPlane?: ClipPlaneState;
}

export const DnaCanvas: React.FC<DnaCanvasProps> = (props) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<DnaEngine | null>(null);
    const callbacksRef = useRef(props);
    callbacksRef.current = props;

    const [contextLost, setContextLost] = useState(false);
    const [isDraggingFile, setIsDraggingFile] = useState(false);

    // Initialize headless DnaEngine once
    useEffect(() => {
        const container = mountRef.current;
        if (!container) return;

        const engine = new DnaEngine(
            container,
            {
                conformation: props.conformation,
                renderMode: props.renderMode,
                condition: props.condition,
                assemblyMode: props.assemblyMode,
                sequence: props.sequence,
                filterComponent: props.filterComponent,
                autoRotate: props.autoRotate,
                thermalDynamics: props.thermalDynamics,
                showIons: props.showIons,
                metricScaleVisible: props.metricScaleVisible,
                labelsVisible: props.labelsVisible,
                temperatureC: props.temperatureC,
                saltNaMm: props.saltNaMm,
                mgMm: props.mgMm,
                qualitySetting: props.qualitySetting,
                labDetailMode: props.labDetailMode ?? 'auto',
                showEnzymes: props.showEnzymes ?? true,
                bloomEnabled: props.bloomEnabled,
                bloomStrength: props.bloomStrength,
                bloomThreshold: props.bloomThreshold,
                dofEnabled: props.dofEnabled,
                dofAperture: props.dofAperture,
                envReflectionIntensity: props.envReflectionIntensity,
                cameraControlMode: props.cameraControlMode,
                isVrModeActive: props.isVrModeActive,
                isStereoLensMode: props.isStereoLensMode,
                vrLocomotionMode: props.vrLocomotionMode,
                isVrGameActive: props.isVrGameActive,
                isVrAudioMuted: props.isVrAudioMuted,
                selectedComponentKey: props.selectedComponentKey,
                customPdb: props.customPdb,
                sceneTheme: props.sceneTheme ?? 'lab',
                builderFilledCount: props.builderFilledCount ?? null,
                builderWrongTrigger: props.builderWrongTrigger ?? 0,
                colorblindMode: props.colorblindMode ?? false,
                comparePreset: props.comparePreset ?? 'off',
                highlightedCodonIndex: props.highlightedCodonIndex ?? null,
                highlightedPairRange: props.highlightedPairRange ?? null,
                measureMode: props.measureMode ?? 'off',
                measureUnit: props.measureUnit ?? 'A',
                clipPlane: props.clipPlane
            },
            {
                onSelectComponent: (t, p) => callbacksRef.current.onSelectComponent(t, p),
                onVrModeChange: (a) => callbacksRef.current.onVrModeChange(a),
                onToggleVrGame: () => callbacksRef.current.onToggleVrGame(),
                onWebXrSupportDetected: (s) => callbacksRef.current.onWebXrSupportDetected(s),
                onUpdateVrPerformance: (m) => callbacksRef.current.onUpdateVrPerformance(m),
                onUpdateVrPointer: (pt) => callbacksRef.current.onUpdateVrPointer(pt),
                onUpdateVrGameTelemetry: (gt) => callbacksRef.current.onUpdateVrGameTelemetry(gt),
                onUpdatePerfStats: (ps) => callbacksRef.current.onUpdatePerfStats(ps),
                onContextLost: (lost) => setContextLost(lost),
                onQualityTierChanged: (tier) => callbacksRef.current.onQualityTierChanged(tier),
                onPipelineChanged: (p) => callbacksRef.current.onPipelineChanged?.(p),
                onMeasurementUpdate: (res) => callbacksRef.current.onMeasurementUpdate?.(res)
            }
        );

        engine.setAnnotationUpdater((positions) => {
            callbacksRef.current.annotationUpdaterRef.current?.(positions);
        });
        engine.setTransitionUpdater((status) => {
            callbacksRef.current.transitionUpdaterRef.current?.(status);
        });
        engine.setMeasurementUpdater((data) => {
            callbacksRef.current.measurementUpdaterRef?.current?.(data);
        });
        engineRef.current = engine;

        return () => {
            engine.dispose();
            engineRef.current = null;
        };
    }, []);

    // Synchronize declarative React state to imperative Three.js engine
    useEffect(() => {
        engineRef.current?.updateState({
            conformation: props.conformation,
            renderMode: props.renderMode,
            condition: props.condition,
            assemblyMode: props.assemblyMode,
            sequence: props.sequence,
            filterComponent: props.filterComponent,
            autoRotate: props.autoRotate,
            thermalDynamics: props.thermalDynamics,
            showIons: props.showIons,
            metricScaleVisible: props.metricScaleVisible,
            labelsVisible: props.labelsVisible,
            temperatureC: props.temperatureC,
            saltNaMm: props.saltNaMm,
            mgMm: props.mgMm,
            qualitySetting: props.qualitySetting,
            labDetailMode: props.labDetailMode ?? 'auto',
            showEnzymes: props.showEnzymes ?? true,
            bloomEnabled: props.bloomEnabled,
            bloomStrength: props.bloomStrength,
            bloomThreshold: props.bloomThreshold,
            dofEnabled: props.dofEnabled,
            dofAperture: props.dofAperture,
            envReflectionIntensity: props.envReflectionIntensity,
            cameraControlMode: props.cameraControlMode,
            isVrModeActive: props.isVrModeActive,
            isStereoLensMode: props.isStereoLensMode,
            vrLocomotionMode: props.vrLocomotionMode,
            isVrGameActive: props.isVrGameActive,
            isVrAudioMuted: props.isVrAudioMuted,
            selectedComponentKey: props.selectedComponentKey,
            customPdb: props.customPdb,
            sceneTheme: props.sceneTheme ?? 'lab',
            builderFilledCount: props.builderFilledCount ?? null,
            builderWrongTrigger: props.builderWrongTrigger ?? 0,
            colorblindMode: props.colorblindMode ?? false,
            comparePreset: props.comparePreset ?? 'off',
            highlightedCodonIndex: props.highlightedCodonIndex ?? null,
            highlightedPairRange: props.highlightedPairRange ?? null,
            measureMode: props.measureMode ?? 'off',
            measureUnit: props.measureUnit ?? 'A',
            clipPlane: props.clipPlane
        });
    }, [
        props.conformation, props.renderMode, props.condition, props.assemblyMode,
        props.sequence, props.filterComponent, props.autoRotate, props.thermalDynamics,
        props.showIons, props.metricScaleVisible, props.labelsVisible, props.temperatureC,
        props.saltNaMm, props.mgMm, props.qualitySetting, props.labDetailMode, props.showEnzymes, props.bloomEnabled, props.bloomStrength,
        props.bloomThreshold, props.dofEnabled, props.dofAperture, props.envReflectionIntensity,
        props.cameraControlMode, props.isVrModeActive, props.isStereoLensMode, props.vrLocomotionMode,
        props.isVrGameActive, props.isVrAudioMuted, props.selectedComponentKey, props.customPdb,
        props.sceneTheme, props.builderFilledCount, props.builderWrongTrigger, props.colorblindMode,
        props.comparePreset, props.highlightedCodonIndex, props.highlightedPairRange, props.measureMode,
        props.measureUnit, props.clipPlane
    ]);

    useEffect(() => {
        engineRef.current?.setBottomSheetFraction(props.bottomSheetFraction ?? 0);
    }, [props.bottomSheetFraction]);

    useEffect(() => {
        engineRef.current?.setSideOffsetActive(Boolean(props.sideOffsetActive));
    }, [props.sideOffsetActive]);

    useEffect(() => {
        engineRef.current?.setSideOffsetDir(props.sideOffsetDir ?? 0);
    }, [props.sideOffsetDir]);

    useEffect(() => {
        engineRef.current?.setAnnotationInsets(props.annotationInsets ?? null);
    }, [props.annotationInsets]);

    useEffect(() => {
        if (props.focusComponentTrigger > 0) {
            engineRef.current?.focusComponent(props.selectedComponentKey, undefined, true);
        }
    }, [props.focusComponentTrigger, props.selectedComponentKey]);

    useEffect(() => {
        if (props.cameraStepCommand) {
            engineRef.current?.applyCameraStep(props.cameraStepCommand.action);
        }
    }, [props.cameraStepCommand]);

    useEffect(() => {
        if (props.resetCameraTrigger > 0) {
            engineRef.current?.resetCamera();
        }
    }, [props.resetCameraTrigger]);

    useEffect(() => {
        if (!props.snapshotRequest) return;
        const url = engineRef.current?.captureSnapshot(props.snapshotRequest.scale);
        if (url) props.onSnapshotCaptured(url, props.snapshotRequest.scale);
    }, [props.snapshotRequest]);

    useEffect(() => {
        const req = props.exportModelRequest;
        if (!req || !engineRef.current) return;
        engineRef.current.exportModel3D(req.format, req.filename).then(ok => {
            callbacksRef.current.onExportModelDone?.(ok, req.format, req.filename);
        });
    }, [props.exportModelRequest]);

    useEffect(() => {
        if (props.focusCodonTrigger && props.highlightedCodonIndex !== null && props.highlightedCodonIndex !== undefined) {
            engineRef.current?.focusCodon(props.highlightedCodonIndex);
        }
    }, [props.focusCodonTrigger, props.highlightedCodonIndex]);

    useEffect(() => {
        if (props.focusPairRangeTrigger && props.highlightedPairRange) {
            engineRef.current?.focusPairRange(props.highlightedPairRange[0], props.highlightedPairRange[1]);
        }
    }, [props.focusPairRangeTrigger, props.highlightedPairRange]);

    useEffect(() => {
        if (props.measureClearTrigger && props.measureClearTrigger > 0) {
            engineRef.current?.clearMeasurements();
        }
    }, [props.measureClearTrigger]);

    useEffect(() => {
        if (props.measurePresetRequest && engineRef.current) {
            engineRef.current.applyMeasurePreset(props.measurePresetRequest.preset);
        }
    }, [props.measurePresetRequest]);

    const handleDragOver = (e: React.DragEvent) => {
        if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            setIsDraggingFile(true);
        }
    };

    const handleDragLeave = () => setIsDraggingFile(false);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file && /\.(pdb|ent)$/i.test(file.name)) {
            props.onDropPdbFile(file);
        }
    };

    return (
        <div
            id="canvas-container"
            ref={mountRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {isDraggingFile && (
                <div className="drop-pdb-overlay" aria-live="polite">
                    <div className="drop-pdb-card">
                        <strong>Lepaskan Berkas .PDB</strong>
                        <span>Struktur kristal akan dimuat langsung di kanvas 3D</span>
                    </div>
                </div>
            )}
            {contextLost && (
                <div className="fatal-overlay" role="alert">
                    <div className="fatal-card">
                        <h2>Konteks WebGL Terputus</h2>
                        <p>GPU perangkat sedang memulihkan memori grafis. Tunggu sesaat atau muat ulang.</p>
                        <button type="button" className="tut-nav-btn primary" onClick={() => window.location.reload()}>
                            Muat Ulang
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
