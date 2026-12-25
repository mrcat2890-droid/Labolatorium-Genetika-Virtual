import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ErythrocyteAgent,
  HemodynamicMetrics,
  HemodynamicsEngine,
  STENOSIS_CENTER_X,
  STENOSIS_WIDTH,
  SimulationParams,
  TelemetrySample,
  VELOCITY_WORLD_TO_MM,
  VESSEL_BASE_RADIUS,
  VESSEL_HALF_LENGTH,
  VESSEL_LENGTH,
  computePulsatilePressure,
  vesselRadiusAt,
} from '../simulation/hemodynamics';
import {
  applyVesselPulseToMaterial,
  createEndotheliumMaterial,
  createErythrocyteMaterial,
  createVolumetricBeamMaterial,
} from './shaders';
import { createBiomedicalTextures } from './textures';
import { MicrovascularEnvironment } from './MicrovascularEnvironment';
import { computeLensSubView } from '../utils/microscopeLens';
import {
  MorphologyDistribution,
  SICKLED_DEFORMATION_THRESHOLD,
  TRANSITION_DEFORMATION_THRESHOLD,
  computeMorphologyDistribution,
} from '../simulation/morphology';
import {
  QualityTier,
  ScenePerfStats,
  computeAdaptiveCameraOffset,
  resolveQualityConfig,
} from '../utils/qualityTier';
import { SPLIT_VIEW_PRESETS, SplitViewMode } from '../utils/splitView';
import {
  BloodBlenderCoreAssets,
  BloodBlenderPathologyAssets,
  BloodBlenderTetramerAssets,
  BloodLabVisualBundle,
  loadBloodBlenderCoreAssets,
  loadBloodBlenderPathologyAssets,
  loadBloodBlenderTetramerAssets,
  loadBloodLabVisualBundle,
} from './blenderAssetLoader';
import {
  BloodRenderPipelineTier,
  LabDetailMode,
  resolveBloodRenderPipeline,
} from './renderTierConfig';

export type CameraPresetId = 'perspective' | 'stenosis' | 'microscopic' | 'axial';

export interface SelectedCellInfo {
  id: number;
  deformation: number;
  oxygen: number;
  velocityMmS: number;
  stuck: boolean;
  radialFrac: number;
  genotypePhenotype: string;
}

export interface MicroscopeHoverCursor {
  x: number;
  y: number;
  insideViewport: boolean;
  scaleBarMicrons?: number;
}

export interface BloodVesselSceneCallbacks {
  onTelemetryUpdate: (
    metrics: HemodynamicMetrics,
    history: TelemetrySample[],
    selectedCell: SelectedCellInfo | null,
    morphology: MorphologyDistribution,
  ) => void;
  onCellSelected: (cell: SelectedCellInfo | null) => void;
  /** Called ONLY when hovered cell ID/info changes (throttled) or scaleBarMicrons changes — NOT on every pointer pixel */
  onMicroscopeCellChange?: (
    cell: SelectedCellInfo | null,
    scaleBarMicrons: number,
  ) => void;
  /** Imperative high-frequency cursor callback (updates reticle DOM directly via ref without React App re-renders) */
  onMicroscopeCursorMove?: (cursor: MicroscopeHoverCursor) => void;
  /** Lightweight ~1 Hz FPS & render quality telemetry callback */
  onPerfUpdate?: (perf: ScenePerfStats) => void;
  /** Emitted ~5 Hz when Dual Vessel Split View is active */
  onSplitTelemetryUpdate?: (
    leftMetrics: HemodynamicMetrics,
    rightMetrics: HemodynamicMetrics,
  ) => void;
  /** Optional WebGL initialization / context error callback */
  onWebGLError?: (message: string) => void;
  /** Emitted when the active render pipeline switches between Three.js procedural & Blender HD */
  onPipelineChange?: (pipeline: BloodRenderPipelineTier) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  perspective: {
    pos: new THREE.Vector3(-4.2, 4.6, 13.8),
    target: new THREE.Vector3(0.4, -0.35, 0),
  },
  stenosis: {
    pos: new THREE.Vector3(1.8, 2.3, 8.2),
    target: new THREE.Vector3(STENOSIS_CENTER_X, -0.15, 0),
  },
  microscopic: {
    pos: new THREE.Vector3(-1.4, 1.35, 5.2),
    target: new THREE.Vector3(0.6, -0.1, 0),
  },
  axial: {
    pos: new THREE.Vector3(-14.2, 1.2, 4.2),
    target: new THREE.Vector3(2.4, -0.1, 0),
  },
};

// Reusable scratch math objects (zero GC allocations inside render loop)
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyScale = new THREE.Vector3();
const _dummyMat = new THREE.Matrix4();
const _colorScratch = new THREE.Color();
const _frustum = new THREE.Frustum();
const _projScreenMat = new THREE.Matrix4();

/**
 * Inspects an already-created WebGL context for software rasterizers (SwiftShader, llvmpipe, etc.)
 * without allocating a throwaway extra WebGL2 canvas.
 */
function detectSoftwareWebGLFromContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null,
): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Detects integrated laptop or mobile GPUs (e.g., Intel UHD/HD/Iris, Vega iGPU, Mali, Adreno)
 * so render quality adapts smoothly without crushing frame rates.
 */
function detectLowPowerHardwareGpu(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null,
): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /Intel|Mesa|UHD|HD Graphics|Iris|Vega\s*[368]|Radeon\(TM\)\s*Graphics|Mali|Adreno|PowerVR|Apple\s*A\d/i.test(
      gpu,
    );
  } catch {
    return false;
  }
}

/**
 * Builds an exact parametric Evans & Fung human biconcave erythrocyte geometry.
 * Radius = 0.56 units (proportional to ~7.5 um human RBC inside ~40 um arteriole).
 */
