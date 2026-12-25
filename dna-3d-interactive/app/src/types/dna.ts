export type ConformationType = 'B' | 'A' | 'Z';
export type RenderModeType = 'bio' | 'cpk' | 'ballstick' | 'electrostatic';
export type MolecularConditionType = 'normal' | 'methylation' | 'thymine_dimer' | 'intercalation';
export type AssemblyModeType = 'assembled' | 'melting' | 'replication' | 'transcription' | 'unzipped' | 'exploded';
export type ComparePresetType = 'off' | 'B_vs_Z' | 'B_vs_A' | 'normal_vs_uv';
export type FilterComponentType = 'all' | 'backbone' | 'A' | 'T' | 'G' | 'C' | 'hbond';
export type CameraControlMode = 'rotate' | 'pan';
export type MeasureModeType = 'off' | 'distance' | 'angle';
export type MeasureUnitType = 'A' | 'nm';
export type MeasurePresetType = 'diameter' | 'rise' | 'pitch';
export type ClipAxisType = 'y' | 'x' | 'z';

export interface ClipPlaneState {
    enabled: boolean;
    axis: ClipAxisType;
    position: number; // 0..100 percent across active axis span
    flipped: boolean;
}

export interface MeasurePoint {
    slot: 'A' | 'B' | 'C';
    label: string;
    x: number;
    y: number;
    z: number;
}

export interface MeasurementResult {
    mode: MeasureModeType;
    points: MeasurePoint[];
    distanceAngstrom: number | null;
    distanceAB: number | null;
    distanceBC: number | null;
    angleDeg: number | null;
    presetLabel: string | null;
    scaleSource: 'pdb' | 'conformation';
    conformation: ConformationType;
}

export type QualityTierSetting = 'auto' | 'high' | 'medium' | 'low';
export type LabDetailMode = 'auto' | 'standard' | 'blender';
export type RenderPipelineTier = 'three_procedural' | 'blender_hd';
export type EffectiveQualityTier = 'high' | 'medium' | 'low';
export type DeviceFormFactor = 'desktop' | 'tablet' | 'mobile';

export interface PerformanceStats {
    fps: number;
    frameMs: number;
    dpr: number;
    drawCalls: number;
    triangles: number;
    effectiveTier: EffectiveQualityTier;
    deviceFormFactor: DeviceFormFactor;
    renderModeObjects: number;
}

export type CameraStepAction =
    | 'pan_up'
    | 'pan_down'
    | 'pan_left'
    | 'pan_right'
    | 'center_pan'
    | 'rotate_left'
    | 'rotate_right'
    | 'rotate_up'
    | 'rotate_down'
    | 'zoom_in'
    | 'zoom_out';

export interface CameraStepCommand {
    id: number;
    action: CameraStepAction;
}

export type WebXrSupportStatus = 'checking' | 'supported' | 'fallback_360';
export type BloomPresetType = 'subtle' | 'cinematic' | 'extreme' | 'custom';
export type ExportFormatType = 'png' | 'png2x' | 'pdb' | 'fasta' | 'csv' | 'json' | 'glb' | 'stl';

export type VrLocomotionMode = 'smooth' | 'snap';
export type VrInputDeviceProfile = 'webxr_6dof' | 'gamepad_6dof' | 'gyro_3dof' | 'desktop_kb_mouse';
export type XrRuntimeProfile =
    | 'meta_quest'
    | 'pico_xr'
    | 'valve_index'
    | 'htc_vive'
    | 'wmr'
    | 'vision_pro_hand'
    | 'generic_xr'
    | 'gamepad'
    | 'gaze';

export type XrHandGestureState =
    | 'none'
    | 'open'
    | 'point'
    | 'pinch_select'
    | 'pinch_drag'
    | 'bimanual_scale'
    | 'fist_grab';

export interface VrHeadsetTelemetry {
    latencyMs: number;
    fps: number;
    batteryPercent: number;
    isCharging: boolean;
}

