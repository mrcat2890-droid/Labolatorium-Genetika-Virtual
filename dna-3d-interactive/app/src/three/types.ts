import * as THREE from 'three';
import {
    AssemblyModeType,
    BasePairSelectionInfo,
    CameraControlMode,
    ClipPlaneState,
    ComparePresetType,
    ConformationType,
    EffectiveQualityTier,
    FilterComponentType,
    LabDetailMode,
    MeasureModeType,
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

export interface EngineState {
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
    labDetailMode: LabDetailMode;
    showEnzymes: boolean;
    bloomEnabled: boolean;
    bloomStrength: number;
    bloomThreshold: number;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
    cameraControlMode: CameraControlMode;
    isVrModeActive: boolean;
    isStereoLensMode: boolean;
    vrLocomotionMode: VrLocomotionMode;
    isVrGameActive: boolean;
    isVrAudioMuted: boolean;
    selectedComponentKey: string | null;
    customPdb: ParsedPdbStructure | null;
    sceneTheme: 'lab' | 'study';
    builderFilledCount: number | null;
    builderWrongTrigger: number;
    colorblindMode: boolean;
    comparePreset: ComparePresetType;
    highlightedCodonIndex: number | null;
    highlightedPairRange?: [number, number] | null;
    measureMode: MeasureModeType;
    measureUnit: MeasureUnitType;
    clipPlane?: ClipPlaneState;
}

export interface EngineCallbacks {
    onSelectComponent: (type: string | null, pairInfo?: BasePairSelectionInfo | null) => void;
    onVrModeChange: (active: boolean) => void;
    onToggleVrGame: () => void;
    onWebXrSupportDetected: (status: WebXrSupportStatus) => void;
    onUpdateVrPerformance: (metrics: { latencyMs: number; fps: number }) => void;
    onUpdateVrPointer: (pointer: VrPointerTelemetry) => void;
    onUpdateVrGameTelemetry: (telemetry: VrGameTelemetry) => void;
    onUpdatePerfStats: (stats: PerformanceStats) => void;
    onContextLost: (lost: boolean) => void;
    onQualityTierChanged: (tier: EffectiveQualityTier) => void;
    onPipelineChanged?: (pipeline: RenderPipelineTier) => void;
    onMeasurementUpdate?: (result: MeasurementResult) => void;
}

export interface MeasurementOverlayPositions {
    active: boolean;
    mode: MeasureModeType;
    unit: MeasureUnitType;
    pins: Array<{ slot: 'A' | 'B' | 'C'; x: number; y: number; visible: boolean }>;
    badge: { x: number; y: number; text: string; visible: boolean } | null;
}

export type MeasurementOverlayUpdater = (data: MeasurementOverlayPositions) => void;

export type AnnotationDomUpdater = (
    positions: Record<string, { x: number; y: number; visible: boolean }>
) => void;

export interface PbrTextureBundle {
    roughnessMap: THREE.DataTexture;
    metalnessMap: THREE.DataTexture;
    normalMap: THREE.DataTexture;
    backboneRoughnessMap: THREE.DataTexture;
    backboneMetalnessMap: THREE.DataTexture;
    backboneNormalMap: THREE.DataTexture;
    letterTextures: Record<'A' | 'T' | 'G' | 'C', THREE.CanvasTexture>;
    bgTexture: THREE.CanvasTexture;
    dispose: () => void;
}

export interface InteractiveInstanceMeta {
    type: string;
    filterKey: FilterComponentType | 'methylation' | 'thymine_dimer' | 'intercalator' | 'ion_mg' | 'water_hydration';
    pairIndex: number;
    strand: 0 | 1 | 2;
    basePos: THREE.Vector3;
}

export interface TransitionStatus {
    active: boolean;
    title: string;
    stage: string;
    progress: number; // 0..1
}

export type TransitionDomUpdater = (status: TransitionStatus) => void;

export interface TransitionPose {
    // Source & target conformation parameters for per-pair progressive B-Z / B-A junction wave!
    fromConf: {
        id: ConformationType;
        radius: number;
        heightStep: number;
        angleStep: number;
        majorMinorOffset: number;
        tilt: number;
        propeller: number;
        zigzagAmount: number;
    };
    toConf: {
        id: ConformationType;
        radius: number;
        heightStep: number;
        angleStep: number;
        majorMinorOffset: number;
        tilt: number;
        propeller: number;
        zigzagAmount: number;
    };
    confWaveProgress: number; // 0 = all fromConf, 1 = all toConf (sweeps progressively pair-by-pair!)
    // Biological process / assembly states (0..1)
    unzipProgress: number;       // 0 = duplex, 1 = gently peeled ssDNA
    explodeProgress: number;     // 0 = assembled, 1 = calmly separated components
    meltProgress: number;        // 0 = assembled, 1 = thermodynamic melt
    replicationProgress: number; // 0 = intact, 0..1 = staged semi-conservative cycle
    transcriptionProgress: number; // 0 = intact, 0..1 = transcription bubble + mRNA exit
    // Cause-then-effect molecular condition states (0..1)
    kinkAlpha: number;           // 0..0.45 forms CPD bonds, 0.45..1.0 bends helix 30°
    nerRepairProgress: number;   // 0 = idle, 0..1 = excise T-T -> unbend 30°->0° -> patch T-T
    intercalateAlpha: number;    // 0..0.50 opens cavity + unwinds -26°, 0.50..1.0 docks ligand
    methylAlpha: number;         // sequential 5-mC attachment along C residues
    thermalPhase: number;
}

export interface BuiltDnaHandle {
    root: THREE.Group;
    ionGroup: THREE.Group;
    raycastTargets: THREE.Object3D[];
    bucketMaterials: Map<string, THREE.Material[]>;
    focusAnchors: Map<string, Array<{ position: THREE.Vector3; pairIndex: number; strand: 0 | 1 | 2 }>>;
    annotationTargets: Record<string, THREE.Vector3>;
    pairCenters: THREE.Vector3[];
    pairBaseData: Array<{
        b1: string;
        b2: string;
        y: number;
        kinkAngle: number;
        meltProb: number;
        s1Pos: THREE.Vector3;
        s2Pos: THREE.Vector3;
        s1Group: THREE.Group;
        s2Group: THREE.Group;
        bondGroup: THREE.Group;
    }>;
    objectCount: number;
    pdbAngstromPerUnit?: number;
    getVerticalBounds: () => { minY: number; maxY: number };
    getMetaFromIntersection: (hit: THREE.Intersection) => {
        type: string;
        label?: string;
        pairIndex: number;
        strand: 0 | 1 | 2;
        worldAnchor: THREE.Vector3;
        pulseObj: THREE.Object3D;
    } | null;
    getCurrentPose: () => TransitionPose;
    applyInitialPose: (pose: TransitionPose) => void;
    setCrossfadeAlpha: (alpha: number, filter: FilterComponentType) => void;
    setClipPlane: (plane: THREE.Plane | null) => void;
    getTransitionStatus: (state: EngineState) => TransitionStatus;
    updateFrame: (
        nowMs: number,
        dt: number,
        state: EngineState,
        pairMeltProbs: number[]
    ) => void;
    applyFilter: (filter: FilterComponentType) => void;
    dispose: () => void;
}