function createBiconcaveRBCGeometry(radialSegs = 28, ringSegs = 12): THREE.BufferGeometry {
  const radius = 0.56;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Evans & Fung thickness formula for top (+1) and bottom (-1) hemispheres
  const evansY = (rNorm: number): number => {
    const r2 = rNorm * rNorm;
    const root = Math.sqrt(Math.max(0, 1 - r2));
    return 0.5 * radius * root * (0.207 + 2.003 * r2 - 1.123 * r2 * r2);
  };

  // Profile goes from top center (u=0, +y) -> rim (u=1, y=0) -> bottom center (u=0, -y)
  const totalRings = ringSegs * 2;
  for (let rIdx = 0; rIdx <= totalRings; rIdx++) {
    const t = rIdx / totalRings; // 0 .. 1
    let rNorm: number;
    let y: number;
    if (rIdx <= ringSegs) {
      const f = rIdx / ringSegs;
      rNorm = Math.sin(f * Math.PI * 0.5);
      y = evansY(rNorm);
    } else {
      const f = (rIdx - ringSegs) / ringSegs;
      rNorm = Math.cos(f * Math.PI * 0.5);
      y = -evansY(rNorm);
    }

    for (let sIdx = 0; sIdx <= radialSegs; sIdx++) {
      const theta = (sIdx / radialSegs) * Math.PI * 2;
      const x = Math.cos(theta) * rNorm * radius;
      const z = Math.sin(theta) * rNorm * radius;
      positions.push(x, y, z);
      uvs.push(sIdx / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let rIdx = 0; rIdx < totalRings; rIdx++) {
    for (let sIdx = 0; sIdx < radialSegs; sIdx++) {
      const a = rIdx * stride + sIdx;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomically tapered open-cutaway or full cylindrical microvascular shell.
 */
function createTaperedVesselShell(
  radialOffset: number,
  angleStart: number,
  angleEnd: number,
  axialSegs = 68,
  radialSegs = 36,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= axialSegs; ix++) {
    const u = ix / axialSegs;
    const x = -VESSEL_HALF_LENGTH + u * VESSEL_LENGTH;
    // Slight anatomical organic curvature along Y so the arteriole looks alive
    const curveY = Math.sin(u * Math.PI * 2) * 0.14;
    const baseR = vesselRadiusAt(x) + radialOffset;

    for (let ir = 0; ir <= radialSegs; ir++) {
      const v = ir / radialSegs;
      const theta = angleStart + v * (angleEnd - angleStart);
      const y = Math.sin(theta) * baseR + curveY;
      const z = Math.cos(theta) * baseR;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let ix = 0; ix < axialSegs; ix++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = ix * stride + ir;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-segment organically beveled longitudinal cutaway wall cross-section
 * sealing the anatomical thickness between Tunica Intima and Tunica Media/Adventitia.
 */
function createCutawayRimStrip(
  angle: number,
  innerOffset: number,
  outerOffset: number,
  axialSegs = 72,
  radialSteps = 4,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Tangent perpendicular to radial direction so the cut edge bulges slightly outward like real elastic arterial tissue
  const tangY = Math.cos(angle);
  const tangZ = -Math.sin(angle);
  // Flip tangent orientation cleanly for top vs bottom cutaway edge so bevel faces slightly into the opening
  const bevelSign = angle < Math.PI ? -1 : 1;

  for (let ix = 0; ix <= axialSegs; ix++) {
    const u = ix / axialSegs;
    const x = -VESSEL_HALF_LENGTH + u * VESSEL_LENGTH;
    const curveY = Math.sin(u * Math.PI * 2) * 0.14;
    const endTaper = Math.sin(u * Math.PI);
    // Subtle organic biological thickness variation along the dissected arterial wall,
    // tapering cleanly to 1.0 at x = ±VESSEL_HALF_LENGTH to meet the end-caps seamlessly
    const organicThick =
      1.0 +
      endTaper *
        (0.08 * Math.sin(u * Math.PI * 9.0 + angle) +
          0.045 * Math.cos(u * Math.PI * 17.0));
    const rIn = vesselRadiusAt(x) + innerOffset;
    const rOut = vesselRadiusAt(x) + outerOffset * organicThick;

    for (let ir = 0; ir <= radialSteps; ir++) {
      const v = ir / radialSteps; // 0 = inner intima edge, 1 = outer adventitia edge
      const r = rIn + (rOut - rIn) * v;
      // Rounded anatomical tissue lip profile across wall thickness (tapers cleanly at vessel ends)
      const lipBulge = Math.sin(v * Math.PI) * 0.085 * bevelSign * endTaper;
      const y = Math.sin(angle) * r + curveY + tangY * lipBulge;
      const z = Math.cos(angle) * r + tangZ * lipBulge;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSteps + 1;
  for (let ix = 0; ix < axialSegs; ix++) {
    for (let ir = 0; ir < radialSteps; ir++) {
      const a = ix * stride + ir;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an annular histological end-cap sealing the arterial wall cross-section
 * between innerOffset and outerOffset at x = xPos (±VESSEL_HALF_LENGTH).
 */
function createVesselEndCapGeometry(
  xPos: number,
  angleStart: number,
  angleEnd: number,
  innerOffset: number,
  outerOffset: number,
  radialSegs = 36,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const u = (xPos + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
  const curveY = Math.sin(u * Math.PI * 2) * 0.14;
  const baseR = vesselRadiusAt(xPos);
  const rIn = baseR + innerOffset;
  const rOut = baseR + outerOffset;

  for (let ir = 0; ir <= radialSegs; ir++) {
    const frac = ir / radialSegs;
    const theta = angleStart + frac * (angleEnd - angleStart);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    // v = 0 inner intima edge, v = 1 outer adventitia edge
    positions.push(xPos, sinT * rIn + curveY, cosT * rIn);
    uvs.push(frac, 0);

    positions.push(xPos, sinT * rOut + curveY, cosT * rOut);
    uvs.push(frac, 1);
  }

  const outwardNegativeX = xPos < 0;
  for (let ir = 0; ir < radialSegs; ir++) {
    const iIn = ir * 2;
    const iOut = iIn + 1;
    const nextIn = iIn + 2;
    const nextOut = iIn + 3;
    if (outwardNegativeX) {
      // Outward triangle winding faces -X (inlet)
      indices.push(iIn, iOut, nextIn);
      indices.push(nextIn, iOut, nextOut);
    } else {
      // Outward triangle winding faces +X (outlet)
      indices.push(iIn, nextIn, iOut);
      indices.push(iOut, nextIn, nextOut);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth-shaded, organically ruffled leukocyte (white blood cell / neutrophil) geometry
 * using indexed SphereGeometry with continuous 3D microvilli surface folds.
 */
function createLeukocyteGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.36, 22, 16);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const microvilli =
      1.0 +
      0.065 * Math.sin(x * 20.0 + y * 17.0) * Math.cos(z * 19.0) +
      0.045 * Math.cos(y * 28.0 - z * 23.0);
    posAttr.setXYZ(i, x * microvilli, y * microvilli, z * microvilli);
  }
  geo.computeVertexNormals();
  return geo;
}

interface PlasmaParticle {
  x: number;
  radialFrac: number;
  theta: number;
  speedMult: number;
  isOxygen: boolean;
  scale: number;
  phase: number;
}

interface LeukocyteAgent {
  x: number;
  theta: number;
  speedMult: number;
  scale: number;
  phase: number;
}

export class BloodVesselScene {
  private readonly container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private isSoftwareGl = false;
  private isLowPowerGpu = false;
  private isMobileOrCoarse = false;
  private initialized = false;
  private currentDpr = 1;
  private maxAllowedDpr = 1.75;
  private minAllowedDpr = 0.85;
  private emaFrameMs = 16.67;
  private slowFrameStreak = 0;
  private fastFrameStreak = 0;
  private lastDprAdjustMs = 0;
  private frameCounter = 0;
  private qualityTier: QualityTier = 'auto';
  private shadowStride = 2;
  private adaptiveDprEnabled = true;
  private volumetricAllowed = true;
  private maxPlasmaCount = 120;
  private currentPlasmaCount = 120;
  private fpsWindowFrames = 0;
  private fpsWindowMs = 0;
  private currentFps = 0;
  private viewportTopInsetPx = 0;
  private viewportBottomInsetPx = 0;
  private currentViewOffsetY = 0;
  private targetViewOffsetY = 0;
  private appliedViewOffsetY = Number.NaN;
  private needsRender = true;
  private microscopeDirty = true;

  private readonly engine: HemodynamicsEngine;
  private readonly splitEngine: HemodynamicsEngine;
  private splitMode: SplitViewMode = 'off';
  private splitLeftParams: SimulationParams;
  private splitRightParams: SimulationParams;
  private splitMetrics: HemodynamicMetrics;
  private okabeItoEnabled = false;
  private readonly callbacks: BloodVesselSceneCallbacks;
  private params: SimulationParams;
  private paused = false;
  private cutawayOpen = true;
  private volumetricEnabled = true;
  private instancesDirty = true;

  // Scene objects & shader uniforms
  private rbcMesh!: THREE.InstancedMesh;
  private rbcDeformAttr!: THREE.InstancedBufferAttribute;
  private rbcOxygenAttr!: THREE.InstancedBufferAttribute;
  private rbcStuckAttr!: THREE.InstancedBufferAttribute;
  private rbcPhaseAttr!: THREE.InstancedBufferAttribute;
  private rbcUniforms!: {
    uTime: { value: number };
    uLightDir: { value: THREE.Vector3 };
    uOkabeIto: { value: number };
  };

  private endoUniforms!: { uPulse: { value: number }; uStenosisGlow: { value: number } };
  private beamUniforms!: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uIntensity: { value: number };
  };
  private volumetricGroup!: THREE.Group;
  private upperShellMesh!: THREE.Mesh;

  private plasmaMesh!: THREE.InstancedMesh;
  private readonly plasmaParticles: PlasmaParticle[] = [];
  private leukocyteMesh!: THREE.InstancedMesh;
  private readonly leukocytes: LeukocyteAgent[] = [];
  private receptorMesh!: THREE.InstancedMesh;

  // Dual-pipeline geometry isolation (Three.js procedural vs Blender 5.2.3 LTS GLB)
  private procRbcGeo!: THREE.BufferGeometry;
  private procLeukocyteGeo!: THREE.BufferGeometry;
  private procPlasmaGeo!: THREE.BufferGeometry;
  private procReceptorGeo!: THREE.BufferGeometry;
  private blenderCoreAssets: BloodBlenderCoreAssets | null = null;
  private blenderRbcGeo: THREE.BufferGeometry | null = null;
  private blenderCoreLoading = false;
  private pathologyAssets: BloodBlenderPathologyAssets | null = null;
  private pathologyLoading = false;
  private labVisualBundle: BloodLabVisualBundle | null = null;
  private labVisualsLoading = false;
  private activeEnvSource: 'room' | 'blood_hdr' = 'room';
  private intimaMatRef!: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private mediaMatRef!: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private fibrinMesh!: THREE.Mesh;
  private fibrinMat!: THREE.MeshStandardMaterial;
  private fibrinSmoothOpacity = 0;
  private labDetailMode: LabDetailMode = 'auto';
  private activeThemeMode: 'learn' | 'lab' = 'learn';
  private activePipeline: BloodRenderPipelineTier = 'three_procedural';

  private selectionReticle!: THREE.Group;
  private reticleMesh!: THREE.Mesh;
  private procReticleGeo!: THREE.BufferGeometry;
  private reticleBasicMat!: THREE.MeshBasicMaterial;
  private reticleHdMat!: THREE.MeshStandardMaterial;
  private selectedCellId: number | null = null;

  // Isolated single-renderer mini preview stage for schematic 14-strand deoxy-HbS fiber
  private hbsPreviewScene!: THREE.Scene;
  private hbsPreviewCamera!: THREE.PerspectiveCamera;
  private hbsPreviewGroup!: THREE.Group;
  private hbsCoreMat!: THREE.MeshStandardMaterial;
  private hbsOuterMat!: THREE.MeshStandardMaterial;
  private hbsPreviewCanvas: HTMLCanvasElement | null = null;
  private hbsPreviewCtx: CanvasRenderingContext2D | null = null;
  private hbsPreviewBuilt = false;
  private hbsPreviewDirty = true;

  // Isolated single-renderer mini stage for schematic alpha2-beta2 HBB tetramer (Paket D)
  private tetramerAssets: BloodBlenderTetramerAssets | null = null;
  private tetramerLoading = false;
  private tetramerScene!: THREE.Scene;
  private tetramerCamera!: THREE.PerspectiveCamera;
  private tetramerGroup!: THREE.Group;
  private tetramerAlphaMat!: THREE.MeshStandardMaterial;
  private tetramerBetaMat!: THREE.MeshStandardMaterial;
  private tetramerHemeMat!: THREE.MeshStandardMaterial;
  private tetramerPatchMat!: THREE.MeshStandardMaterial;
  private tetramerPocketMat!: THREE.MeshStandardMaterial;
  private tetramerPatchMesh: THREE.Mesh | null = null;
  private tetramerCanvas: HTMLCanvasElement | null = null;
  private tetramerCtx: CanvasRenderingContext2D | null = null;
  private tetramerVariant: 'HbAA' | 'HbSS' = 'HbSS';
  private tetramerBuilt = false;
  private tetramerDirty = true;

  private stenosisLight!: THREE.PointLight;
  private hemiFill!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private inletGlow!: THREE.PointLight;
  private tissueDepthLight!: THREE.PointLight;
  private sceneBgColor!: THREE.Color;
  private sceneFog!: THREE.FogExp2;
  private themeBlend = 0;
  private targetThemeBlend = 0;
  private appliedThemeBlend = -1;
  private readonly cBgLab = new THREE.Color('#0c0206');
  private readonly cBgStudy = new THREE.Color('#dfeff7');
  private readonly cHemiSkyLab = new THREE.Color('#a3b1c6');
  private readonly cHemiSkyStudy = new THREE.Color('#ffffff');
  private readonly cHemiGroundLab = new THREE.Color('#2e0510');
  private readonly cHemiGroundStudy = new THREE.Color('#f7d8e2');
  private readonly cKeyLab = new THREE.Color('#fff2e4');
  private readonly cKeyStudy = new THREE.Color('#fffdf9');
  private readonly cRimLab = new THREE.Color('#e11d48');
  private readonly cRimStudy = new THREE.Color('#7dd3fc');
  private readonly cInletLab = new THREE.Color('#dc2645');
  private readonly cInletStudy = new THREE.Color('#f43f5e');
  private readonly cDepthLab = new THREE.Color('#c92243');
  private readonly cDepthStudy = new THREE.Color('#fda4af');
  private environmentNetwork!: MicrovascularEnvironment;
  private textures!: ReturnType<typeof createBiomedicalTextures>;
  private envTexture!: THREE.Texture;

  // Camera transition state
  private cameraTargetPos: THREE.Vector3 | null = null;
  private cameraTargetLook: THREE.Vector3 | null = null;
  // Smooth progressive parameter ramp state (used by guided missions & HBB mutation lab)
  private paramRampFrom: SimulationParams | null = null;
  private paramRampTo: SimulationParams | null = null;
  private paramRampElapsed = 0;
  private paramRampDuration = 0;

  // Raycasting
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  // Real-time optical magnification lens ('Mikroskopis' overlay)
  private readonly lensCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
  private microscopeEnabled = false;
  private microscopeZoom = 3.5;
  private microscopeCanvas: HTMLCanvasElement | null = null;
  private microscopeCtx: CanvasRenderingContext2D | null = null;
  private microscopeCursor = {
    normX: 0.52,
    normY: 0.48,
    clientX: 0,
    clientY: 0,
    insideViewport: false,
  };
  private hoveredCellId: number | null = null;
  private hoverRaycastLastMs = 0;
  private lastEmittedScaleMicrons: number | null = null;
  private lastEmittedHoverCellKey: string | null = null;

  // Lifecycle & timing
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private uiEmitAccumulator = 0;
  private latestMetrics: HemodynamicMetrics;

  // Tracked disposables
  private readonly geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly materialsToDispose: THREE.Material[] = [];

  constructor(
    container: HTMLElement,
    initialParams: SimulationParams,
    callbacks: BloodVesselSceneCallbacks,
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.callbacks = callbacks;
    this.engine = new HemodynamicsEngine(104, 202605);
    this.splitEngine = new HemodynamicsEngine(104, 202605);
    this.splitLeftParams = { ...SPLIT_VIEW_PRESETS.genotype.leftParams };
    this.splitRightParams = { ...SPLIT_VIEW_PRESETS.genotype.rightParams };
    this.latestMetrics = this.engine.peekMetrics(this.params);
    this.splitMetrics = this.splitEngine.peekMetrics(this.splitRightParams);

    this.isMobileOrCoarse =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 ||
        Boolean(window.matchMedia?.('(pointer: coarse)').matches));

    // 1. Renderer setup with modern ACESFilmic & graceful WebGL fallback
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isMobileOrCoarse,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Konteks WebGL 3D tidak dapat diinisialisasi pada perangkat ini.';
      this.disposed = true;
      this.callbacks.onWebGLError?.(msg);
      return;
    }

    // Inspect created WebGL context for software rasterizers & integrated/mobile GPUs (zero extra throwaway canvas)
    const glCtx = this.renderer.getContext();
    this.isSoftwareGl = detectSoftwareWebGLFromContext(glCtx);
    this.isLowPowerGpu =
      this.isSoftwareGl || this.isMobileOrCoarse || detectLowPowerHardwareGpu(glCtx);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.maxAllowedDpr = this.isSoftwareGl
      ? 1
      : this.isMobileOrCoarse
        ? 1.5
        : this.isLowPowerGpu
          ? 1.25
          : 1.75;
    this.minAllowedDpr = this.isSoftwareGl ? 1 : this.isLowPowerGpu ? 0.8 : 1.0;
    this.currentDpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, this.maxAllowedDpr);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.dataset.pipeline = 'three_procedural';
    this.renderer.domElement.dataset.geomSource = 'procedural';
    this.renderer.domElement.dataset.envSource = 'room';

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Deep Living Endoscopic Depth Fog
    this.scene = new THREE.Scene();
    this.sceneBgColor = new THREE.Color('#0c0206');
    this.scene.background = this.sceneBgColor;
    this.sceneFog = new THREE.FogExp2('#0c0206', 0.022);
    this.scene.fog = this.sceneFog;

    // Mandatory studio environment map via RoomEnvironment on all devices (dispose immediately after bake)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 90);
    this.camera.position.copy(CAMERA_PRESETS.perspective.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.perspective.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.85;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.addEventListener('start', this.handleUserOrbitStart);
    this.controls.addEventListener('change', this.handleControlsChange);
    this.controls.update();

    // 4. Procedural Biomedical Textures (adaptive 256px on low-power/mobile/softwareGL, 512px on discrete desktop GPU)
    const textureResolution: 256 | 512 = this.isLowPowerGpu ? 256 : 512;
    this.textures = createBiomedicalTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
      textureResolution,
    );

    // 5. Realistic Endoscopic Darkfield Lighting Rig (5 balanced lights — low per-pixel shader overhead)
    const hemiFill = new THREE.HemisphereLight('#a3b1c6', '#2e0510', 0.58);
    this.hemiFill = hemiFill;
    this.scene.add(hemiFill);

    const keyLight = new THREE.DirectionalLight('#fff2e4', 1.85);
    this.keyLight = keyLight;
    keyLight.position.set(-5.5, 9.5, 8.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      const shadowSize = this.isLowPowerGpu ? 512 : 1024;
      keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    // Deep arterial ruby backlight illuminating RBC biconcave translucency from behind
    const rimLight = new THREE.DirectionalLight('#e11d48', 1.2);
    this.rimLight = rimLight;
    rimLight.position.set(4.0, -3.5, -9.0);
    this.scene.add(rimLight);

    // Internal microvascular lumen point lights (restrained intensity to prevent salmon/plastic blowout)
    const inletGlow = new THREE.PointLight('#dc2645', 2.8, 16, 1.8);
    this.inletGlow = inletGlow;
    inletGlow.position.set(-6.8, 1.2, 1.5);
    this.scene.add(inletGlow);

    this.stenosisLight = new THREE.PointLight('#d97706', 2.2, 14, 1.8);
    this.stenosisLight.position.set(STENOSIS_CENTER_X, 2.4, 2.2);
    this.scene.add(this.stenosisLight);

    // Consolidated warm deep-tissue depth light illuminating surrounding parenchyma & branching arteries
    const tissueDepthLight = new THREE.PointLight('#c92243', 10.5, 46, 1.2);
    this.tissueDepthLight = tissueDepthLight;
    tissueDepthLight.position.set(0.5, 2.2, -7.8);
    this.scene.add(tissueDepthLight);

    // 5b. Surrounding Closed Branching Arteries, Venules & Interstitial Tissue Environment
    this.environmentNetwork = new MicrovascularEnvironment(
      this.textures,
      this.isSoftwareGl,
      this.isLowPowerGpu,
    );
    this.scene.add(this.environmentNetwork.group);

    // 6. Composite Multi-Part Cutaway Blood Vessel (6 distinct anatomical parts + sealed end-caps)
    const vesselGroup = new THREE.Group();
    const cutStart = Math.PI * 0.42; // Open front-top surgical cutaway window
    const cutEnd = Math.PI * 1.82;
    const shellAxialSegs = this.isLowPowerGpu ? 36 : 48;
    const shellRadialSegs = this.isLowPowerGpu ? 20 : 28;

    // Part 1: Tunica Intima (wet glossy cobblestone endothelial inner lining)
    const intimaGeo = createTaperedVesselShell(
      0,
      cutStart,
      cutEnd,
      shellAxialSegs,
      shellRadialSegs,
    );
    const endoMatBundle = createEndotheliumMaterial(
      this.textures.endotheliumColor,
      this.textures.endotheliumBump,
      this.textures.endotheliumRoughness,
      this.isLowPowerGpu,
    );
    this.endoUniforms = endoMatBundle.uniforms;
    this.intimaMatRef = endoMatBundle.material;
    const pulseUniforms = { uPulse: this.endoUniforms.uPulse };
    const intimaMesh = new THREE.Mesh(intimaGeo, endoMatBundle.material);
    intimaMesh.receiveShadow = !this.isSoftwareGl;
    vesselGroup.add(intimaMesh);
    this.geometriesToDispose.push(intimaGeo);
    this.materialsToDispose.push(endoMatBundle.material);

    // Part 2: Tunica Media & Adventitia (outer fibrous smooth muscle wall, organic matte-wet contrast)
    const mediaGeo = createTaperedVesselShell(
      0.38,
      cutStart,
      cutEnd,
      shellAxialSegs,
      shellRadialSegs,
    );
    const mediaMat = this.isLowPowerGpu
      ? new THREE.MeshStandardMaterial({
          color: '#cfa8b0',
          map: this.textures.muscleColor,
          bumpMap: this.textures.muscleBump,
          bumpScale: 0.22,
          roughness: 0.72,
          metalness: 0.02,
          envMapIntensity: 0.16,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#cfa8b0',
          map: this.textures.muscleColor,
          bumpMap: this.textures.muscleBump,
          bumpScale: 0.24,
          roughness: 0.78,
          metalness: 0.02,
          envMapIntensity: 0.16,
          clearcoat: 0.28,
          clearcoatRoughness: 0.46,
          side: THREE.DoubleSide,
        });
    applyVesselPulseToMaterial(mediaMat, pulseUniforms);
    const mediaMesh = new THREE.Mesh(mediaGeo, mediaMat);
    this.mediaMatRef = mediaMat;
    vesselGroup.add(mediaMesh);
    this.geometriesToDispose.push(mediaGeo);
    this.materialsToDispose.push(mediaMat);

    // Part 3: Histological Dissected Cutaway Wall Cross-Section + Inlet/Outlet End-Caps (x = ±VESSEL_HALF_LENGTH)
    const rimMat = this.isLowPowerGpu
      ? new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.textures.cutawayColor,
          bumpMap: this.textures.cutawayBump,
          bumpScale: 0.14,
          roughness: 0.62,
          metalness: 0.02,
          envMapIntensity: 0.18,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: this.textures.cutawayColor,
          bumpMap: this.textures.cutawayBump,
          bumpScale: 0.16,
          roughness: 0.68,
          metalness: 0.02,
          envMapIntensity: 0.18,
          clearcoat: 0.36,
          clearcoatRoughness: 0.38,
          side: THREE.DoubleSide,
        });
    applyVesselPulseToMaterial(rimMat, pulseUniforms);
    const rimAxialSegs = this.isLowPowerGpu ? 40 : 48;
    const topRimGeo = createCutawayRimStrip(cutStart, 0, 0.38, rimAxialSegs, 3);
    const bottomRimGeo = createCutawayRimStrip(cutEnd, 0, 0.38, rimAxialSegs, 3);
    const inletCapGeo = createVesselEndCapGeometry(
      -VESSEL_HALF_LENGTH,
      cutStart,
      cutEnd,
      0,
      0.38,
    );
    const outletCapGeo = createVesselEndCapGeometry(
      VESSEL_HALF_LENGTH,
      cutStart,
      cutEnd,
      0,
      0.38,
    );
    vesselGroup.add(new THREE.Mesh(topRimGeo, rimMat));
    vesselGroup.add(new THREE.Mesh(bottomRimGeo, rimMat));
    vesselGroup.add(new THREE.Mesh(inletCapGeo, rimMat));
    vesselGroup.add(new THREE.Mesh(outletCapGeo, rimMat));
    this.geometriesToDispose.push(topRimGeo, bottomRimGeo, inletCapGeo, outletCapGeo);
    this.materialsToDispose.push(rimMat);

    // Part 4: Organic External Adventitial Elastin/Collagen Bands hugging the outer cutaway arc
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#461522',
      map: this.textures.muscleColor,
      bumpMap: this.textures.muscleBump,
      bumpScale: 0.12,
      roughness: 0.74,
      metalness: 0.04,
    });
    applyVesselPulseToMaterial(ringMat, pulseUniforms);
    this.materialsToDispose.push(ringMat);
    for (let i = -3; i <= 3; i++) {
      const rxBase = i * 3.4 + (i % 2 === 0 ? 0.25 : -0.2);
      const localR = vesselRadiusAt(rxBase) + 0.41;
      const curveY =
        Math.sin(((rxBase + VESSEL_HALF_LENGTH) / VESSEL_LENGTH) * Math.PI * 2) * 0.14;
      const arcPoints: THREE.Vector3[] = [];
      const arcSteps = 26;
      for (let s = 0; s <= arcSteps; s++) {
        const frac = s / arcSteps;
        const theta = cutStart + frac * (cutEnd - cutStart);
        // Subtle anatomical waviness so adventitial bands look organic instead of machined rings
        const xWobble = Math.sin(frac * Math.PI * 3 + i) * 0.16;
        arcPoints.push(
          new THREE.Vector3(
            rxBase + xWobble,
            Math.sin(theta) * localR + curveY,
            Math.cos(theta) * localR,
          ),
        );
      }
      const arcCurve = new THREE.CatmullRomCurve3(arcPoints);
      const bandRadius = 0.045 + Math.abs(Math.sin(i * 1.7)) * 0.028;
      const ribGeo = new THREE.TubeGeometry(arcCurve, 26, bandRadius, 7, false);
      vesselGroup.add(new THREE.Mesh(ribGeo, ringMat));
      this.geometriesToDispose.push(ribGeo);
    }

    // Part 5: Endothelial Adhesion Complexes (VCAM-1 / Glycocalyx micro-tufts at stenosis zone — subtle biological tone)
    const receptorCount = 44;
    const receptorGeo = new THREE.ConeGeometry(0.042, 0.17, 6);
    const receptorMat = new THREE.MeshPhysicalMaterial({
      color: '#a34828',
      emissive: '#3b0e06',
      emissiveIntensity: 0.35,
      roughness: 0.46,
      metalness: 0.04,
      clearcoat: 0.35,
      transparent: true,
      opacity: 0.84,
    });
    applyVesselPulseToMaterial(receptorMat, pulseUniforms);
    const receptorInst = new THREE.InstancedMesh(receptorGeo, receptorMat, receptorCount);
    this.procReceptorGeo = receptorGeo;
    this.receptorMesh = receptorInst;
    for (let i = 0; i < receptorCount; i++) {
      const frac = i / receptorCount;
      const rx = STENOSIS_CENTER_X + (frac - 0.5) * STENOSIS_WIDTH * 1.45;
      const angle = cutStart + 0.22 + ((i * 1.618) % 1) * (cutEnd - cutStart - 0.44);
      const rWall = vesselRadiusAt(rx) - 0.05;
      const curveY = Math.sin(((rx + VESSEL_HALF_LENGTH) / VESSEL_LENGTH) * Math.PI * 2) * 0.14;
      _dummyPos.set(rx, Math.sin(angle) * rWall + curveY, Math.cos(angle) * rWall);
      const inward = new THREE.Vector3(0, -Math.sin(angle), -Math.cos(angle)).normalize();
      _dummyQuat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward);
      _dummyScale.set(
        0.7 + (i % 4) * 0.12,
        0.65 + (i % 5) * 0.14,
        0.7 + ((i + 2) % 4) * 0.12,
      );
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      receptorInst.setMatrixAt(i, _dummyMat);
    }
    receptorInst.instanceMatrix.needsUpdate = true;
    vesselGroup.add(receptorInst);
    this.geometriesToDispose.push(receptorGeo);
    this.materialsToDispose.push(receptorMat);

    // Part 5b: Blender HD Thromboinflammatory Fibrin Clot Web (visible only when occlusionPercent > 30% in Blender HD)
    const fibrinPlaceholderGeo = new THREE.BufferGeometry();
    this.fibrinMat = new THREE.MeshStandardMaterial({
      color: '#eee4d4',
      emissive: '#381a12',
      emissiveIntensity: 0.16,
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    applyVesselPulseToMaterial(this.fibrinMat, pulseUniforms);
    this.fibrinMesh = new THREE.Mesh(fibrinPlaceholderGeo, this.fibrinMat);
    const stenosisCurveY =
      Math.sin(((STENOSIS_CENTER_X + VESSEL_HALF_LENGTH) / VESSEL_LENGTH) * Math.PI * 2) * 0.14;
    this.fibrinMesh.position.set(STENOSIS_CENTER_X, stenosisCurveY, 0);
    this.fibrinMesh.visible = false;
    this.fibrinMesh.renderOrder = 2;
    vesselGroup.add(this.fibrinMesh);
    this.geometriesToDispose.push(fibrinPlaceholderGeo);
    this.materialsToDispose.push(this.fibrinMat);

    // Part 6: Toggleable Upper Translucent Vessel Window (closed 360° glass-like tissue membrane + upper end-caps)
    const upperGeo = createTaperedVesselShell(0.08, cutEnd - Math.PI * 2, cutStart, 48, 22);
    const upperMat = new THREE.MeshPhysicalMaterial({
      color: '#be123c',
      roughness: 0.18,
      metalness: 0.02,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      clearcoat: 0.8,
      side: THREE.DoubleSide,
    });
    applyVesselPulseToMaterial(upperMat, pulseUniforms);
    this.upperShellMesh = new THREE.Mesh(upperGeo, upperMat);
    const upperInletCapGeo = createVesselEndCapGeometry(
      -VESSEL_HALF_LENGTH,
      cutEnd - Math.PI * 2,
      cutStart,
      0.08,
      0.38,
      22,
    );
    const upperOutletCapGeo = createVesselEndCapGeometry(
      VESSEL_HALF_LENGTH,
      cutEnd - Math.PI * 2,
      cutStart,
      0.08,
      0.38,
      22,
    );
    this.upperShellMesh.add(new THREE.Mesh(upperInletCapGeo, upperMat));
    this.upperShellMesh.add(new THREE.Mesh(upperOutletCapGeo, upperMat));
    this.upperShellMesh.visible = !this.cutawayOpen;
    this.upperShellMesh.renderOrder = 3;
    vesselGroup.add(this.upperShellMesh);
    this.geometriesToDispose.push(upperGeo, upperInletCapGeo, upperOutletCapGeo);
    this.materialsToDispose.push(upperMat);

    this.scene.add(vesselGroup);

    // 7. Volumetric Light Shafts (Tyndall Darkfield Cones cutting through the lumen)
    this.volumetricGroup = new THREE.Group();
    const beamBundle = createVolumetricBeamMaterial();
    this.beamUniforms = beamBundle.uniforms;
    this.materialsToDispose.push(beamBundle.material);

    const beamSpecs = [
      { x: -6.4, y: 2.6, z: 0.2, rTop: 0.42, rBot: 1.9, h: 10.5, rz: -0.36, rx: 0.14 },
      { x: -1.6, y: 2.9, z: -0.2, rTop: 0.52, rBot: 2.2, h: 11.2, rz: -0.28, rx: 0.16 },
      { x: STENOSIS_CENTER_X + 0.4, y: 2.8, z: 0.1, rTop: 0.48, rBot: 2.0, h: 10.8, rz: -0.24, rx: 0.12 },
      { x: 6.2, y: 2.5, z: -0.2, rTop: 0.42, rBot: 1.8, h: 10.2, rz: -0.32, rx: 0.16 },
    ];
    for (const spec of beamSpecs) {
      const coneGeo = new THREE.CylinderGeometry(
        spec.rTop,
        spec.rBot,
        spec.h,
        this.isLowPowerGpu ? 14 : 18,
        1,
        true,
      );
      const coneMesh = new THREE.Mesh(coneGeo, beamBundle.material);
      coneMesh.position.set(spec.x, spec.y, spec.z);
      coneMesh.rotation.set(spec.rx, 0, spec.rz);
      coneMesh.renderOrder = 4;
      this.volumetricGroup.add(coneMesh);
      this.geometriesToDispose.push(coneGeo);
    }
    this.scene.add(this.volumetricGroup);

    // 8. Instanced Morphing 3D Erythrocytes (Normal Biconcave <-> Deformed Sickle Cell)
    const rbcCount = this.engine.cells.length;
    const rbcGeo = createBiconcaveRBCGeometry(
      this.isLowPowerGpu ? 18 : 22,
      this.isLowPowerGpu ? 8 : 9,
    );
    this.procRbcGeo = rbcGeo;
    this.rbcDeformAttr = new THREE.InstancedBufferAttribute(new Float32Array(rbcCount), 1);
    this.rbcOxygenAttr = new THREE.InstancedBufferAttribute(new Float32Array(rbcCount), 1);
    this.rbcStuckAttr = new THREE.InstancedBufferAttribute(new Float32Array(rbcCount), 1);
    this.rbcPhaseAttr = new THREE.InstancedBufferAttribute(new Float32Array(rbcCount), 1);
    rbcGeo.setAttribute('aDeform', this.rbcDeformAttr);
    rbcGeo.setAttribute('aOxygen', this.rbcOxygenAttr);
    rbcGeo.setAttribute('aStuck', this.rbcStuckAttr);
    rbcGeo.setAttribute('aPhase', this.rbcPhaseAttr);

    const rbcMatBundle = createErythrocyteMaterial(
      this.textures.rbcMicroBump,
      this.isSoftwareGl,
      this.isLowPowerGpu,
    );
    this.rbcUniforms = rbcMatBundle.uniforms;
    this.rbcMesh = new THREE.InstancedMesh(rbcGeo, rbcMatBundle.material, rbcCount);
    this.rbcMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rbcMesh.frustumCulled = false;
    this.rbcMesh.castShadow = !this.isSoftwareGl;
    this.rbcMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.rbcMesh);
    this.geometriesToDispose.push(rbcGeo);
    this.materialsToDispose.push(rbcMatBundle.material);

    // 9. Instanced Organic Micro-Platelets & Plasma Vesicles (lightweight MeshStandardMaterial)
    const plasmaCount = this.isLowPowerGpu ? 96 : 120;
    this.maxPlasmaCount = plasmaCount;
    this.currentPlasmaCount = plasmaCount;
    const plasmaGeo = new THREE.IcosahedronGeometry(0.062, 1);
    plasmaGeo.scale(1.35, 0.55, 1.15); // Flattened discoid platelet silhouette
    this.procPlasmaGeo = plasmaGeo;
    const plasmaMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#38131d',
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.02,
      transparent: true,
      opacity: 0.56,
    });
    this.plasmaMesh = new THREE.InstancedMesh(plasmaGeo, plasmaMat, plasmaCount);
    this.plasmaMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.plasmaMesh.frustumCulled = false;

    for (let i = 0; i < plasmaCount; i++) {
      const isOxygen = i % 3 === 0;
      this.plasmaParticles.push({
        x: -VESSEL_HALF_LENGTH + (i / plasmaCount) * VESSEL_LENGTH,
        radialFrac: 0.12 + ((i * 0.381966) % 0.78),
        theta: (i * 2.39996) % (Math.PI * 2),
        speedMult: 0.72 + (i % 7) * 0.08,
        isOxygen,
        scale: isOxygen ? 0.52 + (i % 4) * 0.12 : 0.72 + (i % 5) * 0.16,
        phase: i * 0.73,
      });
      _colorScratch.set(isOxygen ? '#a9c7d9' : '#d6b4bc');
      this.plasmaMesh.setColorAt(i, _colorScratch);
    }
    if (this.plasmaMesh.instanceColor) {
      this.plasmaMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.plasmaMesh);
    this.geometriesToDispose.push(plasmaGeo);
    this.materialsToDispose.push(plasmaMat);

    // 9b. Instanced Rolling Leukocytes (Neutrophils / Monocytes marginating slowly along inner endothelium)
    const leukocyteCount = 7;
    const leukocyteGeo = createLeukocyteGeometry();
    this.procLeukocyteGeo = leukocyteGeo;
    const leukocyteMat = this.isLowPowerGpu
      ? new THREE.MeshStandardMaterial({
          color: '#9b838d',
          emissive: '#260b14',
          emissiveIntensity: 0.16,
          bumpMap: this.textures.rbcMicroBump,
          bumpScale: 0.05,
          roughness: 0.56,
          metalness: 0.01,
          envMapIntensity: 0.2,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#9b838d',
          emissive: '#260b14',
          emissiveIntensity: 0.16,
          bumpMap: this.textures.rbcMicroBump,
          bumpScale: 0.055,
          roughness: 0.62,
          metalness: 0.01,
          envMapIntensity: 0.18,
          sheen: 0.48,
          sheenRoughness: 0.62,
          sheenColor: new THREE.Color('#d8b6c2'),
          clearcoat: 0.32,
          clearcoatRoughness: 0.44,
        });
    this.leukocyteMesh = new THREE.InstancedMesh(leukocyteGeo, leukocyteMat, leukocyteCount);
    this.leukocyteMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.leukocyteMesh.frustumCulled = false;
    for (let i = 0; i < leukocyteCount; i++) {
      this.leukocytes.push({
        x: -VESSEL_HALF_LENGTH + ((i + 0.45) / leukocyteCount) * VESSEL_LENGTH,
        // Keep leukocytes rolling along visible inner rear/bottom endothelial wall (inside cutaway arc)
        theta: cutStart + 0.42 + ((i * 0.618) % 1) * (cutEnd - cutStart - 0.84),
        speedMult: 0.18 + (i % 4) * 0.04,
        scale: 0.82 + (i % 3) * 0.12,
        phase: i * 1.41,
      });
    }
    this.scene.add(this.leukocyteMesh);
    this.geometriesToDispose.push(leukocyteGeo);
    this.materialsToDispose.push(leukocyteMat);

    // 10. 3D Selection Reticle for interactive cell inspection (swaps to beveled reticle_ring_hd.glb in Blender HD)
    this.selectionReticle = new THREE.Group();
    const reticleRingGeo = new THREE.RingGeometry(0.76, 0.84, 32);
    this.procReticleGeo = reticleRingGeo;
    this.reticleBasicMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    this.reticleHdMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#0284c7',
      emissiveIntensity: 0.85,
      metalness: 0.52,
      roughness: 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthTest: false,
    });
    this.reticleMesh = new THREE.Mesh(reticleRingGeo, this.reticleBasicMat);
    this.reticleMesh.renderOrder = 10;
    this.selectionReticle.add(this.reticleMesh);
    this.selectionReticle.visible = false;
    this.scene.add(this.selectionReticle);
    this.geometriesToDispose.push(reticleRingGeo);
    this.materialsToDispose.push(this.reticleBasicMat, this.reticleHdMat);

    // 10b. Isolated single-renderer mini stage for schematic 14-strand deoxy-HbS fiber (Paket B)
    this.hbsPreviewScene = new THREE.Scene();
    this.hbsPreviewScene.background = new THREE.Color('#0d0509');
    this.hbsPreviewScene.environment = this.envTexture;
    this.hbsPreviewCamera = new THREE.PerspectiveCamera(32, 3.46, 0.1, 20);
    this.hbsPreviewCamera.position.set(0, 0.12, 2.38);
    this.hbsPreviewCamera.lookAt(0, 0, 0);
    const hbsKey = new THREE.DirectionalLight('#fff5ea', 2.2);
    hbsKey.position.set(2.4, 3.2, 3.0);
    const hbsRim = new THREE.DirectionalLight('#7dd3fc', 1.2);
    hbsRim.position.set(-2.5, -1.2, -2.5);
    const hbsFill = new THREE.HemisphereLight('#fda4af', '#1e0a14', 0.72);
    this.hbsPreviewScene.add(hbsKey, hbsRim, hbsFill);
    // Tilt carrier aligns the 14-strand helix horizontally across the wide 264x76 inspector card
    const hbsTiltCarrier = new THREE.Group();
    hbsTiltCarrier.rotation.z = 1.28;
    hbsTiltCarrier.rotation.y = 0.22;
    this.hbsPreviewGroup = new THREE.Group();
    hbsTiltCarrier.add(this.hbsPreviewGroup);
    this.hbsPreviewScene.add(hbsTiltCarrier);
    this.hbsCoreMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#78350f',
      emissiveIntensity: 0.22,
      roughness: 0.36,
      metalness: 0.08,
      vertexColors: true,
    });
    this.hbsOuterMat = new THREE.MeshStandardMaterial({
      color: '#be123c',
      emissive: '#3b0714',
      emissiveIntensity: 0.18,
      roughness: 0.38,
      metalness: 0.08,
      vertexColors: true,
    });
    this.materialsToDispose.push(this.hbsCoreMat, this.hbsOuterMat);

    // 10c. Isolated single-renderer mini stage for schematic alpha2-beta2 hemoglobin tetramer (Paket D)
    this.tetramerScene = new THREE.Scene();
    this.tetramerScene.background = new THREE.Color('#0b0508');
    this.tetramerScene.environment = this.envTexture;
    this.tetramerCamera = new THREE.PerspectiveCamera(34, 2.56, 0.1, 20);
    this.tetramerCamera.position.set(0, 0.14, 3.25);
    this.tetramerCamera.lookAt(0, 0, 0);
    const tKey = new THREE.DirectionalLight('#fff8ef', 2.25);
    tKey.position.set(2.5, 3.2, 3.4);
    const tRim = new THREE.DirectionalLight('#7dd3fc', 1.15);
    tRim.position.set(-2.6, -1.0, -2.5);
    const tFill = new THREE.HemisphereLight('#e2e8f0', '#1e0a14', 0.72);
    this.tetramerScene.add(tKey, tRim, tFill);
    this.tetramerGroup = new THREE.Group();
    this.tetramerGroup.rotation.set(0.18, -0.35, 0.04);
    this.tetramerScene.add(this.tetramerGroup);
    this.tetramerAlphaMat = new THREE.MeshStandardMaterial({
      color: '#4e83a6',
      roughness: 0.44,
      metalness: 0.06,
      vertexColors: true,
    });
    this.tetramerBetaMat = new THREE.MeshStandardMaterial({
      color: '#9f3548',
      roughness: 0.44,
      metalness: 0.06,
      vertexColors: true,
    });
    this.tetramerHemeMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#450a0a',
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.42,
      vertexColors: true,
    });
    this.tetramerPatchMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#b45309',
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.1,
      vertexColors: true,
    });
    this.tetramerPocketMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#78350f',
      emissiveIntensity: 0.22,
      roughness: 0.38,
      metalness: 0.12,
      vertexColors: true,
    });
    this.materialsToDispose.push(
      this.tetramerAlphaMat,
      this.tetramerBetaMat,
      this.tetramerHemeMat,
      this.tetramerPatchMat,
      this.tetramerPocketMat,
    );

    // Warm up simulation with a few ticks so initial scene & charts have rich live data immediately
    let initMetrics = this.engine.step(0.03, this.params);
    for (let k = 0; k < 22; k++) {
      initMetrics = this.engine.step(0.04, this.params);
    }
    this.latestMetrics = initMetrics;
    this.syncInstances(0.016);
    this.instancesDirty = false;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event Listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.initialized = true;

    // Emit initial telemetry snapshot
    this.callbacks.onTelemetryUpdate(
      this.latestMetrics,
      [...this.engine.history],
      this.getSelectedCellInfo(),
      this.computeViewportMorphology(),
    );

    // Render first frame immediately so viewport is never blank on mount
    this.renderSceneAndLens();

    // Start render loop
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  public setParams(next: SimulationParams): void {
    this.paramRampFrom = null;
    this.paramRampTo = null;
    this.params = { ...next };
    if (!this.initialized || this.disposed) return;

    if (this.paused) {
      // Never advance engine.step() while paused; peek metrics and update visuals in place
      this.latestMetrics = this.engine.peekMetrics(this.params);
      this.instancesDirty = true;
      this.needsRender = true;
      this.microscopeDirty = true;
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    } else {
      this.latestMetrics = this.engine.step(0.025, this.params);
      this.instancesDirty = true;
      this.needsRender = true;
      this.microscopeDirty = true;
      this.syncInstances(0.025 * this.params.timeScale);
      this.instancesDirty = false;
    }

    this.callbacks.onTelemetryUpdate(
      this.latestMetrics,
      [...this.engine.history],
      this.getSelectedCellInfo(),
      this.computeViewportMorphology(),
    );
  }

  /**
   * Smoothly ramps hemodynamic simulation parameters over durationSec so students
   * observe cause-and-effect progression (e.g. O2 dropping -> HbS fibers stiffen -> occlusion).
   */
  public transitionToParams(next: SimulationParams, durationSec = 1.05): void {
    if (!this.initialized || this.disposed || this.paused || durationSec <= 0.05) {
      this.setParams(next);
      return;
    }
    this.paramRampFrom = { ...this.params };
    this.paramRampTo = { ...next };
    this.paramRampElapsed = 0;
    this.paramRampDuration = durationSec;
    this.needsRender = true;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /**
   * Synchronously renders the current 3D WebGL viewport and exports a clean PNG data URL
   * at 1× or 2× scale without requiring preserveDrawingBuffer overhead every frame.
   */
  public captureCanvasDataUrl(scale: 1 | 2): string {
    if (!this.initialized || this.disposed) return '';
    this.renderSceneAndLens();
    const src = this.renderer.domElement;
    if (scale === 1) {
      return src.toDataURL('image/png');
    }
    const out = document.createElement('canvas');
    out.width = src.width * 2;
    out.height = src.height * 2;
    const ctx = out.getContext('2d');
    if (!ctx) return src.toDataURL('image/png');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  public setThemeMode(mode: 'learn' | 'lab', instant = false): void {
    this.activeThemeMode = mode;
    this.targetThemeBlend = mode === 'learn' ? 1 : 0;
    if (!this.initialized || this.disposed) return;
    if (instant) {
      this.themeBlend = this.targetThemeBlend;
      this.applyThemeBlend(this.themeBlend);
    }
    this.syncAssetPipeline();
    this.needsRender = true;
  }

  public setLabDetailMode(mode: LabDetailMode): void {
    this.labDetailMode = mode;
    if (!this.initialized || this.disposed) return;
    this.syncAssetPipeline();
  }

  private syncAssetPipeline(): void {
    if (!this.initialized || this.disposed) return;
    const res = resolveBloodRenderPipeline(
      this.activeThemeMode,
      this.labDetailMode,
      this.qualityTier,
      {
        isSoftwareGl: this.isSoftwareGl,
        isLowPowerGpu: this.isLowPowerGpu,
      },
    );

    if (res.wantsBlenderAssets && !this.blenderCoreAssets && !this.blenderCoreLoading) {
      this.blenderCoreLoading = true;
      loadBloodBlenderCoreAssets().then((assets) => {
        this.blenderCoreLoading = false;
        if (this.disposed || !assets) return;
        this.blenderCoreAssets = assets;
        // Clone once so instanced morph attributes attach cleanly without mutating module cache
        const rbcClone = assets.rbcGeo.clone();
        rbcClone.setAttribute('aDeform', this.rbcDeformAttr);
        rbcClone.setAttribute('aOxygen', this.rbcOxygenAttr);
        rbcClone.setAttribute('aStuck', this.rbcStuckAttr);
        rbcClone.setAttribute('aPhase', this.rbcPhaseAttr);
        this.blenderRbcGeo = rbcClone;
        this.geometriesToDispose.push(rbcClone);
        this.syncAssetPipeline();
      });
    }

    if (res.wantsBlenderAssets && !this.labVisualBundle && !this.labVisualsLoading) {
      this.labVisualsLoading = true;
      loadBloodLabVisualBundle(this.renderer).then((bundle) => {
        this.labVisualsLoading = false;
        if (this.disposed || !bundle) return;
        this.labVisualBundle = bundle;
        this.syncAssetPipeline();
      });
    }

    if (res.wantsBlenderAssets && !this.pathologyAssets && !this.pathologyLoading) {
      this.pathologyLoading = true;
      loadBloodBlenderPathologyAssets().then((assets) => {
        this.pathologyLoading = false;
        if (this.disposed || !assets) return;
        this.pathologyAssets = assets;
        if (this.fibrinMesh) {
          this.fibrinMesh.geometry = assets.fibrinGeo;
        }
        if (!this.hbsPreviewBuilt) {
          const coreMesh = new THREE.Mesh(assets.hbsCoreGeo, this.hbsCoreMat);
          const outerMesh = new THREE.Mesh(assets.hbsOuterGeo, this.hbsOuterMat);
          this.hbsPreviewGroup.add(coreMesh, outerMesh);
          this.hbsPreviewBuilt = true;
        }
        this.hbsPreviewDirty = true;
        this.syncAssetPipeline();
      });
    }

    const desired: BloodRenderPipelineTier =
      res.wantsBlenderAssets && this.blenderCoreAssets && this.blenderRbcGeo
        ? 'blender_hd'
        : 'three_procedural';
    const desiredEnv: 'room' | 'blood_hdr' =
      desired === 'blender_hd' && this.activeThemeMode === 'lab' && this.labVisualBundle
        ? 'blood_hdr'
        : 'room';

    const envChanged = desiredEnv !== this.activeEnvSource;
    const pipeChanged = desired !== this.activePipeline;
    const wantHdReticle = desired === 'blender_hd' && Boolean(this.pathologyAssets);
    const reticleNeedsSwap =
      wantHdReticle
        ? this.reticleMesh.geometry !== this.pathologyAssets?.reticleGeo
        : this.reticleMesh.geometry !== this.procReticleGeo;
    if (!envChanged && !pipeChanged && !reticleNeedsSwap) return;

    if (pipeChanged) {
      this.activePipeline = desired;
      if (desired === 'blender_hd' && this.blenderCoreAssets && this.blenderRbcGeo) {
        this.rbcMesh.geometry = this.blenderRbcGeo;
        this.leukocyteMesh.geometry = this.blenderCoreAssets.leukocyteGeo;
        this.plasmaMesh.geometry = this.blenderCoreAssets.plateletGeo;
        this.receptorMesh.geometry = this.blenderCoreAssets.vcam1Geo;
        this.renderer.domElement.dataset.geomSource = 'blender';
      } else {
        this.rbcMesh.geometry = this.procRbcGeo;
        this.leukocyteMesh.geometry = this.procLeukocyteGeo;
        this.plasmaMesh.geometry = this.procPlasmaGeo;
        this.receptorMesh.geometry = this.procReceptorGeo;
        this.fibrinMesh.visible = false;
        this.renderer.domElement.dataset.geomSource = 'procedural';
      }
      this.renderer.domElement.dataset.pipeline = desired;
      this.callbacks.onPipelineChange?.(desired);
    }

    if (reticleNeedsSwap) {
      if (wantHdReticle && this.pathologyAssets) {
        this.reticleMesh.geometry = this.pathologyAssets.reticleGeo;
        this.reticleMesh.material = this.reticleHdMat;
        this.renderer.domElement.dataset.reticleSource = 'blender';
      } else {
        this.reticleMesh.geometry = this.procReticleGeo;
        this.reticleMesh.material = this.reticleBasicMat;
        this.renderer.domElement.dataset.reticleSource = 'procedural';
      }
    }

    if (envChanged) {
      this.activeEnvSource = desiredEnv;
      const envTex =
        desiredEnv === 'blood_hdr' && this.labVisualBundle
          ? this.labVisualBundle.envTexture
          : this.envTexture;
      this.scene.environment = envTex;
      if (this.hbsPreviewScene) {
        this.hbsPreviewScene.environment = envTex;
      }
      if (this.tetramerScene) {
        this.tetramerScene.environment = envTex;
      }
      this.renderer.domElement.dataset.envSource = desiredEnv;
    }

    this.applyBlenderMaterialShading(desired === 'blender_hd');
    this.needsRender = true;
    this.microscopeDirty = true;
    this.hbsPreviewDirty = true;
    if (this.paused) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  private applyBlenderMaterialShading(enabled: boolean): void {
    const maps = enabled ? this.labVisualBundle?.maps ?? null : null;
    const snapshot = (m: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial) => {
      if (!m.userData._origPbr) {
        m.userData._origPbr = {
          vertexColors: m.vertexColors,
          bumpMap: m.bumpMap,
          bumpScale: m.bumpScale,
          normalMap: m.normalMap,
          roughnessMap: m.roughnessMap,
          roughness: m.roughness,
          normalScaleX: m.normalScale?.x ?? 1,
          normalScaleY: m.normalScale?.y ?? 1,
          envMapIntensity: m.envMapIntensity,
        };
      }
      return m.userData._origPbr;
    };

    const setMat = (
      mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
      vc: boolean,
      nMap: THREE.Texture | null,
      rMap: THREE.Texture | null,
      nScale: number,
      envMul: number,
    ) => {
      const o = snapshot(mat);
      const prevKey = `${mat.vertexColors}|${Boolean(mat.bumpMap)}|${Boolean(mat.normalMap)}|${Boolean(mat.roughnessMap)}`;
      if (enabled) {
        mat.vertexColors = vc;
        if (nMap) {
          mat.bumpMap = null;
          mat.normalMap = nMap;
          mat.normalScale.set(nScale, nScale);
        }
        if (rMap) {
          mat.roughnessMap = rMap;
          mat.roughness = 1.0;
        }
        mat.envMapIntensity = o.envMapIntensity * envMul;
      } else {
        mat.vertexColors = o.vertexColors;
        mat.bumpMap = o.bumpMap;
        mat.bumpScale = o.bumpScale;
        mat.normalMap = o.normalMap;
        mat.roughnessMap = o.roughnessMap;
        mat.roughness = o.roughness;
        mat.normalScale.set(o.normalScaleX, o.normalScaleY);
        mat.envMapIntensity = o.envMapIntensity;
      }
      const nextKey = `${mat.vertexColors}|${Boolean(mat.bumpMap)}|${Boolean(mat.normalMap)}|${Boolean(mat.roughnessMap)}`;
      if (prevKey !== nextKey) mat.needsUpdate = true;
    };

    setMat(
      this.rbcMesh.material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
      true,
      maps?.rbcNormal ?? null,
      maps?.rbcRoughness ?? null,
      0.28,
      1.18,
    );
    setMat(
      this.leukocyteMesh.material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
      true,
      maps?.rbcNormal ?? null,
      null,
      0.22,
      1.15,
    );
    setMat(
      this.plasmaMesh.material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
      true,
      null,
      null,
      1.0,
      1.15,
    );
    setMat(
      this.receptorMesh.material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
      true,
      null,
      null,
      1.0,
      1.20,
    );
    if (this.intimaMatRef) {
      setMat(
        this.intimaMatRef,
        false,
        maps?.endoNormal ?? null,
        maps?.endoRoughness ?? null,
        0.28,
        1.10,
      );
    }
    if (this.mediaMatRef) {
      setMat(
        this.mediaMatRef,
        false,
        maps?.mediaNormal ?? null,
        maps?.mediaRoughness ?? null,
        0.48,
        1.08,
      );
    }
  }

  public setOkabeIto(enabled: boolean): void {
    this.okabeItoEnabled = enabled;
    if (!this.initialized || this.disposed) return;
    this.rbcUniforms.uOkabeIto.value = enabled ? 1.0 : 0.0;
    this.hbsCoreMat.color.set(enabled ? '#E69F00' : '#f59e0b');
    this.hbsOuterMat.color.set(enabled ? '#D55E00' : '#be123c');
    this.hbsPreviewDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  /**
   * Attaches/detaches the GeneticsReferenceView canvas for the interactive schematic alpha2-beta2
   * hemoglobin tetramer (`hbb_tetramer_schematic.glb`), reusing the single WebGLRenderer.
   */
  public setTetramerPreview(
    canvas: HTMLCanvasElement | null,
    variant: 'HbAA' | 'HbSS' = this.tetramerVariant,
  ): void {
    this.tetramerCanvas = canvas;
    this.tetramerCtx = canvas ? canvas.getContext('2d') : null;
    this.tetramerVariant = variant;
    this.applyTetramerVariantColors();
    this.tetramerDirty = true;
    this.needsRender = true;

    if (
      canvas &&
      this.activePipeline === 'blender_hd' &&
      !this.tetramerAssets &&
      !this.tetramerLoading
    ) {
      this.tetramerLoading = true;
      loadBloodBlenderTetramerAssets().then((assets) => {
        this.tetramerLoading = false;
        if (this.disposed || !assets) return;
        this.tetramerAssets = assets;
        if (!this.tetramerBuilt) {
          const alphaMesh = new THREE.Mesh(assets.alphaGeo, this.tetramerAlphaMat);
          const betaMesh = new THREE.Mesh(assets.betaGeo, this.tetramerBetaMat);
          const hemeMesh = new THREE.Mesh(assets.hemeGeo, this.tetramerHemeMat);
          const patchMesh = new THREE.Mesh(assets.patchGeo, this.tetramerPatchMat);
          const pocketMesh = new THREE.Mesh(assets.pocketGeo, this.tetramerPocketMat);
          this.tetramerPatchMesh = patchMesh;
          this.tetramerGroup.add(alphaMesh, betaMesh, hemeMesh, patchMesh, pocketMesh);
          this.tetramerBuilt = true;
          this.applyTetramerVariantColors();
        }
        this.tetramerDirty = true;
        this.needsRender = true;
        if (this.paused) {
          this.renderSceneAndLens();
          this.needsRender = false;
        }
      });
      return;
    }

    if (
      this.initialized &&
      !this.disposed &&
      this.tetramerCanvas &&
      this.tetramerCtx &&
      this.activePipeline === 'blender_hd' &&
      this.tetramerBuilt
    ) {
      this.renderSceneAndLens();
    }
  }

  public rotateTetramerBy(deltaX: number, deltaY: number): void {
    if (!this.initialized || this.disposed || !this.tetramerGroup) return;
    this.tetramerGroup.rotation.y += deltaX * 0.012;
    this.tetramerGroup.rotation.x = THREE.MathUtils.clamp(
      this.tetramerGroup.rotation.x + deltaY * 0.008,
      -0.95,
      0.95,
    );
    this.tetramerDirty = true;
    this.needsRender = true;
    if (this.paused) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  private applyTetramerVariantColors(): void {
    if (!this.tetramerBetaMat) return;
    const isHbs = this.tetramerVariant === 'HbSS';
    this.tetramerBetaMat.color.set(isHbs ? '#a13347' : '#24806b');
    this.tetramerPatchMat.color.set(isHbs ? '#fbbf24' : '#38bdf8');
    this.tetramerPatchMat.emissive.set(isHbs ? '#b45309' : '#0284c7');
    this.tetramerPatchMat.emissiveIntensity = isHbs ? 0.36 : 0.28;
    this.tetramerPocketMat.color.set(isHbs ? '#f59e0b' : '#475569');
    this.tetramerPocketMat.emissive.set(isHbs ? '#78350f' : '#0f172a');
    this.tetramerPocketMat.emissiveIntensity = isHbs ? 0.24 : 0.05;
    if (this.tetramerPatchMesh) {
      // Visually emphasize the protruding hydrophobic Val6 patch in HbSS vs flush Glu6(-) in HbAA
      this.tetramerPatchMesh.scale.setScalar(isHbs ? 1.06 : 0.88);
    }
  }

  /**
   * Attaches/detaches the Lab Inspector mini canvas that displays the rotating schematic
   * 14-strand deoxy-HbS fiber (`hbs_polymer_bundle.glb`) using the single WebGLRenderer.
   */
  public setHbsPreviewCanvas(canvas: HTMLCanvasElement | null): void {
    this.hbsPreviewCanvas = canvas;
    this.hbsPreviewCtx = canvas ? canvas.getContext('2d') : null;
    this.hbsPreviewDirty = true;
    this.needsRender = true;
    if (
      this.initialized &&
      !this.disposed &&
      this.hbsPreviewCanvas &&
      this.hbsPreviewCtx &&
      this.activePipeline === 'blender_hd' &&
      this.pathologyAssets
    ) {
      this.renderSceneAndLens();
    }
  }

  /**
   * Enables or disables Dual Vessel Split View powered by ONE single WebGLRenderer
   * via `setViewport` + `setScissor` (zero extra GPU contexts or duplicated meshes).
   */
  public setSplitViewMode(mode: SplitViewMode): void {
    if (this.splitMode === mode) return;
    this.splitMode = mode;
    if (!this.initialized || this.disposed) return;

    if (mode === 'off') {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
      this.renderer.setScissorTest(false);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setViewport(0, 0, w, h);
      this.latestMetrics = this.engine.reset(this.params);
      for (let k = 0; k < 18; k++) {
        this.latestMetrics = this.engine.step(0.035, this.params);
      }
      this.syncInstances(0.016);
    } else {
      const preset = SPLIT_VIEW_PRESETS[mode];
      this.splitLeftParams = { ...preset.leftParams };
      this.splitRightParams = { ...preset.rightParams };
      this.latestMetrics = this.engine.reset(this.splitLeftParams);
      this.splitMetrics = this.splitEngine.reset(this.splitRightParams);
      // Warm up both engines symmetrically so HbAA vs HbSS / O2 98% vs 68% diverge on frame 1
      for (let k = 0; k < 28; k++) {
        this.latestMetrics = this.engine.step(0.035, this.splitLeftParams);
        this.splitMetrics = this.splitEngine.step(0.035, this.splitRightParams);
      }
      this.callbacks.onSplitTelemetryUpdate?.(this.latestMetrics, this.splitMetrics);
    }

    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  private applyThemeBlend(blend: number): void {
    if (!this.initialized || this.disposed) return;
    const b = THREE.MathUtils.clamp(blend, 0, 1);
    if (Math.abs(b - this.appliedThemeBlend) < 0.0005) return;
    this.appliedThemeBlend = b;

    // Ease curve for calm medical-atlas transition
    const e = b < 0.5 ? 2 * b * b : 1 - Math.pow(-2 * b + 2, 2) / 2;

    this.sceneBgColor.copy(this.cBgLab).lerp(this.cBgStudy, e);
    this.sceneFog.color.copy(this.sceneBgColor);
    this.sceneFog.density = THREE.MathUtils.lerp(0.022, 0.012, e);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.96, 1.03, e);

    this.hemiFill.color.copy(this.cHemiSkyLab).lerp(this.cHemiSkyStudy, e);
    this.hemiFill.groundColor.copy(this.cHemiGroundLab).lerp(this.cHemiGroundStudy, e);
    this.hemiFill.intensity = THREE.MathUtils.lerp(0.58, 1.18, e);

    this.keyLight.color.copy(this.cKeyLab).lerp(this.cKeyStudy, e);
    this.keyLight.intensity = THREE.MathUtils.lerp(1.85, 1.72, e);

    this.rimLight.color.copy(this.cRimLab).lerp(this.cRimStudy, e);
    this.rimLight.intensity = THREE.MathUtils.lerp(1.2, 0.92, e);

    this.inletGlow.color.copy(this.cInletLab).lerp(this.cInletStudy, e);
    this.inletGlow.intensity = THREE.MathUtils.lerp(2.8, 1.35, e);

    this.tissueDepthLight.color.copy(this.cDepthLab).lerp(this.cDepthStudy, e);
    this.tissueDepthLight.intensity = THREE.MathUtils.lerp(10.5, 3.0, e);

    this.environmentNetwork.setThemeBlend(e);
  }

  public setCutawayOpen(open: boolean): void {
    this.cutawayOpen = open;
    if (!this.initialized || this.disposed) return;
    this.upperShellMesh.visible = !open;
    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  public setVolumetricEnabled(enabled: boolean): void {
    this.volumetricEnabled = enabled;
    if (!this.initialized || this.disposed) return;
    this.volumetricGroup.visible = enabled && this.volumetricAllowed;
    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  public setQualityTier(tier: QualityTier): void {
    this.qualityTier = tier;
    if (!this.initialized || this.disposed) return;

    const cfg = resolveQualityConfig(tier, {
      isSoftwareGl: this.isSoftwareGl,
      isLowPowerGpu: this.isLowPowerGpu,
      isMobileOrCoarse: this.isMobileOrCoarse,
    });

    this.maxAllowedDpr = cfg.maxDpr;
    this.minAllowedDpr = cfg.minDpr;
    this.shadowStride = cfg.shadowStride;
    this.adaptiveDprEnabled = cfg.adaptiveDpr;
    this.volumetricAllowed = cfg.volumetricAllowed;

    const deviceCap = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
    if (tier === 'ultra') {
      this.currentDpr = deviceCap;
    } else if (tier === 'auto') {
      this.currentDpr = Math.max(cfg.minDpr, Math.min(this.currentDpr, cfg.maxDpr));
    } else {
      this.currentDpr = deviceCap;
    }
    this.renderer.setPixelRatio(this.currentDpr);

    const allowShadow = !this.isSoftwareGl && cfg.shadowEnabled;
    this.renderer.shadowMap.enabled = allowShadow;
    this.keyLight.castShadow = allowShadow;
    this.rbcMesh.castShadow = allowShadow;
    this.rbcMesh.receiveShadow = allowShadow;
    this.renderer.shadowMap.needsUpdate = allowShadow;

    this.currentPlasmaCount = Math.max(
      16,
      Math.round(this.maxPlasmaCount * cfg.plasmaRatio),
    );
    this.plasmaMesh.count = this.currentPlasmaCount;
    this.volumetricGroup.visible = this.volumetricEnabled && this.volumetricAllowed;

    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    }

    this.callbacks.onPerfUpdate?.({
      fps: Math.round(this.currentFps),
      effectiveDpr: this.currentDpr,
      qualityTier: this.qualityTier,
      shadowEnabled: allowShadow,
      plasmaCount: this.currentPlasmaCount,
    });
    this.syncAssetPipeline();
  }

  /**
   * Shifts the vertical camera sub-window (`setViewOffset`) so the blood vessel
   * stays centered in the unobstructed area above a mobile bottom sheet or dock.
   */
  public setViewportInsets(topPx: number, bottomPx: number, instant = false): void {
    this.viewportTopInsetPx = Math.max(0, topPx);
    this.viewportBottomInsetPx = Math.max(0, bottomPx);
    if (!this.initialized || this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.targetViewOffsetY = computeAdaptiveCameraOffset(
      width,
      height,
      this.viewportTopInsetPx,
      this.viewportBottomInsetPx,
    );
    if (instant) {
      this.currentViewOffsetY = this.targetViewOffsetY;
      this.applyCameraViewOffset(width, height);
    }
    this.needsRender = true;
    this.microscopeDirty = true;
  }

  private applyCameraViewOffset(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    const offset = Math.abs(this.currentViewOffsetY) < 0.8 ? 0 : this.currentViewOffsetY;
    if (Math.abs(offset - this.appliedViewOffsetY) < 0.4) return;
    this.appliedViewOffsetY = offset;
    if (offset === 0) {
      this.camera.clearViewOffset();
    } else {
      this.camera.setViewOffset(width, height, 0, offset, width, height);
    }
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS[presetId];
    if (!preset || !this.initialized || this.disposed) return;
    this.cameraTargetPos = preset.pos.clone();
    this.cameraTargetLook = preset.target.clone();
    this.needsRender = true;
    this.microscopeDirty = true;
  }

  public selectCellById(id: number | null): void {
    this.selectedCellId = id;
    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    this.callbacks.onCellSelected(this.getSelectedCellInfo());
    if (this.initialized && !this.disposed && this.paused) {
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  public setMicroscopeConfig(
    enabled: boolean,
    zoom: number,
    canvas: HTMLCanvasElement | null,
  ): void {
    this.microscopeEnabled = enabled;
    this.microscopeZoom = zoom;
    this.microscopeCanvas = canvas;
    this.microscopeCtx = canvas ? canvas.getContext('2d') : null;
    this.microscopeDirty = true;
    this.needsRender = true;

    if (!enabled) {
      this.hoveredCellId = null;
      this.lastEmittedHoverCellKey = null;
      this.lastEmittedScaleMicrons = null;
      this.microscopeCursor.insideViewport = false;
      const offCursor: MicroscopeHoverCursor = {
        x: 0,
        y: 0,
        insideViewport: false,
      };
      this.callbacks.onMicroscopeCursorMove?.(offCursor);
      this.callbacks.onMicroscopeCellChange?.(null, 0);
      return;
    }

    if (
      this.initialized &&
      !this.disposed &&
      this.microscopeCanvas &&
      this.microscopeCtx
    ) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  }

  public resetFlow(): void {
    if (!this.initialized || this.disposed) return;
    this.fibrinSmoothOpacity = 0;
    if (this.fibrinMesh) {
      this.fibrinMesh.visible = false;
      this.fibrinMat.opacity = 0;
    }
    this.latestMetrics = this.engine.reset(this.params);
    for (let k = 0; k < 10; k++) {
      this.latestMetrics = this.engine.step(0.03, this.params);
    }
    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    this.syncInstances(0.016 * this.params.timeScale);
    this.instancesDirty = false;
    if (this.paused) {
      this.renderSceneAndLens();
      this.needsRender = false;
    }
    this.callbacks.onTelemetryUpdate(
      this.latestMetrics,
      [...this.engine.history],
      this.getSelectedCellInfo(),
      this.computeViewportMorphology(),
    );
  }

  /**
   * Samples erythrocytes currently visible inside the active 3D camera frustum
   * to compute real-time biconcave vs. sickled morphology percentages for the viewport.
   */
  private computeViewportMorphology(): MorphologyDistribution {
    this.camera.updateMatrixWorld();
    _projScreenMat.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    _frustum.setFromProjectionMatrix(_projScreenMat);

    const visibleCells: ErythrocyteAgent[] = [];
    const cells = this.engine.cells;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const u = (c.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;
      _dummyPos.set(c.x, c.y + curveY, c.z);
      if (_frustum.containsPoint(_dummyPos)) {
        visibleCells.push(c);
      }
    }

    if (visibleCells.length > 0) {
      return computeMorphologyDistribution(visibleCells, true);
    }
    return computeMorphologyDistribution(cells, false);
  }

  private getCellInfoById(cellId: number | null): SelectedCellInfo | null {
    if (cellId === null) return null;
    const cell = this.engine.cells[cellId];
    if (!cell) return null;

    const sev = this.params.deformationSeverity;
    const genotype = sev < 15 ? 'HbAA' : sev < 60 ? 'HbAS' : 'HbSS';

    let genotypePhenotype = `Eritrosit Bikonkaf Normal (${genotype})`;
    if (cell.stuck) {
      genotypePhenotype = `Sel Sabit Tersangkut (${genotype}) — Inti Trombus Vaso-Oklusi`;
    } else if (cell.deformation >= SICKLED_DEFORMATION_THRESHOLD) {
      genotypePhenotype = `Eritrosit Sabit Kaku (${genotype} · Polimerisasi Deoxy-HbS)`;
    } else if (cell.deformation >= TRANSITION_DEFORMATION_THRESHOLD) {
      genotypePhenotype = `Eritrosit Transisi (${genotype} · Polimerisasi HbS Awal)`;
    }

    return {
      id: cell.id,
      deformation: Number((cell.deformation * 100).toFixed(1)),
      oxygen: Number((cell.oxygen * 100).toFixed(1)),
      velocityMmS: Number((cell.vx * VELOCITY_WORLD_TO_MM).toFixed(2)),
      stuck: cell.stuck,
      radialFrac: Number((cell.radialFrac * 100).toFixed(0)),
      genotypePhenotype,
    };
  }

  private getSelectedCellInfo(): SelectedCellInfo | null {
    return this.getCellInfoById(this.selectedCellId);
  }

  private buildCellChangeKey(info: SelectedCellInfo | null): string {
    if (!info) return 'none';
    return `${info.id}:${info.deformation}:${info.oxygen}:${info.stuck}:${info.genotypePhenotype}`;
  }

  private emitHoveredCellIfChanged(scaleMicrons: number): void {
    const info = this.getCellInfoById(this.hoveredCellId);
    const key = this.buildCellChangeKey(info);
    if (
      key !== this.lastEmittedHoverCellKey ||
      scaleMicrons !== this.lastEmittedScaleMicrons
    ) {
      this.lastEmittedHoverCellKey = key;
      this.lastEmittedScaleMicrons = scaleMicrons;
      this.callbacks.onMicroscopeCellChange?.(info, scaleMicrons);
    }
  }

  private updateMicroscopeFromPointer(
    clientX: number,
    clientY: number,
    forceRaycast: boolean,
  ): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const normY = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    this.microscopeCursor = {
      normX,
      normY,
      clientX,
      clientY,
      insideViewport: true,
    };
    this.microscopeDirty = true;
    this.needsRender = true;

    const cursorPayload: MicroscopeHoverCursor = {
      x: clientX,
      y: clientY,
      insideViewport: true,
      scaleBarMicrons: this.lastEmittedScaleMicrons ?? undefined,
    };
    this.callbacks.onMicroscopeCursorMove?.(cursorPayload);

    // Throttled raycast for live micro-diagnostics of hovered red blood cell
    const nowMs = performance.now();
    if (forceRaycast || nowMs - this.hoverRaycastLastMs >= 65) {
      this.hoverRaycastLastMs = nowMs;
      this.pointerNdc.x = normX * 2 - 1;
      this.pointerNdc.y = -(normY * 2 - 1);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.rbcMesh, false);
      this.hoveredCellId =
        hits.length > 0 && hits[0].instanceId !== undefined
          ? hits[0].instanceId
          : null;

      const info = this.getCellInfoById(this.hoveredCellId);
      const key = this.buildCellChangeKey(info);
      if (key !== this.lastEmittedHoverCellKey) {
        this.lastEmittedHoverCellKey = key;
        const scale = this.lastEmittedScaleMicrons ?? 8.6;
        this.callbacks.onMicroscopeCellChange?.(info, scale);
      }
    }
  }

  private handleUserOrbitStart = (): void => {
    this.cameraTargetPos = null;
    this.cameraTargetLook = null;
    this.needsRender = true;
  };

  private handleControlsChange = (): void => {
    this.needsRender = true;
    this.microscopeDirty = true;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.microscopeEnabled || !this.initialized || this.disposed) return;

    const isOverCanvas = e.target === this.renderer.domElement;
    if (!isOverCanvas) {
      if (this.microscopeCursor.insideViewport) {
        this.microscopeCursor.insideViewport = false;
        const offCursor: MicroscopeHoverCursor = {
          x: this.microscopeCursor.clientX,
          y: this.microscopeCursor.clientY,
          insideViewport: false,
          scaleBarMicrons: this.lastEmittedScaleMicrons ?? undefined,
        };
        this.callbacks.onMicroscopeCursorMove?.(offCursor);
      }
      return;
    }

    this.updateMicroscopeFromPointer(e.clientX, e.clientY, false);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (
      this.microscopeEnabled &&
      this.initialized &&
      !this.disposed &&
      e.pointerType === 'touch' &&
      e.target === this.renderer.domElement
    ) {
      this.updateMicroscopeFromPointer(e.clientX, e.clientY, true);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.initialized || this.disposed) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    // Ignore orbit drags; only pick cell on crisp click/tap
    if (dist > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.rbcMesh, false);
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
      this.selectedCellId = hits[0].instanceId;
      this.callbacks.onCellSelected(this.getSelectedCellInfo());
    } else {
      this.selectedCellId = null;
      this.callbacks.onCellSelected(null);
    }
    this.instancesDirty = true;
    this.needsRender = true;
    this.microscopeDirty = true;
    if (this.paused) {
      this.syncInstances(0);
      this.instancesDirty = false;
      this.renderSceneAndLens();
      this.needsRender = false;
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.cancelScheduledFrame();
  };

  private handleContextRestored = (): void => {
    if (!this.initialized || this.disposed) return;
    this.lastTimeMs = performance.now();
    this.instancesDirty = true;
    this.rbcMesh.instanceMatrix.needsUpdate = true;
    this.rbcDeformAttr.needsUpdate = true;
    this.rbcOxygenAttr.needsUpdate = true;
    this.rbcStuckAttr.needsUpdate = true;
    this.rbcPhaseAttr.needsUpdate = true;
    this.plasmaMesh.instanceMatrix.needsUpdate = true;
    this.leukocyteMesh.instanceMatrix.needsUpdate = true;
    this.syncInstances(0);
    this.instancesDirty = false;
    this.renderSceneAndLens();
    this.scheduleNextFrame();
  };

  private handleResize = (): void => {
    if (!this.initialized || this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.targetViewOffsetY = computeAdaptiveCameraOffset(
      width,
      height,
      this.viewportTopInsetPx,
      this.viewportBottomInsetPx,
    );
    this.currentViewOffsetY = this.targetViewOffsetY;
    this.appliedViewOffsetY = Number.NaN;
    this.applyCameraViewOffset(width, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.needsRender = true;
    this.microscopeDirty = true;
    this.renderSceneAndLens();
    this.needsRender = false;
  };

  /**
   * Renders the true 3D optically magnified sub-frustum pass (when 'Mikroskopis' is active)
   * into the circular overlay canvas, then renders the full main Three.js viewport.
   */
  private renderSceneAndLens(): void {
    if (!this.initialized || this.disposed) return;
    const cssW = this.container.clientWidth || window.innerWidth;
    const cssH = this.container.clientHeight || window.innerHeight;
    if (cssW <= 0 || cssH <= 0) return;

    // When GeneticsReferenceView covers the screen with the interactive Hb tetramer viewer,
    // render ONLY the tetramer scene into its canvas via scissor (saves GPU & avoids hidden vessel churn).
    if (
      this.tetramerCanvas &&
      this.tetramerCtx &&
      this.activePipeline === 'blender_hd' &&
      this.tetramerAssets &&
      this.tetramerBuilt
    ) {
      const destW = this.tetramerCanvas.width || 460;
      const destH = this.tetramerCanvas.height || 178;
      const rawW = Math.round(this.tetramerCanvas.clientWidth || destW);
      const rawH = Math.round(this.tetramerCanvas.clientHeight || destH);
      const fitScale = Math.min(1, Math.min(cssW, 520) / Math.max(1, rawW), Math.min(cssH, 260) / Math.max(1, rawH));
      const clampedW = Math.max(120, Math.round(rawW * fitScale));
      const clampedH = Math.max(80, Math.round(rawH * fitScale));
      this.tetramerCamera.aspect = clampedW / Math.max(1, clampedH);
      this.tetramerCamera.updateProjectionMatrix();

      if (this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate = false;
      }
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(0, 0, clampedW, clampedH);
      this.renderer.setViewport(0, 0, clampedW, clampedH);
      this.renderer.render(this.tetramerScene, this.tetramerCamera);

      const dpr = this.renderer.getPixelRatio();
      const srcW = Math.max(1, Math.min(this.renderer.domElement.width, Math.floor(clampedW * dpr)));
      const srcH = Math.max(1, Math.min(this.renderer.domElement.height, Math.floor(clampedH * dpr)));
      const srcY = Math.max(0, this.renderer.domElement.height - srcH);
      this.tetramerCtx.clearRect(0, 0, destW, destH);
      this.tetramerCtx.drawImage(
        this.renderer.domElement,
        0,
        srcY,
        srcW,
        srcH,
        0,
        0,
        destW,
        destH,
      );
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, cssW, cssH);
      this.tetramerDirty = false;
      return;
    }

    // 1-Renderer Dual Vessel Split View via setViewport + setScissor
    if (this.splitMode !== 'off') {
      const isSideBySide = cssW >= cssH;
      const wA = isSideBySide ? Math.floor(cssW / 2) : cssW;
      const hA = isSideBySide ? cssH : Math.floor(cssH / 2);
      const xB = isSideBySide ? wA : 0;
      const yA = isSideBySide ? 0 : Math.floor(cssH / 2);
      const wB = isSideBySide ? cssW - wA : cssW;
      const hB = isSideBySide ? cssH : cssH - hA;

      const prevFov = this.camera.fov;
      const prevAspect = this.camera.aspect;
      this.camera.fov = isSideBySide ? 54 : 46;
      this.camera.aspect = Math.max(0.25, wA / Math.max(1, hA));
      this.camera.updateProjectionMatrix();

      if (this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate =
          this.frameCounter === 0 || this.frameCounter % this.shadowStride === 0;
      }

      this.renderer.setScissorTest(true);

      // Pass 1: Left / Top Vessel (Engine A)
      this.syncInstancesForEngine(this.engine, this.splitLeftParams, this.latestMetrics, 0, false);
      this.renderer.setScissor(0, yA, wA, hA);
      this.renderer.setViewport(0, yA, wA, hA);
      this.renderer.render(this.scene, this.camera);

      // Pass 2: Right / Bottom Vessel (Engine B)
      if (this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate = false;
      }
      this.syncInstancesForEngine(this.splitEngine, this.splitRightParams, this.splitMetrics, 0, false);
      this.renderer.setScissor(xB, 0, wB, hB);
      this.renderer.setViewport(xB, 0, wB, hB);
      this.renderer.render(this.scene, this.camera);

      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, cssW, cssH);
      this.camera.fov = prevFov;
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      return;
    }

    const shouldRenderLens =
      this.microscopeEnabled &&
      this.microscopeCanvas &&
      this.microscopeCtx &&
      cssW > 0 &&
      cssH > 0 &&
      (!this.isLowPowerGpu || this.microscopeDirty || this.frameCounter % 2 === 0);

    if (shouldRenderLens && this.microscopeCanvas && this.microscopeCtx) {
      // Use CSS pixel size for computeLensSubView, setScissor, and setViewport (never DPR-scaled backing pixels)
      const rawLensCss =
        this.microscopeCanvas.clientWidth ||
        this.microscopeCanvas.clientHeight ||
        204;
      const lensCssSize = Math.max(
        96,
        Math.min(rawLensCss, Math.floor(Math.min(cssW, cssH) * 0.45)),
      );
      const destW = this.microscopeCanvas.width || lensCssSize;
      const destH = this.microscopeCanvas.height || lensCssSize;
      const cameraDistance = this.camera.position.distanceTo(this.controls.target);

      const sub = computeLensSubView({
        cursorNormX: this.microscopeCursor.normX,
        cursorNormY: this.microscopeCursor.normY,
        viewportWidth: cssW,
        viewportHeight: cssH,
        lensSize: lensCssSize,
        zoom: this.microscopeZoom,
        cameraDistance,
        fovDeg: this.camera.fov,
      });

      if (sub.scaleBarMicrons !== this.lastEmittedScaleMicrons) {
        this.emitHoveredCellIfChanged(sub.scaleBarMicrons);
      }

      this.lensCamera.position.copy(this.camera.position);
      this.lensCamera.quaternion.copy(this.camera.quaternion);
      this.lensCamera.fov = this.camera.fov;
      this.lensCamera.aspect = this.camera.aspect;
      this.lensCamera.near = this.camera.near;
      this.lensCamera.far = this.camera.far;
      this.lensCamera.setViewOffset(cssW, cssH, sub.subX, sub.subY, sub.subSize, sub.subSize);

      // Never re-render shadow map during microscope lens pass
      if (this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate = false;
      }

      this.renderer.setScissorTest(true);
      this.renderer.setScissor(0, 0, lensCssSize, lensCssSize);
      this.renderer.setViewport(0, 0, lensCssSize, lensCssSize);
      this.renderer.render(this.scene, this.lensCamera);

      const dpr = this.renderer.getPixelRatio();
      const srcSize = Math.max(1, Math.floor(lensCssSize * dpr));
      const domH = this.renderer.domElement.height;
      const srcY = Math.max(0, domH - srcSize);

      this.microscopeCtx.imageSmoothingEnabled = true;
      this.microscopeCtx.drawImage(
        this.renderer.domElement,
        0,
        srcY,
        srcSize,
        srcSize,
        0,
        0,
        destW,
        destH,
      );

      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, cssW, cssH);
      this.microscopeDirty = false;
    }

    // Mini rotating 3D schematic 14-strand deoxy-HbS fiber pass (single WebGLRenderer, Blender HD only)
    if (
      this.hbsPreviewCanvas &&
      this.hbsPreviewCtx &&
      this.activePipeline === 'blender_hd' &&
      this.pathologyAssets &&
      this.hbsPreviewBuilt &&
      (this.hbsPreviewDirty || !this.paused)
    ) {
      const destW = this.hbsPreviewCanvas.width || 240;
      const destH = this.hbsPreviewCanvas.height || 132;
      const rawW = Math.round(this.hbsPreviewCanvas.clientWidth || destW);
      const rawH = Math.round(this.hbsPreviewCanvas.clientHeight || destH);
      const fitScale = Math.min(1, Math.min(cssW, 320) / Math.max(1, rawW), Math.min(cssH, 180) / Math.max(1, rawH));
      const clampedW = Math.max(64, Math.round(rawW * fitScale));
      const clampedH = Math.max(32, Math.round(rawH * fitScale));
      this.hbsPreviewCamera.aspect = clampedW / Math.max(1, clampedH);
      this.hbsPreviewCamera.updateProjectionMatrix();

      if (this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate = false;
      }
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(0, 0, clampedW, clampedH);
      this.renderer.setViewport(0, 0, clampedW, clampedH);
      this.renderer.render(this.hbsPreviewScene, this.hbsPreviewCamera);

      const dpr = this.renderer.getPixelRatio();
      const srcW = Math.max(1, Math.min(this.renderer.domElement.width, Math.floor(clampedW * dpr)));
      const srcH = Math.max(1, Math.min(this.renderer.domElement.height, Math.floor(clampedH * dpr)));
      const srcY = Math.max(0, this.renderer.domElement.height - srcH);
      this.hbsPreviewCtx.clearRect(0, 0, destW, destH);
      this.hbsPreviewCtx.drawImage(
        this.renderer.domElement,
        0,
        srcY,
        srcW,
        srcH,
        0,
        0,
        destW,
        destH,
      );
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, cssW, cssH);
      this.hbsPreviewDirty = false;
    }

    // Throttle shadow map updates according to active quality tier
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate =
        this.frameCounter === 0 || this.frameCounter % this.shadowStride === 0;
    }
    this.renderer.render(this.scene, this.camera);
  }

  private syncInstances(simDt: number): void {
    this.syncInstancesForEngine(this.engine, this.params, this.latestMetrics, simDt, true);
  }

  private syncInstancesForEngine(
    engine: HemodynamicsEngine,
    params: SimulationParams,
    metrics: HemodynamicMetrics,
    simDt: number,
    advanceAmbient: boolean,
  ): void {
    const cells: ErythrocyteAgent[] = engine.cells;
    const t = engine.elapsedTime;
    const pulse = computePulsatilePressure(
      params.bloodPressure,
      engine.cardiacPhase,
      true,
    );

    // Update shader uniforms
    const pulseNorm = (pulse.pulseFactor - 0.72) * 1.6;
    this.rbcUniforms.uTime.value = t;
    this.rbcUniforms.uOkabeIto.value = this.okabeItoEnabled ? 1.0 : 0.0;
    this.beamUniforms.uTime.value = t;
    this.endoUniforms.uPulse.value = pulseNorm;
    this.environmentNetwork.update(t, pulseNorm);
    const occlusionNorm = metrics.occlusionPercent / 100;
    const isOcclusionCrisis = metrics.status === 'occlusion';
    const crisisPulse = isOcclusionCrisis ? 0.5 + 0.5 * Math.sin(t * 3.8) : 0;
    this.endoUniforms.uStenosisGlow.value = Math.min(
      1.25,
      occlusionNorm + crisisPulse * 0.28,
    );

    // Volumetric shaft tint shifts subtly toward deep amber-crimson under hypoxia/crisis (restrained, zero washout)
    const oxygenNorm = Math.min(1, Math.max(0, (params.oxygenSaturation - 55) / 45));
    _colorScratch.setRGB(
      0.56 + crisisPulse * 0.14,
      0.04 + (1 - oxygenNorm) * 0.09 * (1 - crisisPulse * 0.45),
      0.06 * oxygenNorm + 0.02,
    );
    this.beamUniforms.uColor.value.copy(_colorScratch);
    this.beamUniforms.uIntensity.value =
      this.volumetricEnabled && this.volumetricAllowed
        ? 0.055 + occlusionNorm * 0.042 + crisisPulse * 0.024
        : 0;

    // Dynamic stenosis spotlight intensifies & pulses crimson when vaso-occlusion crisis is active
    if (isOcclusionCrisis) {
      _colorScratch.set(this.okabeItoEnabled ? '#D55E00' : '#e11d48');
    } else {
      _colorScratch.set(this.okabeItoEnabled ? '#E69F00' : '#d97706');
    }
    this.stenosisLight.color.lerp(_colorScratch, 0.12);
    this.stenosisLight.intensity = 1.85 + occlusionNorm * 3.1 + crisisPulse * 1.65;

    // Update Blender HD fibrin clot web visibility & opacity when occlusionPercent > 30%
    if (this.fibrinMesh) {
      const targetFibrin =
        metrics.occlusionPercent > 30
          ? Math.min(1, (metrics.occlusionPercent - 30) / 42)
          : 0;
      let effFibrin = targetFibrin;
      if (this.splitMode === 'off') {
        if (!this.paused && simDt > 0) {
          this.fibrinSmoothOpacity = THREE.MathUtils.lerp(
            this.fibrinSmoothOpacity,
            targetFibrin,
            Math.min(1, simDt * 3.8),
          );
        } else if (targetFibrin === 0) {
          this.fibrinSmoothOpacity = 0;
        } else {
          this.fibrinSmoothOpacity = targetFibrin;
        }
        effFibrin = this.fibrinSmoothOpacity;
      }
      const showFibrin =
        this.activePipeline === 'blender_hd' &&
        Boolean(this.pathologyAssets) &&
        effFibrin > 0.015;
      this.fibrinMesh.visible = showFibrin;
      this.renderer.domElement.dataset.fibrinVisible = showFibrin ? '1' : '0';
      if (showFibrin) {
        this.fibrinMat.opacity = effFibrin * 0.86;
      }
    }

    // Update RBC instanced matrices & shader morph attributes
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const u = (c.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;

      _dummyPos.set(c.x, c.y + curveY, c.z);
      _dummyEuler.set(c.rx, c.ry, c.rz);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.setScalar(c.scale);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.rbcMesh.setMatrixAt(i, _dummyMat);

      this.rbcDeformAttr.setX(i, c.deformation);
      this.rbcOxygenAttr.setX(i, c.oxygen);
      this.rbcStuckAttr.setX(i, c.stuck ? 1.0 : 0.0);
      this.rbcPhaseAttr.setX(i, c.phase);
    }

    this.rbcMesh.instanceMatrix.needsUpdate = true;
    this.rbcDeformAttr.needsUpdate = true;
    this.rbcOxygenAttr.needsUpdate = true;
    this.rbcStuckAttr.needsUpdate = true;
    this.rbcPhaseAttr.needsUpdate = true;

    // Update selection reticle tracking selected cell (single-vessel mode only)
    if (this.splitMode === 'off' && this.selectedCellId !== null && cells[this.selectedCellId]) {
      const sc = cells[this.selectedCellId];
      const u = (sc.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;
      this.selectionReticle.position.set(sc.x, sc.y + curveY, sc.z);
      this.selectionReticle.lookAt(this.camera.position);
      this.selectionReticle.visible = true;
    } else {
      this.selectionReticle.visible = false;
    }

    // Update plasma micro-particles & O2 nanospheres along laminar streamlines (scaled by simDt = rawDt * timeScale)
    const flowScale = Math.max(0.35, metrics.flowVelocity / 22);
    for (let i = 0; i < this.plasmaParticles.length; i++) {
      const p = this.plasmaParticles[i];
      if (advanceAmbient && !this.paused && simDt > 0) {
        p.x += 5.2 * flowScale * p.speedMult * (1 - 0.55 * p.radialFrac * p.radialFrac) * simDt;
        if (p.x > VESSEL_HALF_LENGTH) {
          p.x = -VESSEL_HALF_LENGTH;
        }
      }
      const u = (p.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;
      const r = p.radialFrac * (vesselRadiusAt(p.x) - 0.25);
      const y = Math.sin(p.theta + t * 0.35) * r + curveY;
      const z = Math.cos(p.theta + t * 0.35) * r;

      // Shrink O2 micro-vesicles visually as oxygen saturation drops; tumble platelets organically
      const o2Vis = p.isOxygen ? 0.35 + oxygenNorm * 0.85 : 1.0;
      _dummyPos.set(p.x, y, z);
      _dummyEuler.set(t * 0.9 + p.phase, t * 1.2 + p.phase * 0.7, p.phase);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.setScalar(p.scale * o2Vis);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.plasmaMesh.setMatrixAt(i, _dummyMat);
    }
    this.plasmaMesh.instanceMatrix.needsUpdate = true;

    // Update rolling leukocytes marginating slowly along the inner endothelial wall (scaled by simDt)
    for (let i = 0; i < this.leukocytes.length; i++) {
      const l = this.leukocytes[i];
      if (advanceAmbient && !this.paused && simDt > 0) {
        l.x += 2.2 * flowScale * l.speedMult * simDt;
        if (l.x > VESSEL_HALF_LENGTH) {
          l.x = -VESSEL_HALF_LENGTH;
        }
      }
      const u = (l.x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;
      const rWall = Math.max(0.65, vesselRadiusAt(l.x) - 0.44 * l.scale);
      const wobbleTheta = l.theta + Math.sin(t * 0.4 + l.phase) * 0.04;
      _dummyPos.set(
        l.x,
        Math.sin(wobbleTheta) * rWall + curveY,
        Math.cos(wobbleTheta) * rWall,
      );
      _dummyEuler.set(l.phase, t * 0.55 + l.phase, -l.x * 1.4);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.setScalar(l.scale);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.leukocyteMesh.setMatrixAt(i, _dummyMat);
    }
    this.leukocyteMesh.instanceMatrix.needsUpdate = true;
  }

  private tick = (): void => {
    if (!this.initialized || this.disposed) return;

    const nowMs = performance.now();
    const elapsedFrameMs = nowMs - this.lastTimeMs;
    const rawDt = Math.min(elapsedFrameMs / 1000, 0.05);
    this.lastTimeMs = nowMs;

    const simDt = this.paused ? 0 : rawDt * this.params.timeScale;
    if (this.paramRampFrom && this.paramRampTo) {
      this.paramRampElapsed = Math.min(this.paramRampDuration, this.paramRampElapsed + rawDt);
      const t = this.paramRampElapsed / Math.max(0.05, this.paramRampDuration);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const from = this.paramRampFrom;
      const to = this.paramRampTo;
      this.params = {
        bloodPressure: THREE.MathUtils.lerp(from.bloodPressure, to.bloodPressure, e),
        deformationSeverity: THREE.MathUtils.lerp(from.deformationSeverity, to.deformationSeverity, e),
        oxygenSaturation: THREE.MathUtils.lerp(from.oxygenSaturation, to.oxygenSaturation, e),
        hematocrit: THREE.MathUtils.lerp(from.hematocrit, to.hematocrit, e),
        timeScale: THREE.MathUtils.lerp(from.timeScale, to.timeScale, e),
      };
      if (t >= 1) {
        this.params = { ...to };
        this.paramRampFrom = null;
        this.paramRampTo = null;
      }
      this.needsRender = true;
    }
    if (!this.paused) {
      if (this.tetramerCanvas && this.activePipeline === 'blender_hd' && this.tetramerBuilt) {
        this.tetramerGroup.rotation.y += rawDt * 0.38;
        this.tetramerDirty = true;
      } else if (this.splitMode !== 'off') {
        this.latestMetrics = this.engine.step(rawDt, this.splitLeftParams);
        this.splitMetrics = this.splitEngine.step(rawDt, this.splitRightParams);
      } else {
        this.latestMetrics = this.engine.step(rawDt, this.params);
        if (this.hbsPreviewCanvas && this.activePipeline === 'blender_hd' && this.hbsPreviewBuilt) {
          this.hbsPreviewGroup.rotation.y += rawDt * 0.55;
          this.hbsPreviewDirty = true;
        }
      }
      this.instancesDirty = true;
      this.needsRender = true;
    }

    // Smooth clinical daylight <-> darkfield theme blend (animates even while paused!)
    if (Math.abs(this.themeBlend - this.targetThemeBlend) > 0.002) {
      const step = this.isSoftwareGl ? 0.25 : Math.min(1, rawDt * 2.1);
      this.themeBlend = THREE.MathUtils.lerp(this.themeBlend, this.targetThemeBlend, step);
      if (Math.abs(this.themeBlend - this.targetThemeBlend) <= 0.004) {
        this.themeBlend = this.targetThemeBlend;
      }
      this.applyThemeBlend(this.themeBlend);
      this.needsRender = true;
    }

    // Smooth camera view offset easing so mobile bottom sheet open/close feels buttery
    if (Math.abs(this.currentViewOffsetY - this.targetViewOffsetY) > 0.5) {
      const alpha = this.isSoftwareGl ? 0.55 : 1 - Math.exp(-8.5 * rawDt);
      this.currentViewOffsetY = THREE.MathUtils.lerp(
        this.currentViewOffsetY,
        this.targetViewOffsetY,
        alpha,
      );
      if (Math.abs(this.currentViewOffsetY - this.targetViewOffsetY) <= 0.6) {
        this.currentViewOffsetY = this.targetViewOffsetY;
      }
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.applyCameraViewOffset(w, h);
      this.needsRender = true;
      this.microscopeDirty = true;
    }

    // Smooth exponentially damped camera preset transitions
    if (this.cameraTargetPos && this.cameraTargetLook) {
      const alpha = this.isSoftwareGl ? 0.45 : 1 - Math.exp(-5.5 * rawDt);
      this.camera.position.lerp(this.cameraTargetPos, alpha);
      this.controls.target.lerp(this.cameraTargetLook, alpha);
      this.needsRender = true;
      this.microscopeDirty = true;
      if (
        this.camera.position.distanceTo(this.cameraTargetPos) < 0.03 &&
        this.controls.target.distanceTo(this.cameraTargetLook) < 0.03
      ) {
        this.camera.position.copy(this.cameraTargetPos);
        this.controls.target.copy(this.cameraTargetLook);
        this.cameraTargetPos = null;
        this.cameraTargetLook = null;
      }
    }

    // Advance OrbitControls damping; emits 'change' if camera moved
    this.controls.update();

    // Skip GPU buffer uploads & rendering completely while paused and completely idle
    if (this.paused && !this.instancesDirty && !this.needsRender) {
      this.scheduleNextFrame();
      return;
    }

    if (!this.paused || this.instancesDirty) {
      this.syncInstances(simDt);
      this.instancesDirty = false;
    }

    this.renderSceneAndLens();
    this.needsRender = false;
    this.frameCounter++;

    // Lightweight ~1 Hz FPS tracker (zero per-frame React updates)
    if (elapsedFrameMs > 0 && elapsedFrameMs < 500) {
      this.fpsWindowFrames++;
      this.fpsWindowMs += elapsedFrameMs;
      if (this.fpsWindowMs >= 950) {
        this.currentFps = (this.fpsWindowFrames * 1000) / this.fpsWindowMs;
        this.fpsWindowFrames = 0;
        this.fpsWindowMs = 0;
        this.callbacks.onPerfUpdate?.({
          fps: Math.round(this.currentFps),
          effectiveDpr: this.currentDpr,
          qualityTier: this.qualityTier,
          shadowEnabled: this.renderer.shadowMap.enabled,
          plasmaCount: this.currentPlasmaCount,
        });
      }
    }

    // Adaptive DPR scaling on real hardware GPUs (only when qualityTier === 'auto')
    if (
      this.adaptiveDprEnabled &&
      !this.isSoftwareGl &&
      !this.paused &&
      elapsedFrameMs > 0 &&
      elapsedFrameMs < 200
    ) {
      this.emaFrameMs = this.emaFrameMs * 0.9 + elapsedFrameMs * 0.1;
      if (this.emaFrameMs > 23.5) {
        this.slowFrameStreak++;
        this.fastFrameStreak = 0;
      } else if (this.emaFrameMs < 13.0) {
        this.fastFrameStreak++;
        this.slowFrameStreak = 0;
      } else {
        this.slowFrameStreak = 0;
        this.fastFrameStreak = 0;
      }

      if (nowMs - this.lastDprAdjustMs > 1500) {
        if (this.slowFrameStreak >= 24 && this.currentDpr > this.minAllowedDpr) {
          this.currentDpr = Math.max(
            this.minAllowedDpr,
            Number((this.currentDpr - 0.15).toFixed(2)),
          );
          this.renderer.setPixelRatio(this.currentDpr);
          this.lastDprAdjustMs = nowMs;
          this.slowFrameStreak = 0;
        } else if (this.fastFrameStreak >= 90 && this.currentDpr < this.maxAllowedDpr) {
          this.currentDpr = Math.min(
            this.maxAllowedDpr,
            Number((this.currentDpr + 0.1).toFixed(2)),
          );
          this.renderer.setPixelRatio(this.currentDpr);
          this.lastDprAdjustMs = nowMs;
          this.fastFrameStreak = 0;
        }
      }
    }

    // Emit throttled telemetry to React UI (~5 Hz so HUD stays buttery smooth without thrashing)
    this.uiEmitAccumulator += rawDt;
    if (this.uiEmitAccumulator >= 0.2) {
      this.uiEmitAccumulator = 0;
      if (
        this.microscopeEnabled &&
        this.microscopeCursor.insideViewport &&
        this.hoveredCellId !== null
      ) {
        this.emitHoveredCellIfChanged(this.lastEmittedScaleMicrons ?? 8.6);
      }
      if (this.splitMode !== 'off') {
        this.callbacks.onSplitTelemetryUpdate?.(this.latestMetrics, this.splitMetrics);
      }
      this.callbacks.onTelemetryUpdate(
        this.latestMetrics,
        [...this.engine.history],
        this.getSelectedCellInfo(),
        this.computeViewportMorphology(),
      );
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (!this.initialized || this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  /**
   * Software-WebGL GPU-fence pacing prevents SwiftShader/llvmpipe from starving the main thread.
   */
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  private cancelScheduledFrame(): void {
    if (this.rafId !== 0) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timeoutId !== 0) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = 0;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    if (!this.initialized) return;

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
    this.controls.removeEventListener('start', this.handleUserOrbitStart);
    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.dispose();

    this.environmentNetwork.dispose();
    for (const geo of this.geometriesToDispose) geo.dispose();
    for (const mat of this.materialsToDispose) mat.dispose();
    this.textures.dispose();
    this.envTexture.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
