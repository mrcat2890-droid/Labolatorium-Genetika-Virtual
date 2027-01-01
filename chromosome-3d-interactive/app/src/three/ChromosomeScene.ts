import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CHROMOSOME_PARTS, MORPHOLOGY_CONFIGS } from '../data/chromosomeData';
import { CPK_ELEMENT_COLORS } from '../science/pdbParser';
import type {
  AssemblyState,
  ChromosomePartId,
  ClipPlaneState,
  EffectiveQualityTier,
  ExperienceMode,
  FilterId,
  MeasureMode,
  MeasureOverlayData,
  MeasurePresetId,
  MeasurementResult,
  MorphologyId,
  ParsedPdbStructure,
  PerformanceStats,
  QualityTierSetting,
  ScreenAnnotation,
  StructuralMutationId,
  VisualModeId,
} from '../types/chromosome';
import {
  QUALITY_PROFILES,
  detectAutoQualityTier,
  resolveEffectiveTier,
} from '../utils/deviceProfile';
import { getPartColorNum } from '../utils/palette';
import {
  type ComparePresetId,
  type SplitSideConfig,
  resolveSplitPreset,
} from '../utils/splitView';
import {
  type BlenderChromosomeCoreAssets,
  type BlenderLabVisualBundle,
  type BlenderNucleosomeSubmesh,
  deformArmAlongCurve,
  loadBlenderCoreAssets,
  loadBlenderLabVisuals,
  loadBlenderNucleosomeSchematic,
} from './blenderAssetLoader';
import {
  computeOutwardFocusPose,
  computePresetCameraPose,
  computeStepCameraPose,
} from './cameraController';
import { createArmColorTexture, createChromatinMicroTextures } from './chromatinTextures';
import { exportObjectToGlb, exportObjectToStl } from './exporters';
import {
  SCENE_UNITS_TO_UM,
  angleDegreesABC,
  buildMeasure3DVisuals,
  distanceToUm,
  formatMeasureLabel,
} from './measurementTool';
import {
  type LabDetailMode,
  type RenderPipelineTier,
  resolveRenderPipeline,
} from './renderTierConfig';
import type {
  AnnotationDomUpdater,
  CameraControlMode,
  CameraStepAction,
  CameraViewPreset,
  MeasurementOverlayUpdater,
  TransitionStatus,
} from './types';

export interface ChromosomeSceneCallbacks {
  onSelectPart: (partId: ChromosomePartId) => void;
  onAnnotationsUpdate: (items: ScreenAnnotation[]) => void;
  onHoverPart?: (partId: ChromosomePartId | null) => void;
  onFpsUpdate?: (fps: number) => void;
  onPerfStatsUpdate?: (stats: PerformanceStats) => void;
  onMeasureUpdate?: (result: MeasurementResult) => void;
  onMeasureOverlayUpdate?: (data: MeasureOverlayData) => void;
  onTransitionUpdate?: (status: TransitionStatus) => void;
  onScaleBarUpdate?: (info: { label: string; widthPx: number }) => void;
  onPipelineChange?: (pipeline: RenderPipelineTier) => void;
  onContextLost?: (lost: boolean) => void;
}

interface ManagedMeshRecord {
  mesh: THREE.Mesh;
  partId: ChromosomePartId;
  strand: 1 | 2;
  baseOpacity: number;
  baseTransparent: boolean;
  baseEmissiveIntensity: number;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial;
  explodeOffset: THREE.Vector3;
}

