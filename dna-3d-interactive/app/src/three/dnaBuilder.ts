import * as THREE from 'three';
import {
    ConformationType,
    FilterComponentType,
    ParsedPdbStructure
} from '../types/dna';
import { COMPLEMENT_MAP, CONFORMATIONS } from '../data/dnaData';
import { getRnaPairForTemplate, RnaBase } from '../science/geneticCode';
import { sanitizeSequence } from '../science/thermodynamics';
import { QualityProfile } from '../utils/deviceProfile';
import { DnaMaterialBank, ELEMENT_HEX, potentialToColor, setBucketMaterialOpacity } from './materials';
import { DnaGeometryKit, getLocalNucleotideAtoms } from './dnaGeometries';
import { BuiltDnaHandle, EngineState, TransitionPose, TransitionStatus } from './types';

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS_KINK = new THREE.Vector3(0, 0, 1);
const TEMP_MAT4 = new THREE.Matrix4();
const TEMP_QUAT = new THREE.Quaternion();
const TEMP_VEC = new THREE.Vector3();
const TEMP_VEC2 = new THREE.Vector3();
const TEMP_VEC3 = new THREE.Vector3();
const TEMP_SCALE = new THREE.Vector3();
const TEMP_COLOR = new THREE.Color();
const TEMP_DIR = new THREE.Vector3();
const TEMP_UP = new THREE.Vector3();
const TEMP_X = new THREE.Vector3();
const TEMP_Y = new THREE.Vector3();
const TEMP_BASIS = new THREE.Matrix4();

const CPK_RADIUS: Record<string, number> = {
    C: 0.44, N: 0.42, O: 0.40, P: 0.50, H: 0.28, S: 0.48, MG: 0.52, NA: 0.48, CL: 0.46
};

// Strictly monotonic low-Reynolds viscous easing (zero bouncy/rubbery overshoot!)
function easeInOutSine(t: number): number {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return -(Math.cos(Math.PI * x) - 1) * 0.5;
}

