import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';
import gsap from 'gsap';
import { BLOOD_DATA, BloodType } from '../data/bloodSystem';
import {
  QualityTier,
  ScenePerfStats,
  computeAdaptiveCameraOffsetY,
  resolveQualityConfig,
} from '../utils/qualityTier';
import { ColorPaletteMode, HEMO_PALETTES } from '../utils/palette';
import {
  SPLIT_VIEW_PRESETS,
  SplitPaneSpec,
  SplitViewPreset,
  computeSplitViewports,
} from '../utils/splitView';
import { computeCarreauYasudaCp } from '../utils/rheologyAndCrossmatch';
import {
  HematoPipelineResolution,
  LabDetailMode,
  resolveHematoRenderPipeline,
} from './renderTierConfig';
import {
  HematoLabVisualBundle,
  loadHematoBlenderAboAssets,
  loadHematoBlenderCoreAssets,
  loadHematoBlenderImmunoAssets,
  loadHematoLabVisualBundle,
} from './blenderAssetLoader';

export interface AboPreviewController {
  active: boolean;
  allele: 'A' | 'B';
  canvas: HTMLCanvasElement | null;
  yaw: number;
  pitch: number;
}
import {
  createErythrocyteMaterial,
  createMembraneNormalTexture,
  createVesselWallMaterial,
  ErythrocyteShaderUniforms
} from './shaders';
import {
  buildAntibodyGroup,
  buildCompositeErythrocyteGroup,
  HemoAssetLibrary
} from './proceduralModels';
import { soundEngine } from '../utils/soundEngine';

export type SceneViewMode = 'vessel' | 'wells' | 'inspector';
export type ZoomPreset = '100x' | '400x' | '1000x' | '10000x';

export interface SelectedCellTelemetry {
  id: number;
  bloodType: BloodType;
  antigens: ('A' | 'B' | 'D')[];
  isDonorCell: boolean;
  isAgglutinated: boolean;
  isHemolyzed: boolean;
  velocityUmSec: number;
  boundAntibodies: string[];
}

export interface SimulationMetrics {
  meanVelocityUmSec: number;
  shearRateInverseSec: number;
  agglutinationIndexPct: number;
  hemolysisIndexPct: number;
  activeCrossLinks: number;
  currentMagnification: number;
  reynoldsNumber: number;
  wallShearStressDynCm2: number;
  wallShearStressPa: number;
  bloodViscosityCp: number;
  flowRegime: 'LAMINAR' | 'TRANSITIONAL' | 'TURBULENT';
}

export interface CameraCommand {
  type: 'zoom-in' | 'zoom-out' | 'orbit-left' | 'orbit-right' | 'orbit-up' | 'orbit-down' | 'reset' | 'lock-cell';
  timestamp: number;
}

interface BloodSimulationSceneProps {
  viewMode: SceneViewMode;
  bloodType: BloodType;
  donorBloodType?: BloodType | null;
  activeReagents: {
    antiA: boolean;
    antiB: boolean;
    antiD: boolean;
  };
  flowSpeedMultiplier: number;
  shearStressLevel: number;
  oxygenationLevel: number;
  triggerHemolysis: boolean;
  showParticleTrails: boolean;
  zoomPreset: ZoomPreset;
  testRunTrigger: number;
  cameraCommand: CameraCommand | null;
  isInspectorOpen?: boolean;
  themeMode?: 'learn' | 'lab';
  colorPalette?: ColorPaletteMode;
  splitViewPreset?: SplitViewPreset;
  qualityTier?: QualityTier;
  labDetailMode?: LabDetailMode;
  viewportTopInsetPx?: number;
  viewportBottomInsetPx?: number;
  captureCanvasRef?: React.MutableRefObject<((scale: 1 | 2) => string) | null>;
  aboPreviewRef?: React.MutableRefObject<AboPreviewController | null>;
  onPerfUpdate?: (perf: ScenePerfStats) => void;
  onPipelineUpdate?: (res: HematoPipelineResolution) => void;
  onSelectCell: (telemetry: SelectedCellTelemetry | null) => void;
  onMetricsUpdate: (metrics: SimulationMetrics) => void;
}

// Pre-allocated module-scope scratch objects to guarantee Zero GC inside the 60fps loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _cannonForce = new CANNON.Vec3();
const _cannonDiff = new CANNON.Vec3();

interface RBCInstance {
  id: number;
  group: THREE.Group;
  body: CANNON.Body;
  bloodType: BloodType;
  antigens: ('A' | 'B' | 'D')[];
  isDonorCell: boolean;
  wellIndex: number; // 0 = Anti-A well, 1 = Anti-B well, 2 = Anti-D well
  clusterAnchorIndex: number;
  isAgglutinated: boolean;
  isHemolyzed: boolean;
  material: THREE.MeshPhysicalMaterial;
  uniforms: ErythrocyteShaderUniforms;
}

interface AntibodyInstance {
  id: number;
  type: 'Anti-A' | 'Anti-B' | 'Anti-D';
  group: THREE.Group;
  body: CANNON.Body;
  wellIndex: number;
}