interface TweenEntry {
  tag?: 'camera' | 'target' | 'focus';
  update: (now: number) => boolean;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Builds an organically sculpted mitotic chromatid arm with clustered chromatin-loop relief
 * and tapered centromere/telomere ends. UV.y runs 0 (centromere) → 1 (telomere).
 */
function createOrganicArmGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  tubularSegments: number,
  radialSegments: number,
  seed: number,
  isHierarchical: boolean,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Natural mitotic profile: pinched near centromere (t=0), plump body, rounded tip (t=1)
    let profile = 1.0;
    if (t < 0.16) {
      profile = 0.62 + 0.38 * Math.sin((t / 0.16) * (Math.PI / 2));
    } else if (t > 0.88) {
      profile = 0.86 + 0.14 * Math.cos(((t - 0.88) / 0.12) * (Math.PI / 2));
    }
    const baseR = baseRadius * profile;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);

      // Multi-harmonic relief suggesting radial chromatin loops (dampened for translucent shell)
      const amp = isHierarchical ? 0.035 : 0.085;
      const wave1 = Math.sin(theta * 5 + t * 24 + seed) * 0.45;
      const wave2 = Math.cos(theta * 9 - t * 39 + seed * 2.1) * 0.32;
      const wave3 = Math.sin(theta * 3 + t * 14 + seed * 0.7) * 0.23;
      const r = baseR * (1 + amp * (wave1 + wave2 + wave3));

      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(u, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Outward CCW winding: (d - a) × (b - a) aligns with +(cos*N + sin*B)
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export class ChromosomeScene {
  private container: HTMLElement;
  private callbacks: ChromosomeSceneCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private timer = new THREE.Timer();
  private rafId = 0;
  private disposed = false;

  // Lights
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private rimLight2: THREE.DirectionalLight;

  // Groups
  private bokehGroup = new THREE.Group();
  private bgParticles: THREE.Points | null = null;
  private bgParticleMat: THREE.PointsMaterial | null = null;
  private particleDotTex: THREE.CanvasTexture | null = null;
  private studySkyDome: THREE.Mesh | null = null;
  private studySkyTex: THREE.CanvasTexture | null = null;
  private clipGuideGroup = new THREE.Group();
  private scanRing: THREE.Mesh | null = null;
  private outgoingScanGroup = new THREE.Group();
  private scanDisposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };
  private scanPlaneOut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  private scanPlaneIn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private scanNormalWorld = new THREE.Vector3();
  private scanPointWorld = new THREE.Vector3();
  private scanWipeState: {
    start: number;
    duration: number;
    minY: number;
    maxY: number;
    label: string;
  } | null = null;
  private chromosomeGroup = new THREE.Group();
  private spindleGroup = new THREE.Group();
  private chromatid1Group = new THREE.Group();
  private chromatid2Group = new THREE.Group();
  private cohesinGroup = new THREE.Group();
  private mutationOverlayGroup = new THREE.Group();
  private measureGroup = new THREE.Group();
  private pdbGroup = new THREE.Group();
  private centrosomeLeft = new THREE.Group();
  private centrosomeRight = new THREE.Group();

  // State
  private experienceMode: ExperienceMode = 'learn';
  private themeBlend = 0; // 0 = learn daylight, 1 = lab darkfield
  private targetThemeBlend = 0;
  private morphology: MorphologyId = 'metacentric';
  private mutation: StructuralMutationId = 'normal';
  private visualMode: VisualModeId = 'sem';
  private assemblyState: AssemblyState = 'assembled';
  private activeFilter: FilterId = 'all';
  private labelsVisible = true;
  private spindleVisible = true;
  private thermalActive = true;
  private autoRotateActive = true;

  // Quality & Performance
  private autoDevice = detectAutoQualityTier();
  private qualitySetting: QualityTierSetting = 'auto';
  private effectiveTier: EffectiveQualityTier = 'high';
  private labDetailMode: LabDetailMode = 'auto';
  private activePipeline: RenderPipelineTier = 'three_procedural';
  private blenderCore: BlenderChromosomeCoreAssets | null = null;
  private blenderVisuals: BlenderLabVisualBundle | null = null;
  private blenderLoadRequested = false;
  private currentDpr = 1;
  private fpsFrames = 0;
  private fpsLastEmit = 0;
  private lowFpsAccumSec = 0;
  private highFpsAccumSec = 0;
  private viewOffset = { x: 0, y: 0 };
  private resizeObserver: ResizeObserver | null = null;
  private pressedKeys = new Set<string>();
  private cameraControlMode: CameraControlMode = 'orbit';
  private bloomPulseBoost = 0;
  private shakeTimer = 0;
  private builderFlashColor: THREE.Color | null = null;
  private builderFlashTimer = 0;
  private smoothedFocusDist = 52;
  private focusedAnchor: {
    partId: ChromosomePartId;
    localOffset: THREE.Vector3;
    prevRadialAngle: number | null;
    tweening: boolean;
  } | null = null;
  private tempFocusWorld = new THREE.Vector3();

  // Accessibility & Dual Chromosome Split View (1 WebGLRenderer via setViewport/setScissor)
  private colorblindMode = false;
  private comparePreset: ComparePresetId = 'off';
  private compareScene = new THREE.Scene();
  private compareRoot = new THREE.Group();
  private compareAmbient = new THREE.AmbientLight(0xdbeafe, 0.85);
  private compareHemi = new THREE.HemisphereLight(0xc7d2fe, 0x312e81, 0.65);
  private compareKey = new THREE.DirectionalLight(0xffffff, 1.55);
  private compareRim = new THREE.DirectionalLight(0xa78bfa, 1.25);
  private compareDisposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } = { geometries: [], materials: [], textures: [] };

  // Lazy on-demand 11 nm Nucleosome schematic preview (1 WebGLRenderer via setScissor + 2D blit)
  private nucleosomeScene = new THREE.Scene();
  private nucleosomeRoot = new THREE.Group();
  private nucleosomeCamera = new THREE.PerspectiveCamera(34, 264 / 164, 0.1, 30);
  private nucleosomeParts: BlenderNucleosomeSubmesh[] | null = null;
  private nucleosomeMaterials: THREE.Material[] = [];
  private nucleosomeAmbient = new THREE.AmbientLight(0xdbeafe, 0.9);
  private nucleosomeKey = new THREE.DirectionalLight(0xffffff, 1.85);
  private nucleosomeRimCyan = new THREE.DirectionalLight(0x38bdf8, 1.15);
  private nucleosomeRimViolet = new THREE.DirectionalLight(0xc084fc, 0.95);

  // Clip Plane & 3D Measurement Tool
  private clipPlaneState: ClipPlaneState = { enabled: false, axis: 'y', offset: 0, flipped: false };
  private clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  private measureMode: MeasureMode = 'off';
  private measurePointsLocal: THREE.Vector3[] = [];
  private measurePresetLabel: string | null = null;
  private customPdb: ParsedPdbStructure | null = null;
  private annotationInsets: { left: number; right: number } = { left: 44, right: 44 };
  private bottomSheetFraction = 0;
  private annotationDomUpdater: AnnotationDomUpdater | null = null;
  private measureOverlayDomUpdater: MeasurementOverlayUpdater | null = null;

  // Post-Processing Studio (Bloom, DoF, Env Reflection) — active in Mode Lab only
  private composer: EffectComposer | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bokehPass: BokehPass | null = null;
  private outputPass: OutputPass | null = null;
  private bloomEnabled = false;
  private bloomStrength = 0.36;
  private bloomThreshold = 0.72;
  private dofEnabled = false;
  private dofAperture = 0.00025;
  private envReflectionIntensity = 1.0;

  // Sub-part cycle, band highlight & transition progress
  private highlightedBandLabel: string | null = null;
  private cycleIndexByPart: Partial<Record<ChromosomePartId, number>> = {};
  private activeTransition: { title: string; stage: string; start: number; duration: number } | null = null;
  private lastScaleEmit = 0;

  // Textures cached across rebuilds
  private microBumpMap: THREE.CanvasTexture;
  private microRoughnessMap: THREE.CanvasTexture;
  private modelTextures: THREE.Texture[] = [];
  private modelGeometries: THREE.BufferGeometry[] = [];
  private extraModelMaterials: THREE.Material[] = [];
  private records: ManagedMeshRecord[] = [];
  private cohesinMeshes: THREE.Mesh[] = [];
  private spindleFibers: THREE.Mesh[] = [];
  private tweens: TweenEntry[] = [];
  private annotationAnchors: Partial<Record<ChromosomePartId, THREE.Vector3>> = {};
  private lastAnnotationEmit = 0;
  private projectedVec = new THREE.Vector3();

  // Interaction
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0, time: 0 };

  constructor(container: HTMLElement, callbacks: ChromosomeSceneCallbacks, initialMode: ExperienceMode) {
    this.container = container;
    this.callbacks = callbacks;
    this.experienceMode = initialMode;
    this.themeBlend = initialMode === 'lab' ? 1 : 0;
    this.targetThemeBlend = this.themeBlend;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(initialMode === 'lab' ? 0x06081a : 0xe9eefb, 0.0052);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 400);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.effectiveTier = resolveEffectiveTier(this.qualitySetting, this.autoDevice.tier);
    const profile = QUALITY_PROFILES[this.effectiveTier];
    this.currentDpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialMode === 'lab' ? 1.08 : 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Optional Post-Processing Studio (HalfFloatType HDR + MSAA + tier-scaled Bloom/DoF)
    this.setupPostProcessing(w, h);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = this.envReflectionIntensity;
    this.compareScene.environmentIntensity = this.envReflectionIntensity;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.0;
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 160;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.85);
    this.hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x312e81, 0.65);
    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    this.keyLight.position.set(-22, 32, 34);
    this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.68);
    this.fillLight.position.set(32, -16, 26);
    this.rimLight = new THREE.DirectionalLight(0xa78bfa, 1.25);
    this.rimLight.position.set(12, 28, -32);
    this.rimLight2 = new THREE.DirectionalLight(0xe879f9, 0.62);
    this.rimLight2.position.set(-24, -26, -24);

    this.scene.add(
      this.ambientLight,
      this.hemiLight,
      this.keyLight,
      this.fillLight,
      this.rimLight,
      this.rimLight2,
    );

    // Secondary scene rendered in the same WebGLRenderer via setViewport/setScissor for Split View
    this.compareScene.environment = this.envRT.texture;
    this.compareScene.fog = new THREE.FogExp2(initialMode === 'lab' ? 0x06081a : 0xe9eefb, 0.0045);
    this.compareKey.position.set(-22, 32, 34);
    this.compareRim.position.set(12, 28, -32);
    this.compareScene.add(
      this.compareAmbient,
      this.compareHemi,
      this.compareKey,
      this.compareRim,
      this.compareRoot,
    );

    // Isolated schematic 11 nm nucleosome preview scene (rendered on-demand via setScissor + 2D blit)
    this.nucleosomeCamera.position.set(0, 0.45, 4.9);
    this.nucleosomeCamera.lookAt(0, 0, 0);
    this.nucleosomeKey.position.set(-4, 5, 6);
    this.nucleosomeRimCyan.position.set(5, 2, -4);
    this.nucleosomeRimViolet.position.set(-4, -3, -5);
    this.nucleosomeScene.add(
      this.nucleosomeAmbient,
      this.nucleosomeKey,
      this.nucleosomeRimCyan,
      this.nucleosomeRimViolet,
      this.nucleosomeRoot,
    );

    const micro = createChromatinMicroTextures();
    this.microBumpMap = micro.bumpMap;
    this.microRoughnessMap = micro.roughnessMap;

    this.buildAmbientBokeh();
    this.scene.add(this.bokehGroup);
    this.buildStudySkyAndParticles();
    this.buildClipGuide();
    this.buildScanWipeVisuals();
    this.pdbGroup.visible = false;
    this.scene.add(this.pdbGroup);

    this.chromosomeGroup.rotation.z = 0.06;
    this.chromosomeGroup.add(
      this.chromatid1Group,
      this.chromatid2Group,
      this.cohesinGroup,
      this.mutationOverlayGroup,
      this.measureGroup,
    );
    this.scene.add(this.chromosomeGroup);
    this.scene.add(this.spindleGroup);

    this.applyThemeVisuals(this.themeBlend);
    this.syncCanvasDiagnostics();
    this.adjustCameraForViewport();
    this.rebuildModel();

    this.controls.addEventListener('start', this.handleControlsStart);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerCancel);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    window.addEventListener('keydown', this.handleNavKeyDown);
    window.addEventListener('keyup', this.handleNavKeyUp);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.timer.connect(document);
    this.animate();
  }

  private prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private buildStudySkyAndParticles(): void {
    // 1. Soft daylight gradient dome for Mode Belajar (mirrors DNA 3D studySkyDome)
    const skyCvs = document.createElement('canvas');
    skyCvs.width = 256;
    skyCvs.height = 256;
    const sCtx = skyCvs.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#cfe0ff');
      grad.addColorStop(0.42, '#e6eeff');
      grad.addColorStop(0.75, '#f2f5ff');
      grad.addColorStop(1.0, '#dde4f8');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
      const glow = sCtx.createRadialGradient(148, 92, 6, 148, 92, 118);
      glow.addColorStop(0.0, 'rgba(255,255,255,0.72)');
      glow.addColorStop(1.0, 'rgba(255,255,255,0)');
      sCtx.fillStyle = glow;
      sCtx.fillRect(0, 0, 256, 256);
    }
    const skyTex = new THREE.CanvasTexture(skyCvs);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.studySkyTex = skyTex;
    const skyGeo = new THREE.SphereGeometry(220, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      transparent: true,
      opacity: this.experienceMode === 'learn' ? 1 : 0,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(skyGeo, skyMat);
    dome.renderOrder = -12;
    this.studySkyDome = dome;
    this.scene.add(dome);

    // 2. Soft circular radial bokeh particle cloud (mirrors DNA 3D bgParticles)
    const count = this.effectiveTier === 'low' ? 60 : this.effectiveTier === 'medium' ? 110 : 170;
    const posArr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      posArr[i * 3] = (Math.random() - 0.5) * 115;
      posArr[i * 3 + 1] = (Math.random() - 0.5) * 90;
      posArr[i * 3 + 2] = -18 - Math.random() * 68;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const dotCvs = document.createElement('canvas');
    dotCvs.width = 64;
    dotCvs.height = 64;
    const dCtx = dotCvs.getContext('2d');
    if (dCtx) {
      const dg = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      dg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      dg.addColorStop(0.45, 'rgba(255,255,255,0.52)');
      dg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      dCtx.fillStyle = dg;
      dCtx.fillRect(0, 0, 64, 64);
    }
    const dotTex = new THREE.CanvasTexture(dotCvs);
    this.particleDotTex = dotTex;
    const pMat = new THREE.PointsMaterial({
      color: this.experienceMode === 'learn' ? 0x6366f1 : 0x818cf8,
      map: dotTex,
      size: this.experienceMode === 'learn' ? 0.85 : 0.72,
      transparent: true,
      opacity: this.experienceMode === 'learn' ? 0.22 : 0.34,
      blending: this.experienceMode === 'learn' ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.bgParticleMat = pMat;
    const pts = new THREE.Points(pGeo, pMat);
    pts.renderOrder = -8;
    this.bgParticles = pts;
    this.scene.add(pts);
  }

  private buildClipGuide(): void {
    this.clipGuideGroup.visible = false;
    const size = 20;
    const discGeo = new THREE.PlaneGeometry(size, size);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    const hs = size * 0.5;
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hs, -hs, 0),
      new THREE.Vector3(hs, -hs, 0),
      new THREE.Vector3(hs, hs, 0),
      new THREE.Vector3(-hs, hs, 0),
    ]);
    const borderMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });
    const border = new THREE.LineLoop(borderGeo, borderMat);
    this.clipGuideGroup.add(disc, border);
    this.clipGuideGroup.renderOrder = 35;
    this.scene.add(this.clipGuideGroup);
  }

  private updateClipGuide(): void {
    if (!this.clipPlaneState.enabled) {
      this.clipGuideGroup.visible = false;
      return;
    }
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const maxSpan =
      this.clipPlaneState.axis === 'y'
        ? Math.max(cfg.pLength, cfg.qLength) + 2
        : this.clipPlaneState.axis === 'x'
          ? 8.5
          : 3.5;
    const d = this.clipPlaneState.offset * maxSpan;
    this.clipGuideGroup.visible = true;
    this.clipGuideGroup.position.set(0, 0, 0);
    this.clipGuideGroup.rotation.set(0, 0, 0);
    if (this.clipPlaneState.axis === 'x') {
      this.clipGuideGroup.position.x = d;
      this.clipGuideGroup.rotation.y = Math.PI / 2;
    } else if (this.clipPlaneState.axis === 'y') {
      this.clipGuideGroup.position.y = d;
      this.clipGuideGroup.rotation.x = Math.PI / 2;
    } else {
      this.clipGuideGroup.position.z = d;
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
    this.rebuildModel();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerCancel = (): void => {
    this.pointerDownPos = { x: 0, y: 0, time: 0 };
  };

  private handleControlsStart = (): void => {
    this.focusedAnchor = null;
    this.cancelCameraTweens();
  };

  private cancelCameraTweens(): void {
    this.tweens = this.tweens.filter(
      (tw) => tw.tag !== 'camera' && tw.tag !== 'target' && tw.tag !== 'focus',
    );
  }

  private applyActiveEnvironment(): void {
    const useHdr = this.activePipeline === 'blender_hd' && this.blenderVisuals !== null;
    const envTex = useHdr ? this.blenderVisuals!.envTexture : this.envRT.texture;
    if (this.scene.environment !== envTex) {
      this.scene.environment = envTex;
    }
    if (this.compareScene.environment !== envTex) {
      this.compareScene.environment = envTex;
    }
    if (this.nucleosomeScene.environment !== envTex) {
      this.nucleosomeScene.environment = envTex;
    }
  }

  private syncCanvasDiagnostics(): void {
    const ds = this.renderer.domElement.dataset;
    ds.pipeline = this.activePipeline;
    ds.geomSource = this.activePipeline === 'blender_hd' ? 'blender' : 'procedural';
    ds.envSource = this.activePipeline === 'blender_hd' && this.blenderVisuals ? 'hdr' : 'room';
  }

  private handleNavKeyDown = (e: KeyboardEvent): void => {
    const tag = (document.activeElement as HTMLElement | null)?.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
      this.pressedKeys.add(e.code);
      return;
    }
    const isPan = e.shiftKey || this.cameraControlMode === 'pan';
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        this.stepCamera(isPan ? 'pan_up' : 'rotate_up');
        break;
      case 'ArrowDown':
        e.preventDefault();
        this.stepCamera(isPan ? 'pan_down' : 'rotate_down');
        break;
      case 'ArrowLeft':
        e.preventDefault();
        this.stepCamera(isPan ? 'pan_left' : 'rotate_left');
        break;
      case 'ArrowRight':
        e.preventDefault();
        this.stepCamera(isPan ? 'pan_right' : 'rotate_right');
        break;
      case '+':
      case '=':
        this.stepCamera('zoom_in');
        break;
      case '-':
      case '_':
        this.stepCamera('zoom_out');
        break;
    }
  };

  private handleNavKeyUp = (e: KeyboardEvent): void => {
    this.pressedKeys.delete(e.code);
  };

  public triggerBuilderFeedback(ok: boolean): void {
    this.shakeTimer = ok ? 0 : 0.36;
    this.builderFlashTimer = 0.42;
    this.builderFlashColor = new THREE.Color(ok ? 0x10b981 : 0xef4444);
    if (ok) this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.22);
  }

  private buildAmbientBokeh(): void {
    const colors = [0x1e1b4b, 0x312e81, 0x4c1d95, 0x164e63];
    for (let i = 0; i < 18; i++) {
      const r = 4.5 + (i % 5) * 2.6;
      const geo = new THREE.SphereGeometry(r, 14, 14);
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = (i / 18) * Math.PI * 2;
      mesh.position.set(
        Math.cos(angle) * (24 + (i % 4) * 10),
        Math.sin(angle * 1.7) * 28,
        -38 - (i % 6) * 8,
      );
      mesh.userData = { baseY: mesh.position.y, speed: 0.25 + (i % 5) * 0.08, phase: i * 1.3 };
      this.bokehGroup.add(mesh);
    }
  }

  public adjustCameraForViewport(): void {
    this.focusedAnchor = null;
    this.cancelCameraTweens();
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;

    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const effP = this.getEffectivePLength();
    const effQ = this.getEffectiveQLength();
    const showSat = cfg.hasSatellite && this.mutation !== 'rob_14_21';
    const extraDel = this.mutation === 'del_5p' ? 5.2 : 0;
    const topY = effP + (showSat ? cfg.satelliteOffset + 1.4 : 1.4) + extraDel;
    const botY = -(effQ + 1.2);
    const centerY = (topY + botY) / 2;
    const totalHeight = topY - botY;

    // Fit full chromosome height & width (centrosome-to-centrosome on narrow phones) with generous margin
    let fov = 38;
    let margin = 1.42;
    if (aspect < 0.6) {
      fov = 52;
      margin = 1.62;
    } else if (aspect < 0.85) {
      fov = 46;
      margin = 1.52;
    } else if (h <= 460) {
      fov = 40;
      margin = 1.72;
    } else if (aspect < 1.15) {
      fov = 42;
      margin = 1.44;
    }
    const halfFovRad = THREE.MathUtils.degToRad(fov / 2);
    const fitZHeight = ((totalHeight * margin) / 2) / Math.tan(halfFovRad);
    const spindleHalfWidth = 18.8;
    const fitZWidth = (spindleHalfWidth * 1.12) / Math.max(0.25, aspect * Math.tan(halfFovRad));
    const minDist = aspect < 0.6 ? 68 : aspect < 0.85 ? 58 : h <= 460 ? 58 : 52;
    const zDist = Math.max(minDist, fitZHeight, aspect < 0.85 ? fitZWidth : 0);

    this.camera.fov = fov;
    this.camera.position.set(0, centerY + 2.2, zDist);
    this.controls.target.set(0, centerY, 0);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  private setupPostProcessing(w: number, h: number): void {
    this.disposePostProcessing();
    const profile = QUALITY_PROFILES[this.effectiveTier];
    if (!profile.allowBloom && !profile.allowDof) {
      return;
    }
    try {
      this.composerRT = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        samples: profile.msaaSamples,
      });
      const composer = new EffectComposer(this.renderer, this.composerRT);
      composer.addPass(new RenderPass(this.scene, this.camera));

      if (profile.allowBloom) {
        const bw = Math.max(1, Math.floor(w * profile.bloomResolutionScale));
        const bh = Math.max(1, Math.floor(h * profile.bloomResolutionScale));
        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(bw, bh),
          this.bloomStrength,
          0.42,
          this.bloomThreshold,
        );
        bloomPass.enabled = this.bloomEnabled && this.experienceMode === 'lab';
        composer.addPass(bloomPass);
        this.bloomPass = bloomPass;
      }

      if (profile.allowDof) {
        const bokehPass = new BokehPass(this.scene, this.camera, {
          focus: this.smoothedFocusDist,
          aperture: this.dofAperture,
          maxblur: 0.0022,
        });
        bokehPass.enabled = this.dofEnabled && this.experienceMode === 'lab';
        composer.addPass(bokehPass);
        this.bokehPass = bokehPass;
      }

      const outputPass = new OutputPass();
      composer.addPass(outputPass);
      this.outputPass = outputPass;
      this.composer = composer;
    } catch {
      this.disposePostProcessing();
    }
  }

  private disposePostProcessing(): void {
    this.bloomPass?.dispose();
    this.bokehPass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.composerRT?.dispose();
    this.bloomPass = null;
    this.bokehPass = null;
    this.outputPass = null;
    this.composer = null;
    this.composerRT = null;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.autoDevice = detectAutoQualityTier(w, h);
    this.camera.aspect = w / h;
    this.applyCameraViewOffset(w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    if (this.bloomPass) {
      const scale = QUALITY_PROFILES[this.effectiveTier].bloomResolutionScale;
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(w * scale)),
        Math.max(1, Math.floor(h * scale)),
      );
    }
  };

  private applyCameraViewOffset(w: number, h: number): void {
    if (this.viewOffset.x === 0 && this.viewOffset.y === 0) {
      this.camera.clearViewOffset();
    } else {
      this.camera.setViewOffset(w, h, this.viewOffset.x, this.viewOffset.y, w, h);
    }
  }

  public setViewOffset(offsetX: number, offsetY: number): void {
    this.viewOffset = { x: offsetX, y: offsetY };
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.applyCameraViewOffset(w, h);
    this.camera.updateProjectionMatrix();
  }

  public setQualitySetting(setting: QualityTierSetting): void {
    this.qualitySetting = setting;
    this.effectiveTier = resolveEffectiveTier(setting, this.autoDevice.tier);
    const profile = QUALITY_PROFILES[this.effectiveTier];
    this.currentDpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled = profile.shadows;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.setupPostProcessing(w, h);
    this.syncPipeline();
    this.rebuildModel();
  }

  public setClipPlane(state: ClipPlaneState): void {
    this.clipPlaneState = state;
    if (!state.enabled) {
      this.renderer.clippingPlanes = [];
    } else {
      const cfg = MORPHOLOGY_CONFIGS[this.morphology];
      const maxSpan =
        state.axis === 'y'
          ? Math.max(cfg.pLength, cfg.qLength) + 2
          : state.axis === 'x'
            ? 8.5
            : 3.5;
      const sign = state.flipped ? 1 : -1;
      const normal =
        state.axis === 'x'
          ? new THREE.Vector3(sign, 0, 0)
          : state.axis === 'y'
            ? new THREE.Vector3(0, sign, 0)
            : new THREE.Vector3(0, 0, sign);
      this.clipPlane.set(normal, (state.flipped ? -1 : 1) * state.offset * maxSpan);
      this.renderer.clippingPlanes = [this.clipPlane];
    }
    this.updateClipGuide();
    // Render double-sided cross sections so sliced arms look solid instead of hollow shells
    for (const r of this.records) {
      if (r.partId === 'parm' || r.partId === 'qarm') {
        const nextSide = state.enabled ? THREE.DoubleSide : THREE.FrontSide;
        if (r.material.side !== nextSide) {
          r.material.side = nextSide;
          r.material.needsUpdate = true;
        }
      }
    }
  }

  public setMeasureMode(mode: MeasureMode): void {
    this.measureMode = mode;
    if (mode === 'off') {
      this.measurePointsLocal = [];
      this.measurePresetLabel = null;
      this.rebuildMeasureVisuals();
      const emptyResult: MeasurementResult = {
        mode: 'off',
        pointCount: 0,
        points: [],
        distanceUm: null,
        distanceABUm: null,
        distanceBCUm: null,
        angleDeg: null,
        presetLabel: null,
      };
      if (this.measureOverlayDomUpdater) {
        this.measureOverlayDomUpdater({ active: false, pins: [], badge: null });
      }
      this.callbacks.onMeasureOverlayUpdate?.({ active: false, pins: [], badge: null });
      this.callbacks.onMeasureUpdate?.(emptyResult);
    } else {
      this.measurePointsLocal = [];
      this.measurePresetLabel = null;
      this.rebuildMeasureVisuals();
      this.emitMeasureState();
    }
  }

  public clearMeasurements(): void {
    this.measurePointsLocal = [];
    this.measurePresetLabel = null;
    this.rebuildMeasureVisuals();
    this.emitMeasureState();
  }

  public applyMeasurePreset(preset: MeasurePresetId): void {
    const effP = this.getEffectivePLength();
    const effQ = this.getEffectiveQLength();
    this.measureMode = 'distance';
    if (preset === 'p_arm') {
      this.measurePresetLabel = 'Panjang Lengan p';
      this.measurePointsLocal = [
        new THREE.Vector3(-0.92, 0.25, 0.6),
        new THREE.Vector3(-(1.72 + effP * 0.085), effP, 0.6),
      ];
    } else if (preset === 'q_arm') {
      this.measurePresetLabel = 'Panjang Lengan q';
      this.measurePointsLocal = [
        new THREE.Vector3(0.92, -0.25, 0.6),
        new THREE.Vector3(1.88 + effQ * 0.095, -effQ, 0.6),
      ];
    } else if (preset === 'total_length') {
      this.measurePresetLabel = 'Panjang Total (p + q)';
      this.measurePointsLocal = [
        new THREE.Vector3(-(1.72 + effP * 0.085), effP, 0.8),
        new THREE.Vector3(-(1.88 + effQ * 0.095), -effQ, 0.8),
      ];
    } else {
      this.measurePresetLabel = 'Lebar Sentromer';
      this.measurePointsLocal = [
        new THREE.Vector3(-2.1, 0, 0.9),
        new THREE.Vector3(2.1, 0, 0.9),
      ];
    }
    this.rebuildMeasureVisuals();
    this.emitMeasureState();
  }

  private rebuildMeasureVisuals(): void {
    buildMeasure3DVisuals(this.measureGroup, this.measurePointsLocal, (g) => this.clearGroup(g));
  }

  private emitMeasureState(): void {
    const pts = this.measurePointsLocal;
    const slots: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    let distanceUm: number | null = null;
    let distanceABUm: number | null = null;
    let distanceBCUm: number | null = null;
    let angleDeg: number | null = null;
    if (pts.length >= 2) {
      distanceABUm = distanceToUm(pts[0], pts[1]);
    }
    if (pts.length >= 3) {
      distanceBCUm = distanceToUm(pts[1], pts[2]);
    }
    if (this.measureMode === 'distance' && pts.length >= 2) {
      distanceUm = distanceABUm;
    } else if (this.measureMode === 'angle' && pts.length >= 3) {
      angleDeg = angleDegreesABC(pts[0], pts[1], pts[2]);
    }
    this.callbacks.onMeasureUpdate?.({
      mode: this.measureMode,
      pointCount: pts.length,
      points: pts.map((p, i) => ({
        slot: slots[i] ?? 'A',
        label: formatMeasureLabel(p),
        umCoords: [
          Number((p.x * SCENE_UNITS_TO_UM).toFixed(2)),
          Number((p.y * SCENE_UNITS_TO_UM).toFixed(2)),
          Number((p.z * SCENE_UNITS_TO_UM).toFixed(2)),
        ],
      })),
      distanceUm,
      distanceABUm,
      distanceBCUm,
      angleDeg,
      presetLabel: this.measurePresetLabel,
    });
  }

  private emitMeasureOverlay(): void {
    if (this.measureMode === 'off' && this.measurePointsLocal.length === 0) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;

    const slots: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    const pins = this.measurePointsLocal.map((local, i) => {
      this.projectedVec.copy(local);
      this.chromosomeGroup.localToWorld(this.projectedVec);
      this.projectedVec.project(this.camera);
      return {
        slot: slots[i],
        x: (this.projectedVec.x * 0.5 + 0.5) * w,
        y: (-this.projectedVec.y * 0.5 + 0.5) * h,
        visible: this.projectedVec.z < 1,
      };
    });

    let badge: MeasureOverlayData['badge'] = null;
    if (this.measureMode === 'distance' && this.measurePointsLocal.length >= 2) {
      const mid = this.measurePointsLocal[0].clone().lerp(this.measurePointsLocal[1], 0.5);
      this.projectedVec.copy(mid);
      this.chromosomeGroup.localToWorld(this.projectedVec);
      this.projectedVec.project(this.camera);
      const um = distanceToUm(this.measurePointsLocal[0], this.measurePointsLocal[1]);
      badge = {
        text: `${um.toFixed(2)} µm`,
        x: (this.projectedVec.x * 0.5 + 0.5) * w,
        y: (-this.projectedVec.y * 0.5 + 0.5) * h,
        visible: this.projectedVec.z < 1,
      };
    } else if (this.measureMode === 'angle' && this.measurePointsLocal.length >= 3) {
      this.projectedVec.copy(this.measurePointsLocal[1]);
      this.chromosomeGroup.localToWorld(this.projectedVec);
      this.projectedVec.project(this.camera);
      const deg = angleDegreesABC(
        this.measurePointsLocal[0],
        this.measurePointsLocal[1],
        this.measurePointsLocal[2],
      );
      badge = {
        text: `${deg.toFixed(1)}°`,
        x: (this.projectedVec.x * 0.5 + 0.5) * w,
        y: (-this.projectedVec.y * 0.5 + 0.5) * h - 22,
        visible: this.projectedVec.z < 1,
      };
    }

    const payload: MeasureOverlayData = {
      active: this.measureMode !== 'off' || pins.length > 0,
      pins,
      badge,
    };
    if (this.measureOverlayDomUpdater) {
      this.measureOverlayDomUpdater(payload);
    } else {
      this.callbacks.onMeasureOverlayUpdate?.(payload);
    }
  }

  public setAnnotationDomUpdater(fn: AnnotationDomUpdater | null): void {
    this.annotationDomUpdater = fn;
  }

  public setMeasureOverlayDomUpdater(fn: MeasurementOverlayUpdater | null): void {
    this.measureOverlayDomUpdater = fn;
  }

  public setAnnotationInsets(insets: { left: number; right: number } | null): void {
    this.annotationInsets = insets ?? { left: 44, right: 44 };
  }

  public setBottomSheetFraction(fraction: number): void {
    this.bottomSheetFraction = THREE.MathUtils.clamp(fraction, 0, 0.85);
  }

  public setCustomPdb(pdb: ParsedPdbStructure | null): void {
    this.customPdb = pdb;
    this.clearGroup(this.pdbGroup);
    if (!pdb) {
      this.pdbGroup.visible = false;
      this.chromosomeGroup.visible = true;
      this.spindleGroup.visible = this.spindleVisible;
      this.adjustCameraForViewport();
      return;
    }

    const atomGeo = new THREE.IcosahedronGeometry(0.26, 1);
    const atomMat = new THREE.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.08,
      envMapIntensity: this.envReflectionIntensity,
    });
    const inst = new THREE.InstancedMesh(atomGeo, atomMat, pdb.atoms.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < pdb.atoms.length; i++) {
      const a = pdb.atoms[i];
      dummy.position.set(a.x, a.y, a.z);
      const rScale = a.element === 'P' ? 1.45 : a.isHetatm ? 1.2 : 1.0;
      dummy.scale.setScalar(rScale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      color.setHex(CPK_ELEMENT_COLORS[a.element] ?? 0x94a3b8);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.pdbGroup.add(inst);
    this.pdbGroup.rotation.set(0, 0, 0);
    this.pdbGroup.visible = true;
    this.chromosomeGroup.visible = false;
    this.spindleGroup.visible = false;
    if (this.annotationDomUpdater) {
      this.annotationDomUpdater([]);
    } else {
      this.callbacks.onAnnotationsUpdate([]);
    }
    this.animateVector(this.controls.target, new THREE.Vector3(0, 0, 0), 420, easeInOutCubic);
    this.animateVector(this.camera.position, new THREE.Vector3(0, 2, 34), 480, easeInOutCubic);
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dt = performance.now() - this.pointerDownPos.time;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dt > 420 || dist > 8) return;

    const hit = this.pickPartAt(e.clientX, e.clientY);
    if (!hit) return;

    if (this.measureMode !== 'off') {
      const localPt = this.chromosomeGroup.worldToLocal(hit.worldPoint.clone());
      const limit = this.measureMode === 'distance' ? 2 : 3;
      this.measurePresetLabel = null;
      if (this.measurePointsLocal.length >= limit) {
        this.measurePointsLocal = [localPt];
      } else {
        this.measurePointsLocal.push(localPt);
      }
      this.rebuildMeasureVisuals();
      this.emitMeasureState();
      return;
    }

    this.callbacks.onSelectPart(hit.partId);
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.16);
    const s0 = hit.mesh.scale.clone();
    const s1 = s0.clone().multiplyScalar(1.14);
    this.animateVector(hit.mesh.scale, s1, 140, easeOutBack, () => {
      this.animateVector(hit.mesh.scale, s0, 220, easeInOutCubic);
    });
    // Live radial focus toward exact tapped point (1:1 parity with DNA 3D focusDirectHit)
    this.focusWorldPoint(hit.partId, hit.worldPoint);
  };

  private focusWorldPoint(partId: ChromosomePartId, targetWorld: THREE.Vector3): void {
    this.chromosomeGroup.updateMatrixWorld(true);
    const localOffset = this.chromosomeGroup.worldToLocal(targetWorld.clone());
    const startTarget = this.controls.target.clone();
    const startPos = this.camera.position.clone();
    const startTime = performance.now();
    const dur = this.prefersReducedMotion() ? 120 : 620;
    const centerWorld = new THREE.Vector3();

    this.cancelCameraTweens();
    const anchor = {
      partId,
      localOffset,
      prevRadialAngle: null as number | null,
      tweening: true,
    };
    this.focusedAnchor = anchor;

    // Live-tracking tween: follows rotation & thermal drift throughout the zoom so
    // the camera lands squarely on the part with zero snap/shift when tracking begins.
    this.tweens.push({
      tag: 'focus',
      update: (now) => {
        if (this.focusedAnchor !== anchor) return true;
        const p = Math.min((now - startTime) / dur, 1);
        const e = easeInOutCubic(p);
        this.chromosomeGroup.updateMatrixWorld(true);
        this.tempFocusWorld.copy(anchor.localOffset).applyMatrix4(this.chromosomeGroup.matrixWorld);
        this.chromosomeGroup.getWorldPosition(centerWorld);
        const livePose = computeOutwardFocusPose(this.tempFocusWorld, centerWorld, 24);
        this.controls.target.lerpVectors(startTarget, livePose.target, e);
        this.camera.position.lerpVectors(startPos, livePose.position, e);
        if (p >= 1) {
          const rx = this.tempFocusWorld.x - centerWorld.x;
          const rz = this.tempFocusWorld.z - centerWorld.z;
          anchor.prevRadialAngle = Math.hypot(rx, rz) > 0.35 ? Math.atan2(rx, rz) : null;
          anchor.tweening = false;
          return true;
        }
        return false;
      },
    });
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const hit = this.pickPartAt(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    if (this.callbacks.onHoverPart) {
      this.callbacks.onHoverPart(hit ? hit.partId : null);
    }
  };

  private pickPartAt(
    clientX: number,
    clientY: number,
  ): { mesh: THREE.Mesh; partId: ChromosomePartId; worldPoint: THREE.Vector3 } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.customPdb) return null;
    const targets = this.records.map((r) => r.mesh).filter((m) => m.visible);
    const rawHits = this.raycaster.intersectObjects(targets, false);
    const hits = rawHits.filter((h) => {
      if (this.clipPlaneState.enabled && this.clipPlane.distanceToPoint(h.point) < -0.05) {
        return false;
      }
      const mat = (h.object as THREE.Mesh).material;
      if (
        mat &&
        !Array.isArray(mat) &&
        mat.transparent &&
        mat.opacity < 0.08
      ) {
        return false;
      }
      return true;
    });
    if (hits.length === 0) return null;

    const first = hits[0];
    const rec = this.records.find((r) => r.mesh === first.object);
    if (!rec) return null;

    // Detect click directly on a Giemsa dark G-band on an arm texture
    if ((rec.partId === 'parm' || rec.partId === 'qarm') && first.uv) {
      const cfg = MORPHOLOGY_CONFIGS[this.morphology];
      const bands = rec.partId === 'parm' ? cfg.pBands : cfg.qBands;
      const t = first.uv.y;
      const onBand = bands.some((b) => b.stain !== 'gneg' && t >= b.tStart && t <= b.tEnd);
      if (onBand && this.activeFilter === 'bands') {
        return { mesh: rec.mesh, partId: 'bands', worldPoint: first.point };
      }
      if (onBand && first.uv.y > 0.05 && first.uv.y < 0.95 && this.visualMode === 'fluorescent') {
        return { mesh: rec.mesh, partId: 'bands', worldPoint: first.point };
      }
    }

    return { mesh: rec.mesh, partId: rec.partId, worldPoint: first.point };
  }

  private animateVector(
    target: THREE.Vector3 | THREE.Euler,
    dest: { x?: number; y?: number; z?: number },
    durationMs: number,
    easing: (t: number) => number = easeInOutCubic,
    onDone?: () => void,
    tag?: 'camera' | 'target' | 'focus',
  ): void {
    const startX = target.x;
    const startY = target.y;
    const startZ = target.z;
    const destX = dest.x ?? startX;
    const destY = dest.y ?? startY;
    const destZ = dest.z ?? startZ;
    const start = performance.now();

    if (tag) {
      this.tweens = this.tweens.filter((tw) => tw.tag !== tag);
    }

    this.tweens.push({
      tag,
      update: (now) => {
        const p = Math.min((now - start) / durationMs, 1);
        const e = easing(p);
        target.x = startX + (destX - startX) * e;
        target.y = startY + (destY - startY) * e;
        target.z = startZ + (destZ - startZ) * e;
        if (p >= 1) {
          onDone?.();
          return true;
        }
        return false;
      },
    });
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private registerMesh(
    mesh: THREE.Mesh,
    partId: ChromosomePartId,
    strand: 1 | 2,
    explodeOffset: THREE.Vector3,
    material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial,
  ): void {
    mesh.userData = { ...mesh.userData, partId, strand };
    const baseEmissiveIntensity =
      'emissiveIntensity' in material ? material.emissiveIntensity : 0;
    this.records.push({
      mesh,
      partId,
      strand,
      baseOpacity: material.opacity,
      baseTransparent: material.transparent,
      baseEmissiveIntensity,
      basePos: mesh.position.clone(),
      baseRot: mesh.rotation.clone(),
      material,
      explodeOffset,
    });
  }

  private disposeModelResources(): void {
    for (const r of this.records) {
      r.material.dispose();
    }
    this.records = [];
    for (const m of this.extraModelMaterials) {
      m.dispose();
    }
    this.extraModelMaterials = [];
    this.cohesinMeshes = [];
    this.spindleFibers = [];
    for (const g of this.modelGeometries) {
      g.dispose();
    }
    this.modelGeometries = [];
    for (const t of this.modelTextures) {
      t.dispose();
    }
    this.modelTextures = [];
  }

  public rebuildModel(): void {
    this.tweens = [];
    this.clearGroup(this.chromatid1Group);
    this.clearGroup(this.chromatid2Group);
    this.clearGroup(this.cohesinGroup);
    this.clearGroup(this.mutationOverlayGroup);
    this.clearGroup(this.spindleGroup);
    this.disposeModelResources();

    this.chromatid1Group.position.set(0, 0, 0);
    this.chromatid2Group.position.set(0, 0, 0);
    this.chromatid1Group.rotation.set(0, 0, 0);
    this.chromatid2Group.rotation.set(0, 0, 0);
    this.assemblyState = 'assembled';

    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const studyLight = this.experienceMode === 'learn';

    const pTex = createArmColorTexture('p', cfg.pBands, this.visualMode, studyLight, this.colorblindMode);
    const qTex = createArmColorTexture('q', cfg.qBands, this.visualMode, studyLight, this.colorblindMode);
    this.modelTextures.push(pTex, qTex);

    this.buildChromatidBranch(-1, pTex, qTex, studyLight);
    this.buildChromatidBranch(1, pTex, qTex, studyLight);
    this.buildMutationOverlays(studyLight);
    this.buildSpindleSystem(studyLight);

    const effP = this.getEffectivePLength();
    const effQ = this.getEffectiveQLength();
    const showSat = cfg.hasSatellite && this.mutation !== 'rob_14_21';

    // Update annotation anchor positions spread cleanly outside arms to minimize collisions
    this.annotationAnchors = {
      parm: new THREE.Vector3(-4.4, effP * 0.58 + 0.5, 0),
      qarm: new THREE.Vector3(4.8, -effQ * 0.56, 0),
      centromere: new THREE.Vector3(4.2, 0.8, 0.8),
      kinetochore: new THREE.Vector3(-5.0, -0.6, 0.35),
      telomere: showSat
        ? new THREE.Vector3(5.4, -effQ - 0.15, 0)
        : new THREE.Vector3(-4.4, effP + 0.9, 0),
      satellite: showSat ? new THREE.Vector3(-5.8, effP + cfg.satelliteOffset, 0) : undefined,
    };

    this.spindleGroup.visible = this.spindleVisible;
    this.applyFilter(this.activeFilter);
    this.setClipPlane(this.clipPlaneState);
    for (const r of this.records) {
      if ('envMapIntensity' in r.material) {
        r.material.envMapIntensity = this.envReflectionIntensity;
      }
    }
    this.adjustCameraForViewport();
  }

  private getEffectivePLength(): number {
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    if (this.mutation === 'del_5p') return Math.max(3.1, cfg.pLength * 0.48);
    if (this.mutation === 'rob_14_21') return 14.2; // Fused Chr 14q arm
    return cfg.pLength;
  }

  private getEffectiveQLength(): number {
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    if (this.mutation === 'rob_14_21') return 11.4; // Fused Chr 21q arm
    if (this.mutation === 't_9_22') return Math.max(10.8, cfg.qLength * 0.62); // Shortened der(22) Philadelphia
    return cfg.qLength;
  }

  private buildMutationOverlays(studyLight: boolean): void {
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const effP = this.getEffectivePLength();
    const effQ = this.getEffectiveQLength();
    const rad = cfg.radius;

    if (this.mutation === 'del_5p') {
      // Glowing red breakpoint collar + detached fading ghost 5p15.2 segment floating above both arms
      for (const sideSign of [-1, 1] as const) {
        const breakGeo = new THREE.TorusGeometry(rad * 0.98, 0.14, 12, 28);
        breakGeo.rotateX(Math.PI / 2);
        this.modelGeometries.push(breakGeo);
        const breakMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: new THREE.Color(0xdc2626),
          emissiveIntensity: studyLight ? 0.55 : 0.95,
          roughness: 0.25,
        });
        const breakRing = new THREE.Mesh(breakGeo, breakMat);
        breakRing.position.set(sideSign * (1.72 + effP * 0.085), effP + 0.12, 0);
        this.mutationOverlayGroup.add(breakRing);
        this.registerMesh(breakRing, 'parm', sideSign < 0 ? 1 : 2, new THREE.Vector3(0, 2, 0), breakMat);

        const ghostLen = Math.max(2.6, cfg.pLength - effP);
        const ghostGeo = new THREE.CylinderGeometry(rad * 0.86, rad * 0.9, ghostLen, 20);
        this.modelGeometries.push(ghostGeo);
        const ghostMat = new THREE.MeshStandardMaterial({
          color: 0xfca5a5,
          emissive: new THREE.Color(0xef4444),
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        const ghost = new THREE.Mesh(ghostGeo, ghostMat);
        ghost.position.set(sideSign * (2.35 + cfg.pLength * 0.1), effP + ghostLen * 0.72 + 1.6, 0.35);
        ghost.rotation.z = -sideSign * 0.24;
        this.mutationOverlayGroup.add(ghost);
        this.registerMesh(ghost, 'parm', sideSign < 0 ? 1 : 2, new THREE.Vector3(0, 4, 0), ghostMat);

        // Lost telomere ghost cap
        const gCapGeo = new THREE.SphereGeometry(rad * 0.78, 18, 14);
        gCapGeo.scale(1, 0.65, 1);
        this.modelGeometries.push(gCapGeo);
        const gCapMat = new THREE.MeshStandardMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        });
        const gCap = new THREE.Mesh(gCapGeo, gCapMat);
        gCap.position.set(
          ghost.position.x + sideSign * (Math.sin(0.24) * (ghostLen * 0.52)),
          ghost.position.y + ghostLen * 0.52,
          0.35,
        );
        this.mutationOverlayGroup.add(gCap);
        this.registerMesh(gCap, 'telomere', sideSign < 0 ? 1 : 2, new THREE.Vector3(0, 5, 0), gCapMat);
      }
    } else if (this.mutation === 'inv_9') {
      // Glowing violet pericentric inversion bracket collars around p11–cen–q13
      for (const yPos of [effP * 0.36, -effQ * 0.20]) {
        const invGeo = new THREE.TorusGeometry(rad * 2.25, 0.12, 12, 42);
        invGeo.rotateX(Math.PI / 2);
        this.modelGeometries.push(invGeo);
        const invMat = new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: new THREE.Color(0x9333ea),
          emissiveIntensity: studyLight ? 0.45 : 0.85,
          transparent: true,
          opacity: 0.88,
        });
        const ring = new THREE.Mesh(invGeo, invMat);
        ring.position.set(0, yPos, 0);
        this.mutationOverlayGroup.add(ring);
        this.registerMesh(ring, 'centromere', 1, new THREE.Vector3(0, 0, 5), invMat);
      }
    } else if (this.mutation === 'rob_14_21') {
      // Fusion seam highlight between Chr 14q (upper arm) and Chr 21q (lower arm)
      const seamGeo = new THREE.TorusGeometry(rad * 1.95, 0.15, 12, 36);
      seamGeo.rotateX(Math.PI / 2);
      this.modelGeometries.push(seamGeo);
      const seamMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: studyLight ? 0.5 : 0.9,
      });
      const seam = new THREE.Mesh(seamGeo, seamMat);
      this.mutationOverlayGroup.add(seam);
      this.registerMesh(seam, 'centromere', 1, new THREE.Vector3(0, 0, 5), seamMat);
    } else if (this.mutation === 't_9_22') {
      // Bright rose/magenta translocated 9q34.1 tip closely matching the curved q-arm shaft + BCR::ABL1 ring
      for (const sideSign of [-1, 1] as const) {
        const subCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sideSign * (1.78 + effQ * 0.07), -effQ * 0.72, 0.14),
          new THREE.Vector3(sideSign * (1.84 + effQ * 0.085), -effQ * 0.87, 0.06),
          new THREE.Vector3(sideSign * (1.88 + effQ * 0.095), -effQ * 0.99, 0),
        ]);
        const segGeo = new THREE.TubeGeometry(subCurve, 14, rad * 0.85, 22, false);
        this.modelGeometries.push(segGeo);
        const segMat = new THREE.MeshPhysicalMaterial({
          color: 0xec4899,
          emissive: new THREE.Color(0xdb2777),
          emissiveIntensity: studyLight ? 0.28 : 0.58,
          roughness: 0.42,
          clearcoat: 0.45,
        });
        const seg = new THREE.Mesh(segGeo, segMat);
        this.mutationOverlayGroup.add(seg);
        this.registerMesh(seg, 'qarm', sideSign < 0 ? 1 : 2, new THREE.Vector3(sideSign * 4, -4, 0), segMat);

        const fusionGeo = new THREE.TorusGeometry(rad * 0.92, 0.14, 12, 28);
        fusionGeo.rotateX(Math.PI / 2);
        this.modelGeometries.push(fusionGeo);
        const fusionMat = new THREE.MeshStandardMaterial({
          color: 0xf472b6,
          emissive: new THREE.Color(0xe11d48),
          emissiveIntensity: studyLight ? 0.55 : 0.92,
        });
        const fusionRing = new THREE.Mesh(fusionGeo, fusionMat);
        fusionRing.position.set(sideSign * (1.78 + effQ * 0.07), -effQ * 0.72, 0.14);
        this.mutationOverlayGroup.add(fusionRing);
        this.registerMesh(fusionRing, 'qarm', sideSign < 0 ? 1 : 2, new THREE.Vector3(sideSign * 4, -4, 0), fusionMat);
      }
    }
  }

  private buildChromatidBranch(
    sideSign: -1 | 1,
    pTex: THREE.CanvasTexture,
    qTex: THREE.CanvasTexture,
    studyLight: boolean,
  ): void {
    const group = sideSign < 0 ? this.chromatid1Group : this.chromatid2Group;
    const strand: 1 | 2 = sideSign < 0 ? 1 : 2;
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const effP = this.getEffectivePLength();
    const effQ = this.getEffectiveQLength();
    const showSatellite = cfg.hasSatellite && this.mutation !== 'rob_14_21';
    const rad = cfg.radius;
    const isHier = this.visualMode === 'hierarchical';
    const isFluor = this.visualMode === 'fluorescent';

    const waistX = sideSign * 0.92;
    const pTopX = sideSign * (1.72 + effP * 0.085);
    const qBotX = sideSign * (1.88 + effQ * 0.095);

    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(waistX, 0.25, 0),
      new THREE.Vector3(sideSign * 1.48, effP * 0.40, sideSign * 0.14),
      new THREE.Vector3(pTopX, effP, -sideSign * 0.10),
    ]);

    const qCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(waistX, -0.25, 0),
      new THREE.Vector3(sideSign * 1.56, -effQ * 0.36, -sideSign * 0.16),
      new THREE.Vector3(sideSign * (1.78 + effQ * 0.07), -effQ * 0.72, sideSign * 0.14),
      new THREE.Vector3(qBotX, -effQ, 0),
    ]);

    // p-arm (Blender 5.2.3 LTS sculpted chromatin loops in blender_hd mode; procedural Three.js otherwise)
    const profile = QUALITY_PROFILES[this.effectiveTier];
    const useBlender = this.activePipeline === 'blender_hd' && this.blenderCore !== null;
    const pbr = useBlender && this.blenderVisuals ? this.blenderVisuals.maps : null;
    const armNormalMap = pbr
      ? isFluor
        ? pbr.giemsaBandNormal
        : pbr.chromatinLoopNormal
      : undefined;
    const armRoughMap = pbr
      ? isFluor
        ? pbr.giemsaBandRoughness
        : pbr.chromatinLoopRoughness
      : this.microRoughnessMap;
    const armNormalScale = pbr
      ? new THREE.Vector2(isHier ? 0.35 : isFluor ? 0.72 : 0.85, isHier ? 0.35 : isFluor ? 0.72 : 0.85)
      : undefined;
    const pGeo = useBlender
      ? deformArmAlongCurve(this.blenderCore!.armLooped, pCurve, rad, isHier)
      : createOrganicArmGeometry(
          pCurve,
          rad,
          profile.tubularSegmentsP,
          profile.radialSegments,
          sideSign * 1.7 + 0.5,
          isHier,
        );
    this.modelGeometries.push(pGeo);
    const pMatParams: THREE.MeshPhysicalMaterialParameters = {
      vertexColors: Boolean(pGeo.attributes.color),
      ...(pbr
        ? { normalMap: armNormalMap, normalScale: armNormalScale }
        : { bumpMap: this.microBumpMap, bumpScale: isHier ? 0.015 : useBlender ? 0.05 : 0.07 }),
      roughnessMap: armRoughMap,
      roughness: pbr ? (isFluor ? 0.76 : isHier ? 0.82 : 0.96) : isFluor ? 0.34 : 0.62,
      metalness: isFluor ? 0.06 : 0.03,
      clearcoat: isFluor ? 0.42 : studyLight ? 0.25 : 0.16,
      clearcoatRoughness: pbr ? 0.52 : 0.45,
      emissive: new THREE.Color(
        this.mutation === 'rob_14_21'
          ? 0x0284c7
          : isFluor
            ? 0x0c4a6e
            : isHier
              ? 0x4c1d95
              : 0x090b1d,
      ),
      emissiveIntensity: isFluor ? 0.32 : isHier ? 0.2 : studyLight ? 0.04 : 0.11,
      transparent: isHier,
      opacity: isHier ? 0.32 : 1.0,
      depthWrite: !isHier,
    };
    if (this.mutation === 'rob_14_21') {
      pMatParams.color = 0x38bdf8;
    } else {
      pMatParams.map = pTex;
    }
    const pMat = new THREE.MeshPhysicalMaterial(pMatParams);
    const pMesh = new THREE.Mesh(pGeo, pMat);
    group.add(pMesh);
    this.registerMesh(pMesh, 'parm', strand, new THREE.Vector3(sideSign * 3.8, 3.6, 0), pMat);

    // q-arm
    const qGeo = useBlender
      ? deformArmAlongCurve(this.blenderCore!.armLooped, qCurve, rad, isHier)
      : createOrganicArmGeometry(
          qCurve,
          rad,
          profile.tubularSegmentsQ,
          profile.radialSegments,
          sideSign * 3.1 + 1.2,
          isHier,
        );
    this.modelGeometries.push(qGeo);
    const qMatParams: THREE.MeshPhysicalMaterialParameters = {
      vertexColors: Boolean(qGeo.attributes.color),
      ...(pbr
        ? { normalMap: armNormalMap, normalScale: armNormalScale }
        : { bumpMap: this.microBumpMap, bumpScale: isHier ? 0.015 : useBlender ? 0.05 : 0.07 }),
      roughnessMap: armRoughMap,
      roughness: pbr ? (isFluor ? 0.76 : isHier ? 0.82 : 0.96) : isFluor ? 0.34 : 0.62,
      metalness: isFluor ? 0.06 : 0.03,
      clearcoat: isFluor ? 0.42 : studyLight ? 0.25 : 0.16,
      clearcoatRoughness: pbr ? 0.52 : 0.45,
      emissive: new THREE.Color(
        this.mutation === 'rob_14_21'
          ? 0xb45309
          : isFluor
            ? 0x1e3a8a
            : isHier
              ? 0x164e63
              : 0x090b1d,
      ),
      emissiveIntensity: isFluor ? 0.32 : isHier ? 0.2 : studyLight ? 0.04 : 0.11,
      transparent: isHier,
      opacity: isHier ? 0.32 : 1.0,
      depthWrite: !isHier,
    };
    if (this.mutation === 'rob_14_21') {
      qMatParams.color = 0xf59e0b;
    } else {
      qMatParams.map = qTex;
    }
    const qMat = new THREE.MeshPhysicalMaterial(qMatParams);
    const qMesh = new THREE.Mesh(qGeo, qMat);
    group.add(qMesh);
    this.registerMesh(qMesh, 'qarm', strand, new THREE.Vector3(sideSign * 4.2, -4.4, 0), qMat);

    // Hierarchical mode internal spiral staircase condensin scaffold + nested loop rings
    if (isHier) {
      this.addHierarchicalScaffold(group, pCurve, effP, strand, sideSign, 0xa855f7, 'parm');
      this.addHierarchicalScaffold(group, qCurve, effQ, strand, sideSign, 0x22d3ee, 'qarm');
    }

    // Subtle flush G-band marker collars (so "bands" filter isolates bands clearly without floating sleeves)
    this.addBandHighlightRings(group, pCurve, cfg.pBands, rad, strand, sideSign, 'parm');
    this.addBandHighlightRings(group, qCurve, cfg.qBands, rad, strand, sideSign, 'qarm');

    // Primary constriction centromere core
    const cenGeo = new THREE.SphereGeometry(rad * 0.68, 24, 24);
    cenGeo.scale(1.08, 1.38, 0.90);
    this.modelGeometries.push(cenGeo);
    const cenMat = new THREE.MeshPhysicalMaterial({
      color: this.colorblindMode
        ? getPartColorNum('centromere', true)
        : isHier
          ? 0x10b981
          : 0xf59e0b,
      roughness: 0.35,
      metalness: 0.12,
      clearcoat: 0.55,
      bumpMap: this.microBumpMap,
      bumpScale: 0.04,
      emissive: new THREE.Color(
        this.colorblindMode
          ? getPartColorNum('centromere', true)
          : isHier
            ? 0x047857
            : 0xb45309,
      ),
      emissiveIntensity: studyLight ? 0.14 : 0.36,
    });
    const cenMesh = new THREE.Mesh(cenGeo, cenMat);
    cenMesh.position.set(waistX * 0.85, 0, 0);
    group.add(cenMesh);
    this.registerMesh(cenMesh, 'centromere', strand, new THREE.Vector3(sideSign * 1.4, 0, 5.2), cenMat);

    // Twin cohesin rings bridging the sister chromatids (Blender tri-partite SMC1/SMC3-RAD21 in HD mode)
    if (strand === 1) {
      for (const tilt of [-0.22, 0.22]) {
        let ringGeo: THREE.BufferGeometry;
        if (useBlender) {
          ringGeo = this.blenderCore!.cohesinRing.clone();
          ringGeo.scale(rad * 0.86, rad * 0.80, rad * 0.80);
        } else {
          ringGeo = new THREE.TorusGeometry(rad * 0.78, 0.14, 14, 34);
          ringGeo.rotateY(Math.PI / 2);
        }
        this.modelGeometries.push(ringGeo);
        const ringMat = new THREE.MeshPhysicalMaterial({
          color: 0xfbbf24,
          vertexColors: Boolean(ringGeo.attributes.color),
          ...(pbr
            ? {
                normalMap: pbr.kinetochoreMetalNormal,
                normalScale: new THREE.Vector2(0.55, 0.55),
                roughnessMap: pbr.kinetochoreMetalRoughness,
                roughness: 0.92,
              }
            : { roughness: 0.28 }),
          metalness: 0.26,
          clearcoat: 0.52,
          emissive: new THREE.Color(0xd97706),
          emissiveIntensity: studyLight ? 0.15 : 0.36,
          transparent: true,
          opacity: 0.96,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.z = tilt;
        this.cohesinGroup.add(ringMesh);
        this.cohesinMeshes.push(ringMesh);
        this.registerMesh(ringMesh, 'centromere', strand, new THREE.Vector3(0, 0, 6.4), ringMat);
      }
    }

    // Trilaminar kinetochore (Blender sculpted CENP-C/T + KMN + Ndc80 fibrils in HD mode)
    const kinX = waistX + sideSign * (rad * 0.72);
    if (useBlender) {
      const kinGeo = this.blenderCore!.kinetochoreTrilaminar.clone();
      this.modelGeometries.push(kinGeo);
      const kinMat = new THREE.MeshPhysicalMaterial({
        color: getPartColorNum('kinetochore', this.colorblindMode),
        vertexColors: Boolean(kinGeo.attributes.color),
        ...(pbr
          ? {
              normalMap: pbr.kinetochoreMetalNormal,
              normalScale: new THREE.Vector2(0.6, 0.6),
              roughnessMap: pbr.kinetochoreMetalRoughness,
              roughness: 0.92,
            }
          : { roughness: 0.28 }),
        metalness: 0.24,
        clearcoat: 0.55,
        emissive: new THREE.Color(this.colorblindMode ? 0x993e00 : 0xdc2626),
        emissiveIntensity: studyLight ? 0.16 : 0.36,
      });
      const kinMesh = new THREE.Mesh(kinGeo, kinMat);
      kinMesh.position.set(waistX + sideSign * (rad * 0.46), 0, 0);
      kinMesh.rotation.y = sideSign < 0 ? Math.PI : 0;
      group.add(kinMesh);
      this.registerMesh(kinMesh, 'kinetochore', strand, new THREE.Vector3(sideSign * 6.2, 0, 2.8), kinMat);
    } else {
      const kinInnerGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.20, 24);
      kinInnerGeo.rotateZ(Math.PI / 2);
      this.modelGeometries.push(kinInnerGeo);
      const kinInnerMat = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        roughness: 0.42,
        metalness: 0.18,
        emissive: new THREE.Color(0x7f1d1d),
        emissiveIntensity: studyLight ? 0.12 : 0.3,
      });
      const kinInner = new THREE.Mesh(kinInnerGeo, kinInnerMat);
      kinInner.position.set(kinX, 0, 0);
      group.add(kinInner);
      this.registerMesh(kinInner, 'kinetochore', strand, new THREE.Vector3(sideSign * 5.6, 0, 2.5), kinInnerMat);

      const kinOuterGeo = new THREE.CylinderGeometry(0.58, 0.72, 0.24, 24);
      kinOuterGeo.rotateZ(Math.PI / 2);
      this.modelGeometries.push(kinOuterGeo);
      const kinOuterMat = new THREE.MeshPhysicalMaterial({
        color: getPartColorNum('kinetochore', this.colorblindMode),
        roughness: 0.24,
        metalness: 0.24,
        clearcoat: 0.75,
        emissive: new THREE.Color(this.colorblindMode ? 0x993e00 : 0xdc2626),
        emissiveIntensity: studyLight ? 0.18 : 0.48,
      });
      const kinOuter = new THREE.Mesh(kinOuterGeo, kinOuterMat);
      kinOuter.position.set(kinX + sideSign * 0.30, 0, 0);
      group.add(kinOuter);
      this.registerMesh(kinOuter, 'kinetochore', strand, new THREE.Vector3(sideSign * 6.5, 0, 3.0), kinOuterMat);
    }

    // Telomere protective cap + T-loop motif:
    // Biologically, on acrocentric chromosomes the NOR stalk + satellite lie distal to the short p-arm,
    // so the terminal telomere caps the outer tip of the satellite. In del(5)(p15.2) the terminal cap is lost.
    if (!showSatellite && this.mutation !== 'del_5p') {
      this.addTelomereCap(group, pCurve.getPointAt(1), 1, rad, strand, sideSign, studyLight);
    }
    this.addTelomereCap(group, qCurve.getPointAt(1), -1, rad, strand, sideSign, studyLight);

    // Acrocentric NOR secondary constriction stalk + trabant satellite body + terminal telomere
    // Stalk penetrates slightly into both the p-arm end and the satellite base to prevent any gap.
    if (showSatellite) {
      const pEnd = pCurve.getPointAt(1);
      if (useBlender) {
        const satGroupGeo = this.blenderCore!.norSatellite.clone();
        const scaleY = cfg.satelliteOffset / 1.92;
        const scaleXZ = rad / 1.05;
        satGroupGeo.scale(scaleXZ, scaleY, scaleXZ);
        this.modelGeometries.push(satGroupGeo);
        const satMat = new THREE.MeshPhysicalMaterial({
          color: this.colorblindMode ? getPartColorNum('satellite', true) : 0x34d399,
          vertexColors: Boolean(satGroupGeo.attributes.color),
          ...(pbr
            ? {
                normalMap: pbr.kinetochoreMetalNormal,
                normalScale: new THREE.Vector2(0.5, 0.5),
                roughnessMap: pbr.kinetochoreMetalRoughness,
                roughness: 0.96,
              }
            : { roughness: 0.34 }),
          metalness: 0.08,
          clearcoat: 0.38,
          emissive: new THREE.Color(this.colorblindMode ? 0x00664a : 0x059669),
          emissiveIntensity: studyLight ? 0.12 : 0.28,
        });
        const satMesh = new THREE.Mesh(satGroupGeo, satMat);
        satMesh.position.set(pEnd.x, pEnd.y - 0.18, pEnd.z);
        satMesh.rotation.z = -sideSign * 0.08;
        group.add(satMesh);
        this.registerMesh(satMesh, 'satellite', strand, new THREE.Vector3(sideSign * 3.2, 4.8, 0), satMat);

        this.addTelomereCap(
          group,
          new THREE.Vector3(
            pEnd.x + sideSign * (0.18 * scaleY),
            pEnd.y + cfg.satelliteOffset * 1.10,
            pEnd.z,
          ),
          1,
          rad * 0.60,
          strand,
          sideSign,
          studyLight,
        );
      } else {
        const satPos = new THREE.Vector3(
          pEnd.x + sideSign * 0.24,
          pEnd.y + cfg.satelliteOffset * 0.92,
          pEnd.z,
        );
        const stalkCurve = new THREE.CatmullRomCurve3([
          pEnd.clone().add(new THREE.Vector3(0, -0.35, 0)),
          pEnd.clone().lerp(satPos, 0.5).add(new THREE.Vector3(sideSign * 0.06, 0, 0)),
          satPos.clone().add(new THREE.Vector3(0, -0.15, 0)),
        ]);
        const stalkGeo = new THREE.TubeGeometry(stalkCurve, 12, 0.20, 14, false);
        this.modelGeometries.push(stalkGeo);
        const stalkMat = new THREE.MeshStandardMaterial({
          color: getPartColorNum('satellite', this.colorblindMode),
          roughness: 0.38,
          emissive: new THREE.Color(this.colorblindMode ? 0x00664a : 0x047857),
          emissiveIntensity: studyLight ? 0.1 : 0.28,
        });
        const stalk = new THREE.Mesh(stalkGeo, stalkMat);
        group.add(stalk);
        this.registerMesh(stalk, 'satellite', strand, new THREE.Vector3(sideSign * 3.0, 4.2, 0), stalkMat);

        const satGeo = new THREE.SphereGeometry(rad * 0.56, 22, 22);
        satGeo.scale(1.05, 0.92, 0.95);
        this.modelGeometries.push(satGeo);
        const satMat = new THREE.MeshPhysicalMaterial({
          color: this.colorblindMode ? getPartColorNum('satellite', true) : 0x34d399,
          roughness: 0.32,
          metalness: 0.1,
          clearcoat: 0.45,
          bumpMap: this.microBumpMap,
          bumpScale: 0.05,
          emissive: new THREE.Color(this.colorblindMode ? 0x00664a : 0x059669),
          emissiveIntensity: studyLight ? 0.12 : 0.32,
        });
        const sat = new THREE.Mesh(satGeo, satMat);
        sat.position.copy(satPos);
        group.add(sat);
        this.registerMesh(sat, 'satellite', strand, new THREE.Vector3(sideSign * 3.4, 5.2, 0), satMat);

        this.addTelomereCap(group, satPos.clone().add(new THREE.Vector3(0, rad * 0.32, 0)), 1, rad * 0.68, strand, sideSign, studyLight);
      }
    }
  }

  private addTelomereCap(
    group: THREE.Group,
    tip: THREE.Vector3,
    yDir: 1 | -1,
    rad: number,
    strand: 1 | 2,
    sideSign: -1 | 1,
    studyLight: boolean,
  ): void {
    const useBlender = this.activePipeline === 'blender_hd' && this.blenderCore !== null;
    if (useBlender) {
      const pbr = this.blenderVisuals ? this.blenderVisuals.maps : null;
      const capGeo = this.blenderCore!.telomereTloop.clone();
      capGeo.scale(rad * 0.94, rad * 0.94, rad * 0.94);
      this.modelGeometries.push(capGeo);
      const capMat = new THREE.MeshPhysicalMaterial({
        color: this.colorblindMode
          ? getPartColorNum('telomere', true)
          : this.visualMode === 'fluorescent'
            ? 0xfacc15
            : 0xeab308,
        vertexColors: Boolean(capGeo.attributes.color),
        ...(pbr
          ? {
              normalMap: pbr.kinetochoreMetalNormal,
              normalScale: new THREE.Vector2(0.55, 0.55),
              roughnessMap: pbr.kinetochoreMetalRoughness,
              roughness: 0.9,
            }
          : { roughness: 0.26 }),
        metalness: 0.20,
        clearcoat: 0.54,
        emissive: new THREE.Color(this.colorblindMode ? 0xb5aa19 : 0xca8a04),
        emissiveIntensity: studyLight ? 0.16 : 0.36,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(tip.x, tip.y + yDir * 0.08, tip.z);
      if (yDir < 0) cap.rotation.x = Math.PI;
      group.add(cap);
      this.registerMesh(cap, 'telomere', strand, new THREE.Vector3(sideSign * 3.6, yDir * 4.6, 0), capMat);
      return;
    }

    const capGeo = new THREE.SphereGeometry(rad * 0.88, 24, 18);
    capGeo.scale(1.0, 0.72, 1.0);
    this.modelGeometries.push(capGeo);
    const capMat = new THREE.MeshPhysicalMaterial({
      color: this.colorblindMode
        ? getPartColorNum('telomere', true)
        : this.visualMode === 'fluorescent'
          ? 0xfacc15
          : 0xeab308,
      roughness: 0.25,
      metalness: 0.18,
      clearcoat: 0.72,
      bumpMap: this.microBumpMap,
      bumpScale: 0.035,
      emissive: new THREE.Color(this.colorblindMode ? 0xb5aa19 : 0xca8a04),
      emissiveIntensity: studyLight ? 0.18 : 0.48,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(tip.x, tip.y + yDir * 0.32, tip.z);
    group.add(cap);
    this.registerMesh(cap, 'telomere', strand, new THREE.Vector3(sideSign * 3.6, yDir * 4.5, 0), capMat);

    // Sculpted T-loop collar ring suggesting shelterin-stabilized 3' overhang foldback
    const loopGeo = new THREE.TorusGeometry(rad * 0.56, 0.11, 12, 24);
    loopGeo.rotateX(Math.PI / 2);
    this.modelGeometries.push(loopGeo);
    const loopMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.28,
      metalness: 0.35,
      emissive: new THREE.Color(0xeab308),
      emissiveIntensity: studyLight ? 0.22 : 0.6,
    });
    const loop = new THREE.Mesh(loopGeo, loopMat);
    loop.position.set(tip.x, tip.y + yDir * 0.72, tip.z);
    loop.rotation.z = sideSign * 0.2;
    group.add(loop);
    this.registerMesh(loop, 'telomere', strand, new THREE.Vector3(sideSign * 3.8, yDir * 5.2, 0), loopMat);
  }

  private addBandHighlightRings(
    group: THREE.Group,
    curve: THREE.CatmullRomCurve3,
    bands: Array<{ tStart: number; tEnd: number; stain: string; label: string }>,
    rad: number,
    strand: 1 | 2,
    sideSign: -1 | 1,
    armPart: 'parm' | 'qarm',
  ): void {
    const tangents = curve.computeFrenetFrames(40, false).tangents;
    for (const band of bands) {
      if (band.stain === 'gneg') continue;
      const tMid = (band.tStart + band.tEnd) / 2;
      const len = curve.getLength() * (band.tEnd - band.tStart);
      const pt = curve.getPointAt(tMid);
      const idx = Math.min(40, Math.round(tMid * 40));
      const tan = tangents[idx];

      // Subtle band ring hidden during normal view, vivid when isolating G-bands or highlighting a specific ISCN locus
      const geo = new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, Math.max(0.55, len * 0.85), 24, 1, true);
      this.modelGeometries.push(geo);
      const mat = new THREE.MeshStandardMaterial({
        color: this.visualMode === 'fluorescent' ? 0x38bdf8 : 0xfde047,
        roughness: 0.35,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(this.visualMode === 'fluorescent' ? 0x0284c7 : 0xf59e0b),
        emissiveIntensity: 0.65,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pt);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.clone().normalize());
      group.add(mesh);
      this.registerMesh(
        mesh,
        'bands',
        strand,
        new THREE.Vector3(sideSign * 3.0, armPart === 'parm' ? 2.8 : -2.8, 2.0),
        mat,
      );
      mesh.userData.bandLabel = band.label;
    }
  }

  private addHierarchicalScaffold(
    group: THREE.Group,
    curve: THREE.CatmullRomCurve3,
    length: number,
    strand: 1 | 2,
    sideSign: -1 | 1,
    colorHex: number,
    parentPart: 'parm' | 'qarm',
  ): void {
    // Helical staircase condensin II/I backbone (Gibcus et al. 2018)
    const pts: THREE.Vector3[] = [];
    const steps = Math.max(18, Math.round(length * 2.4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const base = curve.getPointAt(t);
      const angle = t * length * 2.1 + (sideSign < 0 ? 0 : Math.PI);
      pts.push(new THREE.Vector3(base.x + Math.cos(angle) * 0.34, base.y, base.z + Math.sin(angle) * 0.34));
    }
    const helix = new THREE.CatmullRomCurve3(pts);
    const helixGeo = new THREE.TubeGeometry(helix, steps * 2, 0.14, 10, false);
    this.modelGeometries.push(helixGeo);
    const helixMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.35,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.5,
    });
    const helixMesh = new THREE.Mesh(helixGeo, helixMat);
    group.add(helixMesh);
    this.registerMesh(
      helixMesh,
      parentPart,
      strand,
      new THREE.Vector3(sideSign * 3.8, parentPart === 'parm' ? 3.2 : -3.2, 0),
      helixMat,
    );

    // Nested radial chromatin loop rings + nucleosome bead clusters (Blender condensin II/I collar in HD mode)
    const useBlender = this.activePipeline === 'blender_hd' && this.blenderCore !== null;
    const pbr = useBlender && this.blenderVisuals ? this.blenderVisuals.maps : null;
    const loopCount = Math.max(5, Math.round(length * 0.72));
    if (useBlender) {
      const tangents = curve.computeFrenetFrames(Math.max(16, loopCount * 4), false).tangents;
      const upY = new THREE.Vector3(0, 1, 0);
      const qAlign = new THREE.Quaternion();
      const qSpin = new THREE.Quaternion();
      for (let i = 1; i < loopCount; i++) {
        const t = i / loopCount;
        const base = curve.getPointAt(t);
        const tan = tangents[Math.min(tangents.length - 1, Math.round(t * (tangents.length - 1)))];
        const cGeo = this.blenderCore!.condensinScaffold.clone();
        cGeo.scale(0.92, 0.92, 0.92);
        this.modelGeometries.push(cGeo);
        const cMat = new THREE.MeshPhysicalMaterial({
          color: colorHex,
          vertexColors: Boolean(cGeo.attributes.color),
          ...(pbr
            ? {
                normalMap: pbr.kinetochoreMetalNormal,
                normalScale: new THREE.Vector2(0.45, 0.45),
                roughnessMap: pbr.kinetochoreMetalRoughness,
                roughness: 0.9,
              }
            : { roughness: 0.36 }),
          metalness: 0.16,
          clearcoat: 0.4,
          emissive: new THREE.Color(colorHex),
          emissiveIntensity: 0.38,
        });
        const cMesh = new THREE.Mesh(cGeo, cMat);
        cMesh.position.copy(base);
        qAlign.setFromUnitVectors(upY, tan.clone().normalize());
        qSpin.setFromAxisAngle(upY, i * 1.05);
        cMesh.quaternion.multiplyQuaternions(qAlign, qSpin);
        group.add(cMesh);
        this.registerMesh(
          cMesh,
          parentPart,
          strand,
          new THREE.Vector3(sideSign * 4.0, parentPart === 'parm' ? 3.4 : -3.4, 0),
          cMat,
        );
      }
      return;
    }

    const beadGeo = new THREE.SphereGeometry(0.11, 8, 8);
    this.modelGeometries.push(beadGeo);
    for (let i = 1; i < loopCount; i++) {
      const t = i / loopCount;
      const base = curve.getPointAt(t);
      const lGeo = new THREE.TorusGeometry(0.68, 0.055, 8, 22);
      this.modelGeometries.push(lGeo);
      const lMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.38,
        emissive: new THREE.Color(colorHex),
        emissiveIntensity: 0.45,
      });
      const lMesh = new THREE.Mesh(lGeo, lMat);
      lMesh.position.copy(base);
      lMesh.rotation.set(Math.PI / 2 + Math.sin(i) * 0.25, 0, i * 0.9);
      group.add(lMesh);
      this.registerMesh(
        lMesh,
        parentPart,
        strand,
        new THREE.Vector3(sideSign * 4.0, parentPart === 'parm' ? 3.4 : -3.4, 0),
        lMat,
      );

      // 4 stylized ~10–11 nm nucleosome beads clustered along each loop perimeter
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + i * 0.5;
        const bMat = new THREE.MeshStandardMaterial({
          color: 0xe0e7ff,
          roughness: 0.42,
          emissive: new THREE.Color(colorHex),
          emissiveIntensity: 0.25,
        });
        const bead = new THREE.Mesh(beadGeo, bMat);
        bead.position.set(base.x + Math.cos(ang) * 0.68, base.y + Math.sin(i + b) * 0.12, base.z + Math.sin(ang) * 0.68);
        group.add(bead);
        this.registerMesh(
          bead,
          parentPart,
          strand,
          new THREE.Vector3(sideSign * 4.2, parentPart === 'parm' ? 3.6 : -3.6, 0),
          bMat,
        );
      }
    }
  }

  private buildSpindleSystem(studyLight: boolean): void {
    this.centrosomeLeft = new THREE.Group();
    this.centrosomeRight = new THREE.Group();
    const poleX = 18.0;
    const useBlender = this.activePipeline === 'blender_hd' && this.blenderCore !== null;
    const pbr = useBlender && this.blenderVisuals ? this.blenderVisuals.maps : null;
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];

    for (const side of [-1, 1] as const) {
      const poleGroup = side < 0 ? this.centrosomeLeft : this.centrosomeRight;
      poleGroup.position.set(side * poleX, 0, 0);

      if (useBlender) {
        // Blender 5.2.3 LTS orthogonal 9-triplet mother/daughter centrioles + PCM collar
        const poleGeo = this.blenderCore!.centrosomePair.clone();
        poleGeo.scale(1.18, 1.18, 1.18);
        this.modelGeometries.push(poleGeo);
        const poleMat = new THREE.MeshPhysicalMaterial({
          color: this.visualMode === 'fluorescent' ? 0x67e8f9 : 0x38bdf8,
          vertexColors: Boolean(poleGeo.attributes.color),
          ...(pbr
            ? {
                normalMap: pbr.kinetochoreMetalNormal,
                normalScale: new THREE.Vector2(0.5, 0.5),
                roughnessMap: pbr.kinetochoreMetalRoughness,
                roughness: 0.88,
              }
            : { roughness: 0.3 }),
          metalness: 0.22,
          clearcoat: 0.52,
          emissive: new THREE.Color(0x0284c7),
          emissiveIntensity: studyLight ? 0.16 : 0.44,
        });
        const poleMesh = new THREE.Mesh(poleGeo, poleMat);
        if (side < 0) poleMesh.rotation.y = Math.PI;
        poleGroup.add(poleMesh);
        this.registerMesh(poleMesh, 'spindle', side < 0 ? 1 : 2, new THREE.Vector3(side * 4, 0, 0), poleMat);

        // Soft non-pickable PCM glow halo around centrioles
        const haloGeo = new THREE.SphereGeometry(0.95, 16, 12);
        this.modelGeometries.push(haloGeo);
        const haloMat = new THREE.MeshBasicMaterial({
          color: this.visualMode === 'fluorescent' ? 0x67e8f9 : 0x38bdf8,
          transparent: true,
          opacity: studyLight ? 0.06 : 0.10,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        this.extraModelMaterials.push(haloMat);
        poleGroup.add(halo);

        // Unit Blender K-fiber bundle spanning [kinStartX .. side * poleX] (positive scale only)
        const kinStartX = side * (0.92 + cfg.radius * 0.72 + 0.34);
        const baseSpan = Math.max(1.0, poleX - Math.abs(kinStartX));
        const bundleGeo = this.blenderCore!.kfiberBundle.clone();
        this.modelGeometries.push(bundleGeo);
        const bundleMat = new THREE.MeshPhysicalMaterial({
          color: this.visualMode === 'fluorescent' ? 0x67e8f9 : studyLight ? 0x0284c7 : 0x38bdf8,
          vertexColors: Boolean(bundleGeo.attributes.color),
          ...(pbr
            ? {
                normalMap: pbr.kinetochoreMetalNormal,
                normalScale: new THREE.Vector2(0.4, 0.4),
                roughnessMap: pbr.kinetochoreMetalRoughness,
                roughness: 0.9,
              }
            : { roughness: 0.34 }),
          metalness: 0.12,
          emissive: new THREE.Color(this.visualMode === 'fluorescent' ? 0x0891b2 : 0x0284c7),
          emissiveIntensity: studyLight ? 0.16 : 0.36,
          transparent: true,
          opacity: studyLight ? 0.72 : 0.88,
        });
        const bundleMesh = new THREE.Mesh(bundleGeo, bundleMat);
        bundleMesh.position.set(kinStartX, 0, 0);
        if (side < 0) bundleMesh.rotation.y = Math.PI;
        bundleMesh.scale.set(baseSpan, 1, 1);
        this.spindleGroup.add(bundleMesh);
        this.spindleFibers.push(bundleMesh);
        this.registerMesh(bundleMesh, 'spindle', side < 0 ? 1 : 2, new THREE.Vector3(side * 5, 0, 0), bundleMat);
        bundleMesh.userData.blenderFiber = { side, baseKinX: kinStartX, baseSpan };
        this.spindleGroup.add(poleGroup);
        continue;
      }

      // Pair of orthogonal centriole barrels inside PCM glow halo (procedural Three.js)
      const barrelGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.05, 12);
      this.modelGeometries.push(barrelGeo);
      const barrelMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.3,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: studyLight ? 0.2 : 0.6,
      });
      const b1 = new THREE.Mesh(barrelGeo, barrelMat);
      const b2 = new THREE.Mesh(barrelGeo, barrelMat.clone());
      b2.rotation.z = Math.PI / 2;
      b2.position.set(0, 0.35, 0.35);
      poleGroup.add(b1, b2);
      this.registerMesh(b1, 'spindle', side < 0 ? 1 : 2, new THREE.Vector3(side * 4, 0, 0), barrelMat);
      this.registerMesh(
        b2,
        'spindle',
        side < 0 ? 1 : 2,
        new THREE.Vector3(side * 4, 0, 0),
        b2.material as THREE.MeshStandardMaterial,
      );

      // Curved K-fiber microtubule bundle connecting outer kinetochore to centrosome pole
      const kinStartX = side * (0.92 + cfg.radius * 0.72 + 0.34);
      const strands = 9;
      for (let i = 0; i < strands; i++) {
        const theta = (i / strands) * Math.PI * 2;
        const spreadY = Math.sin(theta) * 0.50;
        const spreadZ = Math.cos(theta) * 0.50;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(kinStartX, spreadY * 0.72, spreadZ * 0.72),
          new THREE.Vector3(side * 9.5, spreadY * 1.45, spreadZ * 1.45),
          new THREE.Vector3(side * poleX, spreadY * 0.25, spreadZ * 0.25),
        ]);
        const fiberGeo = new THREE.TubeGeometry(curve, 18, 0.055, 6, false);
        this.modelGeometries.push(fiberGeo);
        const fiberMat = new THREE.MeshBasicMaterial({
          color: this.visualMode === 'fluorescent' ? 0x67e8f9 : studyLight ? 0x0284c7 : 0x38bdf8,
          transparent: true,
          opacity: studyLight ? 0.52 : 0.72,
        });
        const fiber = new THREE.Mesh(fiberGeo, fiberMat);
        this.spindleGroup.add(fiber);
        this.spindleFibers.push(fiber);
        this.registerMesh(fiber, 'spindle', side < 0 ? 1 : 2, new THREE.Vector3(side * 5, 0, 0), fiberMat);
      }
      this.spindleGroup.add(poleGroup);
    }
  }

  private buildScanWipeVisuals(): void {
    const geo = new THREE.TorusGeometry(6.4, 0.09, 10, 64);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.visible = false;
    ring.renderOrder = 42;
    this.scanRing = ring;
    this.outgoingScanGroup.visible = false;
    this.chromosomeGroup.add(this.outgoingScanGroup, ring);
  }

  private finishScanWipe(): void {
    this.clearGroup(this.outgoingScanGroup);
    this.outgoingScanGroup.visible = false;
    for (const g of this.scanDisposables.geometries) g.dispose();
    for (const m of this.scanDisposables.materials) m.dispose();
    this.scanDisposables = { geometries: [], materials: [] };
    if (this.scanRing) this.scanRing.visible = false;
    for (const r of this.records) {
      if (r.material.clippingPlanes && r.material.clippingPlanes.length > 0) {
        r.material.clippingPlanes = null;
        r.material.needsUpdate = true;
      }
    }
    if (this.scanWipeState) {
      this.scanWipeState = null;
      this.callbacks.onTransitionUpdate?.({ active: false, title: '', stage: '', progress: 0 });
    }
  }

  private updateScanWipe(now: number): void {
    const ws = this.scanWipeState;
    if (!ws) return;
    const raw = (now - ws.start) / Math.max(1, ws.duration);
    const p = THREE.MathUtils.clamp(raw, 0, 1);
    const eased = easeInOutCubic(p);
    const yCut = THREE.MathUtils.lerp(ws.maxY, ws.minY, eased);
    this.chromosomeGroup.updateMatrixWorld(true);
    this.scanNormalWorld
      .set(0, -1, 0)
      .applyQuaternion(this.chromosomeGroup.quaternion)
      .normalize();
    this.scanPointWorld.set(0, yCut, 0).applyMatrix4(this.chromosomeGroup.matrixWorld);

    // Quaternion-aligned tomography planes stay perpendicular even during thermal tilt
    this.scanPlaneOut.setFromNormalAndCoplanarPoint(this.scanNormalWorld, this.scanPointWorld);
    this.scanPlaneIn.copy(this.scanPlaneOut).negate();
    if (this.scanRing) {
      this.scanRing.visible = true;
      this.scanRing.position.set(0, yCut, 0);
      const pulse = 1 + Math.sin(p * Math.PI) * 0.08;
      this.scanRing.scale.setScalar(pulse);
    }

    this.callbacks.onTransitionUpdate?.({
      active: p < 1,
      title: `Transformasi → ${ws.label}`,
      stage: p < 0.85 ? 'Memindai tomografi kromatin…' : 'Sintesis visual selesai!',
      progress: p,
    });

    if (p >= 1) {
      this.finishScanWipe();
    }
  }

  private clearActiveTransition(): void {
    this.finishScanWipe();
    if (!this.activeTransition) return;
    this.activeTransition = null;
    this.callbacks.onTransitionUpdate?.({ active: false, title: '', stage: '', progress: 0 });
  }

  public setLabDetailMode(mode: LabDetailMode): void {
    this.labDetailMode = mode;
    this.syncPipeline();
  }

  private syncPipeline(): void {
    const res = resolveRenderPipeline(this.experienceMode, this.labDetailMode, this.effectiveTier);
    if (!res.wantsBlenderAssets) {
      if (this.activePipeline !== 'three_procedural') {
        this.activePipeline = 'three_procedural';
        this.applyActiveEnvironment();
        this.syncCanvasDiagnostics();
        this.callbacks.onPipelineChange?.('three_procedural');
        this.rebuildModel();
      }
      return;
    }

    if (this.blenderCore && (this.blenderVisuals || !this.blenderLoadRequested)) {
      if (this.activePipeline !== 'blender_hd') {
        this.activePipeline = 'blender_hd';
        this.applyActiveEnvironment();
        this.syncCanvasDiagnostics();
        this.callbacks.onPipelineChange?.('blender_hd');
        this.rebuildModel();
      }
      return;
    }

    if (!this.blenderLoadRequested) {
      this.blenderLoadRequested = true;
      Promise.all([
        this.blenderCore ? Promise.resolve(this.blenderCore) : loadBlenderCoreAssets(),
        this.blenderVisuals
          ? Promise.resolve(this.blenderVisuals)
          : loadBlenderLabVisuals(this.renderer),
      ]).then(([assets, visuals]) => {
        if (this.disposed) return;
        this.blenderLoadRequested = false;
        let changed = false;
        if (assets && !this.blenderCore) {
          this.blenderCore = assets;
          changed = true;
        }
        if (visuals && !this.blenderVisuals) {
          this.blenderVisuals = visuals;
          changed = true;
        }
        const nowRes = resolveRenderPipeline(
          this.experienceMode,
          this.labDetailMode,
          this.effectiveTier,
        );
        if (nowRes.wantsBlenderAssets && this.blenderCore && (changed || this.activePipeline !== 'blender_hd')) {
          this.activePipeline = 'blender_hd';
          this.applyActiveEnvironment();
          this.syncCanvasDiagnostics();
          this.callbacks.onPipelineChange?.('blender_hd');
          this.rebuildModel();
        }
      });
    }
  }

  public setExperienceMode(mode: ExperienceMode): void {
    this.experienceMode = mode;
    this.targetThemeBlend = mode === 'lab' ? 1 : 0;
    this.clearActiveTransition();
    this.syncPipeline();
    this.rebuildModel();
    this.setPostProcessing({
      bloomEnabled: this.bloomEnabled,
      bloomStrength: this.bloomStrength,
      bloomThreshold: this.bloomThreshold,
      dofEnabled: this.dofEnabled,
      dofAperture: this.dofAperture,
      envReflectionIntensity: this.envReflectionIntensity,
    });
  }

  public setVisualMode(mode: VisualModeId): void {
    if (this.visualMode === mode) return;
    const canWipe =
      !this.clipPlaneState.enabled &&
      this.comparePreset === 'off' &&
      !this.customPdb &&
      this.assemblyState === 'assembled' &&
      this.records.length > 0;

    this.finishScanWipe();
    if (canWipe) {
      // Snapshot current chromosome arms onto outgoingScanGroup with cloned geometry/materials
      for (const r of this.records) {
        if (r.partId === 'spindle') continue;
        const gClone = r.mesh.geometry.clone();
        const mClone = r.material.clone();
        mClone.clippingPlanes = [this.scanPlaneOut];
        mClone.needsUpdate = true;
        const mesh = new THREE.Mesh(gClone, mClone);
        mesh.position.copy(r.mesh.position);
        mesh.rotation.copy(r.mesh.rotation);
        mesh.scale.copy(r.mesh.scale);
        this.outgoingScanGroup.add(mesh);
        this.scanDisposables.geometries.push(gClone);
        this.scanDisposables.materials.push(mClone);
      }
      this.outgoingScanGroup.visible = true;
    }

    this.visualMode = mode;
    if (this.activeTransition) {
      this.activeTransition = null;
    }
    this.rebuildModel();

    if (canWipe) {
      const label =
        mode === 'sem'
          ? 'SEM Kromatin'
          : mode === 'fluorescent'
            ? 'Fluorescent FISH'
            : 'Hierarki Kondensin';
      const maxY = this.getEffectivePLength() + 2.6;
      const minY = -(this.getEffectiveQLength() + 2.4);
      this.scanPlaneOut.set(new THREE.Vector3(0, -1, 0), maxY);
      this.scanPlaneIn.set(new THREE.Vector3(0, 1, 0), -maxY);
      for (const r of this.records) {
        if (r.partId === 'spindle') continue;
        r.material.clippingPlanes = [this.scanPlaneIn];
        r.material.needsUpdate = true;
      }
      this.scanWipeState = {
        start: performance.now(),
        duration: this.prefersReducedMotion() ? 120 : 1250,
        minY,
        maxY,
        label,
      };
    }
  }

  public setMorphology(morph: MorphologyId): void {
    if (this.morphology === morph) return;
    this.morphology = morph;
    this.assemblyState = 'assembled';
    this.clearActiveTransition();
    this.updateClipGuide();
    this.rebuildModel();
  }

  public setStructuralMutation(mutation: StructuralMutationId): void {
    if (this.mutation === mutation) return;
    this.mutation = mutation;
    this.assemblyState = 'assembled';
    this.clearActiveTransition();
    this.rebuildModel();
  }

  public focusPart(partId: ChromosomePartId): void {
    const anchor = this.annotationAnchors[partId];
    if (!anchor) {
      this.adjustCameraForViewport();
      return;
    }
    const targetWorld = anchor.clone();
    this.chromosomeGroup.localToWorld(targetWorld);
    this.bloomPulseBoost = Math.max(this.bloomPulseBoost, 0.18);
    this.focusWorldPoint(partId, targetWorld);
  }

  private getNucleosomeSubunitColor(name: string): number {
    if (this.colorblindMode) {
      if (name.includes('H2A')) return 0xe69f00;
      if (name.includes('H2B')) return 0xcc79a7;
      if (name.includes('H3')) return 0x56b4e9;
      if (name.includes('H4')) return 0x009e73;
      if (name.includes('strand_1')) return 0x0072b2;
      if (name.includes('strand_2')) return 0xf0e442;
      return 0xe2e8f0;
    }
    if (name.includes('H2A')) return 0xfbbf24;
    if (name.includes('H2B')) return 0xf43f5e;
    if (name.includes('H3')) return 0x38bdf8;
    if (name.includes('H4')) return 0x34d399;
    if (name.includes('strand_1')) return 0x818cf8;
    if (name.includes('strand_2')) return 0xa78bfa;
    return 0xe2e8f0;
  }

  private clearNucleosomeMaterials(): void {
    this.clearGroup(this.nucleosomeRoot);
    for (const m of this.nucleosomeMaterials) m.dispose();
    this.nucleosomeMaterials = [];
  }

  private rebuildNucleosomePreviewMeshes(): void {
    if (!this.nucleosomeParts) return;
    this.clearNucleosomeMaterials();
    const pbr = this.blenderVisuals ? this.blenderVisuals.maps : null;
    for (const part of this.nucleosomeParts) {
      const isDna = part.name.startsWith('dna_');
      const color = this.getNucleosomeSubunitColor(part.name);
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        vertexColors: Boolean(part.geometry.attributes.color),
        ...(pbr && !isDna
          ? {
              normalMap: pbr.kinetochoreMetalNormal,
              normalScale: new THREE.Vector2(0.32, 0.32),
              roughnessMap: pbr.kinetochoreMetalRoughness,
              roughness: 0.9,
            }
          : { roughness: isDna ? 0.34 : 0.44 }),
        metalness: isDna ? 0.14 : 0.08,
        clearcoat: isDna ? 0.48 : 0.25,
        emissive: new THREE.Color(color),
        emissiveIntensity: isDna ? 0.18 : 0.08,
      });
      this.nucleosomeMaterials.push(mat);
      this.nucleosomeRoot.add(new THREE.Mesh(part.geometry, mat));
    }
    this.nucleosomeScene.environment = this.blenderVisuals?.envTexture ?? this.envRT.texture;
  }

  public async loadNucleosomePreview(): Promise<boolean> {
    const parts = await loadBlenderNucleosomeSchematic();
    if (!parts || this.disposed) return false;
    this.nucleosomeParts = parts;
    this.rebuildNucleosomePreviewMeshes();
    return true;
  }

  /**
   * Renders the schematic 11 nm nucleosome into a tiny corner via setScissor on the
   * single WebGLRenderer, blits to the target 2D canvas, and immediately restores the main frame.
   */
  public renderNucleosomePreviewToCanvas(
    targetCanvas: HTMLCanvasElement,
    yawRad: number,
    pitchRad: number,
  ): boolean {
    if (this.disposed || !this.nucleosomeParts) return false;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return false;

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = this.renderer.getPixelRatio();
    const bufW = this.renderer.domElement.width;
    const bufH = this.renderer.domElement.height;
    const logicalW = Math.min(targetCanvas.width, Math.max(120, Math.floor(w)));
    const logicalH = Math.min(
      targetCanvas.height,
      Math.max(80, Math.floor((logicalW * targetCanvas.height) / Math.max(1, targetCanvas.width))),
    );
    const sw = Math.min(bufW, Math.round(logicalW * dpr));
    const sh = Math.min(bufH, Math.round(logicalH * dpr));

    const prevClear = new THREE.Color();
    this.renderer.getClearColor(prevClear);
    const prevAlpha = this.renderer.getClearAlpha();
    const prevScissor = this.renderer.getScissorTest();
    const savedClipping = this.renderer.clippingPlanes;

    try {
      this.nucleosomeRoot.rotation.set(pitchRad, yawRad, 0);
      this.nucleosomeCamera.aspect = sw / Math.max(1, sh);
      this.nucleosomeCamera.updateProjectionMatrix();

      this.renderer.clippingPlanes = [];
      this.renderer.setScissorTest(true);
      this.renderer.setViewport(0, 0, logicalW, logicalH);
      this.renderer.setScissor(0, 0, logicalW, logicalH);
      this.renderer.setClearColor(0x090d24, 1);
      this.renderer.render(this.nucleosomeScene, this.nucleosomeCamera);

      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(
        this.renderer.domElement,
        0,
        Math.max(0, bufH - sh),
        sw,
        sh,
        0,
        0,
        targetCanvas.width,
        targetCanvas.height,
      );
      return true;
    } finally {
      this.renderer.clippingPlanes = savedClipping;
      this.renderer.setScissorTest(prevScissor);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setClearColor(prevClear, prevAlpha);
      if (this.comparePreset === 'off') {
        if (
          this.composer &&
          this.experienceMode === 'lab' &&
          (this.bloomEnabled || this.dofEnabled)
        ) {
          this.renderer.setClearColor(0x06081a, 1);
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }
    }
  }

  public setColorblindMode(enabled: boolean): void {
    if (this.colorblindMode === enabled) return;
    this.colorblindMode = enabled;
    this.rebuildModel();
    if (this.nucleosomeParts) {
      this.rebuildNucleosomePreviewMeshes();
    }
    if (this.comparePreset !== 'off') {
      this.rebuildCompareSide(this.comparePreset);
    }
  }

  public setComparePreset(preset: ComparePresetId): void {
    this.comparePreset = preset;
    if (preset === 'off') {
      this.clearCompareResources();
      this.renderer.setScissorTest(false);
      this.adjustCameraForViewport();
      return;
    }
    const spec = resolveSplitPreset(preset, this.mutation);
    this.morphology = spec.left.morphology;
    this.mutation = spec.left.mutation;
    this.rebuildModel();
    this.rebuildCompareSide(preset);
  }

  private clearCompareResources(): void {
    this.clearGroup(this.compareRoot);
    for (const g of this.compareDisposables.geometries) g.dispose();
    for (const m of this.compareDisposables.materials) m.dispose();
    for (const t of this.compareDisposables.textures) t.dispose();
    this.compareDisposables = { geometries: [], materials: [], textures: [] };
  }

  private rebuildCompareSide(preset: Exclude<ComparePresetId, 'off'>): void {
    this.clearCompareResources();
    const spec = resolveSplitPreset(preset, this.mutation);
    this.populateCompareChromosome(spec.right);
  }

  private populateCompareChromosome(side: SplitSideConfig): void {
    const cfg = MORPHOLOGY_CONFIGS[side.morphology];
    const studyLight = this.experienceMode === 'learn';
    const effP =
      side.mutation === 'del_5p'
        ? Math.max(3.1, cfg.pLength * 0.48)
        : side.mutation === 'rob_14_21'
          ? 14.2
          : cfg.pLength;
    const effQ =
      side.mutation === 'rob_14_21'
        ? 11.4
        : side.mutation === 't_9_22'
          ? Math.max(10.8, cfg.qLength * 0.62)
          : cfg.qLength;
    const showSat = cfg.hasSatellite && side.mutation !== 'rob_14_21';
    const rad = cfg.radius;
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.compareDisposables.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.compareDisposables.materials.push(m);
      return m;
    };
    const pTex = createArmColorTexture('p', cfg.pBands, this.visualMode, studyLight, this.colorblindMode);
    const qTex = createArmColorTexture('q', cfg.qBands, this.visualMode, studyLight, this.colorblindMode);
    this.compareDisposables.textures.push(pTex, qTex);

    for (const sideSign of [-1, 1] as const) {
      const branch = new THREE.Group();
      const waistX = sideSign * 0.92;
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(waistX, 0.25, 0),
        new THREE.Vector3(sideSign * 1.48, effP * 0.4, sideSign * 0.14),
        new THREE.Vector3(sideSign * (1.72 + effP * 0.085), effP, -sideSign * 0.1),
      ]);
      const qCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(waistX, -0.25, 0),
        new THREE.Vector3(sideSign * 1.56, -effQ * 0.36, -sideSign * 0.16),
        new THREE.Vector3(sideSign * (1.78 + effQ * 0.07), -effQ * 0.72, sideSign * 0.14),
        new THREE.Vector3(sideSign * (1.88 + effQ * 0.095), -effQ, 0),
      ]);

      const pMatParams: THREE.MeshPhysicalMaterialParameters = {
        bumpMap: this.microBumpMap,
        bumpScale: 0.06,
        roughness: 0.52,
        clearcoat: 0.24,
      };
      if (side.mutation === 'rob_14_21') pMatParams.color = 0x38bdf8;
      else pMatParams.map = pTex;
      const pMesh = new THREE.Mesh(
        trackGeo(createOrganicArmGeometry(pCurve, rad, 28, 18, sideSign * 1.7 + 0.5, false)),
        trackMat(new THREE.MeshPhysicalMaterial(pMatParams)),
      );
      branch.add(pMesh);

      const qMatParams: THREE.MeshPhysicalMaterialParameters = {
        bumpMap: this.microBumpMap,
        bumpScale: 0.06,
        roughness: 0.52,
        clearcoat: 0.24,
      };
      if (side.mutation === 'rob_14_21') qMatParams.color = 0xf59e0b;
      else qMatParams.map = qTex;
      const qMesh = new THREE.Mesh(
        trackGeo(createOrganicArmGeometry(qCurve, rad, 36, 18, sideSign * 3.1 + 1.2, false)),
        trackMat(new THREE.MeshPhysicalMaterial(qMatParams)),
      );
      branch.add(qMesh);

      const cen = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(rad * 0.66, 18, 18)).scale(1.08, 1.38, 0.9),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: getPartColorNum('centromere', this.colorblindMode),
            roughness: 0.35,
            emissive: new THREE.Color(this.colorblindMode ? 0xb47400 : 0xb45309),
            emissiveIntensity: 0.25,
          }),
        ),
      );
      cen.position.set(waistX * 0.85, 0, 0);
      branch.add(cen);

      const kin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.58, 0.72, 0.24, 18)).rotateZ(Math.PI / 2),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: getPartColorNum('kinetochore', this.colorblindMode),
            emissive: new THREE.Color(this.colorblindMode ? 0x993e00 : 0xdc2626),
            emissiveIntensity: 0.35,
          }),
        ),
      );
      kin.position.set(waistX + sideSign * (rad * 0.9), 0, 0);
      branch.add(kin);

      const telColor = getPartColorNum('telomere', this.colorblindMode);
      const qTip = qCurve.getPointAt(1);
      const qCap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(rad * 0.85, 16, 12)).scale(1, 0.7, 1),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: telColor,
            emissive: new THREE.Color(telColor),
            emissiveIntensity: 0.25,
          }),
        ),
      );
      qCap.position.set(qTip.x, qTip.y - 0.32, qTip.z);
      branch.add(qCap);

      if (showSat) {
        const pEnd = pCurve.getPointAt(1);
        const satPos = new THREE.Vector3(pEnd.x + sideSign * 0.24, pEnd.y + cfg.satelliteOffset * 0.92, pEnd.z);
        const stalkCurve = new THREE.CatmullRomCurve3([
          pEnd.clone().add(new THREE.Vector3(0, -0.35, 0)),
          pEnd.clone().lerp(satPos, 0.5).add(new THREE.Vector3(sideSign * 0.06, 0, 0)),
          satPos.clone().add(new THREE.Vector3(0, -0.15, 0)),
        ]);
        const satColor = getPartColorNum('satellite', this.colorblindMode);
        branch.add(
          new THREE.Mesh(
            trackGeo(new THREE.TubeGeometry(stalkCurve, 10, 0.2, 12, false)),
            trackMat(new THREE.MeshStandardMaterial({ color: satColor, roughness: 0.35 })),
          ),
        );
        const sat = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(rad * 0.56, 16, 16)),
          trackMat(new THREE.MeshStandardMaterial({ color: satColor, roughness: 0.32 })),
        );
        sat.position.copy(satPos);
        branch.add(sat);
        const pCap = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(rad * 0.62, 14, 10)).scale(1, 0.7, 1),
          trackMat(new THREE.MeshStandardMaterial({ color: telColor, emissive: new THREE.Color(telColor), emissiveIntensity: 0.25 })),
        );
        pCap.position.set(satPos.x, satPos.y + rad * 0.52, satPos.z);
        branch.add(pCap);
      } else if (side.mutation !== 'del_5p') {
        const pTip = pCurve.getPointAt(1);
        const pCap = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(rad * 0.85, 16, 12)).scale(1, 0.7, 1),
          trackMat(new THREE.MeshStandardMaterial({ color: telColor, emissive: new THREE.Color(telColor), emissiveIntensity: 0.25 })),
        );
        pCap.position.set(pTip.x, pTip.y + 0.32, pTip.z);
        branch.add(pCap);
      }

      if (side.mutation === 't_9_22') {
        const sub = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sideSign * (1.78 + effQ * 0.07), -effQ * 0.72, 0.14),
          new THREE.Vector3(sideSign * (1.88 + effQ * 0.095), -effQ * 0.99, 0),
        ]);
        branch.add(
          new THREE.Mesh(
            trackGeo(new THREE.TubeGeometry(sub, 10, rad * 0.85, 16, false)),
            trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: new THREE.Color(0xdb2777), emissiveIntensity: 0.45 })),
          ),
        );
      } else if (side.mutation === 'del_5p') {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(rad * 0.98, 0.14, 10, 24)).rotateX(Math.PI / 2),
          trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: new THREE.Color(0xdc2626), emissiveIntensity: 0.7 })),
        );
        ring.position.set(sideSign * (1.72 + effP * 0.085), effP + 0.12, 0);
        branch.add(ring);
      } else if (side.mutation === 'rob_14_21') {
        const seam = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(rad * 1.9, 0.14, 10, 28)).rotateX(Math.PI / 2),
          trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: new THREE.Color(0xd97706), emissiveIntensity: 0.7 })),
        );
        branch.add(seam);
      } else if (side.mutation === 'inv_9') {
        for (const yPos of [effP * 0.36, -effQ * 0.2]) {
          const collar = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(rad * 2.15, 0.11, 10, 32)).rotateX(Math.PI / 2),
            trackMat(new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: new THREE.Color(0x9333ea), emissiveIntensity: 0.7 })),
          );
          collar.position.set(0, yPos, 0);
          branch.add(collar);
        }
      }

      if (side.anaphase) {
        branch.position.set(sideSign * 6.8, 0, 0);
        branch.rotation.z = -sideSign * 0.28;
      }
      this.compareRoot.add(branch);
    }

    if (!side.anaphase) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(rad * 0.78, 0.14, 12, 28)).rotateY(Math.PI / 2),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: getPartColorNum('centromere', this.colorblindMode),
            emissive: new THREE.Color(0xd97706),
            emissiveIntensity: 0.3,
          }),
        ),
      );
      this.compareRoot.add(ring);
    }
  }

  public setFilter(filter: FilterId): void {
    this.activeFilter = filter;
    this.applyFilter(filter);
  }

  private applyFilter(filter: FilterId): void {
    for (const r of this.records) {
      if (this.assemblyState === 'anaphase' && this.cohesinMeshes.includes(r.mesh)) {
        r.mesh.visible = false;
        continue;
      }

      if (r.partId === 'bands') {
        const label = String(r.mesh.userData.bandLabel || '');
        const isTargetBand = Boolean(this.highlightedBandLabel && label === this.highlightedBandLabel);
        const showBandOverlay = filter === 'bands' || isTargetBand;
        r.material.transparent = true;
        r.material.opacity = isTargetBand ? 0.96 : showBandOverlay ? 0.88 : 0.0;
        r.material.needsUpdate = true;
        r.mesh.visible = showBandOverlay;
        continue;
      }

      r.mesh.visible = true;
      const setEmissive = (val: number) => {
        if ('emissiveIntensity' in r.material) {
          r.material.emissiveIntensity = val;
        }
      };

      if (filter === 'all') {
        if (r.material.transparent !== r.baseTransparent) {
          r.material.transparent = r.baseTransparent;
          r.material.needsUpdate = true;
        }
        r.material.opacity = r.baseOpacity;
        r.material.depthWrite = !r.baseTransparent;
        setEmissive(r.baseEmissiveIntensity);
      } else if (r.partId === filter) {
        if (r.material.transparent !== r.baseTransparent) {
          r.material.transparent = r.baseTransparent;
          r.material.needsUpdate = true;
        }
        r.material.opacity = Math.min(1, r.baseOpacity + 0.16);
        r.material.depthWrite = !r.baseTransparent;
        setEmissive(Math.min(1.0, r.baseEmissiveIntensity * 1.35 + 0.08));
      } else {
        if (!r.material.transparent) {
          r.material.transparent = true;
          r.material.needsUpdate = true;
        }
        r.material.opacity = r.partId === 'spindle' ? 0.06 : 0.11;
        r.material.depthWrite = false;
        setEmissive(0.02);
      }
    }
  }

  public setSpindleVisible(visible: boolean): void {
    this.spindleVisible = visible;
    this.spindleGroup.visible = visible;
  }

  public setThermalActive(active: boolean): void {
    this.thermalActive = active;
  }

  public setAutoRotate(active: boolean): void {
    this.autoRotateActive = active;
  }

  public setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
    if (!visible) {
      if (this.annotationDomUpdater) {
        this.annotationDomUpdater([]);
      } else {
        this.callbacks.onAnnotationsUpdate([]);
      }
    }
  }

  public setHighlightedBand(label: string | null): void {
    this.highlightedBandLabel = label;
    this.applyFilter(this.activeFilter);
    if (label) {
      const targetRec = this.records.find(
        (r) => r.partId === 'bands' && r.mesh.userData.bandLabel === label,
      );
      if (targetRec) {
        const wp = new THREE.Vector3();
        targetRec.mesh.getWorldPosition(wp);
        this.focusWorldPoint('bands', wp);
      }
    }
  }

  public cycleFocusPart(partId: ChromosomePartId): void {
    const matches = this.records.filter((r) => r.partId === partId && r.mesh.visible);
    if (matches.length === 0) {
      this.focusPart(partId);
      return;
    }
    const idx = (this.cycleIndexByPart[partId] ?? 0) % matches.length;
    this.cycleIndexByPart[partId] = idx + 1;
    const wp = new THREE.Vector3();
    matches[idx].mesh.getWorldPosition(wp);
    this.focusWorldPoint(partId, wp);
  }

  public setCameraControlMode(mode: CameraControlMode): void {
    this.cameraControlMode = mode;
    this.controls.mouseButtons.LEFT =
      mode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    this.controls.touches.ONE =
      mode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
  }

  public setCameraPreset(preset: CameraViewPreset): void {
    this.focusedAnchor = null;
    this.cancelCameraTweens();
    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const centerY = (this.getEffectivePLength() - this.getEffectiveQLength()) / 2;
    const dist = Math.max(48, Math.max(cfg.pLength, cfg.qLength) * 2.5);
    const pose = computePresetCameraPose(preset, dist, centerY);
    this.animateVector(this.controls.target, pose.target, 600, easeInOutCubic, undefined, 'target');
    this.animateVector(this.camera.position, pose.position, 600, easeInOutCubic, undefined, 'camera');
  }

  public stepCamera(action: CameraStepAction): void {
    if (action === 'reset') {
      this.adjustCameraForViewport();
      return;
    }
    this.focusedAnchor = null;
    this.cancelCameraTweens();
    const centerY = this.customPdb
      ? 0
      : (this.getEffectivePLength() - this.getEffectiveQLength()) / 2;
    const pose = computeStepCameraPose(
      action,
      this.camera.position,
      this.controls.target,
      this.controls.minDistance,
      this.controls.maxDistance,
      centerY,
    );
    if (pose) {
      this.animateVector(this.camera.position, pose.position, 280, easeInOutCubic, undefined, 'camera');
      this.animateVector(this.controls.target, pose.target, 280, easeInOutCubic, undefined, 'target');
    }
  }

  public setPostProcessing(opts: {
    bloomEnabled: boolean;
    bloomStrength: number;
    bloomThreshold: number;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
  }): void {
    this.bloomEnabled = opts.bloomEnabled;
    this.bloomStrength = opts.bloomStrength;
    this.bloomThreshold = opts.bloomThreshold;
    this.dofEnabled = opts.dofEnabled;
    this.dofAperture = opts.dofAperture;
    this.envReflectionIntensity = opts.envReflectionIntensity;
    this.scene.environmentIntensity = opts.envReflectionIntensity;
    this.compareScene.environmentIntensity = opts.envReflectionIntensity;

    const profile = QUALITY_PROFILES[this.effectiveTier];
    if (this.bloomPass) {
      this.bloomPass.enabled = opts.bloomEnabled && profile.allowBloom && this.experienceMode === 'lab';
      this.bloomPass.strength = opts.bloomStrength;
      this.bloomPass.threshold = opts.bloomThreshold;
    }
    if (this.bokehPass) {
      this.bokehPass.enabled = opts.dofEnabled && profile.allowDof && this.experienceMode === 'lab';
      const u = this.bokehPass.uniforms as Record<string, { value: number }>;
      if (u.aperture) u.aperture.value = opts.dofAperture;
    }
    for (const r of this.records) {
      if ('envMapIntensity' in r.material) {
        r.material.envMapIntensity = opts.envReflectionIntensity;
      }
    }
  }

  public setAnaphaseProgress(tNorm: number): void {
    const t = THREE.MathUtils.clamp(tNorm, 0, 1);
    const sep = t < 0.2 ? 0 : (t - 0.2) / 0.8;
    const pullX = sep * 11.2;
    const bend = sep * (this.morphology === 'acrocentric' ? 0.18 : 0.28);
    this.tweens = [];
    this.clearActiveTransition();
    this.assemblyState = t > 0.08 ? 'anaphase' : 'assembled';
    this.chromatid1Group.position.set(-pullX, 0, 0);
    this.chromatid2Group.position.set(pullX, 0, 0);
    this.chromatid1Group.rotation.set(0, 0, bend);
    this.chromatid2Group.rotation.set(0, 0, -bend);

    const cohesinAlpha = t < 0.18 ? 1 : t > 0.34 ? 0 : 1 - (t - 0.18) / 0.16;
    for (const ring of this.cohesinMeshes) {
      ring.visible = cohesinAlpha > 0.03;
      const mat = ring.material as THREE.MeshPhysicalMaterial;
      mat.transparent = true;
      mat.opacity = cohesinAlpha * 0.96;
    }
    for (const f of this.spindleFibers) {
      const bf = f.userData.blenderFiber as
        | { side: -1 | 1; baseKinX: number; baseSpan: number }
        | undefined;
      if (bf) {
        const currSpan = Math.max(0.8, bf.baseSpan - pullX);
        f.scale.set(currSpan, 1, 1);
        f.position.set(bf.baseKinX + bf.side * pullX, 0, 0);
      } else {
        const poleSign = (f.userData.strand as 1 | 2) === 1 ? -1 : 1;
        f.scale.set(1 - sep * 0.52, 1, 1);
        f.position.set(poleSign * sep * 9.0, 0, 0);
      }
    }
  }

  public async exportGlb(filename: string): Promise<void> {
    await exportObjectToGlb(this.customPdb ? this.pdbGroup : this.chromosomeGroup, filename);
  }

  public exportStl(filename: string): void {
    exportObjectToStl(this.customPdb ? this.pdbGroup : this.chromosomeGroup, filename);
  }

  private startTransitionBanner(title: string, stage: string, duration: number): void {
    this.activeTransition = { title, stage, start: performance.now(), duration };
    this.callbacks.onTransitionUpdate?.({ active: true, title, stage, progress: 0 });
  }

  public runAnaphase(): void {
    this.assemblyState = 'anaphase';
    this.startTransitionBanner('Pemisahan Anafase', 'Separase memotong cincin kohesin…', 1500);
    const pullX = 11.2;
    const bend = this.morphology === 'acrocentric' ? 0.18 : 0.28;

    this.animateVector(this.chromatid1Group.position, { x: -pullX, y: 0, z: 0 }, 1500, easeInOutCubic);
    this.animateVector(this.chromatid2Group.position, { x: pullX, y: 0, z: 0 }, 1500, easeInOutCubic);
    this.animateVector(this.chromatid1Group.rotation, { z: bend }, 1500, easeInOutCubic);
    this.animateVector(this.chromatid2Group.rotation, { z: -bend }, 1500, easeInOutCubic);

    // Cohesin rings cleave and dissolve cleanly when separase triggers anaphase
    for (const ring of this.cohesinMeshes) {
      const rec = this.records.find((r) => r.mesh === ring);
      if (rec) {
        rec.material.transparent = true;
        rec.material.opacity = 0.0;
        rec.material.needsUpdate = true;
        ring.visible = false;
      }
    }

    // Shorten K-fibers toward pole hubs
    for (const f of this.spindleFibers) {
      const bf = f.userData.blenderFiber as
        | { side: -1 | 1; baseKinX: number; baseSpan: number }
        | undefined;
      if (bf) {
        this.animateVector(
          f.scale,
          { x: Math.max(0.8, bf.baseSpan - pullX), y: 1, z: 1 },
          1500,
          easeInOutCubic,
        );
        this.animateVector(f.position, { x: bf.baseKinX + bf.side * pullX }, 1500, easeInOutCubic);
      } else {
        const poleSign = (f.userData.strand as 1 | 2) === 1 ? -1 : 1;
        this.animateVector(f.scale, { x: 0.48, y: 1, z: 1 }, 1500, easeInOutCubic);
        this.animateVector(f.position, { x: poleSign * 9.0 }, 1500, easeInOutCubic);
      }
    }
  }

  public runExplode(): void {
    this.assemblyState = 'exploded';
    this.startTransitionBanner('Exploded View', 'Menguraikan sub-komponen kromosom…', 1150);
    this.animateVector(this.chromatid1Group.position, { x: 0, y: 0, z: 0 }, 420);
    this.animateVector(this.chromatid2Group.position, { x: 0, y: 0, z: 0 }, 420);
    this.animateVector(this.chromatid1Group.rotation, { x: 0, y: 0, z: 0 }, 420);
    this.animateVector(this.chromatid2Group.rotation, { x: 0, y: 0, z: 0 }, 420);

    for (const r of this.records) {
      if (r.partId === 'spindle') continue;
      if (this.cohesinMeshes.includes(r.mesh)) {
        r.material.opacity = r.baseOpacity;
      }
      const dest = r.basePos.clone().add(r.explodeOffset);
      this.animateVector(r.mesh.position, dest, 1150, easeOutBack);
    }
  }

  public resetAssembly(): void {
    this.assemblyState = 'assembled';
    this.startTransitionBanner('Rekonstruksi Metafase', 'Menyatukan kembali kromatid saudara…', 1100);
    this.animateVector(this.chromatid1Group.position, { x: 0, y: 0, z: 0 }, 1100);
    this.animateVector(this.chromatid2Group.position, { x: 0, y: 0, z: 0 }, 1100);
    this.animateVector(this.chromatid1Group.rotation, { x: 0, y: 0, z: 0 }, 1100);
    this.animateVector(this.chromatid2Group.rotation, { x: 0, y: 0, z: 0 }, 1100);

    for (const r of this.records) {
      const bf = r.mesh.userData.blenderFiber as
        | { side: -1 | 1; baseKinX: number; baseSpan: number }
        | undefined;
      this.animateVector(r.mesh.position, r.basePos, 1100);
      this.animateVector(
        r.mesh.scale,
        bf ? { x: bf.baseSpan, y: 1, z: 1 } : { x: 1, y: 1, z: 1 },
        900,
      );
      if (this.cohesinMeshes.includes(r.mesh)) {
        r.mesh.visible = true;
        r.material.opacity = r.baseOpacity;
        r.material.needsUpdate = true;
      }
    }
    this.applyFilter(this.activeFilter);
  }

  public getAssemblyState(): AssemblyState {
    return this.assemblyState;
  }

  /**
   * Synchronous PNG snapshot without preserveDrawingBuffer overhead.
   */
  public captureSnapshotPng(scale: 1 | 2): string | null {
    if (this.disposed) return null;
    const prevDpr = this.renderer.getPixelRatio();
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const hadViewOffset = Math.abs(this.viewOffset.x) > 0.5 || Math.abs(this.viewOffset.y) > 0.5;
    try {
      if (hadViewOffset) {
        this.camera.clearViewOffset();
        this.camera.updateProjectionMatrix();
      }
      this.renderer.setPixelRatio(scale === 2 ? Math.min(3, Math.max(2, prevDpr * 2)) : 1);
      this.renderer.setSize(w, h, false);
      this.composer?.setSize(w, h);
      if (
        this.composer &&
        this.experienceMode === 'lab' &&
        (this.bloomEnabled || this.dofEnabled)
      ) {
        this.renderer.setClearColor(0x06081a, 1);
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      return this.renderer.domElement.toDataURL('image/png');
    } finally {
      this.renderer.setPixelRatio(prevDpr);
      this.renderer.setSize(w, h, false);
      this.composer?.setSize(w, h);
      if (hadViewOffset) {
        this.applyCameraViewOffset(w, h);
        this.camera.updateProjectionMatrix();
      }
    }
  }

  private applyThemeVisuals(blend: number): void {
    const learnFog = new THREE.Color(0xe6ecfc);
    const labFog = new THREE.Color(0x06081a);
    const fogColor = learnFog.clone().lerp(labFog, blend);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = 0.0038 + blend * 0.0022;
    }

    if (this.studySkyDome) {
      const skyMat = this.studySkyDome.material as THREE.MeshBasicMaterial;
      const studyAlpha = 1 - blend;
      this.studySkyDome.visible = studyAlpha > 0.01;
      skyMat.opacity = studyAlpha;
    }

    if (this.bgParticleMat) {
      const nextBlend = blend > 0.45 ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.bgParticleMat.color.lerpColors(
        new THREE.Color(0x6366f1),
        new THREE.Color(0x818cf8),
        blend,
      );
      this.bgParticleMat.opacity = 0.22 + blend * 0.14;
      if (this.bgParticleMat.blending !== nextBlend) {
        this.bgParticleMat.blending = nextBlend;
        this.bgParticleMat.needsUpdate = true;
      }
    }

    this.bokehGroup.visible = blend > 0.25;
    for (const child of this.bokehGroup.children) {
      const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = 0.1 * Math.max(0, (blend - 0.2) / 0.8);
    }

    this.ambientLight.intensity = 1.0 - blend * 0.35;
    this.hemiLight.intensity = 0.85 - blend * 0.25;
    this.keyLight.intensity = 1.45 + blend * 0.2;
    this.rimLight.intensity = 0.6 + blend * 0.85;
    this.rimLight2.intensity = 0.25 + blend * 0.5;
    this.renderer.toneMappingExposure = 1.02 + blend * 0.08;

    if (this.compareScene.fog instanceof THREE.FogExp2) {
      this.compareScene.fog.color.copy(fogColor);
    }
    this.compareAmbient.intensity = this.ambientLight.intensity;
    this.compareHemi.intensity = this.hemiLight.intensity;
    this.compareKey.intensity = this.keyLight.intensity;
    this.compareRim.intensity = this.rimLight.intensity;
  }

  private emitAnnotations(now: number): void {
    if (this.customPdb || !this.labelsVisible || now - this.lastAnnotationEmit < 32) return;
    this.lastAnnotationEmit = now;

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    const minX = this.annotationInsets.left;
    const maxX = Math.max(minX + 60, w - this.annotationInsets.right);
    const maxY = Math.max(120, h * (1 - this.bottomSheetFraction) - 36);

    const cfg = MORPHOLOGY_CONFIGS[this.morphology];
    const isRob = this.mutation === 'rob_14_21';
    const items: ScreenAnnotation[] = [];
    const list: Array<{ id: ChromosomePartId; side: 'left' | 'right'; title?: string; subtitle: string }> = [
      { id: 'parm', side: 'left', title: isRob ? 'Lengan 14q' : undefined, subtitle: isRob ? 'Fusi Robertsonik' : 'Petite Arm' },
      { id: 'centromere', side: 'right', subtitle: isRob ? 'Titik Fusi q10' : 'Kohesin & CENP-A' },
      { id: 'kinetochore', side: 'left', subtitle: 'Jaringan KMN' },
      { id: 'qarm', side: 'right', title: isRob ? 'Lengan 21q' : undefined, subtitle: isRob ? 'Fusi Robertsonik' : 'Queue Arm' },
      { id: 'telomere', side: 'left', subtitle: '(TTAGGG)ₙ · T-Loop' },
    ];
    if (cfg.hasSatellite && !isRob) {
      list.push({ id: 'satellite', side: 'right', subtitle: 'NOR · rRNA' });
    }

    for (const entry of list) {
      const local = this.annotationAnchors[entry.id];
      if (!local) continue;
      this.projectedVec.copy(local);
      if (this.assemblyState === 'anaphase') {
        const shift = entry.side === 'left' ? -10.2 : 10.2;
        this.projectedVec.x += shift;
      }
      this.chromosomeGroup.localToWorld(this.projectedVec);
      this.projectedVec.project(this.camera);

      const inFront = this.projectedVec.z < 1;
      let x = (this.projectedVec.x * 0.5 + 0.5) * w;
      let y = (-this.projectedVec.y * 0.5 + 0.5) * h;
      if (entry.id === 'telomere' && !(cfg.hasSatellite && !isRob)) {
        // Keep focus anchor on the cap while floating the label pill cleanly outside at all rotations
        this.projectedVec.set(0, local.y, 0);
        this.chromosomeGroup.localToWorld(this.projectedVec);
        this.projectedVec.project(this.camera);
        const capMidX = (this.projectedVec.x * 0.5 + 0.5) * w;
        x += x >= capMidX ? 38 : -38;
        y -= 6;
      }
      const inView =
        inFront && x > minX && x < maxX && y > 74 && y < maxY;

      items.push({
        id: entry.id,
        title: entry.title ?? CHROMOSOME_PARTS[entry.id].shortLabel,
        subtitle: entry.subtitle,
        side: entry.side,
        x,
        y,
        visible: inView,
        colorHex: CHROMOSOME_PARTS[entry.id].colorHex,
      });
    }

    // 2D collision-avoidance pass so nearby callout pills never overlap at any rotation angle
    const visibleItems = items.filter((a) => a.visible).sort((a, b) => a.y - b.y);
    const minGapY = 52;
    const minGapX = 136;
    for (let i = 1; i < visibleItems.length; i++) {
      for (let j = 0; j < i; j++) {
        const prev = visibleItems[j];
        const curr = visibleItems[i];
        if (Math.abs(curr.x - prev.x) < minGapX && Math.abs(curr.y - prev.y) < minGapY) {
          curr.y = Math.min(maxY, prev.y + minGapY);
        }
      }
    }

    if (this.annotationDomUpdater) {
      this.annotationDomUpdater(items);
    } else {
      this.callbacks.onAnnotationsUpdate(items);
    }
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    const now = performance.now();

    if (Math.abs(this.themeBlend - this.targetThemeBlend) > 0.004) {
      const speed = this.prefersReducedMotion() ? 22 : 6;
      this.themeBlend += (this.targetThemeBlend - this.themeBlend) * Math.min(1, dt * speed);
      this.applyThemeVisuals(this.themeBlend);
    }

    // Smooth bloom decay + selection pulse boost (suppresses glare on bright Mode Belajar theme!)
    if (this.bloomPulseBoost > 0.002) this.bloomPulseBoost *= 0.90;
    else this.bloomPulseBoost = 0;
    if (this.bloomPass) {
      const bloomScale = Math.pow(this.themeBlend, 2.2);
      this.bloomPass.enabled = this.bloomEnabled && this.themeBlend > 0.08;
      this.bloomPass.strength = (this.bloomStrength + this.bloomPulseBoost) * bloomScale;
      this.bloomPass.threshold = THREE.MathUtils.lerp(1.0, this.bloomThreshold, this.themeBlend);
    }

    // Continuous WASD/QE keyboard navigation (mirrors DNA 3D DnaEngine.ts)
    if (this.pressedKeys.size > 0) {
      if (this.pressedKeys.has('KeyA')) this.stepCamera('rotate_left');
      if (this.pressedKeys.has('KeyD')) this.stepCamera('rotate_right');
      if (this.pressedKeys.has('KeyW')) this.stepCamera('rotate_up');
      if (this.pressedKeys.has('KeyS')) this.stepCamera('rotate_down');
      if (this.pressedKeys.has('KeyQ')) this.stepCamera('pan_up');
      if (this.pressedKeys.has('KeyE')) this.stepCamera('pan_down');
    }

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      if (this.tweens[i].update(now)) {
        this.tweens.splice(i, 1);
      }
    }

    if (this.scanWipeState) {
      this.updateScanWipe(now);
    } else if (this.activeTransition) {
      const p = Math.min(1, (now - this.activeTransition.start) / this.activeTransition.duration);
      const stage =
        this.activeTransition.title === 'Pemisahan Anafase'
          ? p < 0.35
            ? 'Separase memotong cincin kohesin…'
            : p < 0.85
              ? 'K-fibers menarik kromatid ke kutub…'
              : 'Kromatid terpisah lengkap!'
          : this.activeTransition.stage;
      this.callbacks.onTransitionUpdate?.({
        active: p < 1,
        title: this.activeTransition.title,
        stage,
        progress: p,
      });
      if (p >= 1) this.activeTransition = null;
    }

    if (this.autoRotateActive && this.assemblyState === 'assembled') {
      if (this.customPdb) {
        this.pdbGroup.rotation.y += dt * 0.28;
      } else {
        this.chromosomeGroup.rotation.y += dt * 0.22;
        this.spindleGroup.rotation.y = this.chromosomeGroup.rotation.y;
      }
    }

    if (this.thermalActive && !this.prefersReducedMotion()) {
      this.chromosomeGroup.position.y = Math.sin(t * 1.15) * 0.35;
      this.chromosomeGroup.rotation.x = Math.sin(t * 0.72) * 0.025;
      this.spindleGroup.position.y = this.chromosomeGroup.position.y;
    }

    // Mini-game 3D feedback: lateral shake & subtle red/green emissive pulse
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / 0.36;
      this.chromosomeGroup.position.x = Math.sin(t * 58) * 0.85 * decay;
      if (this.shakeTimer === 0) this.chromosomeGroup.position.x = 0;
    }
    if (this.builderFlashTimer > 0 && this.builderFlashColor) {
      this.builderFlashTimer = Math.max(0, this.builderFlashTimer - dt);
      const amt = this.builderFlashTimer / 0.42;
      for (const r of this.records) {
        if ((r.partId === 'parm' || r.partId === 'qarm') && 'emissiveIntensity' in r.material) {
          r.material.emissiveIntensity = r.baseEmissiveIntensity + amt * 0.48;
        }
      }
      if (this.builderFlashTimer === 0) {
        this.applyFilter(this.activeFilter);
      }
    }

    if (this.bgParticles) {
      this.bgParticles.rotation.y = t * 0.015;
    }

    if (this.bokehGroup.visible) {
      for (const child of this.bokehGroup.children) {
        const d = child.userData as { baseY: number; speed: number; phase: number };
        child.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 2.2;
      }
    }

    // Live radial focus tracking across auto-rotate, thermal drift, and anaphase
    if (this.focusedAnchor && !this.focusedAnchor.tweening) {
      const fa = this.focusedAnchor;
      this.chromosomeGroup.updateMatrixWorld(true);
      this.tempFocusWorld.copy(fa.localOffset).applyMatrix4(this.chromosomeGroup.matrixWorld);
      // Translate target AND camera rigidly together so zero slip occurs on drift/anaphase
      const dx = this.tempFocusWorld.x - this.controls.target.x;
      const dy = this.tempFocusWorld.y - this.controls.target.y;
      const dz = this.tempFocusWorld.z - this.controls.target.z;
      this.controls.target.copy(this.tempFocusWorld);
      this.camera.position.x += dx;
      this.camera.position.y += dy;
      this.camera.position.z += dz;

      const rx = this.tempFocusWorld.x - this.chromosomeGroup.position.x;
      const rz = this.tempFocusWorld.z - this.chromosomeGroup.position.z;
      if (Math.hypot(rx, rz) > 0.35) {
        const currAngle = Math.atan2(rx, rz);
        if (this.autoRotateActive && fa.prevRadialAngle !== null) {
          let dAngle = currAngle - fa.prevRadialAngle;
          if (dAngle > Math.PI) dAngle -= Math.PI * 2;
          if (dAngle < -Math.PI) dAngle += Math.PI * 2;
          if (Math.abs(dAngle) < 0.25) {
            const off = this.camera.position.clone().sub(this.controls.target);
            const sph = new THREE.Spherical().setFromVector3(off);
            sph.theta += dAngle;
            this.camera.position
              .copy(this.controls.target)
              .add(new THREE.Vector3().setFromSpherical(sph));
          }
        }
        fa.prevRadialAngle = currAngle;
      }
    }

    this.controls.update();
    const frameStart = performance.now();
    if (this.comparePreset !== 'off') {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const portrait = w < h;
      const isShortLandscape = h <= 460 && w > h;
      const fitScale = isShortLandscape ? 0.66 : portrait ? 0.76 : h <= 760 ? 0.80 : 0.86;
      const savedLeftScale = this.chromosomeGroup.scale.x;
      this.chromosomeGroup.scale.setScalar(fitScale);
      this.compareRoot.scale.setScalar(fitScale);
      this.compareRoot.rotation.copy(this.chromosomeGroup.rotation);
      this.compareRoot.position.copy(this.chromosomeGroup.position);
      this.renderer.setScissorTest(true);

      // Single-camera synchronized Split View (zoom, orbit tilt & pan stay locked on both halves!)
      const savedAspect = this.camera.aspect;
      const hw = portrait ? w : Math.floor(w / 2);
      const hh = portrait ? Math.floor(h / 2) : h;
      const halfAspect = hw / Math.max(1, hh);
      this.camera.aspect = halfAspect;
      this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();

      // Primary half (left on desktop/landscape, top on portrait)
      const leftY = portrait ? h - hh : 0;
      this.renderer.setViewport(0, leftY, hw, hh);
      this.renderer.setScissor(0, leftY, hw, hh);
      this.renderer.render(this.scene, this.camera);

      // Compare half (right on desktop/landscape, bottom on portrait)
      const rightX = portrait ? 0 : hw;
      const rightW = portrait ? w : w - hw;
      const rightH = portrait ? h - hh : h;
      this.camera.aspect = rightW / Math.max(1, rightH);
      this.camera.updateProjectionMatrix();
      this.renderer.setViewport(rightX, 0, rightW, rightH);
      this.renderer.setScissor(rightX, 0, rightW, rightH);
      this.renderer.render(this.compareScene, this.camera);

      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.chromosomeGroup.scale.setScalar(savedLeftScale);
      this.camera.aspect = savedAspect;
      this.applyCameraViewOffset(w, h);
      this.camera.updateProjectionMatrix();
    } else if (
      this.composer &&
      this.experienceMode === 'lab' &&
      (this.bloomEnabled || this.dofEnabled)
    ) {
      if (this.bokehPass && this.bokehPass.enabled) {
        const focusDist = this.camera.position.distanceTo(this.controls.target);
        this.smoothedFocusDist += (focusDist - this.smoothedFocusDist) * 0.16;
        const u = this.bokehPass.uniforms as Record<string, { value: number }>;
        if (u.focus) u.focus.value = this.smoothedFocusDist;
        if (u.aperture) {
          u.aperture.value = this.focusedAnchor
            ? this.dofAperture * 1.4
            : this.dofAperture * 0.55;
        }
        if (u.maxblur) {
          u.maxblur.value = this.focusedAnchor ? 0.0068 : 0.0020;
        }
      }
      this.renderer.setClearColor(0x06081a, 1);
      this.composer.render();
    } else {
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.render(this.scene, this.camera);
    }
    const frameMs = performance.now() - frameStart;
    this.emitAnnotations(now);
    this.emitMeasureOverlay();

    // Live calibrated µm scale bar synced to camera distance & FOV (~5 Hz)
    if (this.callbacks.onScaleBarUpdate && now - this.lastScaleEmit > 180) {
      this.lastScaleEmit = now;
      const h = Math.max(1, this.container.clientHeight);
      const dist = this.camera.position.distanceTo(this.controls.target);
      const vFov = THREE.MathUtils.degToRad(this.camera.fov);
      const worldHeight = 2 * dist * Math.tan(vFov / 2);
      const pxPerUnit = h / Math.max(0.01, worldHeight);
      const pxPerUm = pxPerUnit / SCENE_UNITS_TO_UM;
      const targetUm = pxPerUm * 1.0 > 180 ? 0.5 : pxPerUm * 1.0 < 48 ? 2.0 : 1.0;
      const widthPx = Math.max(36, Math.min(200, Math.round(pxPerUm * targetUm)));
      this.callbacks.onScaleBarUpdate({ label: `${targetUm} µm`, widthPx });
    }

    this.fpsFrames += 1;
    if (now - this.fpsLastEmit >= 1000) {
      const fps = Math.round((this.fpsFrames * 1000) / Math.max(1, now - this.fpsLastEmit));
      this.callbacks.onFpsUpdate?.(fps);
      this.callbacks.onPerfStatsUpdate?.({
        fps,
        dpr: Number(this.currentDpr.toFixed(2)),
        drawCalls: this.renderer.info.render.calls,
        frameMs: Number(frameMs.toFixed(1)),
        effectiveTier: this.effectiveTier,
        deviceFormFactor: this.autoDevice.formFactor,
      });

      // Hysteresis-buffered adaptive DPR scaling (skipped on software WebGL to avoid thrashing)
      if (this.qualitySetting === 'auto' && !this.autoDevice.softwareGl) {
        const profile = QUALITY_PROFILES[this.effectiveTier];
        if (fps < 30 && this.currentDpr > profile.minDpr) {
          this.lowFpsAccumSec += 1.0;
          this.highFpsAccumSec = 0;
          if (this.lowFpsAccumSec >= 3.5) {
            this.currentDpr = Math.max(profile.minDpr, Number((this.currentDpr - 0.15).toFixed(2)));
            this.renderer.setPixelRatio(this.currentDpr);
            this.lowFpsAccumSec = 0;
          }
        } else if (fps > 55 && this.currentDpr < Math.min(window.devicePixelRatio || 1, profile.maxDpr)) {
          this.highFpsAccumSec += 1.0;
          this.lowFpsAccumSec = 0;
          if (this.highFpsAccumSec >= 3.5) {
            this.currentDpr = Math.min(
              window.devicePixelRatio || 1,
              profile.maxDpr,
              Number((this.currentDpr + 0.1).toFixed(2)),
            );
            this.renderer.setPixelRatio(this.currentDpr);
            this.highFpsAccumSec = 0;
          }
        } else {
          this.lowFpsAccumSec = 0;
          this.highFpsAccumSec = 0;
        }
      }

      this.fpsFrames = 0;
      this.fpsLastEmit = now;
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerCancel);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('keydown', this.handleNavKeyDown);
    window.removeEventListener('keyup', this.handleNavKeyUp);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.disposeModelResources();
    this.clearGroup(this.pdbGroup);
    this.clearGroup(this.clipGuideGroup);
    this.finishScanWipe();
    if (this.scanRing) {
      this.scanRing.geometry.dispose();
      (this.scanRing.material as THREE.Material).dispose();
    }
    this.bgParticles?.geometry.dispose();
    this.bgParticleMat?.dispose();
    this.particleDotTex?.dispose();
    this.studySkyDome?.geometry.dispose();
    (this.studySkyDome?.material as THREE.Material | undefined)?.dispose();
    this.studySkyTex?.dispose();
    this.clearCompareResources();
    this.clearNucleosomeMaterials();
    this.microBumpMap.dispose();
    this.microRoughnessMap.dispose();
    this.disposePostProcessing();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