function easeInOutCubic(t: number): number {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function confSnapshot(id: ConformationType) {
    const c = CONFORMATIONS[id] || CONFORMATIONS.B;
    return {
        id,
        radius: c.radius,
        heightStep: c.heightStep,
        angleStep: c.angleStep,
        majorMinorOffset: c.majorMinorOffset,
        tilt: c.tilt,
        propeller: c.propeller,
        zigzagAmount: c.zigzag ? 1 : 0
    };
}

function makeDefaultPose(state: EngineState): TransitionPose {
    const snap = confSnapshot(state.conformation);
    return {
        fromConf: { ...snap },
        toConf: { ...snap },
        confWaveProgress: 1,
        unzipProgress: state.assemblyMode === 'unzipped' ? 1 : 0,
        explodeProgress: state.assemblyMode === 'exploded' ? 1 : 0,
        meltProgress: state.assemblyMode === 'melting' ? 1 : 0,
        replicationProgress: state.assemblyMode === 'replication' ? 0.01 : 0,
        transcriptionProgress: state.assemblyMode === 'transcription' ? 0.01 : 0,
        kinkAlpha: state.condition === 'thymine_dimer' ? 1 : 0,
        nerRepairProgress: 0,
        intercalateAlpha: state.condition === 'intercalation' ? 1 : 0,
        methylAlpha: state.condition === 'methylation' ? 1 : 0,
        thermalPhase: 0
    };
}

function registerBucket(map: Map<string, THREE.Material[]>, key: string, mat: THREE.Material | null | undefined): void {
    if (!mat) return;
    let arr = map.get(key);
    if (!arr) {
        arr = [];
        map.set(key, arr);
    }
    if (!arr.includes(mat)) arr.push(mat);
}

function registerAnchor(
    anchors: Map<string, Array<{ position: THREE.Vector3; pairIndex: number; strand: 0 | 1 | 2 }>>,
    key: string,
    pos: THREE.Vector3,
    pairIndex: number,
    strand: 0 | 1 | 2
): void {
    let list = anchors.get(key);
    if (!list) {
        list = [];
        anchors.set(key, list);
    }
    list.push({ position: pos.clone(), pairIndex, strand });
}

function mapResidueToBase(resName: string): string {
    const r = resName.toUpperCase();
    if (r === 'DA' || r === 'A') return 'A';
    if (r === 'DT' || r === 'T') return 'T';
    if (r === 'DG' || r === 'G') return 'G';
    if (r === 'DC' || r === 'C') return 'C';
    if (r === 'MG') return 'ion_mg';
    if (r === 'HOH') return 'water_hydration';
    return 'backbone';
}

function mapElementToKey(el: string): string {
    const e = el.toUpperCase();
    if (e === 'C') return 'C_atom';
    if (e === 'N') return 'N_atom';
    if (e === 'O') return 'O_atom';
    if (e === 'P') return 'P_atom';
    if (e === 'H') return 'H_atom';
    if (e === 'MG') return 'ion_mg';
    return 'C_atom';
}

interface DynamicRibbonChain {
    inst: THREE.InstancedMesh;
    maxSegments: number;
    radius: number;
    update: (controlPoints: THREE.Vector3[], scaleRad?: number) => void;
    updateSubset: (controlPoints: THREE.Vector3[], showFlags: number[], scaleRad?: number) => void;
}

function createDynamicRibbonChain(
    numPairs: number,
    subDivs: number,
    radius: number,
    mat: THREE.Material,
    unitCyl: THREE.BufferGeometry
): DynamicRibbonChain {
    const maxSegments = Math.max(1, (numPairs - 1) * subDivs);
    const inst = new THREE.InstancedMesh(unitCyl, mat, maxSegments);
    inst.frustumCulled = false;
    inst.renderOrder = 11;

    const initPts = Array.from({ length: Math.max(2, numPairs) }, (_, i) => new THREE.Vector3(0, i, 0));
    const curve = new THREE.CatmullRomCurve3(initPts);
    const pPrev = new THREE.Vector3();
    const pCurr = new THREE.Vector3();

    const writeSeg = (idx: number, pA: THREE.Vector3, pB: THREE.Vector3, r: number) => {
        TEMP_DIR.subVectors(pB, pA);
        const len = TEMP_DIR.length();
        if (len < 0.0005 || r < 0.002) {
            TEMP_MAT4.makeScale(0, 0, 0);
            inst.setMatrixAt(idx, TEMP_MAT4);
            return;
        }
        TEMP_VEC3.copy(pA).addScaledVector(TEMP_DIR, 0.5);
        TEMP_QUAT.setFromUnitVectors(UP_AXIS, TEMP_DIR.divideScalar(len));
        TEMP_SCALE.set(r, len * 1.12, r);
        TEMP_MAT4.compose(TEMP_VEC3, TEMP_QUAT, TEMP_SCALE);
        inst.setMatrixAt(idx, TEMP_MAT4);
    };

    const update = (controlPoints: THREE.Vector3[], scaleRad = 1) => {
        if (controlPoints.length < 2) {
            inst.count = 0;
            return;
        }
        for (let i = 0; i < controlPoints.length && i < curve.points.length; i++) {
            curve.points[i].copy(controlPoints[i]);
        }
        inst.count = maxSegments;
        curve.getPoint(0, pPrev);
        for (let s = 1; s <= maxSegments; s++) {
            curve.getPoint(Math.min(1, s / maxSegments), pCurr);
            writeSeg(s - 1, pPrev, pCurr, radius * scaleRad);
            pPrev.copy(pCurr);
        }
        inst.instanceMatrix.needsUpdate = true;
    };

    const updateSubset = (controlPoints: THREE.Vector3[], showFlags: number[], scaleRad = 1) => {
        if (controlPoints.length < 2) {
            inst.count = 0;
            return;
        }
        for (let i = 0; i < controlPoints.length && i < curve.points.length; i++) {
            curve.points[i].copy(controlPoints[i]);
        }
        inst.count = maxSegments;
        let anyVisible = false;
        curve.getPoint(0, pPrev);
        for (let s = 1; s <= maxSegments; s++) {
            const t = s / maxSegments;
            curve.getPoint(Math.min(1, t), pCurr);
            const pIdx = Math.min(showFlags.length - 1, Math.floor(t * (controlPoints.length - 1)));
            const vis = showFlags[pIdx] ?? 0;
            // For Okazaki segments: only bridge when BOTH endpoints are docked!
            const nextIdx = Math.min(showFlags.length - 1, pIdx + 1);
            const segVis = Math.min(vis, showFlags[nextIdx] ?? vis);
            if (segVis > 0.15) {
                anyVisible = true;
                writeSeg(s - 1, pPrev, pCurr, radius * scaleRad * segVis);
            } else {
                TEMP_MAT4.makeScale(0, 0, 0);
                inst.setMatrixAt(s - 1, TEMP_MAT4);
            }
            pPrev.copy(pCurr);
        }
        inst.visible = anyVisible;
        inst.instanceMatrix.needsUpdate = true;
    };

    return { inst, maxSegments, radius, update, updateSubset };
}

export function buildPdbScene(
    pdb: ParsedPdbStructure,
    state: EngineState,
    mats: DnaMaterialBank,
    geos: DnaGeometryKit
): BuiltDnaHandle {
    const root = new THREE.Group();
    const ionGroup = new THREE.Group();
    root.add(ionGroup);

    const ownedGeos: THREE.BufferGeometry[] = [];
    const bucketMaterials = new Map<string, THREE.Material[]>();
    const focusAnchors = new Map<string, Array<{ position: THREE.Vector3; pairIndex: number; strand: 0 | 1 | 2 }>>();
    const raycastTargets: THREE.Object3D[] = [];
    const atomMeta: Array<{ type: string; label: string; pairIndex: number; strand: 0 | 1 | 2; pos: THREE.Vector3; mesh: THREE.Object3D }> = [];

    const scaleFactor = 18.0 / Math.max(pdb.radius, 4.0);
    const [cx, cy, cz] = pdb.center;
    const scaledPositions = pdb.atoms.map(a =>
        new THREE.Vector3((a.x - cx) * scaleFactor, (a.y - cy) * scaleFactor, (a.z - cz) * scaleFactor)
    );
    let minY = Infinity, maxY = -Infinity;
    scaledPositions.forEach(p => {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
    });
    if (!Number.isFinite(minY)) { minY = -12; maxY = 12; }

    const isCpk = state.renderMode === 'cpk';
    const isElectro = state.renderMode === 'electrostatic';
    const isBs = state.renderMode === 'ballstick' || state.renderMode === 'bio';

    const atomBuckets = new Map<string, number[]>();
    pdb.atoms.forEach((a, idx) => {
        const key = mapResidueToBase(a.resName);
        const bk = key === 'A' || key === 'T' || key === 'G' || key === 'C' ? key : 'backbone';
        if (!atomBuckets.has(bk)) atomBuckets.set(bk, []);
        atomBuckets.get(bk)!.push(idx);
    });

    const instanceLookup = new Map<THREE.Object3D, number[]>();
    let objectCount = 0;

    atomBuckets.forEach((indices, bk) => {
        const matKey = (bk === 'A' || bk === 'T' || bk === 'G' || bk === 'C' || bk === 'backbone') ? bk : 'backbone';
        const mat = mats.instancedAtom[matKey];
        registerBucket(bucketMaterials, matKey, mat);

        const inst = new THREE.InstancedMesh(geos.sphereLow, mat, indices.length);
        const globalIdxList: number[] = [];
        indices.forEach((atomIdx, i) => {
            const a = pdb.atoms[atomIdx];
            const pos = scaledPositions[atomIdx];
            const baseR = isCpk ? (CPK_RADIUS[a.element] ?? 0.44) * scaleFactor * 2.2 : isElectro ? 0.52 * scaleFactor * 2.0 : 0.24 * scaleFactor * 1.4;
            TEMP_MAT4.compose(pos, TEMP_QUAT.identity(), TEMP_SCALE.setScalar(THREE.MathUtils.clamp(baseR, 0.14, 1.35)));
            inst.setMatrixAt(i, TEMP_MAT4);
            if (isElectro) potentialToColor(a.charge, TEMP_COLOR);
            else TEMP_COLOR.setHex(ELEMENT_HEX[a.element] ?? 0x94a3b8);
            inst.setColorAt(i, TEMP_COLOR);

            const typeKey = a.isHetatm && a.resName === 'MG' ? 'ion_mg' : a.isHetatm && a.resName === 'HOH' ? 'water_hydration' : mapElementToKey(a.element);
            globalIdxList.push(atomMeta.length);
            atomMeta.push({
                type: typeKey,
                label: `${a.name} · ${a.chainId}:${a.resName}${a.resSeq}`,
                pairIndex: Math.max(0, a.resSeq - 1),
                strand: a.chainId === (pdb.chains[0] || 'A') ? 1 : 2,
                pos,
                mesh: inst
            });
            if (i % 12 === 0) registerAnchor(focusAnchors, typeKey, pos, Math.max(0, a.resSeq - 1), 1);
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        root.add(inst);
        raycastTargets.push(inst);
        instanceLookup.set(inst, globalIdxList);
        objectCount++;
    });

    if ((isBs || !isCpk) && pdb.bonds.length > 0) {
        const mat = mats.instancedBond.backbone;
        registerBucket(bucketMaterials, 'backbone', mat);
        const bondInst = new THREE.InstancedMesh(geos.unitCyl, mat, pdb.bonds.length);
        const diff = new THREE.Vector3();
        pdb.bonds.forEach(([u, v], i) => {
            diff.subVectors(scaledPositions[v], scaledPositions[u]);
            const len = diff.length();
            TEMP_VEC.copy(scaledPositions[u]).addScaledVector(diff, 0.5);
            TEMP_QUAT.setFromUnitVectors(UP_AXIS, diff.normalize());
            TEMP_MAT4.compose(TEMP_VEC, TEMP_QUAT, TEMP_SCALE.set(isElectro ? 0.08 : 0.065, Math.max(len, 0.01), isElectro ? 0.08 : 0.065));
            bondInst.setMatrixAt(i, TEMP_MAT4);
        });
        bondInst.instanceMatrix.needsUpdate = true;
        bondInst.computeBoundingSphere();
        root.add(bondInst);
        objectCount++;
    }

    if (state.renderMode === 'bio' || isElectro) {
        pdb.chains.slice(0, 4).forEach((chainId, cIdx) => {
            const tracePts: THREE.Vector3[] = [];
            pdb.atoms.forEach((a, i) => {
                if (a.chainId === chainId && (a.name === 'P' || a.name === 'CA')) tracePts.push(scaledPositions[i]);
            });
            if (tracePts.length >= 3) {
                const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tracePts), Math.min(200, tracePts.length * 6), 0.24, 10, false);
                ownedGeos.push(tubeGeo);
                const mat = isElectro ? mats.electroBackbone : cIdx === 0 ? mats.backbone : mats.backboneRail;
                registerBucket(bucketMaterials, 'backbone', mat);
                root.add(new THREE.Mesh(tubeGeo, mat));
                objectCount++;
            }
        });
    }

    const applyFilter = (filter: FilterComponentType) => {
        ['A', 'T', 'G', 'C', 'backbone', 'hbond'].forEach(key => {
            const show = filter === 'all' || key === filter;
            (bucketMaterials.get(key) || []).forEach(mat => setBucketMaterialOpacity(mat, show, 1.0, 0.12, false));
        });
    };
    applyFilter(state.filterComponent);

    const savedPose = makeDefaultPose(state);
    return {
        root,
        ionGroup,
        raycastTargets,
        bucketMaterials,
        focusAnchors,
        annotationTargets: {
            majorGroove: new THREE.Vector3(6, 5, 0),
            minorGroove: new THREE.Vector3(6, -5, 0),
            backbone: new THREE.Vector3(-8, 0, 0),
            atPair: new THREE.Vector3(0, 3, 0),
            cgPair: new THREE.Vector3(0, -3, 0),
            metricDiameter2: new THREE.Vector3(10, 0, 0),
            metricRise2: new THREE.Vector3(-8, -6, 0),
            metricPitch2: new THREE.Vector3(-10, 6, 0),
            strand1Top: new THREE.Vector3(-6, 12, 0),
            strand1Bottom: new THREE.Vector3(-6, -12, 0),
            strand2Top: new THREE.Vector3(6, 12, 0),
            strand2Bottom: new THREE.Vector3(6, -12, 0)
        },
        pairCenters: [new THREE.Vector3()],
        pairBaseData: [],
        objectCount,
        pdbAngstromPerUnit: 1 / scaleFactor,
        getVerticalBounds: () => ({ minY: minY - 1.5, maxY: maxY + 1.5 }),
        getMetaFromIntersection: (hit: THREE.Intersection) => {
            const list = instanceLookup.get(hit.object);
            if (list && typeof hit.instanceId === 'number') {
                const meta = atomMeta[list[hit.instanceId]];
                if (meta) {
                    return {
                        type: meta.type,
                        label: meta.label,
                        pairIndex: meta.pairIndex,
                        strand: meta.strand,
                        worldAnchor: meta.pos.clone().applyMatrix4(root.matrixWorld),
                        pulseObj: root
                    };
                }
            }
            return null;
        },
        getCurrentPose: () => ({ ...savedPose, fromConf: { ...savedPose.fromConf }, toConf: { ...savedPose.toConf } }),
        applyInitialPose: () => {},
        setCrossfadeAlpha: (alpha: number) => mats.setGlobalFade(alpha),
        setClipPlane: (plane: THREE.Plane | null) => mats.setClipPlane(plane),
        getTransitionStatus: () => ({ active: false, title: '', stage: '', progress: 1 }),
        updateFrame: () => {},
        applyFilter,
        dispose: () => {
            root.traverse(obj => {
                if ((obj as THREE.InstancedMesh).isInstancedMesh) {
                    (obj as THREE.InstancedMesh).dispose();
                }
            });
            ownedGeos.forEach(g => g.dispose());
            root.clear();
        }
    };
}

/**
 * Scientifically faithful, progressively staged DNA animation builder:
 * - Zero hyperbolic particle bursts, zero elastic bounce (low-Reynolds viscous easing!)
 * - Per-pair B-Z / B-A junction propagation wave (3.2 s)
 * - Staged 3-phase Unzip / Annealing (3.6 s, ~38° realistic fork, relaxing ssDNA twist)
 * - Staged 4-phase Semi-Conservative Replication (12.5 s): Leading continuous 5'->3'
 *   with nascent H-bonds + Lagging Okazaki fragments (4-bp segments ligating cleanly!)
 * - Cause-then-effect Condition transitions (CPD crosslink BEFORE 30° bend;
 *   Intercalator cavity opening BEFORE lateral ligand docking; sequential 5-mC)
 */
export function buildProceduralDna(
    state: EngineState,
    mats: DnaMaterialBank,
    geos: DnaGeometryKit,
    profile: QualityProfile
): BuiltDnaHandle {
    const root = new THREE.Group();
    const ionGroup = new THREE.Group();
    root.add(ionGroup);

    const bucketMaterials = new Map<string, THREE.Material[]>();
    const focusAnchors = new Map<string, Array<{ position: THREE.Vector3; pairIndex: number; strand: 0 | 1 | 2 }>>();
    const raycastTargets: THREE.Object3D[] = [];
    const meshMeta = new Map<THREE.Object3D, { type: string; pairIndex: number; strand: 0 | 1 | 2; pulseObj: THREE.Object3D }>();

    const cleanSeq = sanitizeSequence(state.sequence);
    const NUM_PAIRS = cleanSeq.length;
    const midIdx = Math.floor(NUM_PAIRS / 2);
    const renderMode = state.renderMode;
    const condition = state.condition;

    (['A', 'T', 'G', 'C'] as const).forEach(b => {
        registerBucket(bucketMaterials, b, mats.base[b]);
        registerBucket(bucketMaterials, b, mats.ringFill[b]);
        registerBucket(bucketMaterials, b, mats.badge[b]);
        registerBucket(bucketMaterials, b, mats.baseElement[b].N);
        registerBucket(bucketMaterials, b, mats.baseElement[b].O);
        registerBucket(bucketMaterials, b, mats.baseElement[b].H);
        registerBucket(bucketMaterials, b, mats.instancedAtom[b]);
        registerBucket(bucketMaterials, b, mats.instancedBond[b]);
        registerBucket(bucketMaterials, b, mats.electroSlab[b]);
    });
    registerBucket(bucketMaterials, 'backbone', mats.backbone);
    registerBucket(bucketMaterials, 'backbone', mats.backboneRail);
    registerBucket(bucketMaterials, 'backbone', mats.electroBackbone);
    registerBucket(bucketMaterials, 'backbone', mats.sugarNode);
    registerBucket(bucketMaterials, 'backbone', mats.phosphateNode);
    registerBucket(bucketMaterials, 'backbone', mats.sugarFill);
    registerBucket(bucketMaterials, 'backbone', mats.baseElement.backbone.N);
    registerBucket(bucketMaterials, 'backbone', mats.baseElement.backbone.O);
    registerBucket(bucketMaterials, 'backbone', mats.baseElement.backbone.H);
    registerBucket(bucketMaterials, 'backbone', mats.instancedAtom.backbone);
    registerBucket(bucketMaterials, 'backbone', mats.instancedBond.backbone);
    registerBucket(bucketMaterials, 'hbond', mats.hbondDot);
    registerBucket(bucketMaterials, 'hbond', mats.hbondGlowTube);
    registerBucket(bucketMaterials, 'hbond', mats.instancedAtom.hbond);
    registerBucket(bucketMaterials, 'hbond', mats.instancedBond.hbond);

    const makeNucleotideQuat = (origin: THREE.Vector3, target: THREE.Vector3, strandSign: 1 | -1, out: THREE.Quaternion): THREE.Quaternion => {
        TEMP_DIR.subVectors(target, origin);
        if (TEMP_DIR.lengthSq() < 1e-6) return out.identity();
        TEMP_DIR.normalize();
        TEMP_UP.set(0, strandSign, 0);
        TEMP_X.crossVectors(TEMP_UP, TEMP_DIR);
        if (TEMP_X.lengthSq() < 1e-6) TEMP_X.set(1, 0, 0);
        else TEMP_X.normalize();
        TEMP_Y.crossVectors(TEMP_DIR, TEMP_X).normalize();
        TEMP_BASIS.makeBasis(TEMP_X, TEMP_Y, TEMP_DIR);
        return out.setFromRotationMatrix(TEMP_BASIS);
    };

    const kinkQuat = new THREE.Quaternion();
    const applyKinkToVec = (pt: THREE.Vector3, pivotY: number, angleRad: number, out: THREE.Vector3): THREE.Vector3 => {
        out.copy(pt);
        if (Math.abs(angleRad) < 0.0005) return out;
        kinkQuat.setFromAxisAngle(Z_AXIS_KINK, angleRad);
        out.y -= pivotY;
        out.applyQuaternion(kinkQuat);
        out.y += pivotY;
        return out;
    };

    let objectCount = 0;

    interface AnimatedPairRecord {
        index: number;
        b1: 'A' | 'T' | 'G' | 'C';
        b2: 'A' | 'T' | 'G' | 'C';
        isPurine1: boolean;
        isPurine2: boolean;
        isCG: boolean;
        s1Group: THREE.Group;
        s2Group: THREE.Group;
        sugarC2Pair: THREE.Group[];
        sugarC3Pair: THREE.Group[];
        baseHolder1: THREE.Group | null;
        baseHolder2: THREE.Group | null;
        bondGroup: THREE.Group;
        nascent1Group: THREE.Group;
        nascent2Group: THREE.Group;
        nascentBond1: THREE.Group;
        nascentBond2: THREE.Group;
        rnaBaseType: RnaBase;
        rnaGroup: THREE.Group;
        rnaBondGroup: THREE.Group;
        methylGroups: THREE.Group[];
        dimerGroup: THREE.Group | null;
        intercalatorMesh: THREE.Mesh | null;
        s1Pos: THREE.Vector3;
        s2Pos: THREE.Vector3;
    }

    const pairRecords: AnimatedPairRecord[] = [];
    const pairCenters: THREE.Vector3[] = [];
    const pairBaseData: BuiltDnaHandle['pairBaseData'] = [];
    const splinePts1: THREE.Vector3[] = [];
    const splinePts2: THREE.Vector3[] = [];
    const railPts1: THREE.Vector3[] = [];
    const railPts2: THREE.Vector3[] = [];
    const nascentPts1: THREE.Vector3[] = [];
    const nascentPts2: THREE.Vector3[] = [];
    const nascentFlags1: number[] = [];
    const nascentFlags2: number[] = [];
    const rnaPts: THREE.Vector3[] = [];
    const rnaFlags: number[] = [];
    const builderDock: number[] = [];
    const builderFlags: number[] = [];
    let lastWrongTrigger = state.builderWrongTrigger;
    let wrongShake = 0;
    let currentMinY = -12;
    let currentMaxY = 12;

    const addInstancedSubCluster = (
        parent: THREE.Group,
        baseType: 'A' | 'T' | 'G' | 'C',
        strand: 1 | 2,
        pairIdx: number,
        mode: 'cpk' | 'ballstick' | 'electrostatic'
    ) => {
        const { atoms, bonds } = getLocalNucleotideAtoms(baseType);
        const baseIndices: number[] = [];
        const bbIndices: number[] = [];
        atoms.forEach((_, idx) => (idx < 10 ? bbIndices : baseIndices).push(idx));

        const buildBucketMesh = (indices: number[], bucketKey: 'A' | 'T' | 'G' | 'C' | 'backbone', typeLabel: string) => {
            const inst = new THREE.InstancedMesh(geos.sphereLow, mats.instancedAtom[bucketKey], indices.length);
            indices.forEach((aIdx, i) => {
                const a = atoms[aIdx];
                const r = mode === 'cpk' ? (CPK_RADIUS[a.el] ?? 0.44) : mode === 'electrostatic' ? (aIdx < 4 ? 0.56 : 0.42) : 0.16;
                TEMP_MAT4.compose(a.pos, TEMP_QUAT.identity(), TEMP_SCALE.setScalar(r));
                inst.setMatrixAt(i, TEMP_MAT4);
                if (mode === 'electrostatic') potentialToColor(a.charge, TEMP_COLOR);
                else TEMP_COLOR.setHex(ELEMENT_HEX[a.el] ?? 0x94a3b8);
                inst.setColorAt(i, TEMP_COLOR);
            });
            inst.instanceMatrix.needsUpdate = true;
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
            inst.computeBoundingSphere();
            parent.add(inst);
            raycastTargets.push(inst);
            meshMeta.set(inst, { type: typeLabel, pairIndex: pairIdx, strand, pulseObj: parent });
            objectCount++;
        };

        buildBucketMesh(bbIndices, 'backbone', 'backbone');
        buildBucketMesh(baseIndices, baseType, baseType);

        if (mode === 'electrostatic') {
            const slab = new THREE.Mesh(
                baseType === 'A' || baseType === 'G' ? geos.purineSlabGeo : geos.pyrimidineSlabGeo,
                mats.electroSlab[baseType]
            );
            slab.position.set(0, 0, 1.48);
            parent.add(slab);
            raycastTargets.push(slab);
            meshMeta.set(slab, { type: baseType, pairIndex: pairIdx, strand, pulseObj: parent });
            objectCount++;
        }

        if (mode === 'ballstick') {
            const bondInst = new THREE.InstancedMesh(geos.unitCyl, mats.instancedBond[baseType], bonds.length);
            const diff = new THREE.Vector3();
            bonds.forEach(([u, v], i) => {
                diff.subVectors(atoms[v].pos, atoms[u].pos);
                const len = diff.length();
                TEMP_VEC.copy(atoms[u].pos).addScaledVector(diff, 0.5);
                TEMP_QUAT.setFromUnitVectors(UP_AXIS, diff.normalize());
                TEMP_MAT4.compose(TEMP_VEC, TEMP_QUAT, TEMP_SCALE.set(0.048, Math.max(len, 0.01), 0.048));
                bondInst.setMatrixAt(i, TEMP_MAT4);
            });
            bondInst.instanceMatrix.needsUpdate = true;
            bondInst.computeBoundingSphere();
            parent.add(bondInst);
            objectCount++;
        }
    };

    const makeNascentNucleotide = (partnerType: 'A' | 'T' | 'G' | 'C'): THREE.Group => {
        const g = new THREE.Group();
        if (geos.isBlenderKit) {
            const tpl = geos.bases[partnerType];
            const frame = new THREE.Mesh(tpl.baseFrame, mats.nascentBase[partnerType]);
            const fill = new THREE.Mesh(tpl.ringFill, mats.nascentBase[partnerType]);
            const node = new THREE.Mesh(geos.sugarO, mats.nascentBackbone);
            const phos = new THREE.Mesh(geos.phosphateCenter, mats.nascentBackbone);
            g.add(frame, fill, node, phos);
        } else {
            const isPurine = partnerType === 'A' || partnerType === 'G';
            const slab = new THREE.Mesh(
                isPurine ? geos.purineSlabGeo : geos.pyrimidineSlabGeo,
                mats.nascentBase[partnerType]
            );
            slab.position.set(0, 0, 1.48);
            slab.scale.set(0.92, 0.72, 0.92);
            const node = new THREE.Mesh(geos.sugarO, mats.nascentBackbone);
            g.add(slab, node);
        }
        g.visible = false;
        return g;
    };

    const makeRnaNucleotide = (rnaBaseType: RnaBase, pairIdx: number): THREE.Group => {
        const g = new THREE.Group();
        if (geos.isBlenderKit) {
            const tpl = rnaBaseType === 'U' && geos.baseU ? geos.baseU : geos.bases[rnaBaseType as 'A' | 'T' | 'G' | 'C'];
            const frame = new THREE.Mesh(tpl.baseFrame, mats.rnaBase[rnaBaseType]);
            const fill = new THREE.Mesh(tpl.ringFill, mats.rnaBase[rnaBaseType]);
            const sugFrame = geos.sugarRiboseRna
                ? new THREE.Mesh(geos.sugarRiboseRna.frame, mats.rnaBackbone)
                : null;
            const node = new THREE.Mesh(geos.sugarRiboseRna ? geos.sugarRiboseRna.o : geos.sugarO, mats.rnaBackbone);
            g.add(frame, fill, node);
            if (sugFrame) g.add(sugFrame);
            raycastTargets.push(frame, fill, node);
            meshMeta.set(frame, { type: rnaBaseType, pairIndex: pairIdx, strand: 0, pulseObj: g });
            meshMeta.set(fill, { type: rnaBaseType, pairIndex: pairIdx, strand: 0, pulseObj: g });
            meshMeta.set(node, { type: 'mrna', pairIndex: pairIdx, strand: 0, pulseObj: g });
        } else {
            const isPurine = rnaBaseType === 'A' || rnaBaseType === 'G';
            const slab = new THREE.Mesh(
                isPurine ? geos.purineSlabGeo : geos.pyrimidineSlabGeo,
                mats.rnaBase[rnaBaseType]
            );
            slab.position.set(0, 0, 1.48);
            slab.scale.set(0.92, 0.72, 0.92);
            const node = new THREE.Mesh(geos.sugarO, mats.rnaBackbone);
            g.add(slab, node);
            raycastTargets.push(slab, node);
            meshMeta.set(slab, { type: rnaBaseType, pairIndex: pairIdx, strand: 0, pulseObj: g });
            meshMeta.set(node, { type: 'mrna', pairIndex: pairIdx, strand: 0, pulseObj: g });
        }
        g.visible = false;
        return g;
    };

    const makeRnaHybridBond = (isCG: boolean): THREE.Group => {
        const g = new THREE.Group();
        const spacings = isCG ? [-0.38, 0, 0.38] : [-0.26, 0.26];
        for (let line = 0; line < spacings.length; line++) {
            for (let d = 0; d < 3; d++) {
                const xPos = THREE.MathUtils.lerp(-0.72, 0.72, (d + 0.5) / 3);
                const dash = new THREE.Mesh(geos.hbondDash, mats.rnaBond);
                dash.rotation.z = Math.PI / 2;
                dash.position.set(xPos, 0, spacings[line]);
                g.add(dash);
            }
        }
        g.visible = false;
        return g;
    };

    const makeHBondBridge = (isCG: boolean, includeGlow: boolean, registerClick: boolean, pairIndex: number): THREE.Group => {
        const g = new THREE.Group();
        const bondCount = isCG ? 3 : 2;
        const spacings = isCG ? [-0.42, 0, 0.42] : [-0.28, 0.28];
        for (let line = 0; line < bondCount; line++) {
            const zOff = spacings[line];
            if (includeGlow) {
                const glow = new THREE.Mesh(geos.hbondGlowCyl, mats.hbondGlowTube);
                glow.renderOrder = 20;
                glow.rotation.z = Math.PI / 2;
                glow.scale.set(1, 2.0, 1);
                glow.position.set(0, 0, zOff);
                g.add(glow);
                objectCount++;
            }
            for (let d = 0; d < 4; d++) {
                const xPos = THREE.MathUtils.lerp(-0.88, 0.88, (d + 0.5) / 4);
                const dash = new THREE.Mesh(geos.hbondDash, mats.hbondDot);
                dash.renderOrder = 12;
                dash.rotation.z = Math.PI / 2;
                dash.position.set(xPos, 0, zOff);
                g.add(dash);
                if (registerClick) {
                    raycastTargets.push(dash);
                    meshMeta.set(dash, { type: 'hbond', pairIndex, strand: 0, pulseObj: g });
                }
                objectCount++;
            }
        }
        return g;
    };

    // Count cytosine sites for sequential 5-mC methylation timing
    let cSiteTotal = 0;
    for (let i = 0; i < NUM_PAIRS; i++) {
        if (cleanSeq[i] === 'C') cSiteTotal++;
        if (COMPLEMENT_MAP[cleanSeq[i]] === 'C') cSiteTotal++;
    }
    let cSiteIndex = 0;
    const methylSiteOrder = new WeakMap<THREE.Group, number>();

    for (let i = 0; i < NUM_PAIRS; i++) {
        let b1 = cleanSeq[i] as 'A' | 'T' | 'G' | 'C';
        let b2 = (COMPLEMENT_MAP[b1] || 'T') as 'A' | 'T' | 'G' | 'C';
        if (condition === 'thymine_dimer' && (i === midIdx || i === midIdx - 1)) {
            b1 = 'T';
            b2 = 'A';
        }
        const isCG = b1 === 'C' || b1 === 'G';
        const isPurine1 = b1 === 'A' || b1 === 'G';
        const isPurine2 = b2 === 'A' || b2 === 'G';

        const s1Group = new THREE.Group();
        const s2Group = new THREE.Group();
        const sugarC2Pair: THREE.Group[] = [];
        const sugarC3Pair: THREE.Group[] = [];
        let baseHolder1: THREE.Group | null = null;
        let baseHolder2: THREE.Group | null = null;
        root.add(s1Group, s2Group);

        if (renderMode === 'bio') {
            const populateBio = (parent: THREE.Group, bType: 'A' | 'T' | 'G' | 'C', strand: 1 | 2): THREE.Group => {
                const tpl = geos.bases[bType];
                const phos = new THREE.Mesh(geos.phosphateCenter, mats.phosphateNode);
                const phosO = new THREE.Mesh(geos.phosphateO, mats.baseElement.backbone.O);
                const sugar = new THREE.Mesh(geos.sugarFrame, mats.sugarNode);
                const sugarO = new THREE.Mesh(geos.sugarO, mats.baseElement.backbone.O);
                const sugarFill = new THREE.Mesh(geos.sugarFill, mats.sugarFill);
                sugarFill.renderOrder = 18;
                [phos, phosO].forEach(m => {
                    parent.add(m);
                    raycastTargets.push(m);
                    meshMeta.set(m, { type: 'backbone', pairIndex: i, strand, pulseObj: parent });
                    objectCount++;
                });
                const sgC2 = new THREE.Group();
                [sugar, sugarO, sugarFill].forEach(m => {
                    sgC2.add(m);
                    raycastTargets.push(m);
                    meshMeta.set(m, { type: 'backbone', pairIndex: i, strand, pulseObj: parent });
                    objectCount++;
                });
                parent.add(sgC2);
                sugarC2Pair.push(sgC2);

                // Authentic A-DNA C3'-endo sugar puckering variant (Blender HD mode!)
                if (geos.sugarFrameC3Endo && geos.sugarOC3Endo && geos.sugarFillC3Endo) {
                    const sgC3 = new THREE.Group();
                    const s3 = new THREE.Mesh(geos.sugarFrameC3Endo, mats.sugarNode);
                    const s3O = new THREE.Mesh(geos.sugarOC3Endo, mats.baseElement.backbone.O);
                    const s3F = new THREE.Mesh(geos.sugarFillC3Endo, mats.sugarFill);
                    s3F.renderOrder = 18;
                    [s3, s3O, s3F].forEach(m => {
                        sgC3.add(m);
                        raycastTargets.push(m);
                        meshMeta.set(m, { type: 'backbone', pairIndex: i, strand, pulseObj: parent });
                    });
                    sgC3.visible = false;
                    parent.add(sgC3);
                    sugarC3Pair.push(sgC3);
                }
                const bh = new THREE.Group();
                parent.add(bh);
                const frameMesh = new THREE.Mesh(tpl.baseFrame, mats.base[bType]);
                const fillMesh = new THREE.Mesh(tpl.ringFill, mats.ringFill[bType]);
                fillMesh.renderOrder = 18;
                const badgeMesh = new THREE.Mesh(tpl.badge, mats.badge[bType]);
                badgeMesh.renderOrder = 14;
                [frameMesh, fillMesh, badgeMesh].forEach(m => {
                    bh.add(m);
                    raycastTargets.push(m);
                    meshMeta.set(m, { type: bType, pairIndex: i, strand, pulseObj: parent });
                    objectCount++;
                });
                if (tpl.atomsN) {
                    const nm = new THREE.Mesh(tpl.atomsN, mats.baseElement[bType].N);
                    bh.add(nm); raycastTargets.push(nm);
                    meshMeta.set(nm, { type: bType, pairIndex: i, strand, pulseObj: parent }); objectCount++;
                }
                if (tpl.atomsO) {
                    const om = new THREE.Mesh(tpl.atomsO, mats.baseElement[bType].O);
                    bh.add(om); raycastTargets.push(om);
                    meshMeta.set(om, { type: bType, pairIndex: i, strand, pulseObj: parent }); objectCount++;
                }
                if (tpl.atomsH) {
                    const hm = new THREE.Mesh(tpl.atomsH, mats.baseElement[bType].H);
                    bh.add(hm); raycastTargets.push(hm);
                    meshMeta.set(hm, { type: bType, pairIndex: i, strand, pulseObj: parent }); objectCount++;
                }
                return bh;
            };
            baseHolder1 = populateBio(s1Group, b1, 1);
            baseHolder2 = populateBio(s2Group, b2, 2);
        } else {
            addInstancedSubCluster(s1Group, b1, 1, i, renderMode);
            addInstancedSubCluster(s2Group, b2, 2, i, renderMode);
        }

        const bondGroup = makeHBondBridge(isCG, renderMode === 'bio' || renderMode === 'electrostatic', true, i);
        root.add(bondGroup);

        const methylGroups: THREE.Group[] = [];
        if (condition === 'methylation') {
            const attachMethyl = (parent: THREE.Group, isPurine: boolean, strand: 1 | 2) => {
                if (isPurine) return;
                const mg = new THREE.Group();
                const mC = new THREE.Mesh(geos.methylCarbonGeo, mats.methylCarbon);
                mg.add(mC);
                if (geos.methylGroupHGeo) {
                    const hCage = new THREE.Mesh(geos.methylGroupHGeo, mats.methylHydrogen);
                    mg.add(hCage);
                } else {
                    [new THREE.Vector3(0.22, 0.22, 0.16), new THREE.Vector3(-0.22, 0.22, 0.16), new THREE.Vector3(0, -0.25, 0.20)].forEach(hp => {
                        const h = new THREE.Mesh(geos.methylHydrogenGeo, mats.methylHydrogen);
                        h.position.copy(hp);
                        mg.add(h);
                    });
                }
                mg.position.set(-1.14, 0.12, 2.58);
                parent.add(mg);
                raycastTargets.push(mC);
                meshMeta.set(mC, { type: 'methylation', pairIndex: i, strand, pulseObj: mg });
                methylSiteOrder.set(mg, cSiteIndex++);
                methylGroups.push(mg);
                objectCount++;
            };
            if (b1 === 'C') attachMethyl(s1Group, isPurine1, 1);
            if (b2 === 'C') attachMethyl(s2Group, isPurine2, 2);
            if (i === midIdx && b1 !== 'C' && b2 !== 'C') attachMethyl(s1Group, false, 1);
        }

        let dimerGroup: THREE.Group | null = null;
        if (condition === 'thymine_dimer' && i === midIdx) {
            dimerGroup = new THREE.Group();
            if (geos.dimerCageGeo) {
                const cage = new THREE.Mesh(geos.dimerCageGeo, mats.dimerBridge);
                cage.position.set(-0.55, -0.74, 2.35);
                dimerGroup.add(cage);
                raycastTargets.push(cage);
                meshMeta.set(cage, { type: 'thymine_dimer', pairIndex: i, strand: 1, pulseObj: dimerGroup });
                objectCount++;
            } else {
                const br1 = new THREE.Mesh(geos.dimerCylGeo, mats.dimerBridge);
                br1.position.set(-0.55, -0.74, 2.15);
                const br2 = new THREE.Mesh(geos.dimerCylGeo, mats.dimerBridge);
                br2.position.set(-0.55, -0.74, 2.55);
                dimerGroup.add(br1, br2);
                [br1, br2].forEach(m => {
                    raycastTargets.push(m);
                    meshMeta.set(m, { type: 'thymine_dimer', pairIndex: i, strand: 1, pulseObj: dimerGroup! });
                });
                objectCount += 2;
            }
            s1Group.add(dimerGroup);
        }

        let intercalatorMesh: THREE.Mesh | null = null;
        if (condition === 'intercalation' && i === midIdx) {
            intercalatorMesh = new THREE.Mesh(geos.intercalatorGeo, mats.intercalatorPlate);
            root.add(intercalatorMesh);
            raycastTargets.push(intercalatorMesh);
            meshMeta.set(intercalatorMesh, { type: 'intercalator', pairIndex: i, strand: 0, pulseObj: intercalatorMesh });
            objectCount++;
        }

        // Semi-conservative Replication daughter nucleotides + newly forming H-bond bridges!
        const nascent1Group = makeNascentNucleotide(b2);
        const nascent2Group = makeNascentNucleotide(b1);
        const nascentBond1 = makeHBondBridge(isCG, false, false, i);
        const nascentBond2 = makeHBondBridge(isCG, false, false, i);
        nascentBond1.visible = false;
        nascentBond2.visible = false;
        root.add(nascent1Group, nascent2Group, nascentBond1, nascentBond2);

        // Transcription mRNA nucleotide (paired to Template strand b2, so T -> U!)
        const rnaBaseType = getRnaPairForTemplate(b2);
        const rnaGroup = makeRnaNucleotide(rnaBaseType, i);
        const rnaBondGroup = makeRnaHybridBond(isCG);
        root.add(rnaGroup, rnaBondGroup);
        rnaPts.push(new THREE.Vector3());
        rnaFlags.push(0);
        builderDock.push(state.builderFilledCount === null || i < state.builderFilledCount ? 1 : 0);
        builderFlags.push(state.builderFilledCount === null || i < state.builderFilledCount ? 1 : 0);
        objectCount += 2;

        const s1Pos = new THREE.Vector3();
        const s2Pos = new THREE.Vector3();
        pairCenters.push(new THREE.Vector3());
        splinePts1.push(new THREE.Vector3());
        splinePts2.push(new THREE.Vector3());
        railPts1.push(new THREE.Vector3());
        railPts2.push(new THREE.Vector3());
        nascentPts1.push(new THREE.Vector3());
        nascentPts2.push(new THREE.Vector3());
        nascentFlags1.push(0);
        nascentFlags2.push(0);

        pairRecords.push({
            index: i, b1, b2, isPurine1, isPurine2, isCG,
            s1Group, s2Group, sugarC2Pair, sugarC3Pair, baseHolder1, baseHolder2, bondGroup,
            nascent1Group, nascent2Group, nascentBond1, nascentBond2,
            rnaBaseType, rnaGroup, rnaBondGroup,
            methylGroups, dimerGroup, intercalatorMesh, s1Pos, s2Pos
        });
        pairBaseData.push({ b1, b2, y: 0, kinkAngle: 0, meltProb: 0, s1Pos, s2Pos, s1Group, s2Group, bondGroup });
    }

    const subDivs = profile.tier === 'low' ? 2 : 3;
    const bbMat = renderMode === 'electrostatic' ? mats.electroBackbone : mats.backbone;
    const rib1 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.25, bbMat, geos.unitCyl);
    const rib2 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.25, bbMat, geos.unitCyl);
    const rail1 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.09, mats.backboneRail, geos.unitCyl);
    const rail2 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.09, mats.backboneRail, geos.unitCyl);
    const nRib1 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.16, mats.nascentBackbone, geos.unitCyl);
    const nRib2 = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.16, mats.nascentBackbone, geos.unitCyl);
    const rnaRib = createDynamicRibbonChain(NUM_PAIRS, subDivs, 0.19, mats.rnaBackbone, geos.unitCyl);

    if (renderMode === 'bio' || renderMode === 'electrostatic') {
        root.add(rib1.inst, rib2.inst);
        raycastTargets.push(rib1.inst, rib2.inst);
        meshMeta.set(rib1.inst, { type: 'backbone', pairIndex: midIdx, strand: 1, pulseObj: rib1.inst });
        meshMeta.set(rib2.inst, { type: 'backbone', pairIndex: midIdx, strand: 2, pulseObj: rib2.inst });
        objectCount += 2;
    }
    if (renderMode === 'bio') {
        root.add(rail1.inst, rail2.inst);
        objectCount += 2;
    }
    root.add(nRib1.inst, nRib2.inst, rnaRib.inst);
    raycastTargets.push(rnaRib.inst);
    meshMeta.set(rnaRib.inst, { type: 'mrna', pairIndex: midIdx, strand: 0, pulseObj: rnaRib.inst });
    objectCount += 3;

    const ionPairIndices: number[] = [];
    for (let i = 0; i < NUM_PAIRS; i += 2) ionPairIndices.push(i);
    const mgInst = ionPairIndices.length > 0 ? new THREE.InstancedMesh(geos.mgGeo, mats.ionMg, ionPairIndices.length * 2) : null;
    const wOInst = ionPairIndices.length > 0 ? new THREE.InstancedMesh(geos.waterOGeo, mats.waterO, ionPairIndices.length) : null;
    const wHInst = ionPairIndices.length > 0 ? new THREE.InstancedMesh(geos.waterHGeo, mats.waterH, ionPairIndices.length * 2) : null;
    if (mgInst && wOInst && wHInst) {
        wOInst.renderOrder = 22;
        ionGroup.add(mgInst, wOInst, wHInst);
        raycastTargets.push(mgInst, wOInst);
        meshMeta.set(mgInst, { type: 'ion_mg', pairIndex: midIdx, strand: 0, pulseObj: ionGroup });
        meshMeta.set(wOInst, { type: 'water_hydration', pairIndex: midIdx, strand: 0, pulseObj: ionGroup });
        objectCount += 3;
    }
    ionGroup.visible = state.showIons;

    // Paket C: Schematic translucent enzyme complexes (Blender HD mode only; non-blocking raycast!)
    const helicaseMesh = geos.enzymeHelicaseGeo
        ? new THREE.Mesh(geos.enzymeHelicaseGeo, mats.enzymeHelicase)
        : null;
    const dnaPolMesh = geos.enzymeDnaPolGeo
        ? new THREE.Mesh(geos.enzymeDnaPolGeo, mats.enzymeDnaPol)
        : null;
    const rnaPolMesh = geos.enzymeRnaPolGeo
        ? new THREE.Mesh(geos.enzymeRnaPolGeo, mats.enzymeRnaPol)
        : null;
    [helicaseMesh, dnaPolMesh, rnaPolMesh].forEach(em => {
        if (!em) return;
        em.visible = false;
        em.renderOrder = 26;
        root.add(em);
        objectCount++;
    });

    const annotationTargets: Record<string, THREE.Vector3> = {
        majorGroove: new THREE.Vector3(), minorGroove: new THREE.Vector3(), backbone: new THREE.Vector3(),
        atPair: new THREE.Vector3(), cgPair: new THREE.Vector3(), metricDiameter1: new THREE.Vector3(),
        metricDiameter2: new THREE.Vector3(), metricRise1: new THREE.Vector3(), metricRise2: new THREE.Vector3(),
        metricPitch1: new THREE.Vector3(), metricPitch2: new THREE.Vector3(), strand1Top: new THREE.Vector3(),
        strand1Bottom: new THREE.Vector3(), strand2Top: new THREE.Vector3(), strand2Bottom: new THREE.Vector3()
    };

    const pose: TransitionPose = makeDefaultPose(state);
    // Start newly selected lesion condition at 0 for calm progressive cause-then-effect formation!
    if (condition === 'thymine_dimer') pose.kinkAlpha = 0;
    if (condition === 'intercalation') pose.intercalateAlpha = 0;
    if (condition === 'methylation') pose.methylAlpha = 0;

    let lastConfTarget: ConformationType = state.conformation;
    let lastUnzipTarget = state.assemblyMode === 'unzipped' ? 1 : 0;
    let lastExplodeTarget = state.assemblyMode === 'exploded' ? 1 : 0;
    let lastMeltTarget = state.assemblyMode === 'melting' ? 1 : 0;
    let lastCondTarget = state.condition;

    const applyFilter = (filter: FilterComponentType) => {
        ['A', 'T', 'G', 'C', 'backbone', 'hbond'].forEach(key => {
            const show = filter === 'all' || key === filter;
            (bucketMaterials.get(key) || []).forEach(mat => {
                const isRingFill =
                    mat === mats.ringFill.A || mat === mats.ringFill.T ||
                    mat === mats.ringFill.G || mat === mats.ringFill.C || mat === mats.sugarFill;
                const isGlow = mat === mats.hbondGlowTube;
                if (isRingFill) setBucketMaterialOpacity(mat, show, 0.56, 0.05, true);
                else if (isGlow) setBucketMaterialOpacity(mat, show, 0.22, 0.02, true);
                else setBucketMaterialOpacity(mat, show, 1.0, 0.10, false);
            });
        });
    };
    applyFilter(state.filterComponent);

    const recomputeLayout = (curState: EngineState, pairMeltProbs: number[]) => {
        const tempFactor = THREE.MathUtils.clamp((curState.temperatureC - 15) / 65, 0.2, 1.6);
        const avgH = THREE.MathUtils.lerp(pose.fromConf.heightStep, pose.toConf.heightStep, easeInOutSine(pose.confWaveProgress));
        let accumY = -((NUM_PAIRS - 1) / 2) * avgH;
        let accumAngle = 0;

        // Stage 2 of CPD: ONLY bend AFTER cyclobutane covalent bonds have formed (0..0.45)!
        // If NER repair is running (0..1): 0..0.32 excise damaged T-T, 0.32..0.68 unbend 30°->0°, 0.68..1.0 patch normal T-T!
        const isNer = pose.nerRepairProgress > 0.005;
        const nerExcise = isNer ? easeInOutCubic(THREE.MathUtils.clamp(pose.nerRepairProgress / 0.30, 0, 1)) : 0;
        const nerUnbend = isNer ? easeInOutSine(THREE.MathUtils.clamp((pose.nerRepairProgress - 0.30) / 0.36, 0, 1)) : 0;
        const nerPatch = isNer ? easeInOutSine(THREE.MathUtils.clamp((pose.nerRepairProgress - 0.66) / 0.34, 0, 1)) : 1;

        const cpdBondFactor = isNer
            ? 0
            : easeInOutCubic(THREE.MathUtils.clamp(pose.kinkAlpha / 0.45, 0, 1));
        const cpdBendFactor = isNer
            ? 1 - nerUnbend
            : easeInOutSine(THREE.MathUtils.clamp((pose.kinkAlpha - 0.45) / 0.55, 0, 1));
        const kinkRad = -cpdBendFactor * (Math.PI / 6); // exact 30°

        // Stage 1 of Intercalation: cavity opens & unwinds (0..0.50), THEN ligand docks (0.50..1.0)!
        const interCavity = easeInOutCubic(THREE.MathUtils.clamp(pose.intercalateAlpha / 0.50, 0, 1));
        const interDock = easeInOutSine(THREE.MathUtils.clamp((pose.intercalateAlpha - 0.50) / 0.50, 0, 1));

        let kinkPivotY = 0;
        if (cpdBendFactor > 0.001) {
            let py = -((NUM_PAIRS - 1) / 2) * avgH;
            for (let i = 0; i < midIdx; i++) py += avgH;
            kinkPivotY = py - avgH * 0.5;
        }

        const isBuilder = curState.builderFilledCount !== null;
        const filledCount = curState.builderFilledCount ?? NUM_PAIRS;
        const isRep = !isBuilder && pose.replicationProgress > 0.005;
        const isTrans = !isBuilder && pose.transcriptionProgress > 0.005;
        const transSweep = isTrans ? THREE.MathUtils.clamp((pose.transcriptionProgress - 0.04) / 0.78, 0, 1) : 0;
        const bubbleCenter = transSweep * (NUM_PAIRS + 3.2) - 1.2;
        const bubbleFade = isTrans ? easeInOutSine(THREE.MathUtils.clamp(pose.transcriptionProgress / 0.08, 0, 1)) : 0;
        let anyRepVisible = false;
        let anyRnaVisible = false;
        let minY = Infinity;
        let maxY = -Infinity;
        focusAnchors.clear();

        // Staged Unzip phases: 0..0.15 torsional relaxation, 0.15..0.85 sequential zipper, 0.85..1.0 ssDNA settle
        const unzipTorsion = easeInOutSine(THREE.MathUtils.clamp(pose.unzipProgress / 0.18, 0, 1));
        const unzipSweep = THREE.MathUtils.clamp((pose.unzipProgress - 0.12) / 0.76, 0, 1);

        // Staged Replication phases: fork opens smoothly bottom -> top over 0.05..0.82
        const repForkSweep = isRep ? THREE.MathUtils.clamp((pose.replicationProgress - 0.05) / 0.75, 0, 1) : 0;

        for (let i = 0; i < NUM_PAIRS; i++) {
            const rec = pairRecords[i];
            const pd = pairBaseData[i];

            // Progressive per-pair conformation junction wave (e.g. B-Z junction sweeps i = 0 -> N-1!)
            const pairConfBlend = easeInOutCubic(
                THREE.MathUtils.clamp((pose.confWaveProgress * (NUM_PAIRS + 3.5) - i) / 3.5, 0, 1)
            );
            const pRadius = THREE.MathUtils.lerp(pose.fromConf.radius, pose.toConf.radius, pairConfBlend);
            let stepY = THREE.MathUtils.lerp(pose.fromConf.heightStep, pose.toConf.heightStep, pairConfBlend);
            let stepAngle = THREE.MathUtils.lerp(pose.fromConf.angleStep, pose.toConf.angleStep, pairConfBlend);
            const pOffset = THREE.MathUtils.lerp(pose.fromConf.majorMinorOffset, pose.toConf.majorMinorOffset, pairConfBlend);
            const pTilt = THREE.MathUtils.lerp(pose.fromConf.tilt, pose.toConf.tilt, pairConfBlend);
            const pPropeller = THREE.MathUtils.lerp(pose.fromConf.propeller, pose.toConf.propeller, pairConfBlend);
            const pZig = THREE.MathUtils.lerp(pose.fromConf.zigzagAmount, pose.toConf.zigzagAmount, pairConfBlend);

            let localR = pRadius;
            if (pZig > 0.001) {
                localR += pZig * (i % 2 === 0 ? 0.36 : -0.36);
                stepY *= THREE.MathUtils.lerp(1, i % 2 === 0 ? 1.07 : 0.93, pZig);
            }
            if (interCavity > 0.001 && i === midIdx) {
                stepY *= THREE.MathUtils.lerp(1, 2.05, interCavity); // realistic ~6.8 Å gap
                stepAngle -= 0.45 * interCavity; // -26° unwinding
            }

            // Per-pair Unzip progress
            const pairUnzip = easeInOutSine(THREE.MathUtils.clamp((unzipSweep * (NUM_PAIRS + 2.5) - i) / 2.5, 0, 1));
            // Per-pair Replication fork opening
            const pairRepSplit = isRep ? easeInOutSine(THREE.MathUtils.clamp((repForkSweep * (NUM_PAIRS + 3.0) - i) / 3.0, 0, 1)) : 0;
            // Localized Transcription Bubble (~5-6 bp open window moving 3'->5' along template, closing behind!)
            const distFromBubble = i - bubbleCenter;
            const pairBubble = isTrans
                ? bubbleFade * Math.exp(-(distFromBubble * distFromBubble) / 11.5)
                : 0;
            // Realistic torsional unwinding as DNA unzips, replicates, or opens locally in transcription!
            const relaxFactor = Math.max(pairUnzip * 0.62, pairRepSplit * 0.65, pairBubble * 0.56, unzipTorsion * 0.14);
            stepAngle *= 1 - relaxFactor;

            if (i > 0) {
                accumY += stepY;
                accumAngle += stepAngle;
            }
            pd.y = accumY;
            pd.kinkAngle = i >= midIdx ? kinkRad : 0;

            const theta1 = accumAngle;
            const theta2 = theta1 + pOffset;

            const rawP1 = TEMP_VEC.set(Math.cos(theta1) * localR, accumY, Math.sin(theta1) * localR);
            const rawP2 = TEMP_VEC2.set(Math.cos(theta2) * localR, accumY, Math.sin(theta2) * localR);
            applyKinkToVec(rawP1, kinkPivotY, i >= midIdx ? kinkRad : 0, rec.s1Pos);
            applyKinkToVec(rawP2, kinkPivotY, i >= midIdx ? kinkRad : 0, rec.s2Pos);

            // Terminal breathing during Unzip Tahap 1
            const terminalBreath = i === 0 && pose.unzipProgress > 0 && pairUnzip < 0.2 ? unzipTorsion * 0.65 : 0;
            // Melting local probability (AT-rich regions & ends open first!)
            const mp = easeInOutSine(pose.meltProgress) * (pairMeltProbs[i] ?? 0);
            pd.meltProb = mp;

            // Calm, physically restrained fork geometry (~36-40° opening angle, no wild flaring!)
            const unzipOffset = terminalBreath + pairUnzip * (4.4 + (i / Math.max(1, NUM_PAIRS - 1)) * 0.8);
            const repOffset = pairRepSplit * (5.8 + (pairRepSplit * 0.9));
            const bubbleOffset = pairBubble * 4.5;
            const meltOffset = mp * 4.2;
            const latSep = Math.max(unzipOffset, repOffset, bubbleOffset, meltOffset);

            // Calm radial exploded spacing (monotonic cubic, zero elastic bounce!)
            const expAmt = easeInOutCubic(pose.explodeProgress) * 5.6;
            const rl1 = Math.hypot(rec.s1Pos.x, rec.s1Pos.z) || 1;
            const rl2 = Math.hypot(rec.s2Pos.x, rec.s2Pos.z) || 1;

            const wob = curState.thermalDynamics
                ? Math.sin(pose.thermalPhase + i * 0.55) * (0.038 * tempFactor + mp * 0.14)
                : 0;
            const wobZ = curState.thermalDynamics
                ? Math.cos(pose.thermalPhase * 0.8 + i * 0.4) * (0.025 * tempFactor + mp * 0.10)
                : 0;

            const f1x = rec.s1Pos.x - latSep + (rec.s1Pos.x / rl1) * expAmt;
            const f1y = rec.s1Pos.y + wob + (i - midIdx) * 0.12 * pose.explodeProgress;
            const f1z = rec.s1Pos.z + wobZ + (rec.s1Pos.z / rl1) * expAmt;

            const f2x = rec.s2Pos.x + latSep + (rec.s2Pos.x / rl2) * expAmt;
            const f2y = rec.s2Pos.y - wob + (i - midIdx) * 0.12 * pose.explodeProgress;
            const f2z = rec.s2Pos.z - wobZ + (rec.s2Pos.z / rl2) * expAmt;

            if (f1y < minY) minY = f1y;
            if (f2y < minY) minY = f2y;
            if (f1y > maxY) maxY = f1y;
            if (f2y > maxY) maxY = f2y;

            rec.s1Group.position.set(f1x, f1y, f1z);
            rec.s2Group.position.set(f2x, f2y, f2z);
            splinePts1[i].set(f1x, f1y, f1z);
            splinePts2[i].set(f2x, f2y, f2z);

            const midCenter = pairCenters[i].set((f1x + f2x) * 0.5, (f1y + f2y) * 0.5, (f1z + f2z) * 0.5);
            railPts1[i].set(f1x + Math.cos(theta1) * 0.30, f1y + 0.14, f1z + Math.sin(theta1) * 0.30);
            railPts2[i].set(f2x + Math.cos(theta2) * 0.30, f2y - 0.14, f2z + Math.sin(theta2) * 0.30);

            makeNucleotideQuat(rec.s1Group.position, midCenter, 1, rec.s1Group.quaternion);
            makeNucleotideQuat(rec.s2Group.position, midCenter, -1, rec.s2Group.quaternion);

            // Base Builder interactive mode: s2 slides in one pair at a time, H-bonds & backbone grow!
            const dock = isBuilder ? (builderDock[i] ?? 0) : 1;
            const dockEase = easeInOutCubic(dock);
            builderFlags[i] = dockEase;
            const isCodonHighlight =
                !isBuilder &&
                curState.highlightedCodonIndex !== null &&
                i >= curState.highlightedCodonIndex * 3 &&
                i < curState.highlightedCodonIndex * 3 + 3;
            const isRangeHighlight =
                !isBuilder &&
                curState.highlightedPairRange !== null &&
                curState.highlightedPairRange !== undefined &&
                i >= curState.highlightedPairRange[0] &&
                i <= curState.highlightedPairRange[1];
            const codonPulse = isCodonHighlight || isRangeHighlight ? 1.19 + Math.sin(pose.thermalPhase * 2.8) * 0.055 : 1.0;

            if (isBuilder) {
                const isTargetSlot = i === filledCount;
                const s1Pulse = isTargetSlot
                    ? 1.08 + Math.sin(pose.thermalPhase * 3.0) * 0.055 + Math.sin(wrongShake * Math.PI * 4) * 0.05
                    : 1.0;
                rec.s1Group.scale.setScalar(s1Pulse);
                if (isTargetSlot && wrongShake > 0.01) {
                    rec.s1Group.position.x += Math.sin(wrongShake * Math.PI * 6) * 0.38 * wrongShake;
                }
                if (dock > 0.02) {
                    rec.s2Group.visible = true;
                    const slideDist = (1 - dockEase) * 5.2;
                    rec.s2Group.position.set(f2x + slideDist, f2y + (1 - dockEase) * 0.4, f2z + (1 - dockEase) * 1.4);
                    rec.s2Group.scale.setScalar(THREE.MathUtils.lerp(0.62, 1.0, dockEase));
                    splinePts2[i].copy(rec.s2Group.position);
                } else {
                    rec.s2Group.visible = false;
                }
            } else {
                rec.s1Group.scale.setScalar(codonPulse);
                rec.s2Group.visible = true;
                rec.s2Group.scale.setScalar(codonPulse);
            }

            // Staged 3-phase NER repair visual on the two affected thymine sites (midIdx - 1 & midIdx)
            const isNerSite = isNer && (i === midIdx || i === midIdx - 1);
            let nerBondScale = 1;
            if (isNerSite) {
                if (pose.nerRepairProgress < 0.66) {
                    // Stage 1 & 2: excise damaged T-T out laterally while straightening helix
                    const outDist = nerExcise * 5.6;
                    rec.s1Group.position.x -= outDist;
                    rec.s1Group.position.z += nerExcise * 1.4;
                    rec.s1Group.scale.setScalar(Math.max(0.25, 1 - nerExcise * 0.68));
                    nerBondScale = Math.max(0, 1 - nerExcise * 1.4);
                } else {
                    // Stage 3: fresh normal T nucleotides dock smoothly back in to patch the gap!
                    const inDist = (1 - nerPatch) * 5.2;
                    rec.s1Group.position.x -= inDist;
                    rec.s1Group.position.z += (1 - nerPatch) * 1.2;
                    rec.s1Group.scale.setScalar(THREE.MathUtils.lerp(0.55, 1.0, nerPatch));
                    nerBondScale = THREE.MathUtils.clamp((nerPatch - 0.35) / 0.65, 0, 1);
                }
            }
            if (pairUnzip > 0.01 || pairRepSplit > 0.01) {
                const gentleTilt = Math.max(pairUnzip, pairRepSplit) * 0.14;
                TEMP_QUAT.setFromAxisAngle(Z_AXIS_KINK, gentleTilt);
                rec.s1Group.quaternion.multiply(TEMP_QUAT);
                TEMP_QUAT.setFromAxisAngle(Z_AXIS_KINK, -gentleTilt);
                rec.s2Group.quaternion.multiply(TEMP_QUAT);
            }
            if (rec.baseHolder1) {
                rec.baseHolder1.rotation.x = pTilt;
                rec.baseHolder1.rotation.z = pPropeller;
            }
            if (rec.baseHolder2) {
                rec.baseHolder2.rotation.x = -pTilt;
                rec.baseHolder2.rotation.z = -pPropeller;
            }
            // Live C2'-endo (B/Z) <-> C3'-endo (A-DNA) furanose sugar puckering behind conformation wave!
            if (rec.sugarC3Pair.length > 0) {
                const isAForm = pose.fromConf.id === 'A'
                    ? pairConfBlend < 0.5
                    : pose.toConf.id === 'A' && pairConfBlend >= 0.5;
                for (let k = 0; k < rec.sugarC2Pair.length; k++) {
                    rec.sugarC2Pair[k].visible = !isAForm;
                }
                for (let k = 0; k < rec.sugarC3Pair.length; k++) {
                    rec.sugarC3Pair[k].visible = isAForm;
                }
            }

            // Hydrogen bonds stretch realistically up to rupture distance, then dissolve cleanly (NO sparks!)
            const breakRatio = Math.max(pairUnzip * 1.4, pairRepSplit * 1.45, pairBubble * 1.42, mp * 1.15, terminalBreath * 0.3);
            const builderBond = isBuilder ? THREE.MathUtils.clamp((dockEase - 0.52) / 0.48, 0, 1) : 1;
            const bondIntact = Math.max(0, (1 - breakRatio) * builderBond * nerBondScale);
            const showBond = isBuilder ? bondIntact > 0.06 : (pose.explodeProgress > 0.05 || bondIntact > 0.05);
            rec.bondGroup.visible = showBond;
            if (showBond) {
                rec.bondGroup.position.copy(midCenter);
                if (pose.explodeProgress > 0.05) {
                    rec.bondGroup.position.y += (i - midIdx) * 0.22 * pose.explodeProgress;
                }
                TEMP_DIR.subVectors(rec.s2Group.position, rec.s1Group.position);
                const span = TEMP_DIR.length();
                if (span > 0.05) {
                    rec.bondGroup.quaternion.setFromUnitVectors(X_AXIS, TEMP_DIR.divideScalar(span));
                }
                const lenMul = pose.explodeProgress > 0.05 ? 1.0 : Math.min(1.38, 1 + breakRatio * 0.38);
                const radMul = pose.explodeProgress > 0.05 ? 1.0 : Math.max(0.15, bondIntact);
                rec.bondGroup.scale.set(lenMul, radMul, radMul);
            }

            // SEMI-CONSERVATIVE REPLICATION:
            // Leading strand (Untai 1): continuous 5'->3' synthesis directly behind the fork!
            const leadDock = isRep
                ? easeInOutSine(THREE.MathUtils.clamp((repForkSweep * (NUM_PAIRS + 3.0) - i - 1.2) / 2.6, 0, 1))
                : 0;
            // Lagging strand (Untai 2): discontinuous 4-bp Okazaki fragments trailing slightly behind!
            const fragId = Math.floor(i / 4);
            const fragOffsetInSeg = 3 - (i % 4); // synthesizes 5'->3' opposite fork direction inside each fragment!
            const fragStartTime = 0.28 + fragId * 0.14 + fragOffsetInSeg * 0.025;
            const lagDock = isRep
                ? easeInOutSine(THREE.MathUtils.clamp((pose.replicationProgress - fragStartTime) / 0.12, 0, 1))
                : 0;
            // Ligation closes the tiny nick between Okazaki fragments during Stage 4 (0.82..0.95)!
            const ligProgress = isRep ? easeInOutSine(THREE.MathUtils.clamp((pose.replicationProgress - 0.78) / 0.14, 0, 1)) : 0;

            nascentFlags1[i] = leadDock;
            // Create brief visual Okazaki nick gap at every 4th boundary until ligase seals it!
            const isOkazakiNick = i > 0 && i % 4 === 0 && ligProgress < 0.85;
            nascentFlags2[i] = isOkazakiNick ? lagDock * (0.25 + ligProgress * 0.75) : lagDock;

            if (pairRepSplit > 0.04 || leadDock > 0.02 || lagDock > 0.02) anyRepVisible = true;

            const placeNascent = (
                dock: number,
                nGroup: THREE.Group,
                nBond: THREE.Group,
                parentPos: THREE.Vector3,
                sideSign: 1 | -1,
                outPt: THREE.Vector3
            ) => {
                if (dock > 0.03) {
                    const diffusionDist = (1 - dock) * 2.6; // short realistic cytoplasmic diffusion!
                    const nx = parentPos.x + sideSign * (7.2 + diffusionDist);
                    const ny = parentPos.y + (1 - dock) * 0.6;
                    const nz = parentPos.z;
                    nGroup.visible = true;
                    nGroup.position.set(nx, ny, nz);
                    makeNucleotideQuat(nGroup.position, parentPos, sideSign > 0 ? -1 : 1, nGroup.quaternion);
                    nGroup.scale.setScalar(THREE.MathUtils.lerp(0.65, 1.0, dock));
                    outPt.set(nx, ny, nz);

                    // New hydrogen bonds form smoothly only as docking completes (>65%)!
                    const nbFactor = THREE.MathUtils.clamp((dock - 0.55) / 0.45, 0, 1);
                    nBond.visible = nbFactor > 0.08;
                    if (nBond.visible) {
                        nBond.position.set((nx + parentPos.x) * 0.5, (ny + parentPos.y) * 0.5, (nz + parentPos.z) * 0.5);
                        TEMP_DIR.subVectors(parentPos, nGroup.position);
                        const sp = TEMP_DIR.length();
                        if (sp > 0.05) nBond.quaternion.setFromUnitVectors(X_AXIS, TEMP_DIR.divideScalar(sp));
                        nBond.scale.set(1.0, nbFactor, nbFactor);
                    }
                } else {
                    nGroup.visible = false;
                    nBond.visible = false;
                    outPt.set(parentPos.x + sideSign * 7.2, parentPos.y, parentPos.z);
                }
            };

            placeNascent(leadDock, rec.nascent1Group, rec.nascentBond1, rec.s1Group.position, 1, nascentPts1[i]);
            placeNascent(lagDock, rec.nascent2Group, rec.nascentBond2, rec.s2Group.position, -1, nascentPts2[i]);

            // TRANSCRIPTION: single-stranded mRNA (with Uracil U!) hybridizes briefly to template (s2),
            // then peels gracefully outward as a free 5'->3' violet messenger strand!
            if (isTrans && bubbleCenter >= i - 0.5) {
                const age = Math.max(0, bubbleCenter - i); // 0 just added -> grows as bubble moves up
                const dock = easeInOutSine(THREE.MathUtils.clamp((age + 0.4) / 1.4, 0, 1));
                const release = easeInOutSine(THREE.MathUtils.clamp((age - 2.8) / 4.2, 0, 1));
                anyRnaVisible = true;
                rnaFlags[i] = dock;

                // While hybridized: sits ~4.8 units inward from template s2; once released: curls outward & slightly down!
                const rnaX = rec.s2Group.position.x - THREE.MathUtils.lerp(4.8, 8.6 + release * 2.2, release) - (1 - dock) * 2.2;
                const rnaY = rec.s2Group.position.y - release * (2.4 + (age - 2.8) * 0.16);
                const rnaZ = rec.s2Group.position.z + 1.8 + release * (3.6 + Math.sin(i * 0.65) * 1.1);

                rec.rnaGroup.visible = dock > 0.04;
                rec.rnaGroup.position.set(rnaX, rnaY, rnaZ);
                makeNucleotideQuat(rec.rnaGroup.position, rec.s2Group.position, 1, rec.rnaGroup.quaternion);
                rec.rnaGroup.scale.setScalar(THREE.MathUtils.lerp(0.55, 1.0, dock) * (isCodonHighlight ? 1.24 : 1.0));
                rnaPts[i].set(rnaX, rnaY, rnaZ);

                const hybridStrength = dock * (1 - Math.min(1, release * 1.45));
                rec.rnaBondGroup.visible = hybridStrength > 0.08;
                if (rec.rnaBondGroup.visible) {
                    rec.rnaBondGroup.position.set(
                        (rnaX + rec.s2Group.position.x) * 0.5,
                        (rnaY + rec.s2Group.position.y) * 0.5,
                        (rnaZ + rec.s2Group.position.z) * 0.5
                    );
                    TEMP_DIR.subVectors(rec.s2Group.position, rec.rnaGroup.position);
                    const sp = TEMP_DIR.length();
                    if (sp > 0.05) rec.rnaBondGroup.quaternion.setFromUnitVectors(X_AXIS, TEMP_DIR.divideScalar(sp));
                    rec.rnaBondGroup.scale.set(1.0, hybridStrength, hybridStrength);
                }
                registerAnchor(focusAnchors, rec.rnaBaseType, rec.rnaGroup.position, i, 0);
                registerAnchor(focusAnchors, 'mrna', rec.rnaGroup.position, i, 0);
            } else {
                rec.rnaGroup.visible = false;
                rec.rnaBondGroup.visible = false;
                rnaFlags[i] = 0;
                rnaPts[i].set(rec.s2Group.position.x - 5.2, rec.s2Group.position.y, rec.s2Group.position.z + 2.0);
            }

            // Sequential 5-mC methylation (monotonic smooth growth, zero bounce!)
            for (const mg of rec.methylGroups) {
                const orderIdx = methylSiteOrder.get(mg) ?? 0;
                const span = Math.max(1, cSiteTotal);
                const localM = easeInOutCubic(
                    THREE.MathUtils.clamp((pose.methylAlpha * (span + 1.5) - orderIdx) / 1.8, 0, 1)
                );
                mg.visible = localM > 0.02;
                mg.scale.setScalar(Math.max(0.01, localM));
            }
            // CPD cyclobutane bond forms BEFORE upper helix bends 30°!
            if (rec.dimerGroup) {
                rec.dimerGroup.visible = cpdBondFactor > 0.02;
                rec.dimerGroup.scale.set(1, Math.max(0.02, cpdBondFactor), 1);
            }
            // Intercalator slides gently into the opened cavity (short realistic approach 5.2 -> 0!)
            if (rec.intercalatorMesh) {
                rec.intercalatorMesh.visible = interDock > 0.02;
                const slideIn = (1 - interDock) * 5.2;
                rec.intercalatorMesh.position.set(midCenter.x, midCenter.y - stepY * 0.45, midCenter.z + slideIn + pose.explodeProgress * 6);
                rec.intercalatorMesh.rotation.set(Math.PI / 2, 0, theta1);
                rec.intercalatorMesh.scale.setScalar(THREE.MathUtils.lerp(0.75, 1.0, interDock));
            }

            registerAnchor(focusAnchors, rec.b1, rec.s1Group.position, i, 1);
            registerAnchor(focusAnchors, rec.b2, rec.s2Group.position, i, 2);
            registerAnchor(focusAnchors, 'backbone', rec.s1Group.position, i, 1);
            registerAnchor(focusAnchors, 'hbond', midCenter, i, 0);
            if (rec.methylGroups.length > 0) registerAnchor(focusAnchors, 'methylation', rec.s1Group.position, i, 1);
            if (rec.dimerGroup) registerAnchor(focusAnchors, 'thymine_dimer', rec.s1Group.position, i, 1);
            if (rec.intercalatorMesh) registerAnchor(focusAnchors, 'intercalator', rec.intercalatorMesh.position, i, 0);

            if (i === midIdx) {
                annotationTargets.cgPair.copy(midCenter);
                annotationTargets.backbone.copy(rec.s2Group.position);
                annotationTargets.metricDiameter1.copy(rec.s1Group.position);
                annotationTargets.metricDiameter2.copy(rec.s2Group.position);
            }
            if (i === Math.min(NUM_PAIRS - 1, midIdx + 1)) {
                annotationTargets.atPair.copy(midCenter);
                annotationTargets.metricRise1.copy(rec.s1Group.position);
            }
            if (i === Math.min(NUM_PAIRS - 1, midIdx + 2)) annotationTargets.metricRise2.copy(rec.s1Group.position);
            if (i === Math.max(0, Math.floor(NUM_PAIRS / 3))) {
                annotationTargets.majorGroove.copy(midCenter);
                annotationTargets.metricPitch1.copy(rec.s1Group.position);
            }
            if (i === Math.min(NUM_PAIRS - 1, Math.floor(NUM_PAIRS * 0.72))) {
                annotationTargets.minorGroove.copy(midCenter);
                annotationTargets.metricPitch2.copy(rec.s1Group.position);
            }
            if (i === 0) {
                annotationTargets.strand1Top.copy(rec.s1Group.position);
                annotationTargets.strand2Top.copy(rec.s2Group.position);
            }
            if (i === NUM_PAIRS - 1) {
                annotationTargets.strand1Bottom.copy(rec.s1Group.position);
                annotationTargets.strand2Bottom.copy(rec.s2Group.position);
            }
        }

        currentMinY = minY - 1.4;
        currentMaxY = maxY + 1.4;

        const ribScale = Math.max(0.35, 1 - pose.explodeProgress * 0.14);
        rib1.update(splinePts1, ribScale);
        if (isBuilder) {
            rib2.updateSubset(splinePts2, builderFlags, ribScale);
        } else {
            rib2.inst.visible = true;
            rib2.update(splinePts2, ribScale);
        }
        if (renderMode === 'bio') {
            rail1.update(railPts1, ribScale);
            if (isBuilder) {
                rail2.updateSubset(railPts2, builderFlags, ribScale);
            } else {
                rail2.inst.visible = true;
                rail2.update(railPts2, ribScale);
            }
        }
        if (anyRepVisible) {
            nRib1.updateSubset(nascentPts1, nascentFlags1, 1.0);
            nRib2.updateSubset(nascentPts2, nascentFlags2, 1.0);
        } else {
            nRib1.inst.visible = false;
            nRib2.inst.visible = false;
        }
        if (anyRnaVisible) {
            rnaRib.updateSubset(rnaPts, rnaFlags, 1.0);
        } else {
            rnaRib.inst.visible = false;
        }

        if (mgInst && wOInst && wHInst && curState.showIons) {
            ionPairIndices.forEach((pIdx, k) => {
                const p1 = splinePts1[pIdx];
                const p2 = splinePts2[pIdx];
                TEMP_MAT4.makeTranslation(p1.x * 1.22, p1.y, p1.z * 1.22);
                mgInst.setMatrixAt(k * 2, TEMP_MAT4);
                TEMP_MAT4.makeTranslation(p2.x * 1.22, p2.y, p2.z * 1.22);
                mgInst.setMatrixAt(k * 2 + 1, TEMP_MAT4);
                registerAnchor(focusAnchors, 'ion_mg', TEMP_VEC.set(p1.x * 1.22, p1.y, p1.z * 1.22), pIdx, 1);

                const wx = (p1.x + p2.x) * 0.22;
                const wy = (p1.y + p2.y) * 0.5;
                const wz = (p1.z + p2.z) * 0.22;
                TEMP_MAT4.makeTranslation(wx, wy, wz);
                wOInst.setMatrixAt(k, TEMP_MAT4);
                // H-O-H bond angle calibrated to ~104.5° (±52.25° from +Y)
                TEMP_MAT4.makeTranslation(wx + 0.19, wy + 0.145, wz);
                wHInst.setMatrixAt(k * 2, TEMP_MAT4);
                TEMP_MAT4.makeTranslation(wx - 0.19, wy + 0.145, wz);
                wHInst.setMatrixAt(k * 2 + 1, TEMP_MAT4);
                registerAnchor(focusAnchors, 'water_hydration', TEMP_VEC.set(wx, wy, wz), pIdx, 0);
            });
            mgInst.instanceMatrix.needsUpdate = true;
            wOInst.instanceMatrix.needsUpdate = true;
            wHInst.instanceMatrix.needsUpdate = true;
        }

        // Update schematic Blender enzyme positions smoothly along active fork / bubble
        const enzymesEnabled = Boolean(curState.showEnzymes) && curState.builderFilledCount === null;
        if (helicaseMesh) {
            const activeFork = isRep && repForkSweep > 0.01 && repForkSweep < 0.99;
            const activeUnzip = !isRep && pose.unzipProgress > 0.12 && pose.unzipProgress < 0.96;
            if (enzymesEnabled && (activeFork || activeUnzip)) {
                const sweep = activeFork ? repForkSweep : unzipSweep;
                const forkF = THREE.MathUtils.clamp(sweep * (NUM_PAIRS - 1), 0, NUM_PAIRS - 1);
                const fIdx = Math.floor(forkF);
                const nIdx = Math.min(NUM_PAIRS - 1, fIdx + 1);
                const frac = forkF - fIdx;
                const fy = THREE.MathUtils.lerp(pairCenters[fIdx].y, pairCenters[nIdx].y, frac);
                const fx = THREE.MathUtils.lerp(pairCenters[fIdx].x, pairCenters[nIdx].x, frac);
                const fz = THREE.MathUtils.lerp(pairCenters[fIdx].z, pairCenters[nIdx].z, frac);
                const fadeIn = easeInOutSine(Math.min(1, sweep / 0.10));
                const fadeOut = easeInOutSine(Math.min(1, (1 - sweep) / 0.12));
                helicaseMesh.visible = true;
                helicaseMesh.position.set(fx, fy + 0.4, fz);
                helicaseMesh.rotation.y = pose.thermalPhase * 0.55;
                helicaseMesh.scale.setScalar(Math.max(0.15, Math.min(fadeIn, fadeOut) * 1.15));
            } else {
                helicaseMesh.visible = false;
            }
        }
        if (dnaPolMesh) {
            if (enzymesEnabled && isRep && repForkSweep > 0.10 && repForkSweep < 0.97) {
                const leadF = THREE.MathUtils.clamp(repForkSweep * (NUM_PAIRS + 1.0) - 2.4, 0, NUM_PAIRS - 1);
                const pIdx = Math.floor(leadF);
                const nIdx = Math.min(NUM_PAIRS - 1, pIdx + 1);
                const frac = leadF - pIdx;
                const pt = TEMP_VEC.lerpVectors(nascentPts1[pIdx], nascentPts1[nIdx], frac);
                const fadeIn = easeInOutSine(Math.min(1, (repForkSweep - 0.10) / 0.12));
                dnaPolMesh.visible = true;
                dnaPolMesh.position.set(pt.x, pt.y, pt.z);
                dnaPolMesh.rotation.set(0.18, pose.thermalPhase * 0.35 + Math.PI * 0.5, 0);
                dnaPolMesh.scale.setScalar(THREE.MathUtils.lerp(0.2, 0.72, fadeIn));
            } else {
                dnaPolMesh.visible = false;
            }
        }
        if (rnaPolMesh) {
            if (enzymesEnabled && isTrans && bubbleFade > 0.05 && bubbleCenter > -0.8 && bubbleCenter < NUM_PAIRS + 1.2) {
                const bc = THREE.MathUtils.clamp(bubbleCenter, 0, NUM_PAIRS - 1);
                const bIdx = Math.floor(bc);
                const nIdx = Math.min(NUM_PAIRS - 1, bIdx + 1);
                const frac = bc - bIdx;
                const bx = THREE.MathUtils.lerp(pairCenters[bIdx].x, pairCenters[nIdx].x, frac);
                const by = THREE.MathUtils.lerp(pairCenters[bIdx].y, pairCenters[nIdx].y, frac);
                const bz = THREE.MathUtils.lerp(pairCenters[bIdx].z, pairCenters[nIdx].z, frac);
                const endFade = easeInOutSine(THREE.MathUtils.clamp((NUM_PAIRS + 1.2 - bubbleCenter) / 1.8, 0, 1));
                rnaPolMesh.visible = true;
                rnaPolMesh.position.set(bx, by, bz);
                rnaPolMesh.rotation.y = Math.sin(pose.thermalPhase * 0.25) * 0.15;
                rnaPolMesh.scale.setScalar(Math.max(0.2, bubbleFade * endFade * 1.18));
            } else {
                rnaPolMesh.visible = false;
            }
        }
    };

    recomputeLayout(state, []);

    const getTransitionStatus = (curState: EngineState): TransitionStatus => {
        // Priority order: Replication > Unzip > Explode > Melting > Conformation Junction > Condition
        if (curState.assemblyMode === 'transcription' && pose.transcriptionProgress > 0.005) {
            const p = Math.min(1, pose.transcriptionProgress);
            const stage =
                p < 0.14 ? 'Tahap 1/3 · Pembukaan gelembung transkripsi lokal'
                    : p < 0.78 ? "Tahap 2/3 · Sintesis mRNA 5′→3′ (A→U menggantikan Timin)"
                        : 'Tahap 3/3 · Pelepasan untai mRNA tunggal & penutupan DNA';
            return { active: true, title: 'Transkripsi DNA → mRNA', stage, progress: p };
        }
        if (curState.assemblyMode === 'replication' && pose.replicationProgress > 0.005) {
            const p = Math.min(1, pose.replicationProgress);
            const stage =
                p < 0.12 ? 'Tahap 1/4 · Inisiasi & pelemahan ikatan H lokal'
                    : p < 0.34 ? "Tahap 2/4 · Pembukaan garpu & sintesis Untai Maju (5'→3')"
                        : p < 0.84 ? 'Tahap 3/4 · Sintesis fragmen Okazaki (Untai Lambat) & ligasi'
                            : 'Tahap 4/4 · Dua dupleks anak semikonservatif terbentuk';
            return { active: true, title: 'Replikasi Semikonservatif', stage, progress: p };
        }
        if (pose.unzipProgress > 0.005 && pose.unzipProgress < 0.995) {
            const opening = curState.assemblyMode === 'unzipped';
            const p = opening ? pose.unzipProgress : 1 - pose.unzipProgress;
            const stage = opening
                ? p < 0.18 ? 'Tahap 1/3 · Relaksasi torsi & breathing terminal'
                    : p < 0.85 ? 'Tahap 2/3 · Pemutusan ikatan hidrogen berurutan'
                        : 'Tahap 3/3 · Stabilisasi untai tunggal antiparalel'
                : p < 0.2 ? 'Tahap 1/3 · Pendekatan untai komplementer'
                    : p < 0.85 ? 'Tahap 2/3 · Re-hibridisasi pasangan basa (Annealing)'
                        : 'Tahap 3/3 · Penguncian ulang pilinan dupleks';
            return { active: true, title: opening ? 'Pembukaan Untai (Unzip)' : 'Penyatuan Untai (Annealing)', stage, progress: p };
        }
        if (pose.explodeProgress > 0.005 && pose.explodeProgress < 0.995) {
            const p = curState.assemblyMode === 'exploded' ? pose.explodeProgress : 1 - pose.explodeProgress;
            return {
                active: true,
                title: curState.assemblyMode === 'exploded' ? 'Pemisahan Diagram (Exploded)' : 'Perakitan Ulang Heliks',
                stage: p < 0.5 ? 'Tahap 1/2 · Pemisahan radial terkendali' : 'Tahap 2/2 · Penataan posisi komponen',
                progress: p
            };
        }
        if (pose.confWaveProgress < 0.995) {
            const p = pose.confWaveProgress;
            const from = pose.fromConf.id;
            const to = pose.toConf.id;
            const stage =
                to === 'Z'
                    ? p < 0.30 ? 'Tahap 1/3 · Relaksasi pilinan & peregangan aksial'
                        : p < 0.78 ? 'Tahap 2/3 · Propagasi B-Z Junction (kanan → kidal)'
                            : 'Tahap 3/3 · Stabilisasi tulang punggung zigzag Z-DNA'
                    : to === 'A'
                        ? p < 0.35 ? 'Tahap 1/3 · Dehidrasi & kemiringan basa menuju 19°'
                            : p < 0.75 ? 'Tahap 2/3 · Pelebaran radius & pemadatan aksial'
                                : 'Tahap 3/3 · Ekuilibrasi lekukan A-DNA'
                        : p < 0.30 ? 'Tahap 1/3 · Relaksasi torsi heliks'
                            : p < 0.75 ? 'Tahap 2/3 · Realignment sudut puntir 34.29°/pb'
                                : 'Tahap 3/3 · Ekuilibrasi B-DNA fisiologis';
            return { active: true, title: `Transisi ${from}-DNA → ${to}-DNA`, stage, progress: p };
        }
        if (curState.condition === 'thymine_dimer' && pose.kinkAlpha < 0.995) {
            const p = pose.kinkAlpha;
            return {
                active: true,
                title: 'Pembentukan Dimer Timin (CPD)',
                stage: p < 0.45 ? 'Tahap 1/2 · Ikatan silang siklobutana C5-C5 / C6-C6' : 'Tahap 2/2 · Tekukan sumbu heliks 30° akibat tegangan cincin',
                progress: p
            };
        }
        if (curState.condition === 'intercalation' && pose.intercalateAlpha < 0.995) {
            const p = pose.intercalateAlpha;
            return {
                active: true,
                title: 'Interkalasi Obat Planar',
                stage: p < 0.50 ? 'Tahap 1/2 · Peregangan aksial & unwinding −26°' : 'Tahap 2/2 · Penyisipan molekul aromatik ke rongga π-π',
                progress: p
            };
        }
        if (curState.condition === 'methylation' && pose.methylAlpha < 0.995) {
            return {
                active: true,
                title: 'Metilasi Epigenetik (5-mC)',
                stage: 'Penambahan gugus -CH₃ berurutan pada posisi C5 sitosin',
                progress: pose.methylAlpha
            };
        }
        if (pose.nerRepairProgress > 0.005) {
            const p = Math.min(1, pose.nerRepairProgress);
            const stage =
                p < 0.32 ? 'Tahap 1/3 · Pemotongan (eksisi) dua Timin rusak oleh enzim NER'
                    : p < 0.68 ? 'Tahap 2/3 · Pelurusan kembali sumbu heliks (30° → 0°)'
                        : 'Tahap 3/3 · Penambalan Timin normal & penyambungan ikatan H';
            return { active: true, title: 'Perbaikan DNA (NER)', stage, progress: p };
        }
        if (curState.condition === 'normal' && pose.kinkAlpha > 0.015) {
            return {
                active: true,
                title: 'Pemulihan Lesi CPD → Normal',
                stage: 'Relaksasi tekukan sumbu heliks 30° → 0°',
                progress: 1 - pose.kinkAlpha
            };
        }
        if (curState.condition === 'normal' && pose.intercalateAlpha > 0.015) {
            return {
                active: true,
                title: 'Pelepasan Interkalator → Normal',
                stage: 'Penutupan rongga π-π & pemulihan sudut puntir',
                progress: 1 - pose.intercalateAlpha
            };
        }
        if (curState.assemblyMode === 'melting' && pose.meltProgress < 0.995) {
            return {
                active: true,
                title: 'Denaturasi Termal (Melting)',
                stage: 'Peregangan ikatan H dimulai dari segmen kaya A=T & ujung untai',
                progress: pose.meltProgress
            };
        }
        return { active: false, title: '', stage: '', progress: 1 };
    };

    const moveLinear = (curr: number, target: number, ratePerSec: number, dt: number) => {
        if (curr < target) return Math.min(target, curr + dt * ratePerSec);
        if (curr > target) return Math.max(target, curr - dt * ratePerSec);
        return target;
    };

    const updateFrame = (
        _nowMs: number,
        dt: number,
        curState: EngineState,
        pairMeltProbs: number[]
    ) => {
        ionGroup.visible = curState.showIons;
        const speedMul = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 8 : 1;

        // Detect conformation target switch -> launch progressive B-Z / B-A junction wave (3.2 s)!
        if (curState.conformation !== lastConfTarget) {
            const midB = easeInOutSine(pose.confWaveProgress);
            pose.fromConf = {
                id: lastConfTarget,
                radius: THREE.MathUtils.lerp(pose.fromConf.radius, pose.toConf.radius, midB),
                heightStep: THREE.MathUtils.lerp(pose.fromConf.heightStep, pose.toConf.heightStep, midB),
                angleStep: THREE.MathUtils.lerp(pose.fromConf.angleStep, pose.toConf.angleStep, midB),
                majorMinorOffset: THREE.MathUtils.lerp(pose.fromConf.majorMinorOffset, pose.toConf.majorMinorOffset, midB),
                tilt: THREE.MathUtils.lerp(pose.fromConf.tilt, pose.toConf.tilt, midB),
                propeller: THREE.MathUtils.lerp(pose.fromConf.propeller, pose.toConf.propeller, midB),
                zigzagAmount: THREE.MathUtils.lerp(pose.fromConf.zigzagAmount, pose.toConf.zigzagAmount, midB)
            };
            pose.toConf = confSnapshot(curState.conformation);
            pose.confWaveProgress = 0;
            lastConfTarget = curState.conformation;
        }
        pose.confWaveProgress = moveLinear(pose.confWaveProgress, 1, (1 / 3.2) * speedMul, dt);

        // Linear deliberate pacing for Unzip (3.6 s), Explode (2.2 s), Melting (2.6 s)
        lastUnzipTarget = curState.assemblyMode === 'unzipped' ? 1 : 0;
        lastExplodeTarget = curState.assemblyMode === 'exploded' ? 1 : 0;
        lastMeltTarget = curState.assemblyMode === 'melting' ? 1 : 0;
        pose.unzipProgress = moveLinear(pose.unzipProgress, lastUnzipTarget, (1 / 3.6) * speedMul, dt);
        pose.explodeProgress = moveLinear(pose.explodeProgress, lastExplodeTarget, (1 / 2.2) * speedMul, dt);
        pose.meltProgress = moveLinear(pose.meltProgress, lastMeltTarget, (1 / 2.6) * speedMul, dt);

        // Cause-then-effect Condition timing (2.4 s monotonic progression) & 3-stage NER repair (~3.6 s)
        lastCondTarget = curState.condition;
        if (pose.nerRepairProgress > 0.005) {
            pose.nerRepairProgress += dt * (1 / 3.6) * speedMul;
            if (pose.nerRepairProgress >= 1) {
                pose.nerRepairProgress = 0;
                pose.kinkAlpha = 0;
            } else {
                pose.kinkAlpha = Math.max(0, 1 - pose.nerRepairProgress);
            }
        } else {
            pose.kinkAlpha = moveLinear(pose.kinkAlpha, lastCondTarget === 'thymine_dimer' ? 1 : 0, (1 / 2.4) * speedMul, dt);
        }
        pose.intercalateAlpha = moveLinear(pose.intercalateAlpha, lastCondTarget === 'intercalation' ? 1 : 0, (1 / 2.4) * speedMul, dt);
        pose.methylAlpha = moveLinear(pose.methylAlpha, lastCondTarget === 'methylation' ? 1 : 0, (1 / 2.0) * speedMul, dt);

        // Slow, educational, watchable Semi-Conservative Replication cycle (~12.5 s)
        if (curState.assemblyMode === 'replication') {
            pose.replicationProgress += dt * (1 / 12.5) * speedMul;
            if (pose.replicationProgress > 1.16) {
                pose.replicationProgress = 0; // brief pause at completion (1.0 -> 1.16) before looping cleanly
            }
        } else {
            pose.replicationProgress = moveLinear(pose.replicationProgress, 0, (1 / 1.8) * speedMul, dt);
        }

        // Calm educational Transcription Bubble & mRNA synthesis cycle (~10.5 s)
        if (curState.assemblyMode === 'transcription') {
            pose.transcriptionProgress += dt * (1 / 10.5) * speedMul;
            if (pose.transcriptionProgress > 1.18) {
                pose.transcriptionProgress = 0;
            }
        } else {
            pose.transcriptionProgress = moveLinear(pose.transcriptionProgress, 0, (1 / 1.6) * speedMul, dt);
        }

        // Smooth Base Builder s2 docking & gentle wrong-choice micro-shake
        if (curState.builderWrongTrigger !== lastWrongTrigger) {
            lastWrongTrigger = curState.builderWrongTrigger;
            wrongShake = 1.0;
        }
        if (wrongShake > 0) wrongShake = Math.max(0, wrongShake - dt * 3.4);
        for (let i = 0; i < NUM_PAIRS; i++) {
            const targetDock = curState.builderFilledCount === null || i < curState.builderFilledCount ? 1 : 0;
            builderDock[i] = moveLinear(builderDock[i], targetDock, (1 / 0.65) * speedMul, dt);
        }

        const tempFactor = THREE.MathUtils.clamp((curState.temperatureC - 15) / 65, 0.2, 1.5);
        if (curState.thermalDynamics) {
            pose.thermalPhase += dt * (1.8 + tempFactor * 1.1);
            mats.hbondDot.emissiveIntensity = 0.85 + Math.sin(pose.thermalPhase * 1.2) * 0.10;
        }

        recomputeLayout(curState, pairMeltProbs);
    };

    return {
        root,
        ionGroup,
        raycastTargets,
        bucketMaterials,
        focusAnchors,
        annotationTargets,
        pairCenters,
        pairBaseData,
        objectCount,
        getVerticalBounds: () => ({ minY: currentMinY, maxY: currentMaxY }),
        getMetaFromIntersection: (hit: THREE.Intersection) => {
            const m = meshMeta.get(hit.object);
            if (!m) return null;
            const strandTag = m.strand === 1 ? ' U1' : m.strand === 2 ? ' U2' : '';
            return {
                type: m.type,
                label: `${m.type} #${m.pairIndex + 1}${strandTag}`,
                pairIndex: m.pairIndex,
                strand: m.strand,
                worldAnchor: hit.point.clone(),
                pulseObj: m.pulseObj
            };
        },
        getCurrentPose: () => ({ ...pose, fromConf: { ...pose.fromConf }, toConf: { ...pose.toConf } }),
        applyInitialPose: (incomingPose: TransitionPose) => {
            Object.assign(pose, incomingPose, {
                fromConf: { ...incomingPose.fromConf },
                toConf: { ...incomingPose.toConf }
            });
            lastConfTarget = incomingPose.toConf.id;
            recomputeLayout(state, []);
        },
        setCrossfadeAlpha: (alpha: number) => mats.setGlobalFade(alpha),
        setClipPlane: (plane: THREE.Plane | null) => mats.setClipPlane(plane),
        getTransitionStatus,
        updateFrame,
        applyFilter,
        dispose: () => {
            root.traverse(obj => {
                if ((obj as THREE.InstancedMesh).isInstancedMesh) {
                    (obj as THREE.InstancedMesh).dispose();
                }
            });
            root.clear();
        }
    };
}
