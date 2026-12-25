import * as THREE from 'three';
import { PbrTextureBundle } from './types';
import { LabPbrMaps } from './blenderAssetLoader';

export interface MaterialConfig {
    envIntensity: number;
    usePhysical: boolean;
}

export interface DnaMaterialBank {
    backbone: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    backboneRail: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    sugarNode: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    phosphateNode: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    sugarFill: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    base: Record<'A' | 'T' | 'G' | 'C', THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>;
    ringFill: Record<'A' | 'T' | 'G' | 'C', THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>;
    badge: Record<'A' | 'T' | 'G' | 'C', THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>;
    // Per-base element tint buckets (so filtering A NEVER dims N/O/H inside A!)
    baseElement: Record<'A' | 'T' | 'G' | 'C' | 'backbone', {
        N: THREE.MeshStandardMaterial;
        O: THREE.MeshStandardMaterial;
        H: THREE.MeshStandardMaterial;
    }>;
    // Instanced neutral materials (for CPK, Ball & Stick, Electrostatic with setColorAt!)
    instancedAtom: Record<'A' | 'T' | 'G' | 'C' | 'backbone' | 'hbond', THREE.MeshStandardMaterial>;
    instancedBond: Record<'A' | 'T' | 'G' | 'C' | 'backbone' | 'hbond', THREE.MeshStandardMaterial>;
    // Dedicated calibrated matte-satin ESP materials (never blinding white!)
    electroSlab: Record<'A' | 'T' | 'G' | 'C', THREE.MeshStandardMaterial>;
    electroBackbone: THREE.MeshStandardMaterial;
    hbondDot: THREE.MeshStandardMaterial;
    hbondGlowTube: THREE.MeshBasicMaterial;
    methylCarbon: THREE.MeshStandardMaterial;
    methylHydrogen: THREE.MeshStandardMaterial;
    dimerBridge: THREE.MeshStandardMaterial;
    intercalatorPlate: THREE.MeshStandardMaterial;
    ionMg: THREE.MeshStandardMaterial;
    waterO: THREE.MeshStandardMaterial;
    waterH: THREE.MeshStandardMaterial;
    nascentBackbone: THREE.MeshStandardMaterial;
    nascentBase: Record<'A' | 'T' | 'G' | 'C', THREE.MeshStandardMaterial>;
    rnaBackbone: THREE.MeshStandardMaterial;
    rnaBase: Record<'A' | 'U' | 'G' | 'C', THREE.MeshStandardMaterial>;
    rnaBond: THREE.MeshStandardMaterial;
    enzymeHelicase: THREE.MeshStandardMaterial;
    enzymeDnaPol: THREE.MeshStandardMaterial;
    enzymeRnaPol: THREE.MeshStandardMaterial;
    setEnvIntensity: (intensity: number) => void;
    setGlobalFade: (alpha: number) => void;
    setClipPlane: (plane: THREE.Plane | null) => void;
    setStudyThemeBlend: (blend: number) => void;
    setColorblindPalette: (enabled: boolean) => void;
    setBlenderShading: (enabled: boolean, maps?: LabPbrMaps | null) => void;
    registerAll: (list: THREE.Material[]) => void;
    dispose: () => void;
}

const BASE_PALETTE = {
    A: { color: 0x2563eb, emissive: 0x1d4ed8, fill: 0x3b82f6 },
    T: { color: 0xf59e0b, emissive: 0xb45309, fill: 0xfbbf24 },
    G: { color: 0x10b981, emissive: 0x047857, fill: 0x10b981 },
    C: { color: 0xf43f5e, emissive: 0xbe123c, fill: 0xf43f5e }
} as const;

// Okabe-Ito colorblind-safe palette (distinguishable under protanopia/deuteranopia/tritanopia)
const OKABE_ITO_PALETTE = {
    A: { color: 0x0072b2, emissive: 0x004e7a, fill: 0x0072b2 }, // deep blue
    T: { color: 0xf0e442, emissive: 0x9b8f11, fill: 0xf0e442 }, // bright yellow
    G: { color: 0x009e73, emissive: 0x00664a, fill: 0x009e73 }, // bluish teal-green
    C: { color: 0xd55e00, emissive: 0x8f3f00, fill: 0xd55e00 }  // vermilion orange
} as const;

export const ELEMENT_HEX: Record<string, number> = {
    C: 0x475569,
    N: 0x2563eb,
    O: 0xef4444,
    P: 0xf59e0b,
    H: 0xe2e8f0,
    S: 0xfacc15,
    MG: 0x2dd4bf,
    NA: 0x818cf8,
    CL: 0x22c55e
};