export interface VrPointerTelemetry {
    hoveredKey: string | null;
    dwellProgress: number; // 0 to 1
    interactionMode: 'controller_ray' | 'gaze_dwell' | 'gamepad_ray' | 'hand_pinch' | 'hand_direct';
    activeDeviceProfile?: VrInputDeviceProfile;
    controllerCount?: number;
    activeHand?: 'left' | 'right' | 'none';
    runtimeProfile?: XrRuntimeProfile;
    triggerPressure?: number;
    targetRayMode?: 'tracked-pointer' | 'gaze' | 'screen' | 'transient-pointer';
    isHandTracking?: boolean;
    handGesture?: XrHandGestureState;
    pinchStrength?: number;
    pinchDistanceMm?: number;
}

export interface VrGameTelemetry {
    active: boolean;
    score: number;
    highScore: number;
    combo: number;
    repairedCount: number;
    missedCount: number;
    timeRemainingSec: number;
    targetPairIndex: number;
    targetBaseType: string;
    complementBaseType: string;
    mismatchBaseType: string;
    lesionLabel: string;
    lastEventLabel: string | null;
}

export interface ComponentDetails {
    name: string;
    class: string;
    formula: string;
    weight: string;
    partner: string;
    bonds: string;
    colorHex: string;
    colorNum: number;
    desc: string;
    func: string;
}

export interface ConformationConfig {
    name: string;
    shortDesc: string;
    radius: number;
    heightStep: number;
    angleStep: number; // radians per base pair (crystallographically accurate!)
    twistDeg: number;
    bpPerTurn: number;
    majorMinorOffset: number;
    tilt: number; // base tilt in radians
    propeller: number; // propeller twist in radians
    zigzag: boolean;
    riseAngstrom: number;
    radiusAngstrom: number;
    metrics: {
        dia: string;
        rise: string;
        pitch: string;
    };
}

export interface SequenceStepStability {
    stepIndex: number;
    dinucleotide: string;
    complement: string;
    deltaH: number;
    deltaS: number;
    deltaG37: number; // kcal/mol at 1 M Na+ (SantaLucia 1998 Table 1)
}

export interface MeltingCurvePoint {
    tempC: number;
    fractionMelted: number; // 0..1 exact two-state van 't Hoff alpha(T)
    derivative: number;     // d(alpha)/dT (K^-1) UV-260 differential peak
}

export interface SequenceStats {
    length: number;
    gcPercent: string;
    gcRatio: number;
    tm: string;
    tmCelsius: number;
    tm1MCelsius: number;
    tmMethod: 'SantaLucia NN' | 'Wallace';
    saltModel: 'Owczarzy 2004 (Na⁺)' | 'Owczarzy 2008 (Campuran)' | 'Owczarzy 2008 (Mg²⁺)';
    ionRatioR: number;
    strandConcUm: number;
    isSelfComplementary: boolean;
    deltaHKcal: number;
    deltaSEu: number;
    deltaG37Kcal: number;
    hBonds: number;
    molecularWeightKda: number;
    saltNaMm: number;
    mgMm: number;
    fractionDenaturedAtTemp: number;
    pairMeltProbabilities: number[];
    stepStabilities: SequenceStepStability[];
    meltingCurve: MeltingCurvePoint[];
}

export interface BasePairSelectionInfo {
    pairIndex: number;
    strand: 1 | 2 | 0;
    senseBase: string;
    antisenseBase: string;
    hBonds: number;
    zAngstrom: number;
    twistDeg: number;
    meltProbability: number;
}

export interface PdbAtomRecord {
    serial: number;
    name: string;
    resName: string;
    chainId: string;
    resSeq: number;
    x: number;
    y: number;
    z: number;
    element: string;
    isHetatm: boolean;
    bFactor: number;
    charge: number;
}

export interface ParsedPdbStructure {
    id: string;
    title: string;
    atoms: PdbAtomRecord[];
    bonds: Array<[number, number]>; // pairs of indices into atoms[]
    chains: string[];
    sequence: string;
    residueCount: number;
    hetatmCount: number;
    center: [number, number, number];
    radius: number;
    source: 'file' | 'rcsb';
}

export type AnnotationMap = Record<string, { x: number; y: number; visible: boolean }>;

export interface SequencePreset {
    id: string;
    label: string;
    sequence: string;
    description: string;
}
