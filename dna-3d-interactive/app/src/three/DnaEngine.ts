import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
    BasePairSelectionInfo,
    CameraStepAction,
    MeasurePresetType,
    VrGameTelemetry,
    XrHandGestureState,
    XrRuntimeProfile
} from '../types/dna';
import { COMPLEMENT_MAP, CONFORMATIONS } from '../data/dnaData';
import { calculateSequenceStats } from '../science/thermodynamics';
import {
    detectAutoQualityTier,
    detectDeviceFormFactor,
    QualityProfile,
    resolveQualityProfile
} from '../utils/deviceProfile';
import { triggerUniversalXrHaptics, vrSound } from '../utils/vrAudio';
import { generatePbrTextureBundle } from './pbrTextures';
import { createDnaMaterialBank, DnaMaterialBank } from './materials';
import { createDnaGeometryKit, DnaGeometryKit } from './dnaGeometries';
import { resolveRenderPipeline } from './renderTierConfig';
import {
    BlenderCoreAssets,
    createBlenderPatchedKit,
    LabVisualBundle,
    loadBlenderCoreAssets,
    loadLabVisualBundle
} from './blenderAssetLoader';
import { buildPdbScene, buildProceduralDna } from './dnaBuilder';
import { CameraController, createCameraController, getDefaultCameraPose } from './cameraController';
import { createVrRigSystem, VrRigSystem } from './vrRig';
import { XrInputManager } from './xrInput';
import { exportObjectToGlb, exportObjectToStl } from './exporters';
import { getCalibratedScale, MeasurementTool3D } from './measurementTool';
import {
    AnnotationDomUpdater,
    BuiltDnaHandle,
    EngineCallbacks,
    EngineState,
    MeasurementOverlayUpdater,
    PbrTextureBundle,
    TransitionDomUpdater,
    TransitionStatus
} from './types';

const RENDER_MODE_LABELS: Record<string, string> = {
    bio: 'Bio-Illustrative',
    cpk: 'CPK Space-Filling',
    ballstick: 'Ball & Stick',
    electrostatic: 'Coulombic ESP'
};

const HIGH_SCORE_STORAGE_KEY = 'genos_crispr_high_score';
const XR_NEAR = 0.025;
const XR_FAR = 160.0;
const DESKTOP_NEAR = 0.1;
const DESKTOP_FAR = 1000.0;

function readHighScore(): number {
    try {
        return Number(localStorage.getItem(HIGH_SCORE_STORAGE_KEY) || '0') || 0;
    } catch {
        return 0;
    }
}

function saveHighScore(score: number): void {
    try {
        localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
    } catch {
        // Ignore storage errors (private mode)
    }
}

export class DnaEngine {
    private container: HTMLElement;
    private callbacks: EngineCallbacks;
    private state: EngineState;
    private annotationUpdater: AnnotationDomUpdater | null = null;
    private transitionUpdater: TransitionDomUpdater | null = null;
    private measurementUpdater: MeasurementOverlayUpdater | null = null;
    private measurementTool: MeasurementTool3D;

    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private stereoCamera: THREE.StereoCamera;
    private renderer: THREE.WebGLRenderer;
    private composer: EffectComposer | null = null;
    private composerRT: THREE.WebGLRenderTarget | null = null;
    private bloomPass: UnrealBloomPass | null = null;
    private bokehPass: BokehPass | null = null;
    private outputPass: OutputPass | null = null;
    private envTexture: THREE.Texture | null = null;
    private labVisualBundle: LabVisualBundle | null = null;
    private labVisualsLoading = false;
    private activeEnvSource: 'room' | 'lab_hdr' = 'room';

    private autoTierInfo: ReturnType<typeof detectAutoQualityTier>;
    private profile: QualityProfile;
    private currentDpr: number;
    private lowFpsAccumSec = 0;
    private highFpsAccumSec = 0;

    private pbrTextures: PbrTextureBundle;
    private matBanks: [DnaMaterialBank, DnaMaterialBank];
    private activeBankIdx: 0 | 1 = 0;
    private baseGeos: DnaGeometryKit;
    private geos: DnaGeometryKit;
    private blenderAssets: BlenderCoreAssets | null = null;
    private blenderLoading = false;
    private activeGeomSource: 'procedural' | 'blender' = 'procedural';
    private camCtrl: CameraController;
    private dnaContainer: THREE.Group;
    private compareContainer: THREE.Group;
    private compareDna: BuiltDnaHandle | null = null;
    private compareMatBank: DnaMaterialBank | null = null;
    private lastCompareKey = '';
    private builtDna: BuiltDnaHandle | null = null;
    private outgoingDna: BuiltDnaHandle | null = null;
    private crossfadeProgress = 1.0;
    private crossfadeDuration = 1.8;
    private transitionMode: 'clip_scan' | 'soft_fade' = 'clip_scan';
    private scanTitle = '';
    private scanPlaneOut = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    private scanPlaneIn = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    private scanNormalWorld = new THREE.Vector3();
    private scanPointWorld = new THREE.Vector3();
    private scanRing: THREE.Mesh;
    private userClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    private clipGuideGroup: THREE.Group;
    private clipGuideDisc: THREE.Mesh;
    private clipGuideBorder: THREE.LineLoop;
    private lastTransitionActive = false;

    private bgOrbsGroup: THREE.Group;
    private bgOrbMats: Array<{ mat: THREE.MeshBasicMaterial; labColor: THREE.Color; studyColor: THREE.Color; labOp: number; studyOp: number }> = [];
    private bgParticles: THREE.Points;
    private bgParticleMat: THREE.PointsMaterial;
    private particleDotTex: THREE.CanvasTexture;
    private studySkyDome: THREE.Mesh;
    private studySkyTex: THREE.CanvasTexture;
    private ambientLight: THREE.AmbientLight;
    private hemiLight: THREE.HemisphereLight;
    private keyLight: THREE.DirectionalLight;
    private fillLight: THREE.DirectionalLight;
    private rimLight: THREE.DirectionalLight;
    private rim2Light: THREE.DirectionalLight;
    private themeBlend = 0;
    private appliedThemeBlend = -1;
    private fogLabColor = new THREE.Color(0x06152d);
    private fogStudyColor = new THREE.Color(0xdff3f9);
    private pLabColor = new THREE.Color(0x5090d0);
    private pStudyColor = new THREE.Color(0x0ea5e9);
    private scanLabColor = new THREE.Color(0x38bdf8);
    private scanStudyColor = new THREE.Color(0x0284c7);
    private cAmbLab = new THREE.Color(0x0d2244);
    private cAmbStudy = new THREE.Color(0xeef7fc);
    private cHemiSkyLab = new THREE.Color(0x7dd3fc);
    private cHemiSkyStudy = new THREE.Color(0xffffff);
    private cHemiGroundLab = new THREE.Color(0x051024);
    private cHemiGroundStudy = new THREE.Color(0xcff6e9);
    private cKeyLab = new THREE.Color(0xfffaf2);
    private cKeyStudy = new THREE.Color(0xfffdf8);
    private cFillLab = new THREE.Color(0x38bdf8);
    private cFillStudy = new THREE.Color(0x7dd3fc);
    private cRimLab = new THREE.Color(0xbae6fd);
    private cRimStudy = new THREE.Color(0xffffff);
    private cRim2Lab = new THREE.Color(0x818cf8);
    private cRim2Study = new THREE.Color(0x5eead4);
    private vrRig: VrRigSystem;
    private xrInput: XrInputManager;
    private xrSession: XRSession | null = null;
    private xrRequestToken = 0;
    private webXrSupported = false;
    private webXrMode: 'immersive-vr' | 'immersive-ar' = 'immersive-vr';

    private raycaster = new THREE.Raycaster();
    private ndcCenter = new THREE.Vector2(0, 0);
    private tempVec = new THREE.Vector3();
    private tempVec2 = new THREE.Vector3();
    private tempVec3 = new THREE.Vector3();
    private tempCamWorld = new THREE.Vector3();

    private focusedAnchor: { pairIndex: number; localOffset: THREE.Vector3; targetObj: THREE.Object3D; key: string; prevRadialAngle: number | null } | null = null;
    private focusCycleMap = new Map<string, number>();
    private skipNextEffectFocusKey: string | null = null;
    private skipNextEffectFocusUntil = 0;
    private bloomPulseBoost = 0;
    // Remove unnecessary `bloomPulseBoost` flash? Keep it subtle for selection feedback, zero for mode switches!
    private pulseCancelTimers = new Set<number>();
    private activeTweens: Array<{ id?: string; update: (now: number) => boolean }> = [];

    private pairMeltProbs: number[] = [];
    private lastBuildKey = '';
    private lastFilterKey = '';
    private gameState: VrGameTelemetry = {
        active: false,
        score: 0,
        highScore: readHighScore(),
        combo: 1,
        repairedCount: 0,
        missedCount: 0,
        timeRemainingSec: 60,
        targetPairIndex: 4,
        targetBaseType: 'A',
        complementBaseType: 'T',
        mismatchBaseType: 'C',
        lesionLabel: 'Mismatch Watson-Crick',
        lastEventLabel: null
    };

    // Interaction state
    private activePointers = new Map<number, { x: number; y: number; downX: number; downY: number; downTime: number }>();
    private activeDragMode: 'rotate' | 'pan' | null = null;
    private prevPinchDist = 0;
    private prevMidX = 0;
    private prevMidY = 0;
    private pressedKeys = new Set<string>();
    private lastGyroAlpha: number | null = null;
    private lastGyroBeta: number | null = null;
    private prevGamepadTrigger = false;
    private disposed = false;

    // Loop & telemetry
    private prevNow = performance.now();
    private smoothedIntervalMs = 16.6;
    private smoothedGpuMs = 3.0;
    private smoothedFocusDist = 44.0;
    private bottomSheetFraction = 0;
    private sideOffsetActive = false;
    private sideOffsetDir: -1 | 0 | 1 = 0;
    private annotationInsets: { left: number; right: number } | null = null;
    private currentViewOffsetX = 0;
    private currentViewOffsetY = 0;
    private lastPerfEmit = 0;
    private lastVrPerfEmit = 0;
    private lastVrPtrEmit = 0;
    private lastGameSyncEmit = 0;
    private snapCooldown = { val: 0 };
    private dwellHoveredKey: string | null = null;
    private dwellMs = 0;
    private dwellTriggered = false;
    private resizeObserver: ResizeObserver | null = null;

    constructor(container: HTMLElement, initialState: EngineState, callbacks: EngineCallbacks) {
        this.container = container;
        this.state = { ...initialState };
        this.callbacks = callbacks;

        this.autoTierInfo = detectAutoQualityTier();
        this.profile = resolveQualityProfile(initialState.qualitySetting, this.autoTierInfo.tier);
        this.currentDpr = Math.min(window.devicePixelRatio || 1, this.profile.maxDpr);

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x06152d, 0.0052);

        const w = Math.max(container.clientWidth || window.innerWidth, 1);
        const h = Math.max(container.clientHeight || window.innerHeight, 1);
        this.camera = new THREE.PerspectiveCamera(42, w / h, DESKTOP_NEAR, DESKTOP_FAR);
        this.stereoCamera = new THREE.StereoCamera();
        this.stereoCamera.eyeSep = 0.064;

        this.renderer = new THREE.WebGLRenderer({
            antialias: this.profile.antialias,
            alpha: false,
            depth: true,
            stencil: false,
            powerPreference: this.profile.tier === 'low' ? 'low-power' : 'high-performance'
        });
        this.renderer.setPixelRatio(this.currentDpr);
        this.renderer.setSize(w, h);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.96;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.sortObjects = true;
        this.renderer.xr.enabled = true;

        for (const space of ['local-floor', 'bounded-floor', 'local', 'viewer'] as const) {
            try {
                this.renderer.xr.setReferenceSpaceType(space);
                break;
            } catch {
                // try next
            }
        }

        const dom = this.renderer.domElement;
        dom.style.touchAction = 'none';
        dom.style.display = 'block';
        dom.style.width = '100%';
        dom.style.height = '100%';
        container.appendChild(dom);