export function createDnaMaterialBank(tex: PbrTextureBundle, cfg: MaterialConfig): DnaMaterialBank {
    const allMats: THREE.Material[] = [];
    const baseOpacity = new WeakMap<THREE.Material, number>();
    const baseTransparent = new WeakMap<THREE.Material, boolean>();
    const baseDepthWrite = new WeakMap<THREE.Material, boolean>();
    const track = <T extends THREE.Material>(m: T): T => {
        allMats.push(m);
        baseOpacity.set(m, m.opacity);
        baseTransparent.set(m, m.transparent);
        baseDepthWrite.set(m, m.depthWrite);
        return m;
    };

    const ns = new THREE.Vector2(0.24, 0.24);
    const nsBB = new THREE.Vector2(0.32, 0.32);
    const nsSubtle = new THREE.Vector2(0.16, 0.16);

    const makeSurface = (opts: THREE.MeshPhysicalMaterialParameters) => {
        if (cfg.usePhysical) {
            return track(new THREE.MeshPhysicalMaterial(opts));
        }
        // Explicitly omit undefined keys so Three.js logs zero Material warnings on medium/low/mobile tiers
        const std: THREE.MeshStandardMaterialParameters = {};
        if (opts.color !== undefined) std.color = opts.color;
        if (opts.roughness !== undefined) std.roughness = opts.roughness;
        if (opts.metalness !== undefined) std.metalness = opts.metalness;
        if (opts.roughnessMap !== undefined) std.roughnessMap = opts.roughnessMap;
        if (opts.metalnessMap !== undefined) std.metalnessMap = opts.metalnessMap;
        if (opts.normalMap !== undefined) std.normalMap = opts.normalMap;
        if (opts.normalScale !== undefined) std.normalScale = opts.normalScale;
        if (opts.emissive !== undefined) std.emissive = opts.emissive;
        if (opts.emissiveIntensity !== undefined) std.emissiveIntensity = opts.emissiveIntensity;
        if (opts.envMapIntensity !== undefined) std.envMapIntensity = opts.envMapIntensity;
        if (opts.transparent !== undefined) std.transparent = opts.transparent;
        if (opts.opacity !== undefined) std.opacity = opts.opacity;
        if (opts.side !== undefined) std.side = opts.side;
        if (opts.depthWrite !== undefined) std.depthWrite = opts.depthWrite;
        return track(new THREE.MeshStandardMaterial(std));
    };

    const backbone = makeSurface({
        color: 0x6366f1,
        roughness: 0.27,
        metalness: 0.44,
        roughnessMap: tex.backboneRoughnessMap,
        metalnessMap: tex.backboneMetalnessMap,
        normalMap: tex.backboneNormalMap,
        normalScale: nsBB,
        clearcoat: 0.88,
        clearcoatRoughness: 0.12,
        iridescence: 0.32,
        iridescenceIOR: 1.38,
        emissive: 0x312e81,
        emissiveIntensity: 0.22,
        envMapIntensity: cfg.envIntensity
    });

    const backboneRail = makeSurface({
        color: 0x38bdf8,
        roughness: 0.18,
        metalness: 0.68,
        roughnessMap: tex.backboneRoughnessMap,
        metalnessMap: tex.backboneMetalnessMap,
        normalMap: tex.backboneNormalMap,
        normalScale: nsBB,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.56,
        envMapIntensity: cfg.envIntensity * 1.08
    });

    const sugarNode = makeSurface({
        color: 0x818cf8,
        roughness: 0.25,
        metalness: 0.38,
        roughnessMap: tex.roughnessMap,
        metalnessMap: tex.metalnessMap,
        normalMap: tex.normalMap,
        normalScale: ns,
        clearcoat: 0.84,
        emissive: 0x312e81,
        emissiveIntensity: 0.18,
        envMapIntensity: cfg.envIntensity
    });

    const phosphateNode = makeSurface({
        color: 0xf59e0b,
        roughness: 0.20,
        metalness: 0.56,
        roughnessMap: tex.roughnessMap,
        metalnessMap: tex.metalnessMap,
        normalMap: tex.normalMap,
        normalScale: ns,
        clearcoat: 0.90,
        emissive: 0xb45309,
        emissiveIntensity: 0.36,
        envMapIntensity: cfg.envIntensity * 1.05
    });

    const sugarFill = makeSurface({
        color: 0x818cf8,
        roughness: 0.22,
        metalness: 0.25,
        transparent: true,
        opacity: 0.45,
        emissive: 0x3730a3,
        emissiveIntensity: 0.18,
        envMapIntensity: cfg.envIntensity,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const makeBaseMat = (k: 'A' | 'T' | 'G' | 'C') =>
        makeSurface({
            color: BASE_PALETTE[k].color,
            roughness: 0.25,
            metalness: 0.42,
            roughnessMap: tex.roughnessMap,
            metalnessMap: tex.metalnessMap,
            normalMap: tex.normalMap,
            normalScale: ns,
            clearcoat: 0.86,
            clearcoatRoughness: 0.12,
            emissive: BASE_PALETTE[k].emissive,
            emissiveIntensity: 0.24,
            envMapIntensity: cfg.envIntensity
        });

    const makeRingFill = (k: 'A' | 'T' | 'G' | 'C') =>
        makeSurface({
            color: BASE_PALETTE[k].fill,
            roughness: 0.18,
            metalness: 0.28,
            clearcoat: 0.90,
            iridescence: 0.35,
            transparent: true,
            opacity: 0.56,
            emissive: BASE_PALETTE[k].emissive,
            emissiveIntensity: 0.32,
            envMapIntensity: cfg.envIntensity,
            side: THREE.DoubleSide,
            depthWrite: false
        });

    const makeBadge = (k: 'A' | 'T' | 'G' | 'C') =>
        track(
            new THREE.MeshStandardMaterial({
                map: tex.letterTextures[k],
                emissiveMap: tex.letterTextures[k],
                emissive: new THREE.Color(BASE_PALETTE[k].fill),
                emissiveIntensity: 0.26,
                roughness: 0.24,
                metalness: 0.38,
                envMapIntensity: cfg.envIntensity,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2
            })
        );

    const makeElemBucket = () => ({
        N: track(
            new THREE.MeshStandardMaterial({
                color: ELEMENT_HEX.N,
                roughness: 0.25,
                metalness: 0.40,
                normalMap: tex.normalMap,
                normalScale: nsSubtle,
                emissive: 0x1e40af,
                emissiveIntensity: 0.18,
                envMapIntensity: cfg.envIntensity
            })
        ),
        O: track(
            new THREE.MeshStandardMaterial({
                color: ELEMENT_HEX.O,
                roughness: 0.22,
                metalness: 0.42,
                normalMap: tex.normalMap,
                normalScale: nsSubtle,
                emissive: 0x991b1b,
                emissiveIntensity: 0.20,
                envMapIntensity: cfg.envIntensity
            })
        ),
        H: track(
            new THREE.MeshStandardMaterial({
                color: ELEMENT_HEX.H,
                roughness: 0.24,
                metalness: 0.24,
                emissive: 0x38bdf8,
                emissiveIntensity: 0.08,
                envMapIntensity: cfg.envIntensity
            })
        )
    });

    const makeInstancedAtom = () =>
        track(
            new THREE.MeshStandardMaterial({
                color: 0xffffff, // multiplied by instanceColor
                roughness: 0.36,
                metalness: 0.24,
                roughnessMap: tex.roughnessMap,
                normalMap: tex.normalMap,
                normalScale: nsSubtle,
                envMapIntensity: cfg.envIntensity * 0.78
            })
        );

    const makeElectroSlab = () =>
        track(
            new THREE.MeshStandardMaterial({
                color: 0x64748b, // calm neutral hydrophobic slate (below bloom threshold!)
                roughness: 0.50,
                metalness: 0.14,
                normalMap: tex.normalMap,
                normalScale: nsSubtle,
                envMapIntensity: cfg.envIntensity * 0.65
            })
        );

    const electroBackbone = track(
        new THREE.MeshStandardMaterial({
            color: 0xb91c1c, // clear -1e anionic crimson without glare
            roughness: 0.36,
            metalness: 0.22,
            roughnessMap: tex.backboneRoughnessMap,
            normalMap: tex.backboneNormalMap,
            normalScale: nsBB,
            emissive: 0x450a0a,
            emissiveIntensity: 0.18,
            envMapIntensity: cfg.envIntensity * 0.75
        })
    );

    const makeInstancedBond = () =>
        track(
            new THREE.MeshStandardMaterial({
                color: 0xcbd5e1,
                roughness: 0.28,
                metalness: 0.62,
                envMapIntensity: cfg.envIntensity
            })
        );

    const hbondDot = track(
        new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            roughness: 0.14,
            metalness: 0.50,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.92,
            envMapIntensity: cfg.envIntensity * 1.1
        })
    );

    const hbondGlowTube = track(
        new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );

    const methylCarbon = track(
        new THREE.MeshStandardMaterial({
            color: 0xc084fc,
            roughness: 0.22,
            metalness: 0.45,
            emissive: 0x7e22ce,
            emissiveIntensity: 0.62,
            envMapIntensity: cfg.envIntensity
        })
    );

    const methylHydrogen = track(
        new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.24,
            metalness: 0.22,
            emissive: 0x9333ea,
            emissiveIntensity: 0.18,
            envMapIntensity: cfg.envIntensity
        })
    );

    const dimerBridge = track(
        new THREE.MeshStandardMaterial({
            color: 0xfb923c,
            roughness: 0.20,
            metalness: 0.55,
            emissive: 0xc2410c,
            emissiveIntensity: 0.72,
            envMapIntensity: cfg.envIntensity
        })
    );

    const intercalatorPlate = track(
        new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            roughness: 0.18,
            metalness: 0.64,
            emissive: 0xbe123c,
            emissiveIntensity: 0.72,
            envMapIntensity: cfg.envIntensity * 1.1
        })
    );

    const ionMg = track(
        new THREE.MeshStandardMaterial({
            color: 0x2dd4bf,
            roughness: 0.16,
            metalness: 0.84,
            emissive: 0x0f766e,
            emissiveIntensity: 0.66,
            envMapIntensity: cfg.envIntensity * 1.15
        })
    );

    const waterO = track(
        new THREE.MeshStandardMaterial({
            color: 0x67e8f9,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            roughness: 0.14,
            metalness: 0.20,
            emissive: 0x0891b2,
            emissiveIntensity: 0.30,
            envMapIntensity: cfg.envIntensity
        })
    );

    const waterH = track(
        new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.86,
            depthWrite: false,
            roughness: 0.20,
            metalness: 0.16,
            envMapIntensity: cfg.envIntensity
        })
    );

    const nascentBackbone = track(
        new THREE.MeshStandardMaterial({
            color: 0x34d399,
            roughness: 0.20,
            metalness: 0.55,
            emissive: 0x10b981,
            emissiveIntensity: 0.72,
            transparent: true,
            opacity: 0.92,
            envMapIntensity: cfg.envIntensity
        })
    );

    const makeNascentBase = (k: 'A' | 'T' | 'G' | 'C') =>
        track(
            new THREE.MeshStandardMaterial({
                color: BASE_PALETTE[k].fill,
                roughness: 0.22,
                metalness: 0.45,
                emissive: BASE_PALETTE[k].fill,
                emissiveIntensity: 0.65,
                transparent: true,
                opacity: 0.90,
                envMapIntensity: cfg.envIntensity
            })
        );

    const nascentBase = {
        A: makeNascentBase('A'),
        T: makeNascentBase('T'),
        G: makeNascentBase('G'),
        C: makeNascentBase('C')
    };

    // mRNA Transcription materials (distinct violet ribose-phosphate backbone & magenta-pink Uracil!)
    const rnaBackbone = track(
        new THREE.MeshStandardMaterial({
            color: 0x9333ea,
            roughness: 0.22,
            metalness: 0.45,
            emissive: 0x7e22ce,
            emissiveIntensity: 0.48,
            transparent: true,
            opacity: 0.94,
            envMapIntensity: cfg.envIntensity
        })
    );
    const RNA_PALETTE: Record<'A' | 'U' | 'G' | 'C', { color: number; emissive: number }> = {
        A: { color: 0x2563eb, emissive: 0x1d4ed8 },
        U: { color: 0xdb2777, emissive: 0xbe185d }, // distinctive Uracil!
        G: { color: 0x10b981, emissive: 0x047857 },
        C: { color: 0xf43f5e, emissive: 0xbe123c }
    };
    const makeRnaBase = (k: 'A' | 'U' | 'G' | 'C') =>
        track(
            new THREE.MeshStandardMaterial({
                color: RNA_PALETTE[k].color,
                roughness: 0.24,
                metalness: 0.36,
                emissive: RNA_PALETTE[k].emissive,
                emissiveIntensity: 0.42,
                transparent: true,
                opacity: 0.94,
                envMapIntensity: cfg.envIntensity
            })
        );
    const rnaBase = {
        A: makeRnaBase('A'),
        U: makeRnaBase('U'),
        G: makeRnaBase('G'),
        C: makeRnaBase('C')
    };
    const rnaBond = track(
        new THREE.MeshStandardMaterial({
            color: 0xd8b4fe,
            roughness: 0.20,
            metalness: 0.30,
            emissive: 0xa855f7,
            emissiveIntensity: 0.55,
            envMapIntensity: cfg.envIntensity
        })
    );

    // Schematic translucent enzyme complex materials (clearly differentiated, low-glare studio glass)
    const enzymeHelicase = track(
        new THREE.MeshStandardMaterial({
            color: 0x2dd4bf,
            emissive: 0x0f766e,
            emissiveIntensity: 0.26,
            roughness: 0.34,
            metalness: 0.18,
            transparent: true,
            opacity: 0.44,
            depthWrite: false,
            vertexColors: true,
            envMapIntensity: cfg.envIntensity * 0.9
        })
    );
    const enzymeDnaPol = track(
        new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0x92400e,
            emissiveIntensity: 0.24,
            roughness: 0.34,
            metalness: 0.20,
            transparent: true,
            opacity: 0.46,
            depthWrite: false,
            vertexColors: true,
            envMapIntensity: cfg.envIntensity * 0.9
        })
    );
    const enzymeRnaPol = track(
        new THREE.MeshStandardMaterial({
            color: 0xa855f7,
            emissive: 0x6b21a8,
            emissiveIntensity: 0.24,
            roughness: 0.36,
            metalness: 0.16,
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
            vertexColors: true,
            envMapIntensity: cfg.envIntensity * 0.85
        })
    );

    const setGlobalFade = (alpha: number) => {
        const clamped = THREE.MathUtils.clamp(alpha, 0, 1);
        const fading = clamped < 0.992;
        for (let i = 0; i < allMats.length; i++) {
            const m = allMats[i] as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
            // Remember user's logical opacity (e.g. from filter) separately inside m.userData.targetOpacity
            const targetOp = typeof m.userData.targetOpacity === 'number'
                ? m.userData.targetOpacity
                : (baseOpacity.get(m) ?? 1.0);
            const targetTrans = typeof m.userData.targetTransparent === 'boolean'
                ? m.userData.targetTransparent
                : (baseTransparent.get(m) ?? false);
            const targetDW = typeof m.userData.targetDepthWrite === 'boolean'
                ? m.userData.targetDepthWrite
                : (baseDepthWrite.get(m) ?? true);

            const nextOp = targetOp * clamped;
            if (Math.abs(m.opacity - nextOp) > 0.002) m.opacity = nextOp;
            const nextTrans = fading ? true : targetTrans;
            const nextDW = fading ? false : targetDW;
            if (m.transparent !== nextTrans || m.depthWrite !== nextDW) {
                m.transparent = nextTrans;
                m.depthWrite = nextDW;
                m.needsUpdate = true;
            }
        }
    };

    let hasActiveClip = false;
    const setClipPlane = (plane: THREE.Plane | null) => {
        const nextActive = plane !== null;
        const planes = plane ? [plane] : null;
        for (let i = 0; i < allMats.length; i++) {
            const m = allMats[i];
            m.clippingPlanes = planes;
            if (hasActiveClip !== nextActive) {
                m.needsUpdate = true;
            }
        }
        hasActiveClip = nextActive;
    };

    // Cached theme colors for smooth Lab <-> Study contrast tuning (keeps H-bonds, water & H crisp on bright studio)
    const cHbondLab = new THREE.Color(0xe0f2fe);
    const cHbondStudy = new THREE.Color(0x0284c7);
    const cHbondEmLab = new THREE.Color(0x38bdf8);
    const cHbondEmStudy = new THREE.Color(0x0369a1);
    const cGlowLab = new THREE.Color(0x38bdf8);
    const cGlowStudy = new THREE.Color(0x0ea5e9);
    const cWaterOLab = new THREE.Color(0x67e8f9);
    const cWaterOStudy = new THREE.Color(0x0284c7);
    const cWaterHLab = new THREE.Color(0xe0f2fe);
    const cWaterHStudy = new THREE.Color(0x64748b);
    const cMethylHLab = new THREE.Color(0xe2e8f0);
    const cMethylHStudy = new THREE.Color(0x9333ea);
    const cBbRailLab = new THREE.Color(0x38bdf8);
    const cBbRailStudy = new THREE.Color(0x0284c7);
    let lastStudyBlend = -1;

    const base = { A: makeBaseMat('A'), T: makeBaseMat('T'), G: makeBaseMat('G'), C: makeBaseMat('C') };
    const ringFill = { A: makeRingFill('A'), T: makeRingFill('T'), G: makeRingFill('G'), C: makeRingFill('C') };
    const badge = { A: makeBadge('A'), T: makeBadge('T'), G: makeBadge('G'), C: makeBadge('C') };
    const baseElement = {
        A: makeElemBucket(),
        T: makeElemBucket(),
        G: makeElemBucket(),
        C: makeElemBucket(),
        backbone: makeElemBucket()
    };

    const setStudyThemeBlend = (blend: number) => {
        const t = THREE.MathUtils.clamp(blend, 0, 1);
        if (Math.abs(t - lastStudyBlend) < 0.004) return;
        lastStudyBlend = t;

        hbondDot.color.lerpColors(cHbondLab, cHbondStudy, t);
        hbondDot.emissive.lerpColors(cHbondEmLab, cHbondEmStudy, t);
        hbondDot.emissiveIntensity = THREE.MathUtils.lerp(0.92, 0.24, t);
        hbondDot.roughness = THREE.MathUtils.lerp(0.14, 0.28, t);

        hbondGlowTube.color.lerpColors(cGlowLab, cGlowStudy, t);
        const curGlowTarget = typeof hbondGlowTube.userData.targetOpacity === 'number' ? hbondGlowTube.userData.targetOpacity : 0.22;
        if (curGlowTarget >= 0.08) {
            const targetGlowOp = THREE.MathUtils.lerp(0.22, 0.13, t);
            hbondGlowTube.userData.targetOpacity = targetGlowOp;
            hbondGlowTube.opacity = targetGlowOp;
        }
        const glowBlend = t > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
        if (hbondGlowTube.blending !== glowBlend) {
            hbondGlowTube.blending = glowBlend;
            hbondGlowTube.needsUpdate = true;
        }

        waterO.color.lerpColors(cWaterOLab, cWaterOStudy, t);
        waterO.emissiveIntensity = THREE.MathUtils.lerp(0.30, 0.12, t);
        waterH.color.lerpColors(cWaterHLab, cWaterHStudy, t);
        methylHydrogen.color.lerpColors(cMethylHLab, cMethylHStudy, t);
        methylCarbon.emissiveIntensity = THREE.MathUtils.lerp(0.62, 0.20, t);
        dimerBridge.emissiveIntensity = THREE.MathUtils.lerp(0.72, 0.22, t);
        intercalatorPlate.emissiveIntensity = THREE.MathUtils.lerp(0.72, 0.22, t);
        ionMg.emissiveIntensity = THREE.MathUtils.lerp(0.66, 0.20, t);
        backboneRail.color.lerpColors(cBbRailLab, cBbRailStudy, t);
        backboneRail.emissiveIntensity = THREE.MathUtils.lerp(0.56, 0.16, t);
        backbone.emissiveIntensity = THREE.MathUtils.lerp(0.22, 0.06, t);
        phosphateNode.emissiveIntensity = THREE.MathUtils.lerp(0.36, 0.12, t);
        nascentBackbone.emissiveIntensity = THREE.MathUtils.lerp(0.72, 0.24, t);
        rnaBackbone.emissiveIntensity = THREE.MathUtils.lerp(0.48, 0.14, t);
        rnaBond.emissiveIntensity = THREE.MathUtils.lerp(0.55, 0.16, t);
        for (const rk of ['A', 'U', 'G', 'C'] as const) {
            rnaBase[rk].emissiveIntensity = THREE.MathUtils.lerp(0.42, 0.12, t);
        }

        for (const k of ['A', 'T', 'G', 'C'] as const) {
            base[k].emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.08, t);
            ringFill[k].emissiveIntensity = THREE.MathUtils.lerp(0.32, 0.12, t);
            nascentBase[k].emissiveIntensity = THREE.MathUtils.lerp(0.65, 0.22, t);
            badge[k].emissiveIntensity = THREE.MathUtils.lerp(0.26, 0.08, t);
            baseElement[k].H.color.lerpColors(cWaterHLab, cWaterHStudy, t);
            baseElement[k].H.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.0, t);
        }
        baseElement.backbone.H.color.lerpColors(cWaterHLab, cWaterHStudy, t);
        baseElement.backbone.H.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.0, t);
    };

    const setColorblindPalette = (enabled: boolean) => {
        const pal = enabled ? OKABE_ITO_PALETTE : BASE_PALETTE;
        for (const k of ['A', 'T', 'G', 'C'] as const) {
            base[k].color.setHex(pal[k].color);
            base[k].emissive.setHex(pal[k].emissive);
            ringFill[k].color.setHex(pal[k].fill);
            ringFill[k].emissive.setHex(pal[k].emissive);
            badge[k].emissive.setHex(pal[k].fill);
            nascentBase[k].color.setHex(pal[k].fill);
            nascentBase[k].emissive.setHex(pal[k].fill);
        }
        rnaBase.A.color.setHex(pal.A.color);
        rnaBase.A.emissive.setHex(pal.A.emissive);
        rnaBase.G.color.setHex(pal.G.color);
        rnaBase.G.emissive.setHex(pal.G.emissive);
        rnaBase.C.color.setHex(pal.C.color);
        rnaBase.C.emissive.setHex(pal.C.emissive);
        rnaBase.U.color.setHex(enabled ? 0xcc79a7 : 0xdb2777);
        rnaBase.U.emissive.setHex(enabled ? 0x8f4e73 : 0xbe185d);
    };

    const setBlenderShading = (enabled: boolean, maps: LabPbrMaps | null = null) => {
        const aoTargets: THREE.Material[] = [
            sugarNode,
            sugarFill,
            phosphateNode,
            base.A, base.T, base.G, base.C,
            ringFill.A, ringFill.T, ringFill.G, ringFill.C,
            baseElement.backbone.O,
            baseElement.A.N, baseElement.A.O, baseElement.A.H,
            baseElement.T.N, baseElement.T.O, baseElement.T.H,
            baseElement.G.N, baseElement.G.O, baseElement.G.H,
            baseElement.C.N, baseElement.C.O, baseElement.C.H,
            methylCarbon, methylHydrogen, dimerBridge, intercalatorPlate, waterO, waterH,
            hbondDot, ionMg,
            nascentBase.A, nascentBase.T, nascentBase.G, nascentBase.C,
            rnaBase.A, rnaBase.U, rnaBase.G, rnaBase.C
        ];
        const atomMapTargets = new Set<THREE.Material>([
            sugarNode,
            phosphateNode,
            base.A, base.T, base.G, base.C,
            baseElement.backbone.O,
            baseElement.A.N, baseElement.A.O,
            baseElement.T.N, baseElement.T.O,
            baseElement.G.N, baseElement.G.O,
            baseElement.C.N, baseElement.C.O
        ]);
        const ringFillSet = new Set<THREE.Material>([ringFill.A, ringFill.T, ringFill.G, ringFill.C]);
        const backboneMapTargets: THREE.Material[] = [backbone, backboneRail];

        const snapshotOrig = (m: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial) => {
            if (!m.userData.blenderOrig) {
                const phys = m as THREE.MeshPhysicalMaterial;
                m.userData.blenderOrig = {
                    vertexColors: m.vertexColors,
                    roughness: m.roughness,
                    metalness: m.metalness,
                    emissiveIntensity: m.emissiveIntensity,
                    normalMap: m.normalMap,
                    roughnessMap: m.roughnessMap,
                    normalScaleX: m.normalScale?.x ?? 1,
                    normalScaleY: m.normalScale?.y ?? 1,
                    clearcoat: phys.clearcoat,
                    clearcoatRoughness: phys.clearcoatRoughness,
                    iridescence: phys.iridescence,
                    opacity: m.opacity
                };
            }
            return m.userData.blenderOrig;
        };

        for (const raw of aoTargets) {
            const m = raw as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
            const orig = snapshotOrig(m);
            const prevVc = m.vertexColors;
            const prevHasRoughMap = Boolean(m.roughnessMap);
            const prevHasNormMap = Boolean(m.normalMap);

            if (enabled) {
                m.vertexColors = true;
                if (ringFillSet.has(raw)) {
                    // Calm aromatic plate specular glare so internal bevels & cavity AO read cleanly
                    m.roughness = 0.38;
                    m.metalness = 0.14;
                    m.emissiveIntensity = 0.14;
                    if ('clearcoat' in m) {
                        (m as THREE.MeshPhysicalMaterial).clearcoat = 0.30;
                        (m as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.34;
                        (m as THREE.MeshPhysicalMaterial).iridescence = 0.18;
                    }
                    const curTargetOp = typeof m.userData.targetOpacity === 'number' ? m.userData.targetOpacity : orig.opacity;
                    if (curTargetOp >= 0.35) {
                        m.userData.targetOpacity = 0.46;
                        m.opacity = 0.46;
                    }
                } else {
                    // Slightly dial back emissive so baked BVHTree AO crevices pop with studio depth
                    m.emissiveIntensity = orig.emissiveIntensity * 0.58;
                    if (atomMapTargets.has(raw) && maps) {
                        m.normalMap = maps.atomNormal;
                        m.roughnessMap = maps.atomRoughness;
                        m.roughness = 1.0; // Effective roughness comes directly from calibrated map [0.18..0.40]
                        m.normalScale.set(0.26, 0.26);
                    }
                    if ('clearcoat' in m && typeof orig.clearcoat === 'number') {
                        (m as THREE.MeshPhysicalMaterial).clearcoat = Math.min(0.92, orig.clearcoat + 0.04);
                        (m as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.14;
                    }
                }
            } else {
                m.vertexColors = orig.vertexColors;
                m.roughness = orig.roughness;
                m.metalness = orig.metalness;
                m.emissiveIntensity = orig.emissiveIntensity;
                m.normalMap = orig.normalMap;
                m.roughnessMap = orig.roughnessMap;
                m.normalScale.set(orig.normalScaleX, orig.normalScaleY);
                if ('clearcoat' in m && typeof orig.clearcoat === 'number') {
                    (m as THREE.MeshPhysicalMaterial).clearcoat = orig.clearcoat;
                    (m as THREE.MeshPhysicalMaterial).clearcoatRoughness = orig.clearcoatRoughness;
                    (m as THREE.MeshPhysicalMaterial).iridescence = orig.iridescence;
                }
                const curTargetOp = typeof m.userData.targetOpacity === 'number' ? m.userData.targetOpacity : orig.opacity;
                if (ringFillSet.has(raw) && curTargetOp >= 0.35) {
                    m.userData.targetOpacity = orig.opacity;
                    m.opacity = orig.opacity;
                }
            }

            if (
                prevVc !== m.vertexColors ||
                prevHasRoughMap !== Boolean(m.roughnessMap) ||
                prevHasNormMap !== Boolean(m.normalMap)
            ) {
                m.needsUpdate = true;
            }
        }

        for (const raw of backboneMapTargets) {
            const m = raw as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
            const orig = snapshotOrig(m);
            const prevHasRoughMap = Boolean(m.roughnessMap);
            const prevHasNormMap = Boolean(m.normalMap);
            if (enabled && maps) {
                m.normalMap = maps.backboneNormal;
                m.roughnessMap = maps.backboneRoughness;
                m.roughness = 1.0; // Map encodes [0.20..0.46] directly
                m.normalScale.set(0.36, 0.36);
            } else {
                m.normalMap = orig.normalMap;
                m.roughnessMap = orig.roughnessMap;
                m.roughness = orig.roughness;
                m.normalScale.set(orig.normalScaleX, orig.normalScaleY);
            }
            if (prevHasRoughMap !== Boolean(m.roughnessMap) || prevHasNormMap !== Boolean(m.normalMap)) {
                m.needsUpdate = true;
            }
        }
    };

    return {
        backbone,
        backboneRail,
        sugarNode,
        phosphateNode,
        sugarFill,
        base,
        ringFill,
        badge,
        baseElement,
        instancedAtom: {
            A: makeInstancedAtom(),
            T: makeInstancedAtom(),
            G: makeInstancedAtom(),
            C: makeInstancedAtom(),
            backbone: makeInstancedAtom(),
            hbond: makeInstancedAtom()
        },
        instancedBond: {
            A: makeInstancedBond(),
            T: makeInstancedBond(),
            G: makeInstancedBond(),
            C: makeInstancedBond(),
            backbone: makeInstancedBond(),
            hbond: makeInstancedBond()
        },
        electroSlab: {
            A: makeElectroSlab(),
            T: makeElectroSlab(),
            G: makeElectroSlab(),
            C: makeElectroSlab()
        },
        electroBackbone,
        hbondDot,
        hbondGlowTube,
        methylCarbon,
        methylHydrogen,
        dimerBridge,
        intercalatorPlate,
        ionMg,
        waterO,
        waterH,
        nascentBackbone,
        nascentBase,
        rnaBackbone,
        rnaBase,
        rnaBond,
        enzymeHelicase,
        enzymeDnaPol,
        enzymeRnaPol,
        setEnvIntensity: (intensity: number) => {
            allMats.forEach(m => {
                if ('envMapIntensity' in m) {
                    (m as THREE.MeshStandardMaterial).envMapIntensity = intensity;
                }
            });
        },
        setGlobalFade,
        setClipPlane,
        setStudyThemeBlend,
        setColorblindPalette,
        setBlenderShading,
        registerAll: (list: THREE.Material[]) => {
            list.push(...allMats);
        },
        dispose: () => {
            allMats.forEach(m => m.dispose());
        }
    };
}

/**
 * Computes a calibrated APBS-style Coulombic electrostatic potential color in sRGB space
 * from deep crimson (-1e) through neutral slate-gray (0) to royal blue (+1e), avoiding
 * white bloom blowout under ACES tone mapping.
 */
export function potentialToColor(potential: number, out: THREE.Color): THREE.Color {
    const t = THREE.MathUtils.clamp(potential, -1, 1);
    if (t < 0) {
        // -1 (#dc2626) -> 0 (#8b98a9) in sRGB
        const k = t + 1;
        out.setRGB(
            THREE.MathUtils.lerp(0.86, 0.545, k),
            THREE.MathUtils.lerp(0.15, 0.596, k),
            THREE.MathUtils.lerp(0.15, 0.663, k),
            THREE.SRGBColorSpace
        );
    } else {
        // 0 (#8b98a9) -> +1 (#2563eb) in sRGB
        out.setRGB(
            THREE.MathUtils.lerp(0.545, 0.145, t),
            THREE.MathUtils.lerp(0.596, 0.388, t),
            THREE.MathUtils.lerp(0.663, 0.922, t),
            THREE.SRGBColorSpace
        );
    }
    return out;
}

/**
 * Safely toggles opacity and transparency on a dedicated (non-shared-across-bases) material bucket
 * without triggering unnecessary shader recompiles when the transparency state hasn't changed.
 */
export function setBucketMaterialOpacity(
    mat: THREE.Material,
    show: boolean,
    visibleOpacity = 1.0,
    dimOpacity = 0.10,
    preserveTransparent = false
): void {
    const m = mat as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    const nextOpacity = show ? visibleOpacity : dimOpacity;
    const nextTransparent = preserveTransparent ? true : !show;
    const nextDepthWrite = preserveTransparent ? false : show;

    m.userData.targetOpacity = nextOpacity;
    m.userData.targetTransparent = nextTransparent;
    m.userData.targetDepthWrite = nextDepthWrite;

    if (m.opacity !== nextOpacity) m.opacity = nextOpacity;
    if (m.transparent !== nextTransparent || m.depthWrite !== nextDepthWrite) {
        m.transparent = nextTransparent;
        m.depthWrite = nextDepthWrite;
        m.needsUpdate = true;
    }
}