export const BloodSimulationScene: React.FC<BloodSimulationSceneProps> = ({
  viewMode,
  bloodType,
  donorBloodType,
  activeReagents,
  flowSpeedMultiplier,
  shearStressLevel,
  oxygenationLevel,
  triggerHemolysis,
  showParticleTrails,
  zoomPreset,
  testRunTrigger,
  cameraCommand,
  isInspectorOpen = false,
  themeMode = 'lab',
  colorPalette = 'default',
  splitViewPreset = 'off',
  qualityTier = 'auto',
  labDetailMode = 'auto',
  viewportTopInsetPx = 0,
  viewportBottomInsetPx = 0,
  captureCanvasRef,
  aboPreviewRef,
  onPerfUpdate,
  onPipelineUpdate,
  onSelectCell,
  onMetricsUpdate
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  // Compute responsive distance multiplier so narrow mobile portrait screens fit all 3 wells & vessel width
  const getAspectDistMultiplier = () => {
    if (typeof window === 'undefined') return 1.0;
    const aspect = Math.max(0.35, window.innerWidth / Math.max(1, window.innerHeight));
    return aspect < 1.15 ? THREE.MathUtils.clamp(1.08 / Math.pow(aspect, 0.52), 1.0, 1.75) : 1.0;
  };

  // Store latest props in mutable ref so the 60fps loop reads them without re-mounting WebGL
  const stateRef = useRef({
    viewMode,
    bloodType,
    donorBloodType,
    activeReagents,
    flowSpeedMultiplier,
    shearStressLevel,
    oxygenationLevel,
    triggerHemolysis,
    showParticleTrails,
    zoomPreset,
    isInspectorOpen,
    themeMode,
    colorPalette,
    splitViewPreset,
    qualityTier,
    labDetailMode,
    viewportTopInsetPx,
    viewportBottomInsetPx,
    selectedCellId: null as number | null,
    cameraTargetGoal: new THREE.Vector3(0, 0, 0),
    cameraDistanceGoal: 11.5 * getAspectDistMultiplier(),
    cameraTransitionActive: false,
    shakeIntensity: 0,
    wellDropTime: -10
  });

  const updateViewFramingRef = useRef<((inspectorOpen: boolean) => void) | null>(null);
  const applyQualityTierRef = useRef<((tier: QualityTier) => void) | null>(null);
  const applyPipelineRef = useRef<(() => void) | null>(null);
  const applyPaletteRef = useRef<((mode: ColorPaletteMode) => void) | null>(null);
  const rebuildSplitViewRef = useRef<((preset: SplitViewPreset) => void) | null>(null);
  const onPerfUpdateRef = useRef(onPerfUpdate);
  const onPipelineUpdateRef = useRef(onPipelineUpdate);
  onPerfUpdateRef.current = onPerfUpdate;
  onPipelineUpdateRef.current = onPipelineUpdate;

  useEffect(() => {
    stateRef.current.viewMode = viewMode;
    stateRef.current.bloodType = bloodType;
    stateRef.current.donorBloodType = donorBloodType;
    stateRef.current.activeReagents = activeReagents;
    stateRef.current.flowSpeedMultiplier = flowSpeedMultiplier;
    stateRef.current.shearStressLevel = shearStressLevel;
    stateRef.current.oxygenationLevel = oxygenationLevel;
    stateRef.current.triggerHemolysis = triggerHemolysis;
    stateRef.current.showParticleTrails = showParticleTrails;
    stateRef.current.isInspectorOpen = isInspectorOpen;
    stateRef.current.themeMode = themeMode;
    stateRef.current.colorPalette = colorPalette;
    stateRef.current.splitViewPreset = splitViewPreset;
    stateRef.current.qualityTier = qualityTier;
    stateRef.current.labDetailMode = labDetailMode;
    stateRef.current.viewportTopInsetPx = viewportTopInsetPx;
    stateRef.current.viewportBottomInsetPx = viewportBottomInsetPx;
    if (updateViewFramingRef.current) {
      updateViewFramingRef.current(isInspectorOpen);
    }
    if (applyQualityTierRef.current) {
      applyQualityTierRef.current(qualityTier);
    }
    if (applyPipelineRef.current) {
      applyPipelineRef.current();
    }
    if (applyPaletteRef.current) {
      applyPaletteRef.current(colorPalette);
    }
    if (rebuildSplitViewRef.current) {
      rebuildSplitViewRef.current(splitViewPreset);
    }
  }, [
    viewMode,
    bloodType,
    donorBloodType,
    activeReagents,
    flowSpeedMultiplier,
    shearStressLevel,
    oxygenationLevel,
    triggerHemolysis,
    showParticleTrails,
    isInspectorOpen,
    themeMode,
    colorPalette,
    splitViewPreset,
    qualityTier,
    labDetailMode,
    viewportTopInsetPx,
    viewportBottomInsetPx
  ]);

  // Handle Zoom Preset transitions with adaptive device aspect ratio scaling
  useEffect(() => {
    stateRef.current.zoomPreset = zoomPreset;
    const aspectMult = getAspectDistMultiplier();
    const distMap: Record<ZoomPreset, number> = {
      '100x': (stateRef.current.viewMode === 'wells' ? 15.2 : 13.2) * aspectMult,
      '400x': 8.2 * Math.min(1.35, aspectMult),
      '1000x': 4.4 * Math.min(1.25, aspectMult),
      '10000x': 2.15 * Math.min(1.18, aspectMult)
    };
    stateRef.current.cameraDistanceGoal = distMap[zoomPreset];
    stateRef.current.cameraTransitionActive = true;
  }, [zoomPreset, viewMode]);

  // Handle Test Run droplet animation & camera shake feedback
  useEffect(() => {
    if (testRunTrigger > 0) {
      stateRef.current.wellDropTime = performance.now() / 1000;
      stateRef.current.shakeIntensity = 0.16;
    }
  }, [testRunTrigger]);

  // Handle rebuild of RBC antigen markers when bloodType or donorBloodType changes
  const rebuildCellsRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (rebuildCellsRef.current) {
      rebuildCellsRef.current();
    }
  }, [bloodType, donorBloodType, viewMode]);

  // Handle external Gesture Gimbal camera commands
  const execCameraCommandRef = useRef<((cmd: CameraCommand) => void) | null>(null);
  useEffect(() => {
    if (cameraCommand && execCameraCommandRef.current) {
      execCameraCommandRef.current(cameraCommand);
    }
  }, [cameraCommand]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Software-WebGL Guard per Three.js Skill Directive
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    const isMobileOrCoarse =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches));
    const isLowPowerGpu = (() => {
      if (isSoftwareGl || isMobileOrCoarse) return true;
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /Intel|Mesa|UHD|HD Graphics|Iris|Vega\s*[368]|Mali|Adreno|PowerVR/i.test(gpu);
      } catch {
        return false;
      }
    })();

    let currentDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    let maxAllowedDpr = 1.75;
    let minAllowedDpr = 0.85;
    let adaptiveDprEnabled = true;
    let trailsAllowed = true;
    let emaFrameMs = 16.67;
    let slowFrameStreak = 0;
    let fastFrameStreak = 0;
    let lastDprAdjustMs = 0;
    let fpsWindowFrames = 0;
    let fpsWindowMs = 0;
    let currentFps = 0;

    // 2. Renderer & Studio Color Pipeline
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(renderer.domElement);

    // 3. Scene, Environment Reflection & Atmosphere (smooth darkfield <-> pearl-sky clinical theme)
    const scene = new THREE.Scene();
    const bgLab = new THREE.Color('#090306');
    const bgStudy = new THREE.Color('#dfeff7');
    const hemiSkyLab = new THREE.Color('#fda4af');
    const hemiSkyStudy = new THREE.Color('#ffffff');
    const hemiGroundLab = new THREE.Color('#1e1b4b');
    const hemiGroundStudy = new THREE.Color('#e2c9d4');
    const rimLab = new THREE.Color('#38bdf8');
    const rimStudy = new THREE.Color('#0ea5e9');
    const slideLab = new THREE.Color('#0f172a');
    const slideStudy = new THREE.Color('#cbd5e1');
    const wellFloorLab = new THREE.Color('#16070a');
    const wellFloorStudy = new THREE.Color('#e6eef4');
    const wellFloorMats: THREE.MeshStandardMaterial[] = [];
    const sceneBgColor = new THREE.Color(stateRef.current.themeMode === 'learn' ? '#dfeff7' : '#090306');
    const sceneFog = new THREE.FogExp2(sceneBgColor.getHex(), stateRef.current.themeMode === 'learn' ? 0.011 : 0.028);
    scene.background = sceneBgColor;
    scene.fog = sceneFog;
    let themeBlend = stateRef.current.themeMode === 'learn' ? 1 : 0;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const proceduralEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = proceduralEnvTexture;
    pmremGenerator.dispose();
    let activeVisualBundle: HematoLabVisualBundle | null = null;

    // 4. Camera & Damped OrbitControls
    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      120
    );
    camera.position.set(0, 4.2, 12.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.5;
    controls.maxDistance = 24.0;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.minPolarAngle = Math.PI * 0.08;

    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitionActive = false;
    });

    // 5. Balanced 3-Point Studio & Endovascular Lighting Rig
    const keyLight = new THREE.DirectionalLight('#fff1e6', 2.4);
    keyLight.position.set(8, 14, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    const d = 12;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight('#fda4af', '#1e1b4b', 0.95);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.35);
    rimLight.position.set(-10, -6, -12);
    scene.add(rimLight);

    // 6. Procedural Assets & Custom Shaders
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const membraneNormalMap = createMembraneNormalTexture(maxAnisotropy);
    const assetLib = new HemoAssetLibrary();

    // Group containers for the 3 view modes
    const vesselEnvGroup = new THREE.Group();
    const wellsEnvGroup = new THREE.Group();
    const cellsGroup = new THREE.Group();
    const antibodiesGroup = new THREE.Group();
    scene.add(vesselEnvGroup, wellsEnvGroup, cellsGroup, antibodiesGroup);

    // --- A. Intravascular Endothelial Vessel Tunnel ---
    const vesselGeo = new THREE.CylinderGeometry(4.6, 4.6, 28, 36, 24, true);
    vesselGeo.rotateZ(Math.PI / 2);
    const { material: vesselWallMat, uniforms: vesselUniforms } = createVesselWallMaterial();
    const vesselMesh = new THREE.Mesh(vesselGeo, vesselWallMat);
    vesselEnvGroup.add(vesselMesh);

    // Ambient Plasma Colloid / Platelet Micro-Particles
    const plasmaCount = 160;
    const plasmaPositions = new Float32Array(plasmaCount * 3);
    for (let i = 0; i < plasmaCount; i++) {
      const r = Math.random() * 4.1;
      const theta = Math.random() * Math.PI * 2;
      plasmaPositions[i * 3] = (Math.random() - 0.5) * 24;
      plasmaPositions[i * 3 + 1] = Math.cos(theta) * r;
      plasmaPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const plasmaGeo = new THREE.BufferGeometry();
    plasmaGeo.setAttribute('position', new THREE.BufferAttribute(plasmaPositions, 3));
    const plasmaMat = new THREE.PointsMaterial({
      color: '#fda4af',
      size: 0.08,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    const plasmaPoints = new THREE.Points(plasmaGeo, plasmaMat);
    vesselEnvGroup.add(plasmaPoints);

    // --- B. 3D Laboratory Slide & 3 Forward-Typing Wells ---
    const wellCentersX = [-5.6, 0, 5.6];
    const wellColors = [...HEMO_PALETTES[stateRef.current.colorPalette].wellColors];
    const dropletMeshes: THREE.Mesh[] = [];
    const wellRimMats: THREE.MeshStandardMaterial[] = [];
    const wellRimMeshes: THREE.Mesh[] = [];
    const wellDropMats: THREE.MeshStandardMaterial[] = [];
    const procWellRimGeo = new THREE.TorusGeometry(2.25, 0.09, 14, 48);
    procWellRimGeo.rotateX(Math.PI / 2);

    // Slide Glass Base
    const slideBaseGeo = new THREE.BoxGeometry(17.6, 0.36, 6.6);
    const slideBaseMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.15,
      metalness: 0.1,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.85 : 1.0,
      clearcoat: 1.0
    });
    const slideBaseMesh = new THREE.Mesh(slideBaseGeo, slideBaseMat);
    slideBaseMesh.position.set(0, -1.05, 0);
    slideBaseMesh.receiveShadow = true;
    wellsEnvGroup.add(slideBaseMesh);

    // 3 Recessed Concavity Wells + Reagent Pipette Droppers
    wellCentersX.forEach((wx, idx) => {
      // Anodized Rim Ring (swapped to beveled slide_well_dish_hd.glb in BLENDER HD)
      const rimMat = new THREE.MeshStandardMaterial({
        color: wellColors[idx],
        emissive: wellColors[idx],
        emissiveIntensity: 0.28,
        roughness: 0.25,
        metalness: 0.75
      });
      const rimMesh = new THREE.Mesh(procWellRimGeo, rimMat);
      rimMesh.position.set(wx, -0.82, 0);
      wellsEnvGroup.add(rimMesh);
      wellRimMeshes.push(rimMesh);
      wellRimMats.push(rimMat);

      // Well Floor Disc
      const floorGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.05, 40);
      const floorMat = new THREE.MeshStandardMaterial({
        color: '#16070a',
        roughness: 0.4,
        metalness: 0.15,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(wx, -0.86, 0);
      floorMesh.receiveShadow = true;
      wellsEnvGroup.add(floorMesh);
      if (stateRef.current.themeMode === 'learn') {
        floorMat.color.copy(wellFloorStudy);
        slideBaseMat.color.copy(slideStudy);
      }
      wellFloorMats.push(floorMat);

      // Falling Reagent Droplet
      const dropGeo = new THREE.SphereGeometry(0.24, 16, 14);
      dropGeo.scale(0.85, 1.35, 0.85);
      const dropMat = new THREE.MeshStandardMaterial({
        color: wellColors[idx],
        emissive: wellColors[idx],
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.2
      });
      const dropMesh = new THREE.Mesh(dropGeo, dropMat);
      dropMesh.position.set(wx, 3.5, 0);
      dropMesh.visible = false;
      wellsEnvGroup.add(dropMesh);
      dropletMeshes.push(dropMesh);
      wellDropMats.push(dropMat);
    });

    // --- C. Dynamic Cross-Link Fibrin/Antibody Bridge Lines ---
    const maxLines = 180;
    const linePositions = new Float32Array(maxLines * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: HEMO_PALETTES[stateRef.current.colorPalette].crossLinkColor,
      transparent: true,
      opacity: 0.65
    });
    const crossLinkLines = new THREE.LineSegments(lineGeo, lineMat);
    crossLinkLines.frustumCulled = false;
    scene.add(crossLinkLines);

    // Real-time Okabe-Ito / Default palette updater (zero geometry rebuild)
    const applyPalette = (mode: ColorPaletteMode) => {
      const p = HEMO_PALETTES[mode];
      assetLib.applyPalette(mode);
      lineMat.color.set(p.crossLinkColor);
      wellRimMats.forEach((m, i) => {
        m.color.set(p.wellColors[i]);
        m.emissive.set(p.wellColors[i]);
      });
      wellDropMats.forEach((m, i) => {
        m.color.set(p.wellColors[i]);
        m.emissive.set(p.wellColors[i]);
      });
      if (splitLeft) splitLeft.crossLinkMat.color.set(p.crossLinkColor);
      if (splitRight) splitRight.crossLinkMat.color.set(p.crossLinkColor);
    };

    // --- F. Dual Sample Split View Mini Scenes (single WebGLRenderer, scissor/viewport) ---
    interface SplitCell {
      group: THREE.Group;
      material: THREE.MeshPhysicalMaterial;
      uniforms: ErythrocyteShaderUniforms;
      isReacting: boolean;
      isHemolyzed: boolean;
      baseAngle: number;
      baseRadius: number;
      phase: number;
      speed: number;
      x: number;
      y: number;
      z: number;
    }

    interface MiniSplitScene {
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      key: THREE.DirectionalLight;
      hemi: THREE.HemisphereLight;
      rim: THREE.DirectionalLight;
      cells: SplitCell[];
      antibodies: THREE.Group[];
      crossLinkGeo: THREE.BufferGeometry;
      crossLinkMat: THREE.LineBasicMaterial;
      crossLinkPos: Float32Array;
      vesselMesh: THREE.Mesh;
    }

    let splitLeft: MiniSplitScene | null = null;
    let splitRight: MiniSplitScene | null = null;
    let activeSplitPreset: SplitViewPreset = 'off';

    const disposeMiniSplit = (mini: MiniSplitScene | null) => {
      if (!mini) return;
      mini.cells.forEach((c) => c.material.dispose());
      mini.crossLinkGeo.dispose();
      mini.crossLinkMat.dispose();
    };

    const createMiniSplitScene = (spec: SplitPaneSpec): MiniSplitScene => {
      const mScene = new THREE.Scene();
      mScene.background = sceneBgColor;
      mScene.fog = sceneFog;
      mScene.environment = scene.environment;

      const key = new THREE.DirectionalLight('#fff1e6', keyLight.intensity);
      key.position.set(6, 11, 8);
      mScene.add(key);

      const hemi = new THREE.HemisphereLight(hemiFill.color.getHex(), hemiFill.groundColor.getHex(), hemiFill.intensity);
      mScene.add(hemi);

      const rim = new THREE.DirectionalLight(rimLight.color.getHex(), rimLight.intensity);
      rim.position.set(-8, -5, -10);
      mScene.add(rim);

      const vMesh = new THREE.Mesh(vesselGeo, vesselWallMat);
      mScene.add(vMesh);

      const recipSpec = BLOOD_DATA[spec.bloodType];
      const cells: SplitCell[] = [];
      const antibodies: THREE.Group[] = [];
      const count = 16;

      for (let i = 0; i < count; i++) {
        const isDonor = Boolean(spec.donorBloodType && i % 2 === 0);
        const cellBT = isDonor && spec.donorBloodType ? spec.donorBloodType : spec.bloodType;
        const cSpec = BLOOD_DATA[cellBT];
        const reacts = Boolean(
          spec.donorBloodType &&
          isDonor &&
          ((recipSpec.antibodies.includes('Anti-A') && cSpec.antigens.includes('A')) ||
           (recipSpec.antibodies.includes('Anti-B') && cSpec.antigens.includes('B')) ||
           (recipSpec.rh === '-' && cSpec.antigens.includes('D')))
        );

        const { material: cMat, uniforms: cUniforms } = createErythrocyteMaterial(
          activeVisualBundle ? activeVisualBundle.maps.rbcNormal : membraneNormalMap,
          isSoftwareGl,
          Boolean(assetLib.rbcHullGeo.attributes.color),
          activeVisualBundle ? activeVisualBundle.maps.rbcRoughness : null
        );
        if (isDonor) {
          cMat.color.set('#ef4444');
        }
        const grp = buildCompositeErythrocyteGroup(assetLib, cMat, cSpec.antigens, 1.0);
        grp.scale.setScalar(spec.donorBloodType ? 0.78 : 0.92);

        const angle = (i / count) * Math.PI * 2;
        const rad = reacts ? 0.4 + (i % 3) * 0.55 : 0.65 + (i % 4) * 0.52;
        const x = reacts ? ((i % 5) - 2) * 0.75 : ((i / count) - 0.5) * 14.0;
        const y = Math.cos(angle) * rad * 0.85;
        const z = Math.sin(angle) * rad * 0.75;
        grp.position.set(x, y, z);
        mScene.add(grp);

        cells.push({
          group: grp,
          material: cMat,
          uniforms: cUniforms,
          isReacting: reacts,
          isHemolyzed: reacts && spec.triggerHemolysis,
          baseAngle: angle,
          baseRadius: rad,
          phase: i * 0.75,
          speed: reacts ? 0.45 : 1.55 + (i % 3) * 0.35,
          x,
          y,
          z,
        });
      }

      if (spec.triggerHemolysis) {
        const abTypes: ('Anti-A' | 'Anti-B' | 'Anti-D')[] = ['Anti-A', 'Anti-B', 'Anti-D'];
        for (let a = 0; a < 9; a++) {
          const abType = abTypes[a % 3];
          const abGrp = buildAntibodyGroup(assetLib, abType, abType !== 'Anti-D');
          abGrp.scale.setScalar(0.88);
          mScene.add(abGrp);
          antibodies.push(abGrp);
        }
      }

      const maxLinks = 32;
      const crossLinkPos = new Float32Array(maxLinks * 6);
      const crossLinkGeo = new THREE.BufferGeometry();
      crossLinkGeo.setAttribute('position', new THREE.BufferAttribute(crossLinkPos, 3));
      const crossLinkMat = new THREE.LineBasicMaterial({
        color: HEMO_PALETTES[stateRef.current.colorPalette].crossLinkColor,
        transparent: true,
        opacity: 0.78,
      });
      const clLines = new THREE.LineSegments(crossLinkGeo, crossLinkMat);
      clLines.frustumCulled = false;
      mScene.add(clLines);

      const mCam = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
      mCam.position.set(0, 1.5, 10.6);
      mCam.lookAt(0, 0, 0);

      return { scene: mScene, camera: mCam, key, hemi, rim, cells, antibodies, crossLinkGeo, crossLinkMat, crossLinkPos, vesselMesh: vMesh };
    };

    const rebuildSplitScenes = (preset: SplitViewPreset) => {
      if (preset === activeSplitPreset) return;
      activeSplitPreset = preset;
      disposeMiniSplit(splitLeft);
      disposeMiniSplit(splitRight);
      splitLeft = null;
      splitRight = null;
      if (preset !== 'off') {
        const cfg = SPLIT_VIEW_PRESETS[preset];
        splitLeft = createMiniSplitScene(cfg.left);
        splitRight = createMiniSplitScene(cfg.right);
      }
    };

    const updateMiniSplit = (mini: MiniSplitScene, elapsedSec: number, dtSec: number, speedMult: number) => {
      mini.key.intensity = keyLight.intensity;
      mini.hemi.color.copy(hemiFill.color);
      mini.hemi.groundColor.copy(hemiFill.groundColor);
      mini.hemi.intensity = hemiFill.intensity;
      mini.rim.color.copy(rimLight.color);
      mini.rim.intensity = rimLight.intensity;

      let vIdx = 0;
      for (let i = 0; i < mini.cells.length; i++) {
        const c = mini.cells[i];
        if (c.isReacting) {
          c.x = Math.sin(elapsedSec * 0.9 + c.phase) * 1.45 + Math.cos(c.baseAngle) * c.baseRadius * 0.95;
          c.y = Math.cos(elapsedSec * 1.15 + c.phase) * 0.55 + Math.sin(c.baseAngle) * c.baseRadius * 0.72;
          c.z = Math.sin(elapsedSec * 0.75 + c.phase * 1.3) * 0.95;
        } else {
          c.x += dtSec * c.speed * speedMult;
          if (c.x > 7.6) c.x = -7.6;
          c.y = Math.cos(c.baseAngle + elapsedSec * 0.25) * c.baseRadius * 0.85;
          c.z = Math.sin(c.baseAngle + elapsedSec * 0.25) * c.baseRadius * 0.75;
        }
        c.group.position.set(c.x, c.y, c.z);
        c.group.rotation.y += dtSec * (c.isReacting ? 0.28 : 0.65) * speedMult;
        c.group.rotation.x = Math.sin(elapsedSec * 0.6 + c.phase) * 0.4;

        c.uniforms.uTime.value = elapsedSec;
        c.uniforms.uAgglutination.value = c.isReacting ? 1.0 : 0.0;
        c.uniforms.uHemolysis.value = c.isHemolyzed ? 0.85 : 0.0;
        c.uniforms.uOxygenation.value = stateRef.current.oxygenationLevel;
        if (c.isHemolyzed) {
          c.group.children.forEach((ch) => {
            if (ch.name === 'mac-pore') ch.visible = true;
          });
        }

        if (c.isReacting) {
          for (let j = i + 1; j < mini.cells.length && vIdx < mini.crossLinkPos.length; j++) {
            const o = mini.cells[j];
            if (!o.isReacting) continue;
            const d = Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z);
            if (d < 3.2) {
              mini.crossLinkPos[vIdx++] = c.x;
              mini.crossLinkPos[vIdx++] = c.y;
              mini.crossLinkPos[vIdx++] = c.z;
              mini.crossLinkPos[vIdx++] = o.x;
              mini.crossLinkPos[vIdx++] = o.y;
              mini.crossLinkPos[vIdx++] = o.z;
            }
          }
        }
      }
      for (let k = vIdx; k < mini.crossLinkPos.length; k++) mini.crossLinkPos[k] = 0;
      (mini.crossLinkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      for (let a = 0; a < mini.antibodies.length; a++) {
        const ab = mini.antibodies[a];
        const ang = elapsedSec * 0.9 + (a / mini.antibodies.length) * Math.PI * 2;
        ab.position.set(Math.cos(ang) * 2.1, Math.sin(ang * 1.4) * 1.05, Math.sin(ang) * 1.45);
        ab.rotation.x += dtSec * 1.3;
        ab.rotation.y += dtSec * 1.5;
      }
    };

    applyPaletteRef.current = applyPalette;
    rebuildSplitViewRef.current = rebuildSplitScenes;
    assetLib.applyPalette(stateRef.current.colorPalette);
    if (stateRef.current.splitViewPreset !== 'off') {
      rebuildSplitScenes(stateRef.current.splitViewPreset);
    }

    // --- D. Erythrocyte Hemodynamic Particle Trails (Laminar vs Turbulent Streamlines) ---
    const maxTrailCells = 36;
    const trailSteps = 22; // 21 segments per RBC
    const segmentsPerCell = trailSteps - 1;
    const totalTrailSegments = maxTrailCells * segmentsPerCell;
    const trailHistory = new Float32Array(maxTrailCells * trailSteps * 3);
    const trailPositions = new Float32Array(totalTrailSegments * 6);
    const trailColors = new Float32Array(totalTrailSegments * 6);

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const trailLines = new THREE.LineSegments(trailGeo, trailMat);
    trailLines.frustumCulled = false;
    scene.add(trailLines);

    const resetCellTrail = (cellIdx: number, x: number, y: number, z: number) => {
      const baseOffset = cellIdx * trailSteps * 3;
      for (let s = 0; s < trailSteps; s++) {
        trailHistory[baseOffset + s * 3] = x;
        trailHistory[baseOffset + s * 3 + 1] = y;
        trailHistory[baseOffset + s * 3 + 2] = z;
      }
    };

    // --- E. 3D Pulsing Halo & Optical Target Reticle Group for Locked-On Cell ---
    const lockOnHaloGroup = new THREE.Group();
    lockOnHaloGroup.visible = false;
    scene.add(lockOnHaloGroup);

    const haloUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color('#38bdf8') }
    };

    const haloPlaneGeo = new THREE.PlaneGeometry(3.1, 3.1);
    const haloShaderMat = new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
          vec2 centered = (vUv - 0.5) * 2.0;
          float r = length(centered);
          if (r > 1.0) discard;

          // Dual concentric breathing wave rings + soft inner aura
          float outerRing = smoothstep(0.72, 0.84, r) * (1.0 - smoothstep(0.84, 0.96, r));
          float pulseWave = fract(r * 2.2 - uTime * 0.85);
          float ripple = smoothstep(0.0, 0.25, pulseWave) * (1.0 - smoothstep(0.25, 0.65, pulseWave)) * (1.0 - r);
          float innerGlow = (1.0 - smoothstep(0.15, 0.88, r)) * 0.28;

          float alpha = (outerRing * 0.85 + ripple * 0.45 + innerGlow) * uOpacity;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.9));
        }
      `
    });
    const haloDiscMesh = new THREE.Mesh(haloPlaneGeo, haloShaderMat);
    lockOnHaloGroup.add(haloDiscMesh);

    // Segmented counter-rotating optical reticle arcs around the halo
    const outerReticleGeo = new THREE.TorusGeometry(1.18, 0.018, 8, 48, Math.PI * 1.35);
    const outerReticleMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const outerReticleMesh = new THREE.Mesh(outerReticleGeo, outerReticleMat);
    lockOnHaloGroup.add(outerReticleMesh);

    const innerReticleGeo = new THREE.TorusGeometry(0.96, 0.014, 8, 40, Math.PI * 1.15);
    const innerReticleMat = new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.75,
      depthWrite: false
    });
    const innerReticleMesh = new THREE.Mesh(innerReticleGeo, innerReticleMat);
    lockOnHaloGroup.add(innerReticleMesh);

    // GSAP Animation Proxies for Smooth Lock-On Camera Glide & Pulsing Halo
    const haloGsapProxy = {
      baseScale: 1.0,
      pulseBoost: 0.0,
      opacity: 0.0
    };
    const cameraGsapProxy = {
      dist: 11.5,
      fov: 48,
      targetLerpSpeed: 8.0
    };

    const triggerCellLockOn = (targetCell: RBCInstance, zoomDist = 2.65) => {
      stateRef.current.selectedCellId = targetCell.id;
      stateRef.current.cameraDistanceGoal = zoomDist;
      stateRef.current.cameraTransitionActive = true;

      // Kill existing GSAP tweens on proxies
      gsap.killTweensOf(haloGsapProxy);
      gsap.killTweensOf(cameraGsapProxy);

      // 1. GSAP Smooth Camera Distance, Target Tracking & Subtle Optical FOV Transition
      const currentDist = camera.position.distanceTo(controls.target);
      cameraGsapProxy.dist = currentDist;
      cameraGsapProxy.fov = camera.fov;
      cameraGsapProxy.targetLerpSpeed = 4.0;

      gsap.to(cameraGsapProxy, {
        dist: zoomDist,
        targetLerpSpeed: 14.0,
        duration: 0.95,
        ease: 'power3.inOut',
        onUpdate: () => {
          stateRef.current.cameraDistanceGoal = cameraGsapProxy.dist;
          stateRef.current.cameraTransitionActive = true;
        }
      });

      gsap.to(camera, {
        fov: 42,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => camera.updateProjectionMatrix(),
        onComplete: () => {
          gsap.to(camera, {
            fov: 46,
            duration: 0.55,
            ease: 'sine.inOut',
            onUpdate: () => camera.updateProjectionMatrix()
          });
        }
      });

      // 2. GSAP Halo Ring Entrance + Subtle Continuous Breathing Pulse
      lockOnHaloGroup.visible = true;
      haloGsapProxy.baseScale = 2.15;
      haloGsapProxy.pulseBoost = 0.0;
      haloGsapProxy.opacity = 0.0;

      gsap.to(haloGsapProxy, {
        baseScale: 1.0,
        opacity: 0.92,
        duration: 0.65,
        ease: 'back.out(1.6)',
        onUpdate: () => {
          haloUniforms.uOpacity.value = haloGsapProxy.opacity;
          outerReticleMat.opacity = haloGsapProxy.opacity * 0.85;
          innerReticleMat.opacity = haloGsapProxy.opacity * 0.72;
        },
        onComplete: () => {
          gsap.to(haloGsapProxy, {
            pulseBoost: 0.12,
            opacity: 0.62,
            duration: 1.25,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            onUpdate: () => {
              haloUniforms.uOpacity.value = haloGsapProxy.opacity;
            }
          });
        }
      });
    };

    const releaseCellLockOn = () => {
      stateRef.current.selectedCellId = null;
      onSelectCell(null);
      gsap.killTweensOf(haloGsapProxy);
      gsap.killTweensOf(cameraGsapProxy);

      gsap.to(haloGsapProxy, {
        baseScale: 1.65,
        opacity: 0.0,
        duration: 0.35,
        ease: 'power2.in',
        onUpdate: () => {
          haloUniforms.uOpacity.value = haloGsapProxy.opacity;
          outerReticleMat.opacity = haloGsapProxy.opacity;
          innerReticleMat.opacity = haloGsapProxy.opacity;
        },
        onComplete: () => {
          lockOnHaloGroup.visible = false;
        }
      });

      gsap.to(camera, {
        fov: 48,
        duration: 0.55,
        ease: 'power2.out',
        onUpdate: () => camera.updateProjectionMatrix()
      });
    };

    // 7. Cannon.js Physics World Initialization
    const world = new CANNON.World();
    world.gravity.set(0, 0, 0); // Buoyant neutral suspension in plasma
    world.broadphase = new CANNON.SAPBroadphase(world);

    const rbcPhysMat = new CANNON.Material('rbcMaterial');
    const rbcContactMat = new CANNON.ContactMaterial(rbcPhysMat, rbcPhysMat, {
      friction: 0.15,
      restitution: 0.45
    });
    world.addContactMaterial(rbcContactMat);

    const rbcInstances: RBCInstance[] = [];
    const antibodyInstances: AntibodyInstance[] = [];
    const clickables: THREE.Object3D[] = [];

    // Cluster attractor centers inside each well or vessel segment
    const wellClusterOffsets = [
      new THREE.Vector3(-0.65, 0, -0.55),
      new THREE.Vector3(0.68, 0, 0.52),
      new THREE.Vector3(0.0, 0, 0.0)
    ];

    // Function to populate/rebuild RBCs & Antibodies when blood type or mode changes
    const populateSimulationEntities = () => {
      // Clear previous meshes & bodies
      rbcInstances.forEach((inst) => {
        cellsGroup.remove(inst.group);
        world.removeBody(inst.body);
        inst.material.dispose();
      });
      rbcInstances.length = 0;

      antibodyInstances.forEach((ab) => {
        antibodiesGroup.remove(ab.group);
        world.removeBody(ab.body);
      });
      antibodyInstances.length = 0;
      clickables.length = 0;

      const currentMode = stateRef.current.viewMode;
      const primaryBT = stateRef.current.bloodType;
      const donorBT = stateRef.current.donorBloodType;

      const cellCount = currentMode === 'inspector' ? 1 : 36;
      const shape = new CANNON.Sphere(0.72);

      for (let i = 0; i < cellCount; i++) {
        const isDonor = Boolean(donorBT && currentMode === 'vessel' && i % 3 === 0);
        const cellBT = isDonor && donorBT ? donorBT : primaryBT;
        const spec = BLOOD_DATA[cellBT];

        const { material: cellMat, uniforms: cellUniforms } = createErythrocyteMaterial(
          activeVisualBundle ? activeVisualBundle.maps.rbcNormal : membraneNormalMap,
          isSoftwareGl,
          Boolean(assetLib.rbcHullGeo.attributes.color),
          activeVisualBundle ? activeVisualBundle.maps.rbcRoughness : null
        );
        // Tint donor cells slightly warmer/brighter so user can distinguish donor vs recipient cells
        if (isDonor) {
          cellMat.color.set('#ef4444');
        }

        const detailScale = currentMode === 'inspector' ? 1.5 : 1.0;
        const rbcGroup = buildCompositeErythrocyteGroup(
          assetLib,
          cellMat,
          spec.antigens,
          detailScale
        );

        const scaleFactor = currentMode === 'inspector' ? 1.45 : currentMode === 'wells' ? 0.52 : 0.78;
        rbcGroup.scale.setScalar(scaleFactor);

        const wellIndex = i % 3; // 0 = Anti-A, 1 = Anti-B, 2 = Anti-D
        const body = new CANNON.Body({
          mass: currentMode === 'inspector' ? 0 : 1.0,
          material: rbcPhysMat,
          linearDamping: currentMode === 'wells' ? 0.65 : 0.35,
          angularDamping: 0.45
        });
        body.addShape(shape);

        if (currentMode === 'inspector') {
          body.position.set(0, 0, 0);
          rbcGroup.position.set(0, 0, 0);
        } else if (currentMode === 'wells') {
          const wx = wellCentersX[wellIndex];
          const angle = ((i / 3) / 12) * Math.PI * 2 + Math.random() * 0.3;
          const r = 0.35 + Math.random() * 1.25;
          body.position.set(wx + Math.cos(angle) * r, -0.42 + (Math.random() - 0.5) * 0.12, Math.sin(angle) * r);
          body.quaternion.setFromEuler(
            (Math.random() - 0.5) * 0.4,
            Math.random() * Math.PI * 2,
            (Math.random() - 0.5) * 0.4
          );
        } else {
          // Vessel mode
          const x = (Math.random() - 0.5) * 16;
          const r = Math.random() * 2.9;
          const theta = Math.random() * Math.PI * 2;
          body.position.set(x, Math.cos(theta) * r, Math.sin(theta) * r);
          body.quaternion.setFromEuler(
            Math.random() * Math.PI,
            Math.random() * Math.PI,
            Math.random() * Math.PI
          );
        }

        world.addBody(body);
        cellsGroup.add(rbcGroup);

        resetCellTrail(i, body.position.x, body.position.y, body.position.z);

        const hullMesh = rbcGroup.getObjectByName('rbc-hull') || rbcGroup.children[0];
        hullMesh.userData.cellId = i + 1;
        clickables.push(hullMesh);

        rbcInstances.push({
          id: i + 1,
          group: rbcGroup,
          body,
          bloodType: cellBT,
          antigens: spec.antigens,
          isDonorCell: isDonor,
          wellIndex,
          clusterAnchorIndex: i % wellClusterOffsets.length,
          isAgglutinated: false,
          isHemolyzed: false,
          material: cellMat,
          uniforms: cellUniforms
        });
      }

      // Create floating 3D Antibodies (Pentameric IgM Anti-A / Anti-B and Monomeric IgG Anti-D)
      const abTypes: ('Anti-A' | 'Anti-B' | 'Anti-D')[] = ['Anti-A', 'Anti-B', 'Anti-D'];
      const abCount = currentMode === 'inspector' ? 6 : 24;
      const abShape = new CANNON.Sphere(0.28);

      for (let j = 0; j < abCount; j++) {
        const wellIndex = j % 3;
        const abType = abTypes[wellIndex];
        const isPentamer = abType !== 'Anti-D';
        const abGroup = buildAntibodyGroup(assetLib, abType, isPentamer);

        const abScale = currentMode === 'inspector' ? 1.15 : currentMode === 'wells' ? 0.58 : 0.82;
        abGroup.scale.setScalar(abScale);

        const abBody = new CANNON.Body({
          mass: 0.25,
          linearDamping: 0.55,
          angularDamping: 0.4
        });
        abBody.addShape(abShape);

        if (currentMode === 'inspector') {
          const angle = (j / abCount) * Math.PI * 2;
          abBody.position.set(Math.cos(angle) * 1.85, (j % 2 === 0 ? 1 : -1) * 0.45, Math.sin(angle) * 1.85);
        } else if (currentMode === 'wells') {
          const wx = wellCentersX[wellIndex];
          const angle = (j / abCount) * Math.PI * 2;
          const r = 0.3 + Math.random() * 1.2;
          abBody.position.set(wx + Math.cos(angle) * r, -0.45, Math.sin(angle) * r);
        } else {
          const x = (Math.random() - 0.5) * 15;
          const r = Math.random() * 3.1;
          const theta = Math.random() * Math.PI * 2;
          abBody.position.set(x, Math.cos(theta) * r, Math.sin(theta) * r);
        }

        world.addBody(abBody);
        antibodiesGroup.add(abGroup);

        antibodyInstances.push({
          id: j + 1,
          type: abType,
          group: abGroup,
          body: abBody,
          wellIndex
        });
      }

      // Toggle environment visibility
      vesselEnvGroup.visible = currentMode !== 'wells';
      wellsEnvGroup.visible = currentMode === 'wells';

      // Set natural camera framing for mode
      if (currentMode === 'wells') {
        stateRef.current.cameraTargetGoal.set(0, -0.6, 0);
        stateRef.current.cameraDistanceGoal = 15.2;
        camera.position.set(0, 9.5, 11.8);
      } else if (currentMode === 'inspector') {
        stateRef.current.cameraTargetGoal.set(0, 0, 0);
        stateRef.current.cameraDistanceGoal = 3.2;
        camera.position.set(0, 1.4, 3.2);
      } else {
        stateRef.current.cameraTargetGoal.set(0, 0, 0);
        stateRef.current.cameraDistanceGoal = 11.5;
        camera.position.set(0, 3.2, 11.5);
      }
      stateRef.current.cameraTransitionActive = true;
    };

    rebuildCellsRef.current = populateSimulationEntities;
    populateSimulationEntities();

    // --- G. Lazy On-Demand Paket D Scissor Preview (ABO Transferase, 1 WebGLRenderer) ---
    let aboScene: THREE.Scene | null = null;
    let aboCam: THREE.PerspectiveCamera | null = null;
    let aboPivot: THREE.Group | null = null;
    let aboDonorMat: THREE.MeshStandardMaterial | null = null;
    let aboSpecMat: THREE.MeshStandardMaterial | null = null;
    let aboSpecMesh: THREE.Mesh | null = null;
    let aboLoading = false;

    const ensureAboPreviewScene = () => {
      if (aboScene || aboLoading) return;
      aboLoading = true;
      loadHematoBlenderAboAssets().then((assets) => {
        aboLoading = false;
        if (!assets || aboScene) return;
        const sc = new THREE.Scene();
        sc.background = new THREE.Color('#0c1322');
        sc.environment = activeVisualBundle ? activeVisualBundle.envTexture : proceduralEnvTexture;
        const k = new THREE.DirectionalLight('#fff5eb', 2.2);
        k.position.set(3, 4, 5);
        sc.add(k);
        const h = new THREE.HemisphereLight('#bae6fd', '#1e1b4b', 0.9);
        sc.add(h);
        const r = new THREE.DirectionalLight('#38bdf8', 1.1);
        r.position.set(-3, -2, -4);
        sc.add(r);

        const pivot = new THREE.Group();
        const coreMat = new THREE.MeshStandardMaterial({
          color: '#64748b',
          roughness: 0.42,
          metalness: 0.18,
          vertexColors: Boolean(assets.coreGeo.attributes.color),
        });
        const donorMat = new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0284c7',
          emissiveIntensity: 0.35,
          roughness: 0.22,
          metalness: 0.48,
          vertexColors: Boolean(assets.donorGeo.attributes.color),
        });
        const specMat = new THREE.MeshStandardMaterial({
          color: '#ef4444',
          emissive: '#991b1b',
          emissiveIntensity: 0.32,
          roughness: 0.26,
          metalness: 0.42,
          vertexColors: Boolean(assets.specGeo.attributes.color),
        });
        const mnMat = new THREE.MeshStandardMaterial({
          color: '#a855f7',
          emissive: '#7e22ce',
          emissiveIntensity: 0.55,
          roughness: 0.18,
          metalness: 0.85,
          vertexColors: Boolean(assets.mnGeo.attributes.color),
        });
        const coreMesh = new THREE.Mesh(assets.coreGeo, coreMat);
        const donorMesh = new THREE.Mesh(assets.donorGeo, donorMat);
        const specMesh = new THREE.Mesh(assets.specGeo, specMat);
        const mnMesh = new THREE.Mesh(assets.mnGeo, mnMat);
        pivot.add(coreMesh, donorMesh, specMesh, mnMesh);
        sc.add(pivot);

        const cam = new THREE.PerspectiveCamera(42, 1.8, 0.1, 20);
        cam.position.set(0, 0.15, 2.55);
        cam.lookAt(0, 0, 0);

        aboScene = sc;
        aboCam = cam;
        aboPivot = pivot;
        aboDonorMat = donorMat;
        aboSpecMat = specMat;
        aboSpecMesh = specMesh;
      });
    };

    const applyVisualEnvironment = (bundle: HematoLabVisualBundle | null) => {
      activeVisualBundle = bundle;
      const targetEnv = bundle ? bundle.envTexture : proceduralEnvTexture;
      scene.environment = targetEnv;
      if (splitLeft) splitLeft.scene.environment = targetEnv;
      if (splitRight) splitRight.scene.environment = targetEnv;
      if (aboScene) aboScene.environment = targetEnv;

      if (bundle) {
        vesselUniforms.uEndoNormal.value = bundle.maps.endoNormal;
        vesselUniforms.uEndoRoughness.value = bundle.maps.endoRoughness;
        vesselUniforms.uHasEndoMaps.value = 1.0;
        slideBaseMat.normalMap = bundle.maps.slideNormal;
        slideBaseMat.normalScale.set(0.14, 0.14);
        slideBaseMat.roughnessMap = bundle.maps.slideRoughness;
        slideBaseMat.roughness = 0.9;
      } else {
        vesselUniforms.uEndoNormal.value = null;
        vesselUniforms.uEndoRoughness.value = null;
        vesselUniforms.uHasEndoMaps.value = 0.0;
        slideBaseMat.normalMap = null;
        slideBaseMat.roughnessMap = null;
        slideBaseMat.roughness = 0.15;
      }
      slideBaseMat.needsUpdate = true;
    };

    let pipelineReqId = 0;
    const applyRenderPipeline = () => {
      const reqId = ++pipelineReqId;
      const resolution = resolveHematoRenderPipeline(
        stateRef.current.themeMode,
        stateRef.current.labDetailMode,
        stateRef.current.qualityTier,
        { isSoftwareGl, isLowPowerGpu }
      );
      if (!resolution.wantsBlenderAssets) {
        const hadBlender =
          assetLib.isUsingBlenderCore || assetLib.isUsingBlenderImmuno || activeVisualBundle !== null;
        applyVisualEnvironment(null);
        if (assetLib.isUsingBlenderCore) {
          assetLib.resetToProceduralGeometries();
        }
        if (assetLib.isUsingBlenderImmuno) {
          assetLib.resetImmunoToProcedural();
          wellRimMeshes.forEach((m, i) => {
            m.geometry = procWellRimGeo;
            wellRimMats[i].vertexColors = false;
            wellRimMats[i].needsUpdate = true;
          });
        }
        if (hadBlender) {
          populateSimulationEntities();
          if (stateRef.current.splitViewPreset !== 'off') {
            const p = stateRef.current.splitViewPreset;
            activeSplitPreset = 'off';
            rebuildSplitScenes(p);
          }
        }
        onPipelineUpdateRef.current?.(resolution);
        return;
      }

      Promise.all([
        loadHematoBlenderCoreAssets(),
        loadHematoBlenderImmunoAssets(),
        loadHematoLabVisualBundle(renderer),
      ]).then(([assets, immuno, visuals]) => {
        if (reqId !== pipelineReqId) return;
        if (!assets) {
          applyVisualEnvironment(null);
          onPipelineUpdateRef.current?.({
            pipeline: 'three_procedural',
            wantsBlenderAssets: false,
            label: 'Three.js Fallback',
            shortBadge: 'THREE.JS',
            reason: 'Aset Blender gagal dimuat — kembali ke Three.js.',
          });
          return;
        }
        const changed =
          !assetLib.isUsingBlenderCore ||
          (Boolean(immuno) && !assetLib.isUsingBlenderImmuno) ||
          (Boolean(visuals) && activeVisualBundle !== visuals);
        assetLib.applyBlenderCoreAssets(assets);
        if (immuno) {
          assetLib.applyBlenderImmunoAssets(immuno);
          wellRimMeshes.forEach((m, i) => {
            m.geometry = immuno.wellRimGeo;
            const hasCol = Boolean(immuno.wellRimGeo.attributes.color);
            if (wellRimMats[i].vertexColors !== hasCol) {
              wellRimMats[i].vertexColors = hasCol;
              wellRimMats[i].needsUpdate = true;
            }
          });
        }
        assetLib.applyPalette(stateRef.current.colorPalette);
        applyVisualEnvironment(visuals);
        if (changed) {
          populateSimulationEntities();
          if (stateRef.current.splitViewPreset !== 'off') {
            const p = stateRef.current.splitViewPreset;
            activeSplitPreset = 'off';
            rebuildSplitScenes(p);
          }
        }
        onPipelineUpdateRef.current?.({
          ...resolution,
          label: visuals ? 'Blender HD · HDR' : 'Blender HD',
          reason: visuals
            ? 'Blender HD · HDR: GLB Paket A+B, hemato_lab_studio.hdr & PBR seamless aktif.'
            : resolution.reason,
        });
      });
    };

    applyPipelineRef.current = applyRenderPipeline;
    applyRenderPipeline();

    // 8. External Camera Command Handler (Gesture Gimbal & Presets)
    execCameraCommandRef.current = (cmd: CameraCommand) => {
      const offset = _v1.copy(camera.position).sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);

      switch (cmd.type) {
        case 'zoom-in':
          stateRef.current.cameraDistanceGoal = Math.max(1.6, spherical.radius * 0.72);
          stateRef.current.cameraTransitionActive = true;
          break;
        case 'zoom-out':
          stateRef.current.cameraDistanceGoal = Math.min(20.0, spherical.radius * 1.35);
          stateRef.current.cameraTransitionActive = true;
          break;
        case 'orbit-left':
          spherical.theta -= 0.35;
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
          break;
        case 'orbit-right':
          spherical.theta += 0.35;
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
          break;
        case 'orbit-up':
          spherical.phi = Math.max(0.2, spherical.phi - 0.25);
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
          break;
        case 'orbit-down':
          spherical.phi = Math.min(Math.PI * 0.85, spherical.phi + 0.25);
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
          break;
        case 'reset':
          releaseCellLockOn();
          stateRef.current.cameraTargetGoal.set(0, stateRef.current.viewMode === 'wells' ? -0.6 : 0, 0);
          stateRef.current.cameraDistanceGoal = stateRef.current.viewMode === 'wells' ? 15.2 : 11.5;
          stateRef.current.cameraTransitionActive = true;
          break;
        case 'lock-cell': {
          if (rbcInstances.length > 0) {
            // Find the cell closest to the center of the vessel/view
            let bestCell = rbcInstances[0];
            let bestDist = 999;
            for (const c of rbcInstances) {
              const d = c.group.position.distanceTo(controls.target);
              if (d < bestDist) {
                bestDist = d;
                bestCell = c;
              }
            }
            triggerCellLockOn(bestCell, 2.55);
            soundEngine.playZoomSound(3);
          }
          break;
        }
      }
    };

    // 9. Raycasting Click / Double-Tap Cell Selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (stateRef.current.splitViewPreset !== 'off') return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return; // Ignore drag gestures

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const intersects = raycaster.intersectObjects(clickables, false);

      if (intersects.length > 0) {
        const cellId = intersects[0].object.userData.cellId as number;
        const found = rbcInstances.find((c) => c.id === cellId);
        if (found) {
          triggerCellLockOn(found, Math.min(stateRef.current.cameraDistanceGoal, 2.85));
          soundEngine.playZoomSound(2);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 10. Adaptive Multi-Device Aspect Ratio & ViewOffset Handler (Shifts 3D framing away from open modals)
    const viewOffsetProxy = { offsetX: 0, offsetY: 0 };

    const applyCameraFraming = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      if (Math.abs(viewOffsetProxy.offsetX) > 0.5 || Math.abs(viewOffsetProxy.offsetY) > 0.5) {
        camera.setViewOffset(
          w,
          h,
          Math.round(viewOffsetProxy.offsetX),
          Math.round(viewOffsetProxy.offsetY),
          w,
          h
        );
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    };

    const animateViewFraming = (inspectorOpen: boolean) => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const isDesktopOrTablet = w >= 768;
      // On desktop/tablet: open modal sits on the right, so positive X offset shifts the 3D subject clear left.
      const targetOffsetX = inspectorOpen && isDesktopOrTablet ? Math.min(w * 0.15, 210) : 0;
      const targetOffsetY = inspectorOpen && !isDesktopOrTablet
        ? -Math.min(h * 0.07, 48)
        : computeAdaptiveCameraOffsetY(
            h,
            stateRef.current.viewportTopInsetPx,
            stateRef.current.viewportBottomInsetPx
          );

      gsap.killTweensOf(viewOffsetProxy);
      gsap.to(viewOffsetProxy, {
        offsetX: targetOffsetX,
        offsetY: targetOffsetY,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: applyCameraFraming
      });
    };

    const applyQualityTier = (tier: QualityTier) => {
      const cfg = resolveQualityConfig(tier, {
        isSoftwareGl,
        isLowPowerGpu,
        isMobileOrCoarse
      });
      maxAllowedDpr = cfg.maxDpr;
      minAllowedDpr = cfg.minDpr;
      adaptiveDprEnabled = cfg.adaptiveDpr;
      trailsAllowed = cfg.trailsAllowed;
      const deviceCap = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
      currentDpr = tier === 'auto' ? Math.max(cfg.minDpr, Math.min(currentDpr, cfg.maxDpr)) : deviceCap;
      renderer.setPixelRatio(currentDpr);
      const allowShadow = !isSoftwareGl && cfg.shadowEnabled;
      renderer.shadowMap.enabled = allowShadow;
      keyLight.castShadow = allowShadow;
      onPerfUpdateRef.current?.({
        fps: Math.round(currentFps),
        effectiveDpr: currentDpr,
        qualityTier: tier,
        shadowEnabled: allowShadow,
        trailsAllowed
      });
    };

    updateViewFramingRef.current = animateViewFraming;
    applyQualityTierRef.current = applyQualityTier;
    applyQualityTier(stateRef.current.qualityTier);

    const captureFramePng = (scale: 1 | 2): string => {
      try {
        const prevRatio = renderer.getPixelRatio();
        const cw = container?.clientWidth || window.innerWidth;
        const ch = container?.clientHeight || window.innerHeight;
        const targetRatio = scale === 2 ? Math.min(3, Math.max(2, prevRatio * 2)) : prevRatio;
        if (targetRatio !== prevRatio) {
          renderer.setPixelRatio(targetRatio);
          renderer.setSize(cw, ch, false);
        }
        const st = stateRef.current;
        if (st.splitViewPreset !== 'off' && splitLeft && splitRight) {
          const vp = computeSplitViewports(cw, ch);
          renderer.setScissorTest(true);
          renderer.setViewport(vp.left.x, vp.left.y, vp.left.w, vp.left.h);
          renderer.setScissor(vp.left.x, vp.left.y, vp.left.w, vp.left.h);
          renderer.render(splitLeft.scene, splitLeft.camera);
          renderer.setViewport(vp.right.x, vp.right.y, vp.right.w, vp.right.h);
          renderer.setScissor(vp.right.x, vp.right.y, vp.right.w, vp.right.h);
          renderer.render(splitRight.scene, splitRight.camera);
          renderer.setScissorTest(false);
        } else {
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, cw, ch);
          renderer.render(scene, camera);
        }
        const url = renderer.domElement.toDataURL('image/png');
        if (targetRatio !== prevRatio) {
          renderer.setPixelRatio(prevRatio);
          renderer.setSize(cw, ch, false);
        }
        return url;
      } catch {
        return '';
      }
    };
    if (captureCanvasRef) {
      captureCanvasRef.current = captureFramePng;
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      // Re-adapt zoom distance for orientation changes (portrait <-> landscape)
      const aspectMult = getAspectDistMultiplier();
      const preset = stateRef.current.zoomPreset;
      const distMap: Record<ZoomPreset, number> = {
        '100x': (stateRef.current.viewMode === 'wells' ? 15.2 : 13.2) * aspectMult,
        '400x': 8.2 * Math.min(1.35, aspectMult),
        '1000x': 4.4 * Math.min(1.25, aspectMult),
        '10000x': 2.15 * Math.min(1.18, aspectMult)
      };
      if (stateRef.current.selectedCellId === null) {
        stateRef.current.cameraDistanceGoal = distMap[preset];
        stateRef.current.cameraTransitionActive = true;
      }
      animateViewFraming(stateRef.current.isInspectorOpen);
    };
    window.addEventListener('resize', onResize);
    animateViewFraming(stateRef.current.isInspectorOpen);

    // 11. Pre-warm Shaders
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 12. Continuous Physics & Render Loop (with Software-WebGL fenceSync guard)
    const startPerfMs = performance.now();
    let lastPerfMs = startPerfMs;
    let frameId = 0;
    let lastMetricsEmit = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const curPerfMs = performance.now();
      const rawDt = Math.max(0, (curPerfMs - lastPerfMs) / 1000);
      lastPerfMs = curPerfMs;
      const dt = Math.min(rawDt, 0.05);
      const elapsed = (curPerfMs - startPerfMs) / 1000;
      const st = stateRef.current;

      // Update vessel wall pulse shader
      vesselUniforms.uTime.value = elapsed;
      vesselUniforms.uFlowSpeed.value = st.flowSpeedMultiplier;

      // Animate plasma micro-particles in vessel mode
      if (st.viewMode !== 'wells') {
        const posAttr = plasmaGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const flowStep = dt * 3.8 * st.flowSpeedMultiplier;
        for (let i = 0; i < plasmaCount; i++) {
          arr[i * 3] += flowStep;
          if (arr[i * 3] > 12) arr[i * 3] = -12;
        }
        posAttr.needsUpdate = true;
      }

      // Smooth darkfield <-> clinical pearl-sky studio theme blend
      const targetBlend = st.themeMode === 'learn' ? 1 : 0;
      if (Math.abs(themeBlend - targetBlend) > 0.002) {
        themeBlend = THREE.MathUtils.lerp(themeBlend, targetBlend, isSoftwareGl ? 0.35 : Math.min(1, dt * 2.8));
        if (Math.abs(themeBlend - targetBlend) <= 0.004) themeBlend = targetBlend;
        const e = themeBlend < 0.5 ? 2 * themeBlend * themeBlend : 1 - Math.pow(-2 * themeBlend + 2, 2) / 2;
        sceneBgColor.copy(bgLab).lerp(bgStudy, e);
        sceneFog.color.copy(sceneBgColor);
        sceneFog.density = THREE.MathUtils.lerp(0.028, 0.011, e);
        renderer.toneMappingExposure = THREE.MathUtils.lerp(1.12, 0.96, e);
        hemiFill.color.copy(hemiSkyLab).lerp(hemiSkyStudy, e);
        hemiFill.groundColor.copy(hemiGroundLab).lerp(hemiGroundStudy, e);
        hemiFill.intensity = THREE.MathUtils.lerp(0.95, 1.15, e);
        keyLight.intensity = THREE.MathUtils.lerp(2.4, 2.0, e);
        rimLight.color.copy(rimLab).lerp(rimStudy, e);
        rimLight.intensity = THREE.MathUtils.lerp(1.35, 0.85, e);
        slideBaseMat.color.copy(slideLab).lerp(slideStudy, e);
        for (let fi = 0; fi < wellFloorMats.length; fi++) {
          wellFloorMats[fi].color.copy(wellFloorLab).lerp(wellFloorStudy, e);
        }
        plasmaMat.opacity = THREE.MathUtils.lerp(0.45, 0.25, e);
      }

      // Animate falling reagent droplets in Wells mode
      const sinceDrop = performance.now() / 1000 - st.wellDropTime;
      dropletMeshes.forEach((dropMesh, idx) => {
        if (st.viewMode === 'wells' && sinceDrop >= 0 && sinceDrop < 0.85) {
          dropMesh.visible = true;
          const t = Math.min(1, sinceDrop / 0.75);
          dropMesh.position.y = THREE.MathUtils.lerp(3.2, -0.55, t * t);
          dropMesh.scale.setScalar(1.0 - t * 0.35);
          dropMesh.position.x = wellCentersX[idx];
        } else {
          dropMesh.visible = false;
        }
      });

      // Step Cannon.js Physics World
      world.step(1 / 60, dt, 3);

      // Determine active antibody-antigen reactions
      const recipientSpec = BLOOD_DATA[st.bloodType];
      const effectiveReagents = {
        antiA: st.activeReagents.antiA || ( Boolean(st.donorBloodType) && recipientSpec.antibodies.includes('Anti-A') ),
        antiB: st.activeReagents.antiB || ( Boolean(st.donorBloodType) && recipientSpec.antibodies.includes('Anti-B') ),
        antiD: st.activeReagents.antiD || ( Boolean(st.donorBloodType) && recipientSpec.rh === '-' )
      };

      // Pulsatile systolic/diastolic cardiac cycle (72 BPM = 1.2 Hz)
      const cardiacPulse = 1.0 + 0.38 * Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 2.4)), 2);

      let clumpedCount = 0;
      let hemolyzedCount = 0;
      let velocitySum = 0;
      let lineVertexIdx = 0;

      const trailsActive = st.showParticleTrails && trailsAllowed && st.viewMode !== 'inspector';
      trailLines.visible = trailsActive;

      // Update RBC Physics Forces & Custom Shaders
      for (let i = 0; i < rbcInstances.length; i++) {
        const cell = rbcInstances[i];
        const b = cell.body;

        // Check if this cell reacts with active antibodies
        let reactsA = false;
        let reactsB = false;
        let reactsD = false;

        if (st.viewMode === 'wells') {
          if (cell.wellIndex === 0 && st.activeReagents.antiA && cell.antigens.includes('A')) reactsA = true;
          if (cell.wellIndex === 1 && st.activeReagents.antiB && cell.antigens.includes('B')) reactsB = true;
          if (cell.wellIndex === 2 && st.activeReagents.antiD && cell.antigens.includes('D')) reactsD = true;
        } else {
          if (effectiveReagents.antiA && cell.antigens.includes('A')) reactsA = true;
          if (effectiveReagents.antiB && cell.antigens.includes('B')) reactsB = true;
          if (effectiveReagents.antiD && cell.antigens.includes('D')) reactsD = true;
        }

        const isReacting = reactsA || reactsB || reactsD;
        cell.isAgglutinated = isReacting;
        cell.isHemolyzed = isReacting && st.triggerHemolysis;

        if (cell.isAgglutinated) clumpedCount++;
        if (cell.isHemolyzed) hemolyzedCount++;

        // Physics Forces by ViewMode
        let wrappedVessel = false;
        if (st.viewMode === 'inspector') {
          // Gentle axial rotation for molecular inspection
          cell.group.rotation.y += dt * 0.35 * st.flowSpeedMultiplier;
          cell.group.rotation.x = Math.sin(elapsed * 0.8) * 0.18;
        } else if (st.viewMode === 'wells') {
          const wx = wellCentersX[cell.wellIndex];
          const dx = b.position.x - wx;
          const dz = b.position.z;
          const distFromWellCenter = Math.hypot(dx, dz);

          // Confine inside circular well wall (R = 1.95)
          if (distFromWellCenter > 1.85) {
            const pushIn = (distFromWellCenter - 1.85) * 18.0;
            _cannonForce.set((-dx / distFromWellCenter) * pushIn, 0, (-dz / distFromWellCenter) * pushIn);
            b.applyForce(_cannonForce);
          }

          // Confine vertical plane safely above the glass slide well floor (prevents RBC clipping)
          const dy = b.position.y - -0.42;
          b.applyForce(new CANNON.Vec3(0, -dy * 24.0, 0));

          if (isReacting) {
            // Hookean Spring attraction toward cluster anchor inside well (Agglutination clumping!)
            const anchor = wellClusterOffsets[cell.clusterAnchorIndex];
            const tx = wx + anchor.x;
            const tz = anchor.z;
            _cannonForce.set((tx - b.position.x) * 8.5, (-0.42 - b.position.y) * 14.0, (tz - b.position.z) * 8.5);
            b.applyForce(_cannonForce);
          } else {
            // Smooth orbital swirl + Brownian motion in non-agglutinated well
            const swirlSpeed = 0.75 * st.flowSpeedMultiplier;
            _cannonForce.set(
              -dz * swirlSpeed + (Math.random() - 0.5) * 1.4,
              0,
              dx * swirlSpeed + (Math.random() - 0.5) * 1.4
            );
            b.applyForce(_cannonForce);
          }
        } else {
          // Vessel Intravascular Hemodynamic Flow Mode
          const radialDist = Math.hypot(b.position.y, b.position.z);
          const maxR = 3.55;

          // 1. Parabolic Poiseuille Laminar Flow along +X axis
          const radialRatio = Math.min(1, radialDist / maxR);
          const poiseuilleProfile = Math.max(0.2, 1.0 - radialRatio * radialRatio);
          const targetVx = 2.8 * st.flowSpeedMultiplier * cardiacPulse * poiseuilleProfile * (isReacting ? 0.22 : 1.0);

          _cannonForce.set((targetVx - b.velocity.x) * 3.2, 0, 0);

          // 2. Fahraeus-Lindqvist Wall-Lift Force (keeps RBCs inside vessel lumen)
          if (radialDist > 2.8) {
            const wallPush = (radialDist - 2.8) * 14.0;
            _cannonForce.y -= (b.position.y / radialDist) * wallPush;
            _cannonForce.z -= (b.position.z / radialDist) * wallPush;
          }

          // 3. Shear-induced tank-treading torque + thermal Brownian motion
          const thermalJitter = 0.8 + st.shearStressLevel * 1.6;
          _cannonForce.y += (Math.random() - 0.5) * thermalJitter;
          _cannonForce.z += (Math.random() - 0.5) * thermalJitter;
          b.applyForce(_cannonForce);

          b.angularVelocity.z = THREE.MathUtils.lerp(
            b.angularVelocity.z,
            -radialRatio * 2.2 * st.flowSpeedMultiplier,
            dt * 3.0
          );

          // 4. Antibody-mediated Cross-Linking Spring Forces between reacting RBCs
          if (isReacting) {
            for (let j = i + 1; j < rbcInstances.length; j++) {
              const other = rbcInstances[j];
              if (!other.isAgglutinated) continue;
              _cannonDiff.set(
                other.body.position.x - b.position.x,
                other.body.position.y - b.position.y,
                other.body.position.z - b.position.z
              );
              const dist = _cannonDiff.length();
              if (dist > 0.1 && dist < 3.4) {
                // Pull cells together until resting contact distance (1.15)
                const springMag = (dist - 1.15) * 5.5;
                _cannonDiff.scale(springMag / dist, _cannonForce);
                b.applyForce(_cannonForce);
                other.body.applyForce(_cannonForce.scale(-1));

                // Add visual cross-link bridge line
                if (lineVertexIdx < maxLines * 6) {
                  linePositions[lineVertexIdx++] = b.position.x;
                  linePositions[lineVertexIdx++] = b.position.y;
                  linePositions[lineVertexIdx++] = b.position.z;
                  linePositions[lineVertexIdx++] = other.body.position.x;
                  linePositions[lineVertexIdx++] = other.body.position.y;
                  linePositions[lineVertexIdx++] = other.body.position.z;
                }
              }
            }
          }

          // Wrap around toroidal vessel bounds (-10.5 to +10.5 on X)
          if (b.position.x > 10.5) {
            b.position.x = -10.5;
            wrappedVessel = true;
          } else if (b.position.x < -10.5) {
            b.position.x = 10.5;
            wrappedVessel = true;
          }
        }

        // Update Particle Trail Streamlines for this RBC
        if (i < maxTrailCells) {
          if (wrappedVessel) {
            resetCellTrail(i, b.position.x, b.position.y, b.position.z);
          } else if (trailsActive) {
            const histBase = i * trailSteps * 3;
            // Shift history backward
            for (let s = trailSteps - 1; s > 0; s--) {
              trailHistory[histBase + s * 3] = trailHistory[histBase + (s - 1) * 3];
              trailHistory[histBase + s * 3 + 1] = trailHistory[histBase + (s - 1) * 3 + 1];
              trailHistory[histBase + s * 3 + 2] = trailHistory[histBase + (s - 1) * 3 + 2];
            }
            trailHistory[histBase] = b.position.x;
            trailHistory[histBase + 1] = b.position.y;
            trailHistory[histBase + 2] = b.position.z;

            // Compute local turbulence index (ratio of lateral/radial velocity & clumping vs smooth axial flow)
            const lateralSpeed = Math.hypot(b.velocity.y, b.velocity.z);
            const axialSpeed = Math.max(0.2, Math.abs(b.velocity.x));
            const turbulenceRatio = THREE.MathUtils.clamp(
              (lateralSpeed / axialSpeed) * 1.4 + (isReacting ? 0.75 : 0) + st.shearStressLevel * 0.25,
              0,
              1
            );

            // Laminar/Turbulent colors follow active palette (Okabe-Ito: #56B4E9 vs #D55E00)
            const pal = HEMO_PALETTES[st.colorPalette];
            const headR = THREE.MathUtils.lerp(pal.laminarRgb[0], pal.turbulentRgb[0], turbulenceRatio);
            const headG = THREE.MathUtils.lerp(pal.laminarRgb[1], pal.turbulentRgb[1], turbulenceRatio);
            const headB = THREE.MathUtils.lerp(pal.laminarRgb[2], pal.turbulentRgb[2], turbulenceRatio);

            const segBase = i * segmentsPerCell * 6;
            for (let s = 0; s < segmentsPerCell; s++) {
              const p0 = histBase + s * 3;
              const p1 = histBase + (s + 1) * 3;
              const outIdx = segBase + s * 6;

              trailPositions[outIdx] = trailHistory[p0];
              trailPositions[outIdx + 1] = trailHistory[p0 + 1];
              trailPositions[outIdx + 2] = trailHistory[p0 + 2];
              trailPositions[outIdx + 3] = trailHistory[p1];
              trailPositions[outIdx + 4] = trailHistory[p1 + 1];
              trailPositions[outIdx + 5] = trailHistory[p1 + 2];

              const fade0 = Math.pow(1.0 - s / segmentsPerCell, 1.5);
              const fade1 = Math.pow(1.0 - (s + 1) / segmentsPerCell, 1.5);

              trailColors[outIdx] = headR * fade0;
              trailColors[outIdx + 1] = headG * fade0;
              trailColors[outIdx + 2] = headB * fade0;
              trailColors[outIdx + 3] = headR * fade1;
              trailColors[outIdx + 4] = headG * fade1;
              trailColors[outIdx + 5] = headB * fade1;
            }
          }
        }

        // Draw cross-link lines in Wells mode too
        if (st.viewMode === 'wells' && isReacting) {
          for (let j = i + 1; j < rbcInstances.length; j++) {
            const other = rbcInstances[j];
            if (other.wellIndex === cell.wellIndex && other.isAgglutinated) {
              const dist = b.position.distanceTo(other.body.position);
              if (dist < 1.65 && lineVertexIdx < maxLines * 6) {
                linePositions[lineVertexIdx++] = b.position.x;
                linePositions[lineVertexIdx++] = b.position.y + 0.12;
                linePositions[lineVertexIdx++] = b.position.z;
                linePositions[lineVertexIdx++] = other.body.position.x;
                linePositions[lineVertexIdx++] = other.body.position.y + 0.12;
                linePositions[lineVertexIdx++] = other.body.position.z;
              }
            }
          }
        }

        // Sync Three.js Group with Cannon.js Body
        if (st.viewMode !== 'inspector') {
          cell.group.position.set(b.position.x, b.position.y, b.position.z);
          cell.group.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        }

        // Smoothly damp shader uniforms
        cell.uniforms.uTime.value = elapsed;
        cell.uniforms.uShearStress.value = THREE.MathUtils.damp(
          cell.uniforms.uShearStress.value,
          st.shearStressLevel * st.flowSpeedMultiplier,
          6,
          dt
        );
        cell.uniforms.uAgglutination.value = THREE.MathUtils.damp(
          cell.uniforms.uAgglutination.value,
          cell.isAgglutinated ? 1.0 : 0.0,
          3.5,
          dt
        );
        cell.uniforms.uHemolysis.value = THREE.MathUtils.damp(
          cell.uniforms.uHemolysis.value,
          cell.isHemolyzed ? 0.85 : 0.0,
          2.2,
          dt
        );
        // Toggle schematic C5b-9 MAC ring pores on hemolyzing RBCs
        cell.group.children.forEach((ch) => {
          if (ch.name === 'mac-pore') {
            ch.visible = cell.isHemolyzed;
          }
        });
        cell.uniforms.uOxygenation.value = THREE.MathUtils.damp(
          cell.uniforms.uOxygenation.value,
          st.oxygenationLevel,
          5,
          dt
        );
        cell.uniforms.uSelected.value = THREE.MathUtils.damp(
          cell.uniforms.uSelected.value,
          st.selectedCellId === cell.id ? 1.0 : 0.0,
          8,
          dt
        );

        velocitySum += b.velocity.length() * 180; // Scale to physiological um/s readout
      }

      if (trailsActive) {
        (trailGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (trailGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      }

      // Clear unused cross-link line segments
      const activeCrossLinks = Math.floor(lineVertexIdx / 6);
      for (let k = lineVertexIdx; k < maxLines * 6; k++) {
        linePositions[k] = 0;
      }
      (lineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      // Update Floating Antibodies
      for (let j = 0; j < antibodyInstances.length; j++) {
        const ab = antibodyInstances[j];
        const abBody = ab.body;

        const isVisible =
          st.viewMode === 'wells'
            ? (ab.wellIndex === 0 && st.activeReagents.antiA) ||
              (ab.wellIndex === 1 && st.activeReagents.antiB) ||
              (ab.wellIndex === 2 && st.activeReagents.antiD)
            : (ab.type === 'Anti-A' && effectiveReagents.antiA) ||
              (ab.type === 'Anti-B' && effectiveReagents.antiB) ||
              (ab.type === 'Anti-D' && effectiveReagents.antiD);

        ab.group.visible = isVisible;
        if (!isVisible) continue;

        if (st.viewMode === 'inspector') {
          const angle = elapsed * 0.55 + (j / antibodyInstances.length) * Math.PI * 2;
          const r = 1.48 + Math.sin(elapsed * 2 + j) * 0.08;
          ab.group.position.set(Math.cos(angle) * r, ((j % 2 === 0 ? 1 : -1) * 0.28), Math.sin(angle) * r);
          ab.group.lookAt(0, 0, 0);
        } else {
          // Attract antibody toward nearest matching RBC
          let nearestCell: RBCInstance | null = null;
          let minDist = 999;
          for (let cIdx = 0; cIdx < rbcInstances.length; cIdx++) {
            const c = rbcInstances[cIdx];
            if (st.viewMode === 'wells' && c.wellIndex !== ab.wellIndex) continue;
            const matches =
              (ab.type === 'Anti-A' && c.antigens.includes('A')) ||
              (ab.type === 'Anti-B' && c.antigens.includes('B')) ||
              (ab.type === 'Anti-D' && c.antigens.includes('D'));
            if (!matches) continue;
            const d = abBody.position.distanceTo(c.body.position);
            if (d < minDist) {
              minDist = d;
              nearestCell = c;
            }
          }

          if (nearestCell && minDist < 4.5) {
            _cannonDiff.set(
              nearestCell.body.position.x - abBody.position.x,
              nearestCell.body.position.y - abBody.position.y,
              nearestCell.body.position.z - abBody.position.z
            );
            const pull = (minDist - 0.85) * 3.8;
            _cannonDiff.scale(pull / Math.max(0.1, minDist), _cannonForce);
            abBody.applyForce(_cannonForce);
          } else if (st.viewMode === 'vessel') {
            abBody.velocity.x = THREE.MathUtils.lerp(abBody.velocity.x, 2.2 * st.flowSpeedMultiplier, dt * 2);
            if (abBody.position.x > 10.5) abBody.position.x = -10.5;
          }

          ab.group.position.set(abBody.position.x, abBody.position.y, abBody.position.z);
          ab.group.rotation.x += dt * 1.2;
          ab.group.rotation.y += dt * 1.5;
        }
      }

      // Track Selected Cell & Update 3D GSAP Pulsing Halo
      if (st.selectedCellId !== null) {
        const lockedCell = rbcInstances.find((c) => c.id === st.selectedCellId);
        if (lockedCell) {
          st.cameraTargetGoal.copy(lockedCell.group.position);
          controls.target.lerp(st.cameraTargetGoal, 1 - Math.exp(-cameraGsapProxy.targetLerpSpeed * dt));

          // Position and billboard the 3D pulsing halo around the locked cell
          lockOnHaloGroup.visible = true;
          lockOnHaloGroup.position.copy(lockedCell.group.position);
          lockOnHaloGroup.lookAt(camera.position);

          const haloScale = haloGsapProxy.baseScale + haloGsapProxy.pulseBoost;
          lockOnHaloGroup.scale.setScalar(haloScale);
          haloUniforms.uTime.value = elapsed;

          // Shift halo color toward amber/vermilion if the locked cell is agglutinated/hemolyzed
          const pal = HEMO_PALETTES[st.colorPalette];
          haloUniforms.uColor.value.set(
            lockedCell.isHemolyzed ? pal.haloHemolyzed : lockedCell.isAgglutinated ? pal.haloAgglutinated : pal.haloNormal
          );

          outerReticleMesh.rotation.z = elapsed * 0.85;
          innerReticleMesh.rotation.z = -elapsed * 1.15;
        }
      } else if (st.cameraTransitionActive) {
        controls.target.lerp(st.cameraTargetGoal, 1 - Math.exp(-6 * dt));
      }

      // Smooth Exponential Damping for Camera Zoom Distance Presets
      if (st.cameraTransitionActive) {
        const currentOffset = _v2.copy(camera.position).sub(controls.target);
        const currentDist = currentOffset.length();
        const nextDist = THREE.MathUtils.damp(currentDist, st.cameraDistanceGoal, 6.2, dt);
        currentOffset.normalize().multiplyScalar(nextDist);
        camera.position.copy(controls.target).add(currentOffset);

        if (Math.abs(nextDist - st.cameraDistanceGoal) < 0.03) {
          stateRef.current.cameraTransitionActive = false;
        }
      }

      // Decaying Camera Shake on Reagent Drop / Hemolysis Shock
      if (st.shakeIntensity > 0.002) {
        camera.position.x += (Math.random() - 0.5) * st.shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * st.shakeIntensity;
        st.shakeIntensity *= Math.exp(-7 * dt);
      }

      controls.update();
      const cw = container?.clientWidth || window.innerWidth;
      const ch = container?.clientHeight || window.innerHeight;
      // Render Paket D ABO Transferase preview BEFORE main scene and blit into in-modal 2D canvas
      // (strictly 1 WebGL context — zero occlusion by opaque modal card surfaces!)
      const aboCtrl = aboPreviewRef?.current;
      if (aboCtrl?.active && aboCtrl.canvas && assetLib.isUsingBlenderCore) {
        ensureAboPreviewScene();
        if (aboScene && aboCam && aboPivot && aboDonorMat && aboSpecMat && aboSpecMesh) {
          const outCanvas = aboCtrl.canvas;
          const outCtx = outCanvas.getContext('2d');
          const dpr = renderer.getPixelRatio();
          const sw = Math.min(cw, Math.max(120, Math.round(outCanvas.width / Math.max(1, dpr))));
          const sh = Math.min(ch, Math.max(80, Math.round(outCanvas.height / Math.max(1, dpr))));
          if (outCtx && sw > 16 && sh > 16) {
            const pal = HEMO_PALETTES[st.colorPalette];
            const isB = aboCtrl.allele === 'B';
            aboDonorMat.color.set(isB ? pal.antigenB.color : pal.antigenA.color);
            aboDonorMat.emissive.set(isB ? pal.antigenB.emissive : pal.antigenA.emissive);
            aboSpecMat.color.set(isB ? pal.statusWarnHex : pal.antigenD.color);
            aboSpecMat.emissive.set(isB ? pal.statusWarnHex : pal.antigenD.emissive);
            aboSpecMesh.scale.setScalar(isB ? 1.18 : 0.96);

            aboPivot.rotation.y = aboCtrl.yaw + elapsed * 0.25;
            aboPivot.rotation.x = THREE.MathUtils.clamp(aboCtrl.pitch, -1.0, 1.0);
            aboCam.aspect = outCanvas.width / Math.max(1, outCanvas.height);
            aboCam.updateProjectionMatrix();

            renderer.setScissorTest(true);
            renderer.setViewport(0, 0, sw, sh);
            renderer.setScissor(0, 0, sw, sh);
            renderer.render(aboScene, aboCam);
            renderer.setScissorTest(false);

            const srcW = Math.round(sw * dpr);
            const srcH = Math.round(sh * dpr);
            const srcY = Math.max(0, renderer.domElement.height - srcH);
            outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
            outCtx.drawImage(renderer.domElement, 0, srcY, srcW, srcH, 0, 0, outCanvas.width, outCanvas.height);
          }
        }
      }

      if (st.splitViewPreset !== 'off' && splitLeft && splitRight) {
        const vp = computeSplitViewports(cw, ch);
        updateMiniSplit(splitLeft, elapsed, dt, st.flowSpeedMultiplier);
        updateMiniSplit(splitRight, elapsed, dt, st.flowSpeedMultiplier);

        const setPaneCam = (mini: MiniSplitScene, pane: { w: number; h: number }) => {
          const aspect = Math.max(0.35, pane.w / Math.max(1, pane.h));
          mini.camera.aspect = aspect;
          mini.camera.position.z = aspect < 1.0 ? 10.6 + (1.0 - aspect) * 6.5 : 10.2;
          mini.camera.updateProjectionMatrix();
        };
        setPaneCam(splitLeft, vp.left);
        setPaneCam(splitRight, vp.right);

        renderer.setScissorTest(true);
        renderer.setViewport(vp.left.x, vp.left.y, vp.left.w, vp.left.h);
        renderer.setScissor(vp.left.x, vp.left.y, vp.left.w, vp.left.h);
        renderer.render(splitLeft.scene, splitLeft.camera);

        renderer.setViewport(vp.right.x, vp.right.y, vp.right.w, vp.right.h);
        renderer.setScissor(vp.right.x, vp.right.y, vp.right.w, vp.right.h);
        renderer.render(splitRight.scene, splitRight.camera);
        renderer.setScissorTest(false);
      } else {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, cw, ch);
        renderer.render(scene, camera);
      }

      // Lightweight ~1 Hz FPS tracker & Adaptive DPR scaling
      const elapsedFrameMs = rawDt * 1000;
      if (elapsedFrameMs > 0 && elapsedFrameMs < 500) {
        fpsWindowFrames++;
        fpsWindowMs += elapsedFrameMs;
        if (fpsWindowMs >= 950) {
          currentFps = (fpsWindowFrames * 1000) / fpsWindowMs;
          fpsWindowFrames = 0;
          fpsWindowMs = 0;
          onPerfUpdateRef.current?.({
            fps: Math.round(currentFps),
            effectiveDpr: currentDpr,
            qualityTier: st.qualityTier,
            shadowEnabled: renderer.shadowMap.enabled,
            trailsAllowed
          });
        }
      }
      if (adaptiveDprEnabled && !isSoftwareGl && elapsedFrameMs > 0 && elapsedFrameMs < 200) {
        emaFrameMs = emaFrameMs * 0.9 + elapsedFrameMs * 0.1;
        if (emaFrameMs > 23.5) { slowFrameStreak++; fastFrameStreak = 0; }
        else if (emaFrameMs < 13.0) { fastFrameStreak++; slowFrameStreak = 0; }
        else { slowFrameStreak = 0; fastFrameStreak = 0; }
        const perfNow = performance.now();
        if (perfNow - lastDprAdjustMs > 1500) {
          if (slowFrameStreak >= 24 && currentDpr > minAllowedDpr) {
            currentDpr = Math.max(minAllowedDpr, Number((currentDpr - 0.15).toFixed(2)));
            renderer.setPixelRatio(currentDpr);
            lastDprAdjustMs = perfNow;
            slowFrameStreak = 0;
          } else if (fastFrameStreak >= 90 && currentDpr < maxAllowedDpr) {
            currentDpr = Math.min(maxAllowedDpr, Number((currentDpr + 0.1).toFixed(2)));
            renderer.setPixelRatio(currentDpr);
            lastDprAdjustMs = perfNow;
            fastFrameStreak = 0;
          }
        }
      }

      // Emit telemetry & Hemodynamic metrics every 180ms so React UI stays crisp without 60fps re-renders
      const nowMs = performance.now();
      if (nowMs - lastMetricsEmit > 180) {
        lastMetricsEmit = nowMs;
        const count = Math.max(1, rbcInstances.length);
        const camDist = camera.position.distanceTo(controls.target);
        const mag = Math.round(THREE.MathUtils.clamp(14000 / Math.pow(camDist, 1.45), 100, 10000));

        const meanVel = Math.round(velocitySum / count);
        const agglutPct = Math.round((clumpedCount / count) * 100);
        const hemolysisPct = Math.round((hemolyzedCount / count) * 100);
        const shearRate = Math.max(12, Math.round((0.25 + st.shearStressLevel) * st.flowSpeedMultiplier * 280));

        // Non-Newtonian Carreau-Yasuda whole blood viscosity (Hct 45%, 37°C, cP = mPa·s)
        // Adjusted for deoxygenation membrane stiffness and antibody-mediated agglutination
        const baseCyCp = computeCarreauYasudaCp(shearRate);
        const deoxygenationPenalty = (1.0 - st.oxygenationLevel) * 1.65;
        const agglutinationViscosityPenalty = (agglutPct / 100) * 4.2;
        const bloodViscosityCp = Number(
          (baseCyCp + deoxygenationPenalty + agglutinationViscosityPenalty).toFixed(2)
        );

        // Wall Shear Stress: WSS (dyn/cm²) = viscosity (Poise = cP * 0.01) * shearRate (s⁻¹)
        const wssDynCm2 = Number((bloodViscosityCp * 0.01 * shearRate).toFixed(1));
        const wssPa = Number((wssDynCm2 * 0.1).toFixed(2));

        // Reynolds Number Re = (ρ * v * D) / μ scaled to small arterial/arteriolar conduit
        const reynoldsNumber = Math.round(
          ((1060 * (meanVel / 420) * 0.35 * st.flowSpeedMultiplier) / Math.max(1.5, bloodViscosityCp)) *
            (1 + st.shearStressLevel * 0.45)
        );

        const flowRegime: 'LAMINAR' | 'TRANSITIONAL' | 'TURBULENT' =
          agglutPct > 35 || st.shearStressLevel > 0.78 || reynoldsNumber > 180
            ? 'TURBULENT'
            : st.shearStressLevel > 0.48 || reynoldsNumber > 110
              ? 'TRANSITIONAL'
              : 'LAMINAR';

        onMetricsUpdate({
          meanVelocityUmSec: meanVel,
          shearRateInverseSec: shearRate,
          agglutinationIndexPct: agglutPct,
          hemolysisIndexPct: hemolysisPct,
          activeCrossLinks,
          currentMagnification: mag,
          reynoldsNumber,
          wallShearStressDynCm2: wssDynCm2,
          wallShearStressPa: wssPa,
          bloodViscosityCp,
          flowRegime
        });

        if (st.selectedCellId !== null) {
          const sel = rbcInstances.find((c) => c.id === st.selectedCellId);
          if (sel) {
            const bound: string[] = [];
            if (sel.isAgglutinated) {
              if (sel.antigens.includes('A') && effectiveReagents.antiA) bound.push('IgM Anti-A');
              if (sel.antigens.includes('B') && effectiveReagents.antiB) bound.push('IgM Anti-B');
              if (sel.antigens.includes('D') && effectiveReagents.antiD) bound.push('IgG Anti-D');
            }
            onSelectCell({
              id: sel.id,
              bloodType: sel.bloodType,
              antigens: sel.antigens,
              isDonorCell: sel.isDonorCell,
              isAgglutinated: sel.isAgglutinated,
              isHemolyzed: sel.isHemolyzed,
              velocityUmSec: Math.round(sel.body.velocity.length() * 180),
              boundAntibodies: bound
            });
          }
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      gsap.killTweensOf(haloGsapProxy);
      gsap.killTweensOf(cameraGsapProxy);
      gsap.killTweensOf(viewOffsetProxy);
      gsap.killTweensOf(camera);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      if (captureCanvasRef) {
        captureCanvasRef.current = null;
      }
      disposeMiniSplit(splitLeft);
      disposeMiniSplit(splitRight);
      assetLib.dispose();
      membraneNormalMap.dispose();
      vesselGeo.dispose();
      vesselWallMat.dispose();
      plasmaGeo.dispose();
      plasmaMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      haloPlaneGeo.dispose();
      haloShaderMat.dispose();
      outerReticleGeo.dispose();
      outerReticleMat.dispose();
      innerReticleGeo.dispose();
      innerReticleMat.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={canvasMountRef}
      className="fixed inset-0 w-screen h-screen overflow-hidden z-0 cursor-grab active:cursor-grabbing"
      aria-label="Viewport Simulasi Sel Darah 3D Interaktif"
    />
  );
};