        // Textures, Materials, Geometries (scaled to detected device tier!)
        const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), this.profile.tier === 'high' ? 8 : 4);
        this.pbrTextures = generatePbrTextureBundle(this.profile.pbrTextureSize, maxAniso);
        this.scene.background = this.pbrTextures.bgTexture;

        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = this.envTexture;
        (this.scene as any).environmentIntensity = initialState.envReflectionIntensity;
        pmrem.dispose();

        const bankCfg = {
            envIntensity: initialState.envReflectionIntensity,
            usePhysical: this.profile.tier === 'high'
        };
        this.matBanks = [
            createDnaMaterialBank(this.pbrTextures, bankCfg),
            createDnaMaterialBank(this.pbrTextures, bankCfg)
        ];
        this.baseGeos = createDnaGeometryKit(this.profile);
        this.geos = this.baseGeos;
        dom.dataset.geomSource = 'procedural';
        dom.dataset.envSource = 'room';
        dom.dataset.pipeline = 'three_procedural';

        // Lighting Rig (stored as fields for smooth Lab <-> Study daylight transition)
        this.ambientLight = new THREE.AmbientLight(0x0d2244, 0.52);
        this.scene.add(this.ambientLight);
        this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x051024, 0.66);
        this.scene.add(this.hemiLight);
        this.keyLight = new THREE.DirectionalLight(0xfffaf2, 1.65);
        this.keyLight.position.set(-28, 44, 40);
        this.scene.add(this.keyLight);
        this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.80);
        this.fillLight.position.set(36, -16, 32);
        this.scene.add(this.fillLight);
        this.rimLight = new THREE.DirectionalLight(0xbae6fd, 1.32);
        this.rimLight.position.set(14, 34, -44);
        this.scene.add(this.rimLight);
        this.rim2Light = new THREE.DirectionalLight(0x818cf8, 0.84);
        this.rim2Light.position.set(-28, -32, -28);
        this.scene.add(this.rim2Light);

        // Uplifting bright sky-mint gradient dome shown smoothly in Mode Belajar (never affects VR dome)
        this.studySkyTex = this.createStudySkyTexture();
        const skyGeo = new THREE.SphereGeometry(420, 28, 18);
        const skyMat = new THREE.MeshBasicMaterial({
            map: this.studySkyTex,
            side: THREE.BackSide,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            fog: false
        });
        this.studySkyDome = new THREE.Mesh(skyGeo, skyMat);
        this.studySkyDome.renderOrder = -20;
        this.studySkyDome.visible = false;
        this.scene.add(this.studySkyDome);

        // Background depth orbs & cytoplasm particles (tier-scaled!)
        this.bgOrbsGroup = new THREE.Group();
        this.bgOrbsGroup.renderOrder = -10;
        for (let i = 0; i < this.profile.bokehOrbCount; i++) {
            const g = new THREE.SphereGeometry(5 + Math.random() * 16, 12, 12);
            const labColor = new THREE.Color().setHSL(0.58 + Math.random() * 0.08, 0.6, 0.14 + Math.random() * 0.12);
            const studyColor = new THREE.Color().setHSL(0.49 + Math.random() * 0.10, 0.72, 0.78 + Math.random() * 0.14);
            const labOp = 0.04 + Math.random() * 0.07;
            const studyOp = 0.14 + Math.random() * 0.14;
            const m = new THREE.MeshBasicMaterial({
                color: labColor.clone(),
                transparent: true,
                opacity: labOp,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const mesh = new THREE.Mesh(g, m);
            mesh.position.set((Math.random() - 0.5) * 130, (Math.random() - 0.5) * 110, -35 - Math.random() * 55);
            this.bgOrbsGroup.add(mesh);
            this.bgOrbMats.push({ mat: m, labColor, studyColor, labOp, studyOp });
        }
        this.scene.add(this.bgOrbsGroup);

        const pCount = this.profile.particleCount;
        const pPos = new Float32Array(pCount * 3);
        for (let i = 0; i < pCount * 3; i += 3) {
            pPos[i] = (Math.random() - 0.5) * 120;
            pPos[i + 1] = (Math.random() - 0.5) * 100;
            pPos[i + 2] = (Math.random() - 0.5) * 90;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        // Soft circular bokeh dot texture (prevents square pixel sprites on mobile & desktop!)
        const dotCvs = document.createElement('canvas');
        dotCvs.width = 64;
        dotCvs.height = 64;
        const dCtx = dotCvs.getContext('2d')!;
        const dGrad = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        dGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
        dGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.55)');
        dGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
        dCtx.fillStyle = dGrad;
        dCtx.fillRect(0, 0, 64, 64);
        this.particleDotTex = new THREE.CanvasTexture(dotCvs);

        this.bgParticleMat = new THREE.PointsMaterial({
            color: 0x5090d0,
            map: this.particleDotTex,
            size: 0.72,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.bgParticles = new THREE.Points(pGeo, this.bgParticleMat);
        this.bgParticles.renderOrder = -9;
        this.scene.add(this.bgParticles);

        this.dnaContainer = new THREE.Group();
        this.dnaContainer.rotation.set(0.15, 0, 0.30);
        this.scene.add(this.dnaContainer);

        this.measurementTool = new MeasurementTool3D();
        this.dnaContainer.add(this.measurementTool.group);

        this.compareContainer = new THREE.Group();
        this.compareContainer.rotation.set(0.15, 0, 0.30);
        this.compareContainer.visible = false;
        this.scene.add(this.compareContainer);

        // Hair-thin calibration ring shown only during axial representation scan sweep
        const scanRingGeo = new THREE.TorusGeometry(6.8, 0.055, 8, 64);
        scanRingGeo.rotateX(Math.PI / 2);
        const scanRingMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.55,
            depthWrite: false
        });
        this.scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
        this.scanRing.visible = false;
        this.dnaContainer.add(this.scanRing);

        // Translucent cross-section guide slab (shown when user enables Penampang 3D in Mode Lab)
        this.clipGuideGroup = new THREE.Group();
        this.clipGuideGroup.visible = false;
        const cgSize = 14.5;
        const cgGeo = new THREE.PlaneGeometry(cgSize, cgSize);
        const cgMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.08,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        this.clipGuideDisc = new THREE.Mesh(cgGeo, cgMat);
        const hs = cgSize * 0.5;
        const bGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-hs, -hs, 0),
            new THREE.Vector3(hs, -hs, 0),
            new THREE.Vector3(hs, hs, 0),
            new THREE.Vector3(-hs, hs, 0)
        ]);
        const bMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 });
        this.clipGuideBorder = new THREE.LineLoop(bGeo, bMat);
        this.clipGuideGroup.add(this.clipGuideDisc, this.clipGuideBorder);
        this.clipGuideGroup.renderOrder = 40;
        this.dnaContainer.add(this.clipGuideGroup);

        this.camCtrl = createCameraController(this.camera, this.autoTierInfo.softwareGl, () => {
            this.focusedAnchor = null;
        });

        this.vrRig = createVrRigSystem(this.scene, maxAniso);
        this.xrInput = new XrInputManager(this.renderer, this.scene, this.vrRig.rigGroup, {
            onSelectFromRay: (slot, raycaster, directHit, src) => {
                this.handleXrRaySelect(slot, raycaster, directHit, src);
            },
            onToggleVrGame: () => this.callbacks.onToggleVrGame(),
            getRaycastTargets: () => this.builtDna ? this.builtDna.raycastTargets : [],
            getDnaGroup: () => this.dnaContainer,
            getSession: () => this.xrSession
        });

        this.setupPostProcessing(w, h);
        this.themeBlend = initialState.sceneTheme === 'study' && !initialState.isVrModeActive ? 1 : 0;
        this.applyThemeBlend(this.themeBlend, true);
        this.matBanks[0].setColorblindPalette(initialState.colorblindMode);
        this.matBanks[1].setColorblindPalette(initialState.colorblindMode);
        this.recomputeMeltProbs();
        this.rebuildDnaIfNeeded();
        if (this.builtDna) {
            this.measurementTool.setScale(getCalibratedScale(initialState.conformation, this.builtDna.pdbAngstromPerUnit));
        }
        this.probeWebXr();
        this.bindEvents();

        this.callbacks.onQualityTierChanged(this.profile.tier);
        this.syncGeometryKit();
        this.renderer.setAnimationLoop(this.renderFrame);
    }

    public setAnnotationUpdater(fn: AnnotationDomUpdater | null): void {
        this.annotationUpdater = fn;
    }

    public setTransitionUpdater(fn: TransitionDomUpdater | null): void {
        this.transitionUpdater = fn;
    }

    public setMeasurementUpdater(fn: MeasurementOverlayUpdater | null): void {
        this.measurementUpdater = fn;
    }

    public clearMeasurements(): void {
        this.measurementTool.clear();
        this.callbacks.onMeasurementUpdate?.(this.measurementTool.getResult());
    }

    public applyMeasurePreset(preset: MeasurePresetType): void {
        if (!this.builtDna || this.state.customPdb) return;
        const bounds = this.builtDna.getVerticalBounds();
        const yMin = bounds.minY + 1.4;
        const yMax = bounds.maxY - 1.4;
        const numPairs = this.builtDna.pairBaseData.length || 16;
        const res = this.measurementTool.applyPreset(preset, this.state.conformation, yMin, yMax, numPairs);
        this.callbacks.onMeasurementUpdate?.(res);
    }

    private handleMeasurementClick(hit: THREE.Intersection): void {
        if (!this.builtDna) return;
        const meta = this.builtDna.getMetaFromIntersection(hit);
        const worldPt = meta?.worldAnchor ? meta.worldAnchor.clone() : hit.point.clone();
        this.dnaContainer.updateMatrixWorld(true);
        const localPt = this.dnaContainer.worldToLocal(worldPt);
        const label = meta?.label || 'Titik 3D';
        const scale = getCalibratedScale(this.state.conformation, this.builtDna.pdbAngstromPerUnit);
        this.measurementTool.setScale(scale);
        this.measurementTool.setUnit(this.state.measureUnit);
        const res = this.measurementTool.addLocalPoint(localPt, label);
        this.callbacks.onMeasurementUpdate?.(res);
    }

    /**
     * Smoothly shifts the camera's visible center upward when a mobile bottom sheet
     * is open (e.g., 0.36 for a 36dvh sheet), keeping the 3D DNA fully unobstructed!
     */
    public setBottomSheetFraction(fraction: number): void {
        this.bottomSheetFraction = THREE.MathUtils.clamp(fraction, 0, 0.55);
    }

    public setSideOffsetActive(active: boolean): void {
        this.sideOffsetActive = active;
    }

    public setSideOffsetDir(dir: -1 | 0 | 1): void {
        this.sideOffsetDir = dir;
    }

    public setAnnotationInsets(insets: { left: number; right: number } | null): void {
        this.annotationInsets = insets;
    }

    public hasFocusedAnchor(): boolean {
        return this.focusedAnchor !== null;
    }

    public async exportModel3D(format: 'glb' | 'stl', filename: string): Promise<boolean> {
        if (!this.builtDna) return false;
        try {
            if (format === 'glb') {
                await exportObjectToGlb(this.builtDna.root, filename);
            } else {
                exportObjectToStl(this.builtDna.root, filename);
            }
            return true;
        } catch {
            return false;
        }
    }

    public focusCodon(codonIdx: number): void {
        if (!this.builtDna) return;
        const centerPair = Math.min(this.builtDna.pairBaseData.length - 1, Math.max(0, codonIdx * 3 + 1));
        const pd = this.builtDna.pairBaseData[centerPair];
        if (!pd) return;
        this.dnaContainer.updateMatrixWorld(true);
        const worldPt = pd.s1Pos.clone().add(pd.s2Pos).multiplyScalar(0.5).applyMatrix4(this.dnaContainer.matrixWorld);
        const localPt = worldPt.clone();
        this.dnaContainer.worldToLocal(localPt);
        const lim = this.camCtrl.panLimit;
        this.camCtrl.panTarget.set(
            THREE.MathUtils.clamp(worldPt.x, -lim, lim),
            THREE.MathUtils.clamp(worldPt.y, -lim, lim),
            THREE.MathUtils.clamp(worldPt.z, -lim, lim)
        );
        this.camCtrl.sphericalTarget.radius = this.camera.aspect < 0.75 ? 24 : 18.5;
        this.focusedAnchor = {
            pairIndex: centerPair,
            localOffset: localPt,
            targetObj: this.dnaContainer,
            key: `codon_${codonIdx}`,
            prevRadialAngle: null
        };
    }

    public focusPairRange(startIdx: number, endIdx: number): void {
        if (!this.builtDna || this.builtDna.pairBaseData.length === 0) return;
        const maxIdx = this.builtDna.pairBaseData.length - 1;
        const s = Math.max(0, Math.min(maxIdx, startIdx));
        const e = Math.max(s, Math.min(maxIdx, endIdx));
        const centerPair = Math.round((s + e) * 0.5);
        const pd = this.builtDna.pairBaseData[centerPair];
        if (!pd) return;
        this.dnaContainer.updateMatrixWorld(true);
        const worldPt = pd.s1Pos.clone().add(pd.s2Pos).multiplyScalar(0.5).applyMatrix4(this.dnaContainer.matrixWorld);
        const localPt = worldPt.clone();
        this.dnaContainer.worldToLocal(localPt);
        const lim = this.camCtrl.panLimit;
        this.camCtrl.panTarget.set(
            THREE.MathUtils.clamp(worldPt.x, -lim, lim),
            THREE.MathUtils.clamp(worldPt.y, -lim, lim),
            THREE.MathUtils.clamp(worldPt.z, -lim, lim)
        );
        const span = e - s + 1;
        this.camCtrl.sphericalTarget.radius = this.camera.aspect < 0.75 ? 26 : Math.max(19, 15.5 + span * 1.15);
        this.focusedAnchor = {
            pairIndex: centerPair,
            localOffset: localPt,
            targetObj: this.dnaContainer,
            key: `range_${s}_${e}`,
            prevRadialAngle: null
        };
    }

    private setupPostProcessing(w: number, h: number): void {
        this.disposePostProcessing();
        if (!this.profile.allowBloom && !this.profile.allowDof) {
            return;
        }
        this.composerRT = new THREE.WebGLRenderTarget(w, h, {
            type: THREE.HalfFloatType,
            format: THREE.RGBAFormat,
            samples: this.profile.msaaSamples
        });
        this.composer = new EffectComposer(this.renderer, this.composerRT);
        this.composer.addPass(new RenderPass(this.scene, this.camera));

        if (this.profile.allowBloom) {
            const bw = Math.max(1, Math.floor(w * this.profile.bloomResolutionScale));
            const bh = Math.max(1, Math.floor(h * this.profile.bloomResolutionScale));
            this.bloomPass = new UnrealBloomPass(
                new THREE.Vector2(bw, bh),
                this.state.bloomStrength,
                0.36,
                this.state.bloomThreshold
            );
            this.bloomPass.enabled = this.state.bloomEnabled;
            this.composer.addPass(this.bloomPass);
        }

        if (this.profile.allowDof) {
            this.bokehPass = new BokehPass(this.scene, this.camera, {
                focus: 44.0,
                aperture: this.state.dofAperture,
                maxblur: 0.0022
            });
            this.bokehPass.enabled = this.state.dofEnabled;
            this.composer.addPass(this.bokehPass);
        }

        this.outputPass = new OutputPass();
        this.composer.addPass(this.outputPass);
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

    private probeWebXr(): void {
        const xrNav = (navigator as any).xr;
        if (!xrNav || typeof xrNav.isSessionSupported !== 'function') {
            this.callbacks.onWebXrSupportDetected('fallback_360');
            return;
        }
        xrNav
            .isSessionSupported('immersive-vr')
            .then(async (vr: boolean) => {
                if (this.disposed) return;
                if (vr) {
                    this.webXrSupported = true;
                    this.webXrMode = 'immersive-vr';
                    this.callbacks.onWebXrSupportDetected('supported');
                    return;
                }
                const ar = await xrNav.isSessionSupported('immersive-ar').catch(() => false);
                if (this.disposed) return;
                this.webXrSupported = Boolean(ar);
                this.webXrMode = ar ? 'immersive-ar' : 'immersive-vr';
                this.callbacks.onWebXrSupportDetected(ar ? 'supported' : 'fallback_360');
            })
            .catch(() => {
                if (!this.disposed) this.callbacks.onWebXrSupportDetected('fallback_360');
            });
    }

    private recomputeMeltProbs(): void {
        const { stats } = calculateSequenceStats(
            this.state.sequence,
            this.state.saltNaMm,
            this.state.mgMm,
            this.state.temperatureC
        );
        this.pairMeltProbs = stats.pairMeltProbabilities;
    }

    private finalizeOutgoing(): void {
        if (this.outgoingDna) {
            this.outgoingDna.setClipPlane(null);
            this.dnaContainer.remove(this.outgoingDna.root);
            this.outgoingDna.dispose();
            this.outgoingDna = null;
        }
        this.crossfadeProgress = 1.0;
        this.scanRing.visible = false;
        this.renderer.localClippingEnabled = false;
        if (this.builtDna) {
            this.builtDna.setClipPlane(null);
            this.builtDna.root.scale.setScalar(1);
            this.builtDna.setCrossfadeAlpha(1.0, this.state.filterComponent);
        }
        this.syncUserClipPlane();
    }

    private isUserClipActive(): boolean {
        return Boolean(
            this.state.clipPlane?.enabled &&
            this.state.sceneTheme === 'lab' &&
            this.state.comparePreset === 'off' &&
            !this.outgoingDna &&
            !this.renderer.xr.isPresenting &&
            this.builtDna
        );
    }

    private syncUserClipPlane(): void {
        if (!this.isUserClipActive() || !this.builtDna || !this.state.clipPlane) {
            this.clipGuideGroup.visible = false;
            if (!this.outgoingDna) {
                this.renderer.localClippingEnabled = false;
                this.builtDna?.setClipPlane(null);
            }
            return;
        }

        const { axis, position, flipped } = this.state.clipPlane;
        const frac = THREE.MathUtils.clamp(position / 100, 0, 1);
        const bounds = this.builtDna.getVerticalBounds();
        const isPdb = Boolean(this.state.customPdb);
        const rSpan = isPdb ? 18.0 : 8.5;

        this.dnaContainer.updateMatrixWorld(true);
        const sign = flipped ? 1 : -1;

        if (axis === 'y') {
            const ly = THREE.MathUtils.lerp(bounds.minY, bounds.maxY, frac);
            this.scanNormalWorld.set(0, sign, 0);
            this.scanPointWorld.set(0, ly, 0);
            this.clipGuideGroup.position.set(0, ly, 0);
            this.clipGuideGroup.rotation.set(-Math.PI / 2, 0, 0);
        } else if (axis === 'x') {
            const lx = THREE.MathUtils.lerp(-rSpan, rSpan, frac);
            this.scanNormalWorld.set(sign, 0, 0);
            this.scanPointWorld.set(lx, (bounds.minY + bounds.maxY) * 0.5, 0);
            this.clipGuideGroup.position.set(lx, (bounds.minY + bounds.maxY) * 0.5, 0);
            this.clipGuideGroup.rotation.set(0, Math.PI / 2, 0);
        } else {
            const lz = THREE.MathUtils.lerp(-rSpan, rSpan, frac);
            this.scanNormalWorld.set(0, 0, sign);
            this.scanPointWorld.set(0, (bounds.minY + bounds.maxY) * 0.5, lz);
            this.clipGuideGroup.position.set(0, (bounds.minY + bounds.maxY) * 0.5, lz);
            this.clipGuideGroup.rotation.set(0, 0, 0);
        }

        const guideScale = isPdb ? 2.1 : 1.0;
        this.clipGuideGroup.scale.setScalar(guideScale);
        this.clipGuideGroup.visible = true;

        this.scanNormalWorld.applyQuaternion(this.dnaContainer.quaternion).normalize();
        this.scanPointWorld.applyMatrix4(this.dnaContainer.matrixWorld);
        this.userClipPlane.setFromNormalAndCoplanarPoint(this.scanNormalWorld, this.scanPointWorld);
        this.renderer.localClippingEnabled = true;
        this.builtDna.setClipPlane(this.userClipPlane);
    }

    private lastRenderKey = '';
    private rebuildDnaIfNeeded(forceImmediate = false): void {
        // NOTE: conformation (B/A/Z) is intentionally EXCLUDED from the build key
        // so B <-> A <-> Z propagates live as a per-pair junction wave without rebuilding!
        const pdbId = this.state.customPdb ? `${this.state.customPdb.id}:${this.state.customPdb.atoms.length}` : 'none';
        const renderKey = `${this.state.renderMode}|${this.state.sequence}|${pdbId}|${this.profile.tier}`;
        const key = `${renderKey}|${this.state.condition}`;
        if (!forceImmediate && key === this.lastBuildKey) return;

        const isFirstBuild = !this.builtDna;
        const isOnlyConditionChange = !isFirstBuild && renderKey === this.lastRenderKey;
        this.lastBuildKey = key;
        this.lastRenderKey = renderKey;

        const prevPose = this.builtDna && !this.state.customPdb ? this.builtDna.getCurrentPose() : null;
        if (this.outgoingDna) {
            this.finalizeOutgoing();
        }

        if (isFirstBuild || forceImmediate) {
            if (this.builtDna) {
                this.dnaContainer.remove(this.builtDna.root);
                this.builtDna.dispose();
                this.builtDna = null;
            }
            const bank = this.matBanks[this.activeBankIdx];
            this.builtDna = this.state.customPdb
                ? buildPdbScene(this.state.customPdb, this.state, bank, this.geos)
                : buildProceduralDna(this.state, bank, this.geos, this.profile);
            if (prevPose) {
                this.builtDna.applyInitialPose(prevPose);
            }
            this.builtDna.applyFilter(this.state.filterComponent);
            this.builtDna.setCrossfadeAlpha(1.0, this.state.filterComponent);
            this.dnaContainer.add(this.builtDna.root);
            this.crossfadeProgress = 1.0;
        } else if (isOnlyConditionChange) {
            // Condition-only switch: swap seamlessly inheriting exact pose so cause-then-effect
            // (CPD crosslink -> 30° bend, Intercalation cavity -> slide-in, 5-mC sequence) plays cleanly!
            const nextBankIdx = (this.activeBankIdx === 0 ? 1 : 0) as 0 | 1;
            const incomingBank = this.matBanks[nextBankIdx];
            incomingBank.setEnvIntensity(this.state.envReflectionIntensity);
            const incoming = buildProceduralDna(this.state, incomingBank, this.geos, this.profile);
            if (prevPose) {
                if (this.state.condition === 'thymine_dimer') {
                    prevPose.kinkAlpha = 0;
                    prevPose.nerRepairProgress = 0;
                } else if (this.state.condition === 'normal' && prevPose.kinkAlpha > 0.25) {
                    // Launch authentic 3-stage NER repair: excise damaged T-T -> unbend 30°->0° -> patch normal T-T!
                    prevPose.nerRepairProgress = 0.01;
                }
                if (this.state.condition === 'intercalation') prevPose.intercalateAlpha = 0;
                if (this.state.condition === 'methylation') prevPose.methylAlpha = 0;
                incoming.applyInitialPose(prevPose);
            }
            incoming.applyFilter(this.state.filterComponent);
            incoming.setCrossfadeAlpha(1.0, this.state.filterComponent);

            if (this.builtDna) {
                this.dnaContainer.remove(this.builtDna.root);
                this.builtDna.dispose();
            }
            this.activeBankIdx = nextBankIdx;
            this.builtDna = incoming;
            this.dnaContainer.add(incoming.root);
            this.crossfadeProgress = 1.0;
        } else {
            // Render-mode / sequence / PDB switch: calm axial tomography scan sweep (no bounce, no flash!)
            this.outgoingDna = this.builtDna;
            this.activeBankIdx = (this.activeBankIdx === 0 ? 1 : 0) as 0 | 1;
            const incomingBank = this.matBanks[this.activeBankIdx];
            incomingBank.setEnvIntensity(this.state.envReflectionIntensity);

            const incoming = this.state.customPdb
                ? buildPdbScene(this.state.customPdb, this.state, incomingBank, this.geos)
                : buildProceduralDna(this.state, incomingBank, this.geos, this.profile);

            if (prevPose) {
                incoming.applyInitialPose(prevPose);
            }
            incoming.applyFilter(this.state.filterComponent);
            incoming.setCrossfadeAlpha(1.0, this.state.filterComponent);
            incoming.root.scale.setScalar(1.0);

            this.dnaContainer.add(incoming.root);
            this.builtDna = incoming;
            this.transitionMode = 'clip_scan';
            this.scanTitle = `Transformasi → ${this.state.customPdb ? `PDB ${this.state.customPdb.id}` : (RENDER_MODE_LABELS[this.state.renderMode] || this.state.renderMode)}`;
            this.crossfadeProgress = 0.0;
            this.crossfadeDuration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0.12 : 1.85;
            this.renderer.localClippingEnabled = true;
            this.scanRing.visible = true;
            this.outgoingDna?.setClipPlane(this.scanPlaneOut);
            this.builtDna.setClipPlane(this.scanPlaneIn);
        }

        this.lastFilterKey = this.state.filterComponent;
        this.applyThemeBlend(this.themeBlend, true);
        this.rebuildCompareDnaIfNeeded();
        if (this.state.customPdb) {
            this.camCtrl.resetToDefault(this.camera.aspect, false);
        }
    }

    private disposeCompareDna(): void {
        if (this.compareDna) {
            this.compareContainer.remove(this.compareDna.root);
            this.compareDna.dispose();
            this.compareDna = null;
        }
        if (this.compareMatBank) {
            this.compareMatBank.dispose();
            this.compareMatBank = null;
        }
        this.lastCompareKey = '';
        this.dnaContainer.scale.setScalar(1);
        this.compareContainer.scale.setScalar(1);
    }

    private rebuildCompareDnaIfNeeded(): void {
        const preset = this.state.comparePreset;
        if (preset === 'off' || this.state.customPdb) {
            if (this.compareDna || this.compareMatBank) this.disposeCompareDna();
            return;
        }
        const key = `${preset}|${this.state.renderMode}|${this.state.sequence}|${this.profile.tier}`;
        if (key === this.lastCompareKey && this.compareDna) return;

        this.disposeCompareDna();
        this.lastCompareKey = key;

        this.compareMatBank = createDnaMaterialBank(this.pbrTextures, {
            envIntensity: this.state.envReflectionIntensity,
            usePhysical: this.profile.tier === 'high'
        });
        this.compareMatBank.setStudyThemeBlend(this.themeBlend);
        this.compareMatBank.setColorblindPalette(this.state.colorblindMode);
        this.compareMatBank.setBlenderShading(
            this.activeGeomSource === 'blender',
            this.labVisualBundle?.maps ?? null
        );

        const cmpState: EngineState = {
            ...this.state,
            conformation: preset === 'B_vs_Z' ? 'Z' : preset === 'B_vs_A' ? 'A' : 'B',
            condition: preset === 'normal_vs_uv' ? 'thymine_dimer' : 'normal',
            assemblyMode: 'assembled',
            builderFilledCount: null,
            highlightedCodonIndex: null,
            filterComponent: 'all'
        };
        this.compareDna = buildProceduralDna(cmpState, this.compareMatBank, this.geos, this.profile);
        this.compareDna.setCrossfadeAlpha(1.0, 'all');
        // Jump straight to full CPD bend on the UV comparison side so the 30° kink shows immediately!
        if (preset === 'normal_vs_uv') {
            const p = this.compareDna.getCurrentPose();
            p.kinkAlpha = 1.0;
            this.compareDna.applyInitialPose(p);
        }
        this.compareContainer.add(this.compareDna.root);
        // Always clear any zoomed-in focus & snap camera cleanly to full-body framing for comparison!
        this.focusedAnchor = null;
        this.camCtrl.resetToDefault(this.camera.aspect, true);
    }

    private createStudySkyTexture(): THREE.CanvasTexture {
        const cvs = document.createElement('canvas');
        cvs.width = 512;
        cvs.height = 512;
        const ctx = cvs.getContext('2d')!;
        // Serene, bright, uplifting sky-aqua-mint daylight bio-studio backdrop
        const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
        vGrad.addColorStop(0.0, '#9bd4ff');   // crisp serene sky blue zenith
        vGrad.addColorStop(0.42, '#cceeff');  // bright airy glacial sky
        vGrad.addColorStop(0.72, '#e4f8f5');  // fresh soothing mint horizon
        vGrad.addColorStop(1.0, '#c7f0e6');   // calming soft sage-mint ground bounce
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, 512, 512);

        // Soft sunlit daylight glow from upper right/center to lift mood without glare
        const sunGrad = ctx.createRadialGradient(290, 175, 10, 290, 175, 220);
        sunGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
        sunGrad.addColorStop(0.5, 'rgba(235, 250, 255, 0.28)');
        sunGrad.addColorStop(1.0, 'rgba(235, 250, 255, 0.0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, 512, 512);

        const tex = new THREE.CanvasTexture(cvs);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    private applyThemeBlend(blend: number, force = false): void {
        const t = THREE.MathUtils.clamp(blend, 0, 1);
        if (!force && Math.abs(t - this.appliedThemeBlend) < 0.004) return;
        this.appliedThemeBlend = t;

        const e = t * t * (3 - 2 * t);
        const skyMat = this.studySkyDome.material as THREE.MeshBasicMaterial;
        this.studySkyDome.visible = e > 0.004;
        skyMat.opacity = e;

        if (this.scene.fog instanceof THREE.FogExp2) {
            this.scene.fog.color.lerpColors(this.fogLabColor, this.fogStudyColor, e);
            const targetDensity = this.state.isVrModeActive ? 0.0022 : THREE.MathUtils.lerp(0.0052, 0.0028, e);
            this.scene.fog.density = targetDensity;
        }

        this.ambientLight.color.lerpColors(this.cAmbLab, this.cAmbStudy, e);
        this.ambientLight.intensity = THREE.MathUtils.lerp(0.52, 0.76, e);
        this.hemiLight.color.lerpColors(this.cHemiSkyLab, this.cHemiSkyStudy, e);
        this.hemiLight.groundColor.lerpColors(this.cHemiGroundLab, this.cHemiGroundStudy, e);
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.66, 1.05, e);
        this.keyLight.color.lerpColors(this.cKeyLab, this.cKeyStudy, e);
        this.keyLight.intensity = THREE.MathUtils.lerp(1.65, 1.52, e);
        this.fillLight.color.lerpColors(this.cFillLab, this.cFillStudy, e);
        this.fillLight.intensity = THREE.MathUtils.lerp(0.80, 0.68, e);
        this.rimLight.color.lerpColors(this.cRimLab, this.cRimStudy, e);
        this.rimLight.intensity = THREE.MathUtils.lerp(1.32, 0.92, e);
        this.rim2Light.color.lerpColors(this.cRim2Lab, this.cRim2Study, e);
        this.rim2Light.intensity = THREE.MathUtils.lerp(0.84, 0.56, e);

        this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.96, 0.90, e);

        const nextBlend = e > 0.45 ? THREE.NormalBlending : THREE.AdditiveBlending;
        for (let i = 0; i < this.bgOrbMats.length; i++) {
            const item = this.bgOrbMats[i];
            item.mat.color.lerpColors(item.labColor, item.studyColor, e);
            item.mat.opacity = THREE.MathUtils.lerp(item.labOp, item.studyOp, e);
            if (item.mat.blending !== nextBlend) {
                item.mat.blending = nextBlend;
                item.mat.needsUpdate = true;
            }
        }
        this.bgParticleMat.color.lerpColors(this.pLabColor, this.pStudyColor, e);
        this.bgParticleMat.opacity = THREE.MathUtils.lerp(0.30, 0.40, e);
        this.bgParticleMat.size = THREE.MathUtils.lerp(0.48, 0.62, e);
        if (this.bgParticleMat.blending !== nextBlend) {
            this.bgParticleMat.blending = nextBlend;
            this.bgParticleMat.needsUpdate = true;
        }

        const srMat = this.scanRing.material as THREE.MeshBasicMaterial;
        srMat.color.lerpColors(this.scanLabColor, this.scanStudyColor, e);
        srMat.opacity = THREE.MathUtils.lerp(0.55, 0.72, e);

        this.matBanks[0].setStudyThemeBlend(e);
        this.matBanks[1].setStudyThemeBlend(e);
        this.compareMatBank?.setStudyThemeBlend(e);
    }

    public updateState(next: EngineState): void {
        const prev = this.state;
        this.state = { ...next };
        vrSound.setMuted(next.isVrAudioMuted);

        if (prev.qualitySetting !== next.qualitySetting) {
            this.applyQualitySetting(next.qualitySetting);
            this.syncGeometryKit();
        }
        if (prev.sceneTheme !== next.sceneTheme || prev.labDetailMode !== next.labDetailMode || prev.isVrModeActive !== next.isVrModeActive) {
            this.syncGeometryKit();
        }

        if (prev.envReflectionIntensity !== next.envReflectionIntensity) {
            (this.scene as any).environmentIntensity = next.envReflectionIntensity;
            this.matBanks[0].setEnvIntensity(next.envReflectionIntensity);
            this.matBanks[1].setEnvIntensity(next.envReflectionIntensity);
            this.compareMatBank?.setEnvIntensity(next.envReflectionIntensity);
        }

        if (prev.colorblindMode !== next.colorblindMode) {
            this.matBanks[0].setColorblindPalette(next.colorblindMode);
            this.matBanks[1].setColorblindPalette(next.colorblindMode);
            this.compareMatBank?.setColorblindPalette(next.colorblindMode);
        }

        if (prev.comparePreset !== next.comparePreset) {
            this.rebuildCompareDnaIfNeeded();
        }

        if (prev.measureUnit !== next.measureUnit) {
            this.measurementTool.setUnit(next.measureUnit);
        }

        if (prev.measureMode !== next.measureMode) {
            this.measurementTool.setMode(next.measureMode);
            this.updateCursor();
            this.callbacks.onMeasurementUpdate?.(this.measurementTool.getResult());
        }

        const prevPdbId = prev.customPdb?.id ?? null;
        const nextPdbId = next.customPdb?.id ?? null;
        if (prevPdbId !== nextPdbId || prev.sequence !== next.sequence) {
            this.measurementTool.clear();
            this.callbacks.onMeasurementUpdate?.(this.measurementTool.getResult());
        }

        if (!next.customPdb && next.comparePreset === 'off' && prev.sequence !== next.sequence && !this.renderer.xr.isPresenting) {
            const nextLen = next.sequence.length;
            const prevLen = prev.sequence.length;
            if (nextLen > 20 || prevLen > 20) {
                const base = getDefaultCameraPose(this.camera.aspect).position.length();
                const lenScale = nextLen > 20 ? THREE.MathUtils.clamp(1 + (nextLen - 20) * 0.064, 1, 2.35) : 1;
                this.camCtrl.sphericalTarget.radius = THREE.MathUtils.clamp(base * lenScale, this.camCtrl.minDistance, this.camCtrl.maxDistance);
            }
        }

        if (this.bloomPass) {
            this.bloomPass.enabled = next.bloomEnabled && this.profile.allowBloom;
            this.bloomPass.strength = next.bloomStrength + this.bloomPulseBoost;
            this.bloomPass.threshold = next.bloomThreshold;
        }
        if (this.bokehPass) {
            this.bokehPass.enabled = next.dofEnabled && this.profile.allowDof;
        }

        if (
            prev.sequence !== next.sequence ||
            prev.temperatureC !== next.temperatureC ||
            prev.saltNaMm !== next.saltNaMm ||
            prev.mgMm !== next.mgMm
        ) {
            this.recomputeMeltProbs();
        }

        this.rebuildDnaIfNeeded();

        if (this.builtDna && (prev.conformation !== next.conformation || prevPdbId !== nextPdbId)) {
            this.measurementTool.setScale(getCalibratedScale(next.conformation, this.builtDna.pdbAngstromPerUnit));
            this.callbacks.onMeasurementUpdate?.(this.measurementTool.getResult());
        }

        if (this.builtDna && this.lastFilterKey !== next.filterComponent) {
            this.builtDna.applyFilter(next.filterComponent);
            this.outgoingDna?.applyFilter(next.filterComponent);
            if (this.crossfadeProgress >= 1) {
                this.builtDna.setCrossfadeAlpha(1.0, next.filterComponent);
            }
            this.lastFilterKey = next.filterComponent;
        }

        if (prev.cameraControlMode !== next.cameraControlMode) {
            this.updateCursor();
        }

        if (prev.isVrModeActive !== next.isVrModeActive) {
            this.syncVrMode(next.isVrModeActive);
        }

        if (prev.isVrGameActive !== next.isVrGameActive) {
            this.syncGameMode(next.isVrGameActive);
        }
    }

    private applyQualitySetting(setting: EngineState['qualitySetting']): void {
        const nextProfile = resolveQualityProfile(setting, this.autoTierInfo.tier);
        const changedTier = nextProfile.tier !== this.profile.tier;
        this.profile = nextProfile;
        this.currentDpr = Math.min(window.devicePixelRatio || 1, this.profile.maxDpr);
        this.renderer.setPixelRatio(this.currentDpr);
        const w = Math.max(this.container.clientWidth || window.innerWidth, 1);
        const h = Math.max(this.container.clientHeight || window.innerHeight, 1);
        this.renderer.setSize(w, h);

        if (changedTier) {
            this.setupPostProcessing(w, h);
            this.lastBuildKey = '';
            this.rebuildDnaIfNeeded(true);
            this.callbacks.onQualityTierChanged(this.profile.tier);
        }
    }

    private syncXrPlanes(isXr: boolean, session?: XRSession | null): void {
        const near = isXr ? XR_NEAR : DESKTOP_NEAR;
        const far = isXr ? XR_FAR : DESKTOP_FAR;
        if (this.camera.near !== near || this.camera.far !== far) {
            this.camera.near = near;
            this.camera.far = far;
            this.camera.updateProjectionMatrix();
        }
        if (isXr && session?.updateRenderState) {
            try {
                session.updateRenderState({ depthNear: XR_NEAR, depthFar: XR_FAR });
            } catch {
                // ignore
            }
        }
    }

    private syncVrMode(active: boolean): void {
        const token = ++this.xrRequestToken;
        if (active) {
            this.vrRig.envGroup.visible = true;
            if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.0022;

            const xrNav = (navigator as any).xr;
            if (this.webXrSupported && xrNav && !this.renderer.xr.isPresenting && !this.xrSession) {
                xrNav
                    .requestSession(this.webXrMode, { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] })
                    .catch(() => xrNav.requestSession(this.webXrMode, { optionalFeatures: ['local-floor', 'hand-tracking'] }))
                    .catch(() => xrNav.requestSession(this.webXrMode))
                    .then(async (session: XRSession) => {
                        // Guard against race if user closed VR while requestSession was pending!
                        if (this.disposed || token !== this.xrRequestToken || !this.state.isVrModeActive) {
                            session.end().catch(() => {});
                            return;
                        }
                        this.xrSession = session;
                        session.addEventListener('selectstart', this.xrInput.handleSessionSelectStart);
                        await this.renderer.xr.setSession(session);
                    })
                    .catch(() => {
                        this.xrSession = null;
                    });
            }
        } else {
            this.vrRig.envGroup.visible = false;
            if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.0052;
            if (this.xrSession) {
                const s = this.xrSession;
                this.xrSession = null;
                try {
                    s.removeEventListener('selectstart', this.xrInput.handleSessionSelectStart);
                } catch {
                    // ignore
                }
                s.end().catch(() => {});
            }
        }
    }

    private syncGameMode(active: boolean): void {
        if (active) {
            this.gameState.active = true;
            this.gameState.score = 0;
            this.gameState.combo = 1;
            this.gameState.repairedCount = 0;
            this.gameState.missedCount = 0;
            this.gameState.timeRemainingSec = 60;
            this.pickNextTarget();
            this.gameState.lastEventLabel = `Misi Aktif! Bidik pasangan #${this.gameState.targetPairIndex + 1} (${this.gameState.targetBaseType}⇄${this.gameState.complementBaseType})`;
            vrSound.playGameStateChange(true);
        } else {
            if (this.gameState.active) vrSound.playGameStateChange(false);
            this.gameState.active = false;
            this.gameState.lastEventLabel = null;
            this.vrRig.beaconGroup.visible = false;
        }
        this.callbacks.onUpdateVrGameTelemetry({ ...this.gameState });
        this.vrRig.updateHoloCard(this.state.selectedComponentKey, null, 0, this.gameState, true);
    }

    private pickNextTarget(avoidIdx?: number): void {
        const cleanSeq = calculateSequenceStats(this.state.sequence).clean;
        const count = this.builtDna?.pairBaseData.length || cleanSeq.length || 1;
        let next = Math.floor(Math.random() * count);
        if (count > 2 && next === avoidIdx) next = (next + Math.max(1, Math.floor(count / 3))) % count;
        const b1 = cleanSeq[next % cleanSeq.length] || 'A';
        const comp = COMPLEMENT_MAP[b1] || 'T';
        const wrongChoices = ['A', 'T', 'G', 'C'].filter(x => x !== comp && x !== b1);
        const mismatch = wrongChoices[next % wrongChoices.length] || 'C';
        const lesions = ['Mismatch Watson-Crick', 'Adduksi Epigenetik 5-mC', 'Fotolesi UV (CPD)', 'Distorsi Interkalasi'];

        this.gameState.targetPairIndex = next;
        this.gameState.targetBaseType = b1;
        this.gameState.complementBaseType = comp;
        this.gameState.mismatchBaseType = mismatch;
        this.gameState.lesionLabel = lesions[(next + this.gameState.repairedCount) % lesions.length];
    }

    private getMacroFocusRadius(key: string): number {
        const aspect = this.camera.aspect || 1;
        const portraitPad = aspect < 0.75 ? 2.2 : aspect < 1.0 ? 1.0 : 0;
        const baseMap: Record<string, number> = {
            A: 12.8,
            T: 12.8,
            G: 12.8,
            C: 12.8,
            backbone: 14.8,
            hbond: 11.2,
            methylation: 11.8,
            thymine_dimer: 12.2,
            intercalator: 12.5,
            ion_mg: 12.8,
            water_hydration: 12.2,
            C_atom: 12.0,
            N_atom: 12.0,
            O_atom: 12.0,
            P_atom: 12.5,
            H_atom: 11.5
        };
        return (baseMap[key] || 13.0) + portraitPad;
    }

    private focusDirectHit(
        hit: THREE.Intersection,
        meta: { type: string; pairIndex: number; strand: 0 | 1 | 2; worldAnchor: THREE.Vector3; pulseObj: THREE.Object3D }
    ): void {
        this.dnaContainer.updateMatrixWorld(true);
        const worldPoint = hit.point.clone();

        // For instanced/ribbon/root objects, anchor relative to dnaContainer so exact hit spot is kept!
        const isContainerWideObj =
            (meta.pulseObj as THREE.InstancedMesh).isInstancedMesh ||
            meta.pulseObj === this.builtDna?.root ||
            meta.pulseObj === this.builtDna?.ionGroup;

        const targetObj = isContainerWideObj ? this.dnaContainer : meta.pulseObj;
        targetObj.updateMatrixWorld(true);
        const localOffset = targetObj.worldToLocal(worldPoint.clone());

        const desiredRadius = this.getMacroFocusRadius(meta.type);
        this.camCtrl.focusOnWorldPoint(worldPoint, this.dnaContainer, desiredRadius);

        const localInDna = this.dnaContainer.worldToLocal(worldPoint.clone());
        const axisPt = this.dnaContainer.localToWorld(new THREE.Vector3(0, localInDna.y, 0));
        const prevRadialAngle = Math.atan2(worldPoint.x - axisPt.x, worldPoint.z - axisPt.z);

        this.focusedAnchor = {
            pairIndex: meta.pairIndex,
            localOffset,
            targetObj,
            key: meta.type,
            prevRadialAngle
        };

        // Prevent React's follow-up focusComponentTrigger effect from overwriting this exact clicked point!
        this.skipNextEffectFocusKey = meta.type;
        this.skipNextEffectFocusUntil = performance.now() + 500;
    }

    public focusComponent(key: string | null, preferredPairIdx?: number, fromReactEffect = false): void {
        if (!key || !this.builtDna) {
            this.focusedAnchor = null;
            if (!key) {
                this.camCtrl.panTarget.set(0, 0, 0);
            }
            return;
        }

        // Skip redundant effect call immediately after a direct 3D click/tap
        if (
            fromReactEffect &&
            this.skipNextEffectFocusKey === key &&
            performance.now() < this.skipNextEffectFocusUntil
        ) {
            this.skipNextEffectFocusKey = null;
            return;
        }

        const rawAnchors = this.builtDna.focusAnchors.get(key) || [];
        if (rawAnchors.length === 0) return;

        // Sort candidates by proximity to vertical center (|y|) so chip focus NEVER jumps to the very bottom!
        const sorted = [...rawAnchors].sort((a, b) => Math.abs(a.position.y) - Math.abs(b.position.y));

        let chosen = sorted[0];
        if (typeof preferredPairIdx === 'number') {
            chosen = sorted.find(a => a.pairIndex === preferredPairIdx) || sorted[0];
        } else {
            const idx = (this.focusCycleMap.get(key) ?? -1) + 1;
            const picked = idx % Math.min(sorted.length, 6);
            this.focusCycleMap.set(key, picked);
            chosen = sorted[picked];
        }

        this.dnaContainer.updateMatrixWorld(true);
        const pd = this.builtDna.pairBaseData[chosen.pairIndex];
        let targetObj: THREE.Object3D = this.dnaContainer;
        let localOffset = chosen.position.clone();
        let worldPos = chosen.position.clone().applyMatrix4(this.dnaContainer.matrixWorld);

        // Attach live tracking to the actual pair group when available so Unzip/Morph/Replication stay locked!
        if (pd && !this.state.customPdb) {
            if (chosen.strand === 1) {
                targetObj = pd.s1Group;
                localOffset = new THREE.Vector3(0, 0, 1.35);
            } else if (chosen.strand === 2) {
                targetObj = pd.s2Group;
                localOffset = new THREE.Vector3(0, 0, 1.35);
            } else if (key === 'hbond') {
                targetObj = pd.bondGroup;
                localOffset = new THREE.Vector3(0, 0, 0);
            }
            targetObj.updateMatrixWorld(true);
            worldPos = localOffset.clone().applyMatrix4(targetObj.matrixWorld);
        }

        this.camCtrl.focusOnWorldPoint(worldPos, this.dnaContainer, this.getMacroFocusRadius(key));
        const localInDna = this.dnaContainer.worldToLocal(worldPos.clone());
        const axisPt = this.dnaContainer.localToWorld(new THREE.Vector3(0, localInDna.y, 0));
        this.focusedAnchor = {
            pairIndex: chosen.pairIndex,
            localOffset,
            targetObj,
            key,
            prevRadialAngle: Math.atan2(worldPos.x - axisPt.x, worldPos.z - axisPt.z)
        };
    }

    public applyCameraStep(action: CameraStepAction): void {
        const vh = this.renderer.domElement.clientHeight || window.innerHeight;
        const panPx = 54;
        const rotRad = THREE.MathUtils.degToRad(15);
        switch (action) {
            case 'pan_up': this.camCtrl.applyScreenPanDelta(0, panPx, vh); break;
            case 'pan_down': this.camCtrl.applyScreenPanDelta(0, -panPx, vh); break;
            case 'pan_left': this.camCtrl.applyScreenPanDelta(panPx, 0, vh); break;
            case 'pan_right': this.camCtrl.applyScreenPanDelta(-panPx, 0, vh); break;
            case 'center_pan': this.focusedAnchor = null; this.camCtrl.panTarget.set(0, 0, 0); break;
            case 'rotate_left': this.camCtrl.applyRotateDelta(rotRad, 0); break;
            case 'rotate_right': this.camCtrl.applyRotateDelta(-rotRad, 0); break;
            case 'rotate_up': this.camCtrl.applyRotateDelta(0, rotRad); break;
            case 'rotate_down': this.camCtrl.applyRotateDelta(0, -rotRad); break;
            case 'zoom_in': this.camCtrl.applyZoomScale(0.84); break;
            case 'zoom_out': this.camCtrl.applyZoomScale(1.18); break;
        }
    }

    public resetCamera(): void {
        this.focusedAnchor = null;
        this.camCtrl.resetToDefault(this.camera.aspect, false);
        if (!this.state.customPdb && this.state.comparePreset === 'off') {
            const len = this.state.sequence.length;
            if (len > 20) {
                const lenScale = THREE.MathUtils.clamp(1 + (len - 20) * 0.064, 1, 2.35);
                this.camCtrl.sphericalTarget.radius = THREE.MathUtils.clamp(
                    this.camCtrl.sphericalTarget.radius * lenScale,
                    this.camCtrl.minDistance,
                    this.camCtrl.maxDistance
                );
            }
        }
        const grp = this.dnaContainer;
        const start = grp.rotation.clone();
        const dest = new THREE.Euler(0.15, 0, 0.30);
        const t0 = performance.now();
        this.activeTweens = this.activeTweens.filter(t => t.id !== 'reset_rot');
        this.activeTweens.push({
            id: 'reset_rot',
            update: (now: number) => {
                const p = Math.min((now - t0) / 600, 1);
                const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
                grp.rotation.x = THREE.MathUtils.lerp(start.x, dest.x, e);
                grp.rotation.y = THREE.MathUtils.lerp(start.y, dest.y, e);
                grp.rotation.z = THREE.MathUtils.lerp(start.z, dest.z, e);
                return p >= 1;
            }
        });
    }

    public captureSnapshot(scale = 1): string | null {
        const w = Math.max(this.container.clientWidth || window.innerWidth, 1);
        const h = Math.max(this.container.clientHeight || window.innerHeight, 1);
        const prevDpr = this.renderer.getPixelRatio();
        const hadOffset = Math.abs(this.currentViewOffsetY) > 0.5;
        try {
            if (hadOffset) {
                this.camera.clearViewOffset();
                this.camera.updateProjectionMatrix();
            }
            if (scale > 1) {
                const targetDpr = Math.min(2.5, prevDpr * scale);
                this.renderer.setPixelRatio(targetDpr);
                this.renderer.setSize(w, h);
                this.composer?.setSize(w, h);
            }
            if (this.composer && (this.state.bloomEnabled || this.state.dofEnabled)) {
                this.composer.render();
            } else {
                this.renderer.render(this.scene, this.camera);
            }
            return this.renderer.domElement.toDataURL('image/png');
        } catch {
            return null;
        } finally {
            if (scale > 1) {
                this.renderer.setPixelRatio(prevDpr);
                this.renderer.setSize(w, h);
                this.composer?.setSize(w, h);
            }
            if (hadOffset) {
                this.camera.setViewOffset(w, h, 0, Math.round(this.currentViewOffsetY), w, h);
                this.camera.updateProjectionMatrix();
            }
        }
    }

    private triggerComponentSelect(hit: THREE.Intersection): void {
        if (!this.builtDna) return;
        const meta = this.builtDna.getMetaFromIntersection(hit);
        if (!meta) return;

        // Build base-pair telemetry info for Inspector
        const cleanSeq = calculateSequenceStats(this.state.sequence).clean;
        const conf = CONFORMATIONS[this.state.conformation] || CONFORMATIONS.B;
        const pairInfo: BasePairSelectionInfo | null = !this.state.customPdb && meta.pairIndex >= 0 && meta.pairIndex < cleanSeq.length
            ? {
                  pairIndex: meta.pairIndex,
                  strand: meta.strand,
                  senseBase: cleanSeq[meta.pairIndex],
                  antisenseBase: COMPLEMENT_MAP[cleanSeq[meta.pairIndex]] || 'T',
                  hBonds: cleanSeq[meta.pairIndex] === 'G' || cleanSeq[meta.pairIndex] === 'C' ? 3 : 2,
                  zAngstrom: Number(((meta.pairIndex + 1) * conf.riseAngstrom).toFixed(2)),
                  twistDeg: Number(((meta.pairIndex + 1) * conf.twistDeg).toFixed(1)),
                  meltProbability: this.pairMeltProbs[meta.pairIndex] ?? 0
              }
            : null;

        if (this.gameState.active) {
            const g = this.gameState;
            // Strict pair match! (Bug fix from monolithic version)
            if (meta.pairIndex === g.targetPairIndex) {
                const pts = 150 * g.combo;
                g.score += pts;
                if (g.score > g.highScore) {
                    g.highScore = g.score;
                    saveHighScore(g.highScore);
                }
                g.repairedCount += 1;
                g.combo = Math.min(10, g.combo + 1);
                g.timeRemainingSec = Math.min(90, g.timeRemainingSec + 3.5);
                g.lastEventLabel = `BERHASIL! +${pts} PTS (${g.targetBaseType}⇄${g.complementBaseType})`;

                // REAL 3D Healing Particle Burst!
                this.vrRig.particles.spawnBurst(meta.worldAnchor, 0x34d399);
                vrSound.playRepairSuccess(g.combo);
                triggerUniversalXrHaptics(this.xrSession, 0.9, 85);
                this.pickNextTarget(meta.pairIndex);
            } else {
                g.combo = 1;
                g.missedCount += 1;
                g.lastEventLabel = `Lokus salah! Bidik #${g.targetPairIndex + 1} (${g.targetBaseType}⇄${g.complementBaseType})`;
                this.vrRig.particles.spawnBurst(meta.worldAnchor, 0xf43f5e);
                vrSound.playMissWarning();
                triggerUniversalXrHaptics(this.xrSession, 0.35, 45);
            }
            this.callbacks.onUpdateVrGameTelemetry({ ...g });
        } else {
            vrSound.playSelectLock(meta.type);
            triggerUniversalXrHaptics(this.xrSession, 0.65, 45);
        }

        // Smooth scale pulse without orphaned timeouts
        const targetObj = meta.pulseObj;
        const baseScale = targetObj.scale.clone();
        const t0 = performance.now();
        this.activeTweens = this.activeTweens.filter(tw => tw.id !== 'pulse_select');
        this.activeTweens.push({
            id: 'pulse_select',
            update: (now: number) => {
                const p = Math.min((now - t0) / 380, 1);
                const bounce = p < 0.45 ? 1 + 0.18 * (p / 0.45) : 1 + 0.18 * (1 - (p - 0.45) / 0.55);
                targetObj.scale.copy(baseScale).multiplyScalar(bounce);
                if (p >= 1) targetObj.scale.copy(baseScale);
                return p >= 1;
            }
        });

        // Focus immediately on the exact clicked 3D hit spot before notifying React!
        if (!this.renderer.xr.isPresenting) {
            this.focusDirectHit(hit, meta);
        }
        this.callbacks.onSelectComponent(meta.type, pairInfo);
        this.vrRig.updateHoloCard(meta.type, meta.type, 1.0, this.gameState, true);
    }

    private handleXrRaySelect(
        slot: { handedness: 'left' | 'right' | 'none'; runtimeProfile: XrRuntimeProfile } | null,
        raycaster: THREE.Raycaster,
        directHit: THREE.Intersection | null,
        src?: XRInputSource | null
    ): void {
        const hOpts = {
            handedness: slot?.handedness === 'left' || slot?.handedness === 'right' ? slot.handedness : ('any' as const),
            inputSource: src || null,
            runtimeProfile: slot?.runtimeProfile || 'generic_xr'
        };
        if (directHit) {
            this.triggerComponentSelect(directHit);
            triggerUniversalXrHaptics(this.xrSession, 0.72, 45, hOpts);
            return;
        }
        if (raycaster.intersectObjects(this.vrRig.cardInteractiveMeshes, false).length > 0) {
            this.callbacks.onToggleVrGame();
            triggerUniversalXrHaptics(this.xrSession, 0.75, 55, hOpts);
            return;
        }
        if (this.builtDna) {
            const hits = raycaster.intersectObjects(this.builtDna.raycastTargets, false);
            if (hits.length > 0) {
                this.triggerComponentSelect(hits[0]);
                triggerUniversalXrHaptics(this.xrSession, 0.68, 45, hOpts);
            }
        }
    }

    private updateCursor(): void {
        const dom = this.renderer.domElement;
        if (this.activeDragMode === 'pan') dom.style.cursor = 'move';
        else if (this.activeDragMode === 'rotate') dom.style.cursor = 'grabbing';
        else if (this.state.measureMode !== 'off' && this.state.sceneTheme === 'lab') dom.style.cursor = 'crosshair';
        else dom.style.cursor = this.state.cameraControlMode === 'pan' ? 'all-scroll' : 'grab';
    }

    private onContextLost = (e: Event): void => {
        e.preventDefault();
        this.callbacks.onContextLost(true);
    };

    private onContextRestored = (): void => {
        this.callbacks.onContextLost(false);
        this.handleResize();
    };

    private onSessionStart = (): void => {
        const s = this.renderer.xr.getSession();
        if (s) {
            this.xrSession = s;
            s.addEventListener('selectstart', this.xrInput.handleSessionSelectStart);
        }
        this.syncXrPlanes(true, s);
        this.vrRig.rigGroup.position.set(0, 0, 0);
        this.vrRig.rigGroup.rotation.set(0, 0, 0);
        this.dnaContainer.position.set(0, 1.45, -2.5);
        this.dnaContainer.scale.setScalar(0.085);
        this.vrRig.envGroup.visible = true;
        this.callbacks.onVrModeChange(true);
    };

    private onSessionEnd = (): void => {
        if (this.xrSession) {
            try {
                this.xrSession.removeEventListener('selectstart', this.xrInput.handleSessionSelectStart);
            } catch {
                // ignore
            }
        }
        this.xrSession = null;
        this.xrInput.resetHandStates();
        this.syncXrPlanes(false);
        this.vrRig.rigGroup.position.set(0, 0, 0);
        this.vrRig.rigGroup.rotation.set(0, 0, 0);
        this.dnaContainer.position.set(0, 0, 0);
        this.dnaContainer.scale.set(1, 1, 1);
        this.vrRig.envGroup.visible = false;
        this.callbacks.onVrModeChange(false);
    };

    private handlePointerDown = (e: PointerEvent): void => {
        const dom = this.renderer.domElement;
        this.activePointers.set(e.pointerId, {
            x: e.clientX,
            y: e.clientY,
            downX: e.clientX,
            downY: e.clientY,
            downTime: performance.now()
        });
        try {
            dom.setPointerCapture(e.pointerId);
        } catch {
            // ignore
        }
        if (this.activePointers.size === 1) {
            if (e.button === 2 || e.button === 1 || e.shiftKey) this.activeDragMode = 'pan';
            else if (e.ctrlKey || e.altKey || e.metaKey) this.activeDragMode = 'rotate';
            else this.activeDragMode = this.state.cameraControlMode;
        } else if (this.activePointers.size === 2) {
            this.activeDragMode = 'pan';
            const pts = Array.from(this.activePointers.values());
            this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            this.prevMidX = (pts[0].x + pts[1].x) * 0.5;
            this.prevMidY = (pts[0].y + pts[1].y) * 0.5;
        }
        this.updateCursor();
    };

    private handlePointerMove = (e: PointerEvent): void => {
        const prev = this.activePointers.get(e.pointerId);
        if (!prev) return;
        const dom = this.renderer.domElement;
        const vh = dom.clientHeight || window.innerHeight;

        if (this.activePointers.size === 1) {
            const dx = e.clientX - prev.x;
            const dy = e.clientY - prev.y;
            prev.x = e.clientX;
            prev.y = e.clientY;
            const eff: 'rotate' | 'pan' = e.shiftKey
                ? 'pan'
                : e.ctrlKey || e.altKey || e.metaKey
                    ? 'rotate'
                    : this.activeDragMode || this.state.cameraControlMode;
            if (eff === 'pan') {
                this.camCtrl.applyScreenPanDelta(dx, dy, vh);
            } else {
                const spd = ((2 * Math.PI) / Math.max(vh, 300)) * 0.85;
                this.camCtrl.applyRotateDelta(dx * spd, dy * spd);
            }
        } else if (this.activePointers.size === 2) {
            prev.x = e.clientX;
            prev.y = e.clientY;
            const pts = Array.from(this.activePointers.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const mx = (pts[0].x + pts[1].x) * 0.5;
            const my = (pts[0].y + pts[1].y) * 0.5;
            this.camCtrl.applyScreenPanDelta(mx - this.prevMidX, my - this.prevMidY, vh);
            if (this.prevPinchDist > 8 && dist > 8) {
                this.camCtrl.applyZoomScale(THREE.MathUtils.clamp(this.prevPinchDist / dist, 0.84, 1.19));
            }
            this.prevPinchDist = dist;
            this.prevMidX = mx;
            this.prevMidY = my;
        }
    };

    private handlePointerUp = (e: PointerEvent): void => {
        const info = this.activePointers.get(e.pointerId);
        this.activePointers.delete(e.pointerId);
        try {
            if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
                this.renderer.domElement.releasePointerCapture(e.pointerId);
            }
        } catch {
            // ignore
        }

        if (info && this.activePointers.size === 0) {
            const moved = Math.hypot(e.clientX - info.downX, e.clientY - info.downY);
            const elapsed = performance.now() - info.downTime;
            if (moved < 12 && elapsed < 380 && this.builtDna) {
                const rect = this.renderer.domElement.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((e.clientX - rect.left) / rect.width) * 2 - 1,
                    -((e.clientY - rect.top) / rect.height) * 2 + 1
                );
                this.raycaster.setFromCamera(mouse, this.camera);
                const hits = this.raycaster.intersectObjects(this.builtDna.raycastTargets, false);
                const visibleHit = hits.find(h => {
                    let cur: THREE.Object3D | null = h.object;
                    while (cur) {
                        if (!cur.visible) return false;
                        cur = cur.parent;
                    }
                    const mat = (h.object as THREE.Mesh).material;
                    if (mat && !Array.isArray(mat) && (mat as THREE.Material).transparent && (mat as THREE.Material).opacity < 0.08) {
                        return false;
                    }
                    if (this.isUserClipActive() && this.userClipPlane.distanceToPoint(h.point) < -0.05) {
                        return false;
                    }
                    return true;
                });
                if (visibleHit) {
                    if (this.state.measureMode !== 'off' && this.state.sceneTheme === 'lab' && !this.renderer.xr.isPresenting) {
                        this.handleMeasurementClick(visibleHit);
                    } else {
                        this.triggerComponentSelect(visibleHit);
                    }
                }
            }
        }

        this.activeDragMode = this.activePointers.size === 0 ? null : this.state.cameraControlMode;
        this.updateCursor();
    };

    private handleWheel = (e: WheelEvent): void => {
        e.preventDefault();
        const delta = THREE.MathUtils.clamp(e.deltaY, -120, 120);
        this.camCtrl.applyZoomScale(Math.pow(1.0012, delta));
    };

    private handleContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
    };

    private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
        if (!this.state.isVrModeActive || this.renderer.xr.isPresenting || this.activePointers.size > 0) {
            this.lastGyroAlpha = this.lastGyroBeta = null;
            return;
        }
        if (typeof e.alpha === 'number' && typeof e.beta === 'number') {
            if (this.lastGyroAlpha !== null && this.lastGyroBeta !== null) {
                let da = e.alpha - this.lastGyroAlpha;
                if (da > 180) da -= 360;
                if (da < -180) da += 360;
                const db = e.beta - this.lastGyroBeta;
                if (Math.abs(da) < 25 && Math.abs(db) < 25) {
                    this.camCtrl.applyRotateDelta(THREE.MathUtils.degToRad(da * 0.55), THREE.MathUtils.degToRad(db * 0.45));
                }
            }
            this.lastGyroAlpha = e.alpha;
            this.lastGyroBeta = e.beta;
        }
    };

    private handleKeyDown = (e: KeyboardEvent): void => {
        const tag = document.activeElement?.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        this.pressedKeys.add(e.code);

        if ((e.code === 'Space' || e.code === 'Enter') && this.gameState.active && this.builtDna) {
            e.preventDefault();
            const pd = this.builtDna.pairBaseData[this.gameState.targetPairIndex];
            if (pd) {
                this.triggerComponentSelect({
                    distance: 10,
                    point: pd.s1Pos.clone().applyMatrix4(this.dnaContainer.matrixWorld),
                    object: pd.s1Group.children[0] || pd.s1Group
                });
            }
            return;
        }

        const isPan = e.shiftKey || this.state.cameraControlMode === 'pan';
        const vh = this.renderer.domElement.clientHeight || window.innerHeight;
        switch (e.key) {
            case 'ArrowUp':
                e.preventDefault();
                if (isPan) this.camCtrl.applyScreenPanDelta(0, 32, vh);
                else this.camCtrl.applyRotateDelta(0, THREE.MathUtils.degToRad(8));
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (isPan) this.camCtrl.applyScreenPanDelta(0, -32, vh);
                else this.camCtrl.applyRotateDelta(0, -THREE.MathUtils.degToRad(8));
                break;
            case 'ArrowLeft':
                e.preventDefault();
                if (isPan) this.camCtrl.applyScreenPanDelta(32, 0, vh);
                else this.camCtrl.applyRotateDelta(THREE.MathUtils.degToRad(8), 0);
                break;
            case 'ArrowRight':
                e.preventDefault();
                if (isPan) this.camCtrl.applyScreenPanDelta(-32, 0, vh);
                else this.camCtrl.applyRotateDelta(-THREE.MathUtils.degToRad(8), 0);
                break;
            case '+':
            case '=':
                this.camCtrl.applyZoomScale(0.88);
                break;
            case '-':
            case '_':
                this.camCtrl.applyZoomScale(1.14);
                break;
        }
    };

    private handleKeyUp = (e: KeyboardEvent): void => {
        this.pressedKeys.delete(e.code);
    };

    private handleResize = (): void => {
        if (this.disposed || this.renderer.xr.isPresenting) return;
        const w = Math.max(this.container.clientWidth || window.innerWidth, 1);
        const h = Math.max(this.container.clientHeight || window.innerHeight, 1);
        this.camera.aspect = w / h;
        const targetFov = getDefaultCameraPose(w / h).fov;
        if (Math.abs(this.camera.fov - targetFov) > 0.5) {
            this.camera.fov = targetFov;
        }
        if (Math.abs(this.currentViewOffsetX) > 0.5 || Math.abs(this.currentViewOffsetY) > 0.5) {
            this.camera.setViewOffset(w, h, Math.round(this.currentViewOffsetX), Math.round(this.currentViewOffsetY), w, h);
        } else {
            this.camera.clearViewOffset();
        }
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
        this.composer?.setSize(w, h);
        if (this.bloomPass) {
            this.bloomPass.resolution.set(
                Math.max(1, Math.floor(w * this.profile.bloomResolutionScale)),
                Math.max(1, Math.floor(h * this.profile.bloomResolutionScale))
            );
        }
        this.camCtrl.update();
    };

    private bindEvents(): void {
        const dom = this.renderer.domElement;
        dom.addEventListener('webglcontextlost', this.onContextLost);
        dom.addEventListener('webglcontextrestored', this.onContextRestored);
        dom.addEventListener('contextmenu', this.handleContextMenu);
        dom.addEventListener('pointerdown', this.handlePointerDown);
        dom.addEventListener('pointermove', this.handlePointerMove);
        dom.addEventListener('pointerup', this.handlePointerUp);
        dom.addEventListener('pointercancel', this.handlePointerUp);
        dom.addEventListener('wheel', this.handleWheel, { passive: false });
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);
        window.addEventListener('deviceorientation', this.handleDeviceOrientation, { passive: true });
        this.renderer.xr.addEventListener('sessionstart', this.onSessionStart);
        this.renderer.xr.addEventListener('sessionend', this.onSessionEnd);

        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => this.handleResize());
            this.resizeObserver.observe(this.container);
        } else {
            window.addEventListener('resize', this.handleResize);
        }
    }

    private renderFrame = (now: number, xrFrame?: XRFrame): void => {
        if (this.disposed) return;
        const startPerf = performance.now();
        const rawDeltaMs = now - this.prevNow;
        this.prevNow = now;
        const dt = Math.min(Math.max(rawDeltaMs, 1) / 1000, 0.05);

        if (rawDeltaMs > 1 && rawDeltaMs < 200) {
            this.smoothedIntervalMs = this.smoothedIntervalMs * 0.88 + rawDeltaMs * 0.12;
        }
        if (this.snapCooldown.val > 0) {
            this.snapCooldown.val = Math.max(0, this.snapCooldown.val - Math.min(rawDeltaMs, 50));
        }

        // Active tweens
        for (let i = this.activeTweens.length - 1; i >= 0; i--) {
            if (this.activeTweens[i].update(now)) this.activeTweens.splice(i, 1);
        }

        // DNA per-frame simulation (strictly monotonic scientific progressions — zero fireworks!)
        if (this.builtDna) {
            this.builtDna.updateFrame(now, dt, this.state, this.pairMeltProbs);
        }
        let statusToEmit: TransitionStatus | null = null;
        if (this.outgoingDna && this.builtDna) {
            this.outgoingDna.updateFrame(now, dt, this.state, this.pairMeltProbs);
            this.crossfadeProgress = Math.min(1, this.crossfadeProgress + dt / Math.max(0.05, this.crossfadeDuration));
            const e = this.crossfadeProgress < 0.5
                ? 4 * this.crossfadeProgress * this.crossfadeProgress * this.crossfadeProgress
                : 1 - Math.pow(-2 * this.crossfadeProgress + 2, 3) / 2;

            if (this.transitionMode === 'clip_scan') {
                // World-space axial clipping plane aligned perpendicular to the DNA helix axis
                this.dnaContainer.updateMatrixWorld(true);
                const bounds = this.builtDna.getVerticalBounds();
                const sweepLocalY = THREE.MathUtils.lerp(bounds.minY - 0.5, bounds.maxY + 0.5, e);
                this.scanNormalWorld.set(0, 1, 0).applyQuaternion(this.dnaContainer.quaternion).normalize();
                this.scanPointWorld.set(0, sweepLocalY, 0).applyMatrix4(this.dnaContainer.matrixWorld);
                // Outgoing keeps y >= sweepY, incoming keeps y <= sweepY
                this.scanPlaneOut.setFromNormalAndCoplanarPoint(this.scanNormalWorld, this.scanPointWorld);
                this.scanPlaneIn.copy(this.scanPlaneOut).negate();
                this.scanRing.position.set(0, sweepLocalY, 0);
                statusToEmit = {
                    active: true,
                    title: this.scanTitle,
                    stage: 'Pemindaian bertahap sepanjang sumbu heliks (ujung 5′ → 3′)',
                    progress: e
                };
            }

            if (this.crossfadeProgress >= 1) {
                this.finalizeOutgoing();
            }
        }
        if (!statusToEmit && this.builtDna) {
            statusToEmit = this.builtDna.getTransitionStatus(this.state);
        }
        // Keep user cross-section clipping plane synced with rotating DNA container
        this.syncUserClipPlane();
        if (this.transitionUpdater && statusToEmit) {
            if (statusToEmit.active || this.lastTransitionActive) {
                this.transitionUpdater(statusToEmit);
                this.lastTransitionActive = statusToEmit.active;
            }
        }

        // Healing particle bursts
        this.vrRig.particles.update(dt);

        // CRISPR Game Timer & 3D Target Beacon
        if (this.gameState.active && this.builtDna) {
            this.gameState.timeRemainingSec = Math.max(0, this.gameState.timeRemainingSec - dt);
            if (this.gameState.timeRemainingSec <= 0) {
                this.gameState.timeRemainingSec = 60;
                this.gameState.combo = 1;
                this.gameState.lastEventLabel = `Babak Baru! Skor Sebelumnya: ${this.gameState.score}`;
                vrSound.playGameStateChange(false);
                this.pickNextTarget(this.gameState.targetPairIndex);
            }
            const pd = this.builtDna.pairBaseData[this.gameState.targetPairIndex];
            if (pd) {
                this.dnaContainer.updateMatrixWorld(true);
                this.tempVec.copy(pd.s1Pos).add(pd.s2Pos).multiplyScalar(0.5).applyMatrix4(this.dnaContainer.matrixWorld);
                this.vrRig.beaconGroup.visible = true;
                this.vrRig.beaconGroup.position.copy(this.tempVec);
                const pulse = 1 + Math.sin(now * 0.008) * 0.18;
                this.vrRig.beaconGroup.scale.setScalar((this.renderer.xr.isPresenting ? 0.11 : 1.0) * pulse);
                this.vrRig.beaconCrystal.rotation.y += dt * 2.4;
                this.vrRig.beaconCrystal.rotation.x += dt * 1.6;
                if (this.renderer.xr.isPresenting) {
                    this.renderer.xr.getCamera().getWorldPosition(this.tempCamWorld);
                    this.vrRig.orientRingTowardWorld(this.vrRig.beaconOuterRing, this.tempCamWorld);
                } else {
                    this.vrRig.orientRingTowardWorld(this.vrRig.beaconOuterRing, this.camera.position);
                }
            }
            if (now - this.lastGameSyncEmit > 220) {
                this.lastGameSyncEmit = now;
                this.callbacks.onUpdateVrGameTelemetry({ ...this.gameState });
                this.vrRig.updateHoloCard(this.state.selectedComponentKey, this.dwellHoveredKey, 0, this.gameState);
            }
        } else {
            this.vrRig.beaconGroup.visible = false;
        }

        // Smooth Lab <-> Study daylight bio-studio environment blend (always dark inside WebXR/VR)
        const targetTheme = this.state.sceneTheme === 'study' && !this.state.isVrModeActive && !this.renderer.xr.isPresenting ? 1 : 0;
        if (Math.abs(targetTheme - this.themeBlend) > 0.002) {
            const step = dt / (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0.05 : 0.65);
            this.themeBlend = targetTheme > this.themeBlend
                ? Math.min(1, this.themeBlend + step)
                : Math.max(0, this.themeBlend - step);
            this.applyThemeBlend(this.themeBlend);
        }

        // Bloom decay (suppress bloom progressively on bright Study backdrop to prevent haze/glare!)
        if (this.bloomPulseBoost > 0.002) this.bloomPulseBoost *= 0.90;
        else this.bloomPulseBoost = 0;
        if (this.bloomPass) {
            const bloomScale = Math.pow(1 - this.themeBlend, 2.2);
            const studyAllow = this.themeBlend < 0.92;
            this.bloomPass.enabled = this.state.bloomEnabled && this.profile.allowBloom && studyAllow;
            this.bloomPass.strength = (this.state.bloomStrength + this.bloomPulseBoost) * bloomScale;
            this.bloomPass.threshold = THREE.MathUtils.lerp(this.state.bloomThreshold, 1.0, this.themeBlend);
        }

        // Auto rotation (disable blind world-Y theta push — live radial tracking below handles tilted axes accurately!)
        if (this.state.autoRotate && !this.xrInput.grabbedController && !this.xrInput.isAnyHandManipulating()) {
            this.dnaContainer.rotation.y += dt * 0.22;
        }

        // Keyboard WASD/QE continuous navigation
        if (this.pressedKeys.size > 0) {
            const rot = 1.65 * dt;
            const pan = 420 * dt;
            const vh = this.renderer.domElement.clientHeight || window.innerHeight;
            if (this.pressedKeys.has('KeyA')) this.camCtrl.applyRotateDelta(rot, 0);
            if (this.pressedKeys.has('KeyD')) this.camCtrl.applyRotateDelta(-rot, 0);
            if (this.pressedKeys.has('KeyW')) this.camCtrl.applyRotateDelta(0, rot * 0.8);
            if (this.pressedKeys.has('KeyS')) this.camCtrl.applyRotateDelta(0, -rot * 0.8);
            if (this.pressedKeys.has('KeyQ')) this.camCtrl.applyScreenPanDelta(0, pan, vh);
            if (this.pressedKeys.has('KeyE')) this.camCtrl.applyScreenPanDelta(0, -pan, vh);
        }

        // HTML5 Gamepad fallback
        let gamepadCount = 0;
        if (!this.renderer.xr.isPresenting && typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
            try {
                for (const pad of navigator.getGamepads()) {
                    if (!pad?.connected) continue;
                    gamepadCount++;
                    const lx = pad.axes[0] || 0;
                    const ly = pad.axes[1] || 0;
                    const rx = pad.axes[2] || 0;
                    const ry = pad.axes[3] || 0;
                    if (Math.abs(lx) > 0.14 || Math.abs(ly) > 0.14) this.camCtrl.applyRotateDelta(-lx * 2.1 * dt, -ly * 1.6 * dt);
                    if (Math.abs(rx) > 0.16) {
                        if (this.state.vrLocomotionMode === 'snap') {
                            if (this.snapCooldown.val <= 0 && Math.abs(rx) > 0.6) {
                                this.camCtrl.applyRotateDelta(-Math.sign(rx) * THREE.MathUtils.degToRad(30), 0);
                                this.snapCooldown.val = 280;
                            }
                        } else {
                            this.camCtrl.applyRotateDelta(-rx * 2.2 * dt, 0);
                        }
                    }
                    if (Math.abs(ry) > 0.16) {
                        this.camCtrl.applyScreenPanDelta(0, -ry * 520 * dt, this.renderer.domElement.clientHeight || window.innerHeight);
                    }
                    const pressed = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
                    if (pressed && !this.prevGamepadTrigger && this.builtDna) {
                        this.prevGamepadTrigger = true;
                        this.raycaster.setFromCamera(this.ndcCenter, this.camera);
                        const gh = this.raycaster.intersectObjects(this.builtDna.raycastTargets, false);
                        if (gh.length > 0) this.triggerComponentSelect(gh[0]);
                    } else if (!pressed) {
                        this.prevGamepadTrigger = false;
                    }
                    break;
                }
            } catch {
                // ignore
            }
        }

        // Background ambient drift
        this.bgParticles.rotation.y += dt * 0.03;
        this.bgOrbsGroup.rotation.y += dt * 0.012;
        if (this.vrRig.envGroup.visible) this.vrRig.domeWire.rotation.y += dt * 0.018;

        // XR / VR Raycasting, Hand Tracking & Gaze Dwell
        if ((this.state.isVrModeActive || this.state.isVrGameActive || this.renderer.xr.isPresenting) && this.builtDna) {
            this.updateVrPointer(now, rawDeltaMs, dt, gamepadCount, xrFrame);
        } else {
            this.vrRig.hitMarker.visible = false;
        }

        // Live WebXR Present Path
        if (this.renderer.xr.isPresenting) {
            if (this.currentViewOffsetY !== 0) {
                this.currentViewOffsetY = 0;
                this.camera.clearViewOffset();
                this.camera.updateProjectionMatrix();
            }
            this.syncXrPlanes(true, this.xrSession);
            const gl = this.renderer.getContext();
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.depthMask(true);
            this.renderer.render(this.scene, this.camera);
            this.emitTelemetry(now, startPerf);
            return;
        }

        // Live Auto-Focus Tracking (follows exact clicked nucleotide through tilted rotation, morphs, unzip & replication!)
        if (this.focusedAnchor) {
            const fa = this.focusedAnchor;
            if (fa.targetObj.parent || fa.targetObj === this.dnaContainer) {
                this.dnaContainer.updateMatrixWorld(true);
                fa.targetObj.updateMatrixWorld(true);
                this.tempVec.copy(fa.localOffset).applyMatrix4(fa.targetObj.matrixWorld);
                const lim = this.camCtrl.panLimit;
                this.camCtrl.panTarget.set(
                    THREE.MathUtils.clamp(this.tempVec.x, -lim, lim),
                    THREE.MathUtils.clamp(this.tempVec.y, -lim, lim),
                    THREE.MathUtils.clamp(this.tempVec.z, -lim, lim)
                );

                // Keep camera tracking the outward face accurately relative to the tilted helix axis at that height
                const localInDna = this.tempVec2.copy(this.tempVec);
                this.dnaContainer.worldToLocal(localInDna);
                const axisPt = this.tempVec3.set(0, localInDna.y, 0);
                this.dnaContainer.localToWorld(axisPt);
                const rx = this.tempVec.x - axisPt.x;
                const rz = this.tempVec.z - axisPt.z;
                if (this.state.autoRotate && this.activePointers.size === 0) {
                    if (Math.hypot(rx, rz) > 0.35) {
                        const currAngle = Math.atan2(rx, rz);
                        if (fa.prevRadialAngle !== null) {
                            let dAngle = currAngle - fa.prevRadialAngle;
                            if (dAngle > Math.PI) dAngle -= Math.PI * 2;
                            if (dAngle < -Math.PI) dAngle += Math.PI * 2;
                            this.camCtrl.sphericalTarget.theta += dAngle;
                        }
                        fa.prevRadialAngle = currAngle;
                    }
                } else {
                    fa.prevRadialAngle = Math.atan2(rx, rz);
                }
            } else {
                // Target was disposed (e.g. renderMode switch) — release safely
                this.focusedAnchor = null;
            }
        }

        this.camCtrl.update();

        // Dynamic Bokeh DoF focus distance
        if (this.bokehPass && this.profile.allowDof && this.state.dofEnabled) {
            const d = this.camera.position.distanceTo(this.camCtrl.panCurrent);
            this.smoothedFocusDist += (d - this.smoothedFocusDist) * 0.16;
            const u = this.bokehPass.uniforms as any;
            if (u.focus) u.focus.value = this.smoothedFocusDist;
            if (u.aperture) u.aperture.value = this.focusedAnchor ? this.state.dofAperture * 1.4 : this.state.dofAperture * 0.55;
            if (u.maxblur) u.maxblur.value = this.focusedAnchor ? 0.0068 : 0.0020;
        }

        // Stereoscopic SBS vs Normal / Post-Processing Render
        const w = Math.max(this.container.clientWidth || window.innerWidth, 1);
        const h = Math.max(this.container.clientHeight || window.innerHeight, 1);

        // Smoothly apply mobile split-stage vertical offset & narrow-tablet horizontal sidebar offset
        const isStereo = this.state.isVrModeActive && this.state.isStereoLensMode;
        const isSplit = !isStereo && this.state.comparePreset !== 'off' && Boolean(this.compareDna) && !this.state.customPdb;
        const isShortLandscape = h <= 480 && w > h;
        const targetOffsetY = isStereo || isSplit
            ? 0
            : this.bottomSheetFraction > 0.01
                ? h * (this.bottomSheetFraction * 0.48)
                : isShortLandscape
                    ? -Math.round(h * 0.08)
                    : 0;
        const effectiveDir: -1 | 0 | 1 = this.sideOffsetDir !== 0 ? this.sideOffsetDir : this.sideOffsetActive ? 1 : 0;
        const sideFrac = isStereo || isSplit || effectiveDir === 0
            ? 0
            : w <= 960
                ? 0.21
                : w <= 1180
                    ? 0.14
                    : 0;
        const targetOffsetX = -w * sideFrac * effectiveDir;

        if (Math.abs(targetOffsetY - this.currentViewOffsetY) > 0.35 || Math.abs(targetOffsetX - this.currentViewOffsetX) > 0.35) {
            const damp = 1 - Math.exp(-dt * 11);
            this.currentViewOffsetY += (targetOffsetY - this.currentViewOffsetY) * damp;
            this.currentViewOffsetX += (targetOffsetX - this.currentViewOffsetX) * damp;
            if (Math.abs(this.currentViewOffsetY) < 0.4 && Math.abs(this.currentViewOffsetX) < 0.4 && targetOffsetY === 0 && targetOffsetX === 0) {
                this.currentViewOffsetY = 0;
                this.currentViewOffsetX = 0;
                this.camera.clearViewOffset();
            } else {
                this.camera.setViewOffset(w, h, Math.round(this.currentViewOffsetX), Math.round(this.currentViewOffsetY), w, h);
            }
            this.camera.updateProjectionMatrix();
        } else if (targetOffsetY === 0 && targetOffsetX === 0 && (this.currentViewOffsetY !== 0 || this.currentViewOffsetX !== 0)) {
            this.currentViewOffsetY = 0;
            this.currentViewOffsetX = 0;
            this.camera.clearViewOffset();
            this.camera.updateProjectionMatrix();
        }

        // Keep single-helix framing safely inside short landscape (844x390) & compact portrait sheet (360x640 Dogma)
        if (!isSplit) {
            const isCompactPortraitSheet = w <= 768 && h <= 700 && this.bottomSheetFraction >= 0.44;
            const singleScale = isShortLandscape ? 0.72 : isCompactPortraitSheet ? 0.76 : 1.0;
            if (Math.abs(this.dnaContainer.scale.x - singleScale) > 0.005) {
                this.dnaContainer.scale.setScalar(singleScale);
            }
        }

        if (isStereo) {
            const hw = Math.floor(w * 0.5);
            this.camera.clearViewOffset();
            this.camera.aspect = hw / Math.max(h, 1);
            this.camera.updateProjectionMatrix();
            this.stereoCamera.update(this.camera);
            this.renderer.setScissorTest(true);
            this.renderer.setScissor(0, 0, hw, h);
            this.renderer.setViewport(0, 0, hw, h);
            this.renderer.render(this.scene, this.stereoCamera.cameraL);
            this.renderer.setScissor(hw, 0, w - hw, h);
            this.renderer.setViewport(hw, 0, w - hw, h);
            this.renderer.render(this.scene, this.stereoCamera.cameraR);
            this.renderer.setScissorTest(false);
            this.renderer.setViewport(0, 0, w, h);
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
        } else if (isSplit && this.compareDna) {
            // Single-renderer Dual Helix Split View (fixes Three.js setViewOffset half-width aspect!)
            const hw = Math.floor(w * 0.5);
            const halfAspect = hw / Math.max(h, 1);
            let fitScale = 0.88;
            let cmpOffsetY = -Math.round(h * 0.05);
            if (h <= 460) {
                fitScale = 0.60;
                cmpOffsetY = -Math.round(h * 0.14);
            } else if (h <= 760) {
                fitScale = 0.72;
                cmpOffsetY = -Math.round(h * 0.09);
            } else if (halfAspect < 0.55) {
                fitScale = 0.72;
                cmpOffsetY = Math.round(h * (this.bottomSheetFraction * 0.28) - h * 0.04);
            }

            const prevAspect = this.camera.aspect;
            this.dnaContainer.scale.setScalar(fitScale);
            this.compareContainer.scale.setScalar(fitScale);
            this.compareContainer.rotation.copy(this.dnaContainer.rotation);

            const cmpRenderState: EngineState = {
                ...this.state,
                conformation: this.state.comparePreset === 'B_vs_Z' ? 'Z' : this.state.comparePreset === 'B_vs_A' ? 'A' : 'B',
                condition: this.state.comparePreset === 'normal_vs_uv' ? 'thymine_dimer' : 'normal',
                assemblyMode: 'assembled',
                builderFilledCount: null,
                highlightedCodonIndex: null
            };
            this.compareDna.updateFrame(now, dt, cmpRenderState, this.pairMeltProbs);

            // Scope viewOffset strictly to half-width hw so projection aspect stays mathematically exact!
            this.camera.setViewOffset(hw, h, 0, cmpOffsetY, hw, h);
            this.camera.aspect = halfAspect;
            this.camera.updateProjectionMatrix();
            this.renderer.setScissorTest(true);

            // Left viewport: primary DNA
            this.dnaContainer.visible = true;
            this.compareContainer.visible = false;
            this.renderer.setScissor(0, 0, hw, h);
            this.renderer.setViewport(0, 0, hw, h);
            this.renderer.render(this.scene, this.camera);

            // Right viewport: comparison DNA (synchronized rotation & zoom!)
            this.dnaContainer.visible = false;
            this.compareContainer.visible = true;
            this.renderer.setScissor(hw, 0, w - hw, h);
            this.renderer.setViewport(hw, 0, w - hw, h);
            this.renderer.render(this.scene, this.camera);

            this.dnaContainer.visible = true;
            this.compareContainer.visible = false;
            this.renderer.setScissorTest(false);
            this.renderer.setViewport(0, 0, w, h);
            if (Math.abs(this.currentViewOffsetX) > 0.4 || Math.abs(this.currentViewOffsetY) > 0.4) {
                this.camera.setViewOffset(w, h, Math.round(this.currentViewOffsetX), Math.round(this.currentViewOffsetY), w, h);
            } else {
                this.camera.clearViewOffset();
            }
            this.camera.aspect = prevAspect;
            this.camera.updateProjectionMatrix();
        } else if (this.composer && ((this.state.bloomEnabled && this.themeBlend < 0.92) || this.state.dofEnabled)) {
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }

        // Direct-DOM 3D Annotations (ZERO React re-renders per frame!)
        this.projectAnnotationsDirect(w, h);

        // Direct-DOM 3D Measurement pin/ruler overlay
        if (this.measurementUpdater) {
            const hideMeasure = this.state.sceneTheme !== 'lab' || this.state.comparePreset !== 'off' || this.renderer.xr.isPresenting;
            this.measurementTool.group.visible = !hideMeasure;
            if (hideMeasure) {
                this.measurementUpdater({ active: false, mode: this.state.measureMode, unit: this.state.measureUnit, pins: [], badge: null });
            } else {
                this.dnaContainer.updateMatrixWorld(false);
                this.measurementUpdater(this.measurementTool.projectOverlay(this.camera, this.dnaContainer.matrixWorld, w, h));
            }
        }

        // Adaptive DPR & Telemetry
        this.emitTelemetry(now, startPerf);
    };

    private updateVrPointer(now: number, rawDeltaMs: number, dt: number, gamepadCount: number, xrFrame?: XRFrame): void {
        if (!this.builtDna) return;
        let hit: THREE.Intersection | null = null;
        let mode: 'controller_ray' | 'gaze_dwell' | 'gamepad_ray' | 'hand_pinch' | 'hand_direct' =
            gamepadCount > 0 ? 'gamepad_ray' : 'gaze_dwell';
        let activeHand: 'left' | 'right' | 'none' = 'none';
        let runtimeProfile: XrRuntimeProfile = gamepadCount > 0 ? 'gamepad' : 'gaze';
        let ctrlCount = gamepadCount;
        let isHandTracking = false;
        let handGesture: XrHandGestureState = 'none';
        let pinchStrength = 0;
        let pinchDistanceMm = 65;

        if (this.renderer.xr.isPresenting && this.xrSession) {
            const r = this.xrInput.updateFrame(
                this.xrSession,
                xrFrame,
                now,
                dt,
                this.state.vrLocomotionMode === 'snap',
                this.snapCooldown
            );
            hit = r.hit;
            ctrlCount = r.ctrlCount;
            activeHand = r.chosenSlot.handedness;
            runtimeProfile = r.chosenSlot.runtimeProfile;
            isHandTracking = r.chosenHand.isHandTracking;
            handGesture = r.chosenHand.gesture;
            pinchStrength = r.chosenHand.pinchStrength;
            pinchDistanceMm = r.chosenHand.pinchDistanceMm;
            if (isHandTracking) mode = r.isDirectHand ? 'hand_direct' : 'hand_pinch';
            else if (hit) mode = 'controller_ray';
        }

        if (!hit && this.activePointers.size === 0) {
            const activeCam = this.renderer.xr.isPresenting ? this.renderer.xr.getCamera() : this.camera;
            this.raycaster.setFromCamera(this.ndcCenter, activeCam);
            const gHits = this.raycaster.intersectObjects(this.builtDna.raycastTargets, false);
            if (gHits.length > 0) hit = gHits[0];
        }

        const dwellDur = this.gameState.active ? 820 : 1150;
        if (hit) {
            const meta = this.builtDna.getMetaFromIntersection(hit);
            const hKey = meta?.type || null;
            if (hKey) {
                this.vrRig.hitMarker.visible = true;
                this.vrRig.hitMarker.position.copy(hit.point);
                if (this.renderer.xr.isPresenting) {
                    this.renderer.xr.getCamera().getWorldPosition(this.tempCamWorld);
                    this.vrRig.orientRingTowardWorld(this.vrRig.hitRing, this.tempCamWorld);
                } else {
                    this.vrRig.orientRingTowardWorld(this.vrRig.hitRing, this.camera.position);
                }
                if (this.dwellHoveredKey === hKey) {
                    this.dwellMs += Math.min(rawDeltaMs, 50);
                } else {
                    this.dwellHoveredKey = hKey;
                    this.dwellMs = 0;
                    this.dwellTriggered = false;
                    vrSound.playHoverTick();
                }
                const pct = THREE.MathUtils.clamp(this.dwellMs / dwellDur, 0, 1);
                this.vrRig.hitRing.scale.setScalar(0.65 + pct * 0.65);
                if (pct >= 1 && !this.dwellTriggered) {
                    this.dwellTriggered = true;
                    this.triggerComponentSelect(hit);
                } else {
                    this.vrRig.updateHoloCard(this.state.selectedComponentKey, hKey, pct, this.gameState);
                }
                if (now - this.lastVrPtrEmit > 110) {
                    this.lastVrPtrEmit = now;
                    this.callbacks.onUpdateVrPointer({
                        hoveredKey: hKey,
                        dwellProgress: Number(pct.toFixed(2)),
                        interactionMode: mode,
                        activeDeviceProfile: this.renderer.xr.isPresenting ? 'webxr_6dof' : gamepadCount > 0 ? 'gamepad_6dof' : this.lastGyroAlpha !== null ? 'gyro_3dof' : 'desktop_kb_mouse',
                        controllerCount: ctrlCount,
                        activeHand,
                        runtimeProfile,
                        isHandTracking,
                        handGesture,
                        pinchStrength,
                        pinchDistanceMm
                    });
                }
            }
        } else {
            this.vrRig.hitMarker.visible = false;
            if (this.dwellHoveredKey !== null || (isHandTracking && now - this.lastVrPtrEmit > 160)) {
                this.dwellHoveredKey = null;
                this.dwellMs = 0;
                this.dwellTriggered = false;
                this.lastVrPtrEmit = now;
                this.vrRig.updateHoloCard(this.state.selectedComponentKey, null, 0, this.gameState);
                this.callbacks.onUpdateVrPointer({
                    hoveredKey: null,
                    dwellProgress: 0,
                    interactionMode: mode,
                    activeDeviceProfile: this.renderer.xr.isPresenting ? 'webxr_6dof' : gamepadCount > 0 ? 'gamepad_6dof' : this.lastGyroAlpha !== null ? 'gyro_3dof' : 'desktop_kb_mouse',
                    controllerCount: ctrlCount,
                    activeHand,
                    runtimeProfile,
                    isHandTracking,
                    handGesture,
                    pinchStrength,
                    pinchDistanceMm
                });
            }
        }

        // Position HoloCard & leader line
        if (this.renderer.xr.isPresenting) {
            this.vrRig.inspectorCardGroup.scale.setScalar(0.095);
            this.vrRig.inspectorCardGroup.position.set(
                this.vrRig.rigGroup.position.x - 1.05,
                this.vrRig.rigGroup.position.y + 1.48,
                this.vrRig.rigGroup.position.z - 2.15
            );
            this.renderer.xr.getCamera().getWorldPosition(this.tempCamWorld);
            this.vrRig.inspectorCardGroup.lookAt(this.tempCamWorld);
        } else {
            this.vrRig.inspectorCardGroup.scale.setScalar(1.0);
            const az = this.camCtrl.sphericalCurrent.theta - 0.52;
            this.vrRig.inspectorCardGroup.position.set(Math.sin(az) * 20.5, this.camCtrl.panCurrent.y + 1.2, Math.cos(az) * 20.5);
            this.vrRig.inspectorCardGroup.lookAt(this.camera.position);
        }
        const lp = this.vrRig.leaderLineGeo.attributes.position as THREE.BufferAttribute;
        lp.setXYZ(0, this.vrRig.inspectorCardGroup.position.x, this.vrRig.inspectorCardGroup.position.y, this.vrRig.inspectorCardGroup.position.z);
        if (this.vrRig.hitMarker.visible) lp.setXYZ(1, this.vrRig.hitMarker.position.x, this.vrRig.hitMarker.position.y, this.vrRig.hitMarker.position.z);
        else if (this.vrRig.beaconGroup.visible) lp.setXYZ(1, this.vrRig.beaconGroup.position.x, this.vrRig.beaconGroup.position.y, this.vrRig.beaconGroup.position.z);
        else lp.setXYZ(1, this.camCtrl.panCurrent.x, this.camCtrl.panCurrent.y, this.camCtrl.panCurrent.z);
        lp.needsUpdate = true;
    }

    private projectAnnotationsDirect(w: number, h: number): void {
        if (!this.annotationUpdater || !this.builtDna) return;
        const hide =
            !this.state.labelsVisible ||
            this.state.assemblyMode !== 'assembled' ||
            this.state.comparePreset !== 'off' ||
            this.state.measureMode !== 'off' ||
            Boolean(this.state.clipPlane?.enabled) ||
            (this.state.isVrModeActive && this.state.isStereoLensMode) ||
            this.state.customPdb !== null;

        if (hide) {
            this.annotationUpdater({});
            return;
        }

        const isMob = w <= 768;
        const m = isMob ? 0.55 : w <= 1180 ? 0.82 : 1.08;
        const offsets: Record<string, [number, number]> = {
            majorGroove: [-175 * m, -58 * m],
            minorGroove: [-175 * m, 52 * m],
            backbone: [62 * m, -12 * m],
            atPair: [66 * m, -64 * m],
            cgPair: [66 * m, 58 * m],
            metricDiameter2: [58 * m, -108 * m],
            metricRise2: [-185 * m, 108 * m],
            metricPitch2: [-190 * m, -118 * m],
            strand1Top: [-95 * m, -36 * m],
            strand1Bottom: [-95 * m, 24 * m],
            strand2Top: [62 * m, -36 * m],
            strand2Bottom: [62 * m, 24 * m]
        };

        const out: Record<string, { x: number; y: number; visible: boolean }> = {};
        const targets = this.builtDna.annotationTargets;
        this.dnaContainer.updateMatrixWorld(false);
        const minX = isMob ? 8 : this.annotationInsets ? Math.max(12, this.annotationInsets.left) : 372;
        const rightReserve = isMob ? 120 : this.annotationInsets ? Math.max(210, this.annotationInsets.right + 195) : 210;
        const maxX = Math.max(minX, w - rightReserve);
        const minY = isMob ? 62 : 84;
        const maxY = Math.max(minY, h - (isMob ? 74 : 68));

        for (const key in targets) {
            this.tempVec.copy(targets[key]).applyMatrix4(this.dnaContainer.matrixWorld).project(this.camera);
            const [ox, oy] = offsets[key] || [0, 0];
            let x = (this.tempVec.x * 0.5 + 0.5) * w + ox;
            let y = (-(this.tempVec.y * 0.5) + 0.5) * h + oy;
            x = Math.max(minX, Math.min(maxX, x));
            y = Math.max(minY, Math.min(maxY, y));
            out[key] = { x, y, visible: this.tempVec.z <= 1.0 && this.tempVec.z >= -1.0 };
        }

        // Fast anti-overlap vertical relaxation so nearby labels never stack on top of each other
        const minGapY = isMob ? 30 : 50;
        const xThreshold = isMob ? 130 : 230;
        const visKeys = Object.keys(out).filter(k => out[k].visible && !k.startsWith('metricDiameter1') && !k.startsWith('metricRise1') && !k.startsWith('metricPitch1'));
        visKeys.sort((a, b) => out[a].y - out[b].y);
        for (let i = 1; i < visKeys.length; i++) {
            for (let j = i - 1; j >= 0; j--) {
                const curr = out[visKeys[i]];
                const prev = out[visKeys[j]];
                if (Math.abs(curr.x - prev.x) < xThreshold && curr.y - prev.y < minGapY) {
                    curr.y = Math.min(maxY, prev.y + minGapY);
                }
            }
        }
        this.annotationUpdater(out);
    }

    private emitTelemetry(now: number, startPerf: number): void {
        const execMs = Math.max(0.5, performance.now() - startPerf);
        this.smoothedGpuMs = this.smoothedGpuMs * 0.85 + execMs * 0.15;
        const fps = Math.round(THREE.MathUtils.clamp(1000 / Math.max(this.smoothedIntervalMs, 6.5), 10, 120));

        // Adaptive DPR Scaling when qualitySetting === 'auto' (keeps mobile/tablets silky smooth!)
        if (this.state.qualitySetting === 'auto' && !this.renderer.xr.isPresenting && !this.autoTierInfo.softwareGl) {
            const dt = Math.min(0.1, this.smoothedIntervalMs / 1000);
            if (fps < 40) {
                this.lowFpsAccumSec += dt;
                this.highFpsAccumSec = 0;
                if (this.lowFpsAccumSec > 1.8 && this.currentDpr > this.profile.minDpr + 0.05) {
                    this.currentDpr = Math.max(this.profile.minDpr, Number((this.currentDpr - 0.15).toFixed(2)));
                    this.renderer.setPixelRatio(this.currentDpr);
                    this.lowFpsAccumSec = 0;
                }
            } else if (fps > 56) {
                this.highFpsAccumSec += dt;
                this.lowFpsAccumSec = 0;
                if (this.highFpsAccumSec > 3.5 && this.currentDpr < this.profile.maxDpr - 0.05) {
                    this.currentDpr = Math.min(this.profile.maxDpr, Number((this.currentDpr + 0.1).toFixed(2)));
                    this.renderer.setPixelRatio(this.currentDpr);
                    this.highFpsAccumSec = 0;
                }
            }
        }

        if ((this.state.isVrModeActive || this.renderer.xr.isPresenting) && now - this.lastVrPerfEmit > 480) {
            this.lastVrPerfEmit = now;
            const latencyMs = Number(THREE.MathUtils.clamp(this.smoothedIntervalMs * 0.55 + this.smoothedGpuMs + 2.2, 6.0, 48.0).toFixed(1));
            this.callbacks.onUpdateVrPerformance({ latencyMs, fps });
        }

        if (now - this.lastPerfEmit > 650) {
            this.lastPerfEmit = now;
            const info = this.renderer.info;
            this.callbacks.onUpdatePerfStats({
                fps,
                frameMs: Number(this.smoothedGpuMs.toFixed(1)),
                dpr: Number(this.currentDpr.toFixed(2)),
                drawCalls: info.render.calls,
                triangles: info.render.triangles,
                effectiveTier: this.profile.tier,
                deviceFormFactor: detectDeviceFormFactor(),
                renderModeObjects: this.builtDna?.objectCount ?? 0
            });
        }
    }

    private syncGeometryKit(): void {
        const res = resolveRenderPipeline(
            this.state.sceneTheme,
            this.state.labDetailMode,
            this.profile.tier,
            this.state.isVrModeActive
        );
        const wantsBlender = res.wantsBlenderAssets;

        if (wantsBlender && !this.blenderAssets && !this.blenderLoading) {
            this.blenderLoading = true;
            loadBlenderCoreAssets().then(assets => {
                this.blenderLoading = false;
                if (this.disposed || !assets) return;
                this.blenderAssets = assets;
                this.syncGeometryKit();
            });
        }
        if (wantsBlender && !this.labVisualBundle && !this.labVisualsLoading) {
            this.labVisualsLoading = true;
            loadLabVisualBundle(this.renderer).then(bundle => {
                this.labVisualsLoading = false;
                if (this.disposed || !bundle) return;
                this.labVisualBundle = bundle;
                this.syncGeometryKit();
            });
        }

        const desiredSource: 'procedural' | 'blender' = wantsBlender && this.blenderAssets ? 'blender' : 'procedural';
        const desiredEnv: 'room' | 'lab_hdr' = desiredSource === 'blender' && this.labVisualBundle ? 'lab_hdr' : 'room';
        const useMaps = desiredSource === 'blender' ? (this.labVisualBundle?.maps ?? null) : null;

        if (desiredEnv !== this.activeEnvSource) {
            this.activeEnvSource = desiredEnv;
            this.scene.environment = desiredEnv === 'lab_hdr' && this.labVisualBundle
                ? this.labVisualBundle.envTexture
                : this.envTexture;
            this.renderer.domElement.dataset.envSource = desiredEnv;
            // Re-apply blender shading whenever lab maps arrive after GLBs
            this.matBanks[0].setBlenderShading(desiredSource === 'blender', useMaps);
            this.matBanks[1].setBlenderShading(desiredSource === 'blender', useMaps);
            this.compareMatBank?.setBlenderShading(desiredSource === 'blender', useMaps);
        }

        if (desiredSource === this.activeGeomSource) return;

        this.activeGeomSource = desiredSource;
        const activePipeline = desiredSource === 'blender' ? 'blender_hd' : 'three_procedural';
        this.geos = desiredSource === 'blender' && this.blenderAssets
            ? createBlenderPatchedKit(this.baseGeos, this.blenderAssets, this.state.conformation === 'A' ? 'c3endo' : 'c2endo')
            : this.baseGeos;
        this.renderer.domElement.dataset.geomSource = desiredSource;
        this.renderer.domElement.dataset.pipeline = activePipeline;
        this.callbacks.onPipelineChanged?.(activePipeline);
        this.matBanks[0].setBlenderShading(desiredSource === 'blender', useMaps);
        this.matBanks[1].setBlenderShading(desiredSource === 'blender', useMaps);
        this.compareMatBank?.setBlenderShading(desiredSource === 'blender', useMaps);
        this.lastCompareKey = '';
        this.rebuildDnaIfNeeded(true);
    }

    public dispose(): void {
        this.disposed = true;
        this.disposed = true;
        this.xrRequestToken++;
        this.renderer.setAnimationLoop(null);
        this.pulseCancelTimers.forEach(t => window.clearTimeout(t));
        this.pulseCancelTimers.clear();

        if (this.xrSession) {
            this.xrSession.end().catch(() => {});
            this.xrSession = null;
        }

        const dom = this.renderer.domElement;
        dom.removeEventListener('webglcontextlost', this.onContextLost);
        dom.removeEventListener('webglcontextrestored', this.onContextRestored);
        dom.removeEventListener('contextmenu', this.handleContextMenu);
        dom.removeEventListener('pointerdown', this.handlePointerDown);
        dom.removeEventListener('pointermove', this.handlePointerMove);
        dom.removeEventListener('pointerup', this.handlePointerUp);
        dom.removeEventListener('pointercancel', this.handlePointerUp);
        dom.removeEventListener('wheel', this.handleWheel);
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
        this.renderer.xr.removeEventListener('sessionstart', this.onSessionStart);
        this.renderer.xr.removeEventListener('sessionend', this.onSessionEnd);
        this.resizeObserver?.disconnect();
        window.removeEventListener('resize', this.handleResize);

        this.outgoingDna?.dispose();
        this.builtDna?.dispose();
        this.disposeCompareDna();
        this.xrInput.dispose();
        this.vrRig.dispose();

        // Dispose sky dome, background orbs & particles completely
        this.studySkyDome.geometry.dispose();
        (this.studySkyDome.material as THREE.Material).dispose();
        this.studySkyTex.dispose();
        this.bgOrbsGroup.children.forEach(ch => {
            const m = ch as THREE.Mesh;
            m.geometry?.dispose();
            (m.material as THREE.Material)?.dispose();
        });
        this.bgParticles.geometry.dispose();
        this.bgParticleMat.dispose();
        this.particleDotTex.dispose();

        this.scanRing.geometry.dispose();
        (this.scanRing.material as THREE.Material).dispose();
        this.clipGuideDisc.geometry.dispose();
        (this.clipGuideDisc.material as THREE.Material).dispose();
        this.clipGuideBorder.geometry.dispose();
        (this.clipGuideBorder.material as THREE.Material).dispose();
        this.measurementTool.dispose();
        this.baseGeos.dispose();
        this.matBanks[0].dispose();
        this.matBanks[1].dispose();
        this.pbrTextures.dispose();
        this.envTexture?.dispose();
        this.disposePostProcessing();

        if (dom.parentElement === this.container) {
            this.container.removeChild(dom);
        }
        this.renderer.dispose();
    }
}
