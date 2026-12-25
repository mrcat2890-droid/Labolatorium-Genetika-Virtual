import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { QualityProfile } from '../utils/deviceProfile';

export interface NucleotideTemplateGeos {
    baseFrame: THREE.BufferGeometry;
    atomsN: THREE.BufferGeometry | null;
    atomsO: THREE.BufferGeometry | null;
    atomsH: THREE.BufferGeometry | null;
    ringFill: THREE.BufferGeometry;
    badge: THREE.BufferGeometry;
    badgePos: THREE.Vector3;
}

export interface DnaGeometryKit {
    sphereHigh: THREE.BufferGeometry;
    sphereLow: THREE.BufferGeometry;
    unitCyl: THREE.BufferGeometry;
    hbondDash: THREE.BufferGeometry;
    hbondGlowCyl: THREE.BufferGeometry;
    sugarFrame: THREE.BufferGeometry;
    sugarO: THREE.BufferGeometry;
    sugarFill: THREE.BufferGeometry;
    phosphateCenter: THREE.BufferGeometry;
    phosphateO: THREE.BufferGeometry;
    intercalatorGeo: THREE.BufferGeometry;
    methylCarbonGeo: THREE.BufferGeometry;
    methylHydrogenGeo: THREE.BufferGeometry;
    dimerCylGeo: THREE.BufferGeometry;
    mgGeo: THREE.BufferGeometry;
    waterOGeo: THREE.BufferGeometry;
    waterHGeo: THREE.BufferGeometry;
    purineSlabGeo: THREE.BufferGeometry;
    pyrimidineSlabGeo: THREE.BufferGeometry;
    bases: Record<'A' | 'T' | 'G' | 'C', NucleotideTemplateGeos>;
    // Optional Blender HD overlay slots (Fase B1/B3/B4)
    isBlenderKit?: boolean;
    sugarFrameC3Endo?: THREE.BufferGeometry;
    sugarOC3Endo?: THREE.BufferGeometry;
    sugarFillC3Endo?: THREE.BufferGeometry;
    sugarRiboseRna?: { frame: THREE.BufferGeometry; o: THREE.BufferGeometry; fill: THREE.BufferGeometry };
    baseU?: NucleotideTemplateGeos;
    dimerCageGeo?: THREE.BufferGeometry;
    methylGroupHGeo?: THREE.BufferGeometry;
    enzymeHelicaseGeo?: THREE.BufferGeometry;
    enzymeDnaPolGeo?: THREE.BufferGeometry;
    enzymeRnaPolGeo?: THREE.BufferGeometry;
    dispose: () => void;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) {
        g.computeVertexNormals();
    }
    if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like color or tangent so merge always succeeds cleanly
    Object.keys(g.attributes).forEach(k => {
        if (k !== 'position' && k !== 'normal' && k !== 'uv') {
            g.deleteAttribute(k);
        }
    });
    return g;
}

function safeMerge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
    if (parts.length === 0) return null;
    const normalized = parts.map(p => normalizeForMerge(p));
    parts.forEach(p => p.dispose());
    const merged = mergeGeometries(normalized, false);
    normalized.forEach(p => p.dispose());
    if (!merged) {
        throw new Error('mergeGeometries failed on nucleotide template');
    }
    return merged;
}

function makeSphereAt(pos: THREE.Vector3, radius: number, seg: number): THREE.BufferGeometry {
    const g = new THREE.SphereGeometry(radius, seg, Math.max(6, seg - 2));
    g.translate(pos.x, pos.y, pos.z);
    return g;
}

function makeBondBetween(pA: THREE.Vector3, pB: THREE.Vector3, radius: number, seg: number): THREE.BufferGeometry {
    const diff = new THREE.Vector3().subVectors(pB, pA);
    const len = diff.length();
    const g = new THREE.CylinderGeometry(radius, radius, Math.max(len, 0.001), seg);
    const q = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, diff.normalize());
    g.applyQuaternion(q);
    g.translate((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5, (pA.z + pB.z) * 0.5);
    return g;
}

function createPolygonExtrude(pts: Array<[number, number]>, depth = 0.055): THREE.BufferGeometry {
    const s = new THREE.Shape();
    pts.forEach(([px, pz], idx) => {
        if (idx === 0) s.moveTo(px, pz);
        else s.lineTo(px, pz);
    });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 1
    });
    g.rotateX(Math.PI / 2);
    g.translate(0, depth * 0.5, 0);
    return g;
}

export interface AtomDef {
    el: 'C' | 'N' | 'O' | 'P' | 'H';
    pos: THREE.Vector3;
    charge: number;
}

/**
 * Generates atomic coordinates in the local nucleotide frame (anchor at backbone C1'/PO4 origin,
 * base extending along +Z toward helix axis). Right-handed D-deoxyribose chirality preserved!
 */
export function getLocalNucleotideAtoms(baseType: 'A' | 'T' | 'G' | 'C'): {
    atoms: AtomDef[];
    bonds: Array<[number, number]>;
} {
    const isPurine = baseType === 'A' || baseType === 'G';
    const atoms: AtomDef[] = [
        // Backbone (0..9): strongly anionic phosphate
        { el: 'P', pos: new THREE.Vector3(0.0, 0.36, -0.32), charge: -0.25 },
        { el: 'O', pos: new THREE.Vector3(0.38, 0.58, -0.58), charge: -0.85 },
        { el: 'O', pos: new THREE.Vector3(-0.38, 0.58, -0.58), charge: -0.85 },
        { el: 'O', pos: new THREE.Vector3(0.14, 0.10, -0.05), charge: -0.45 },
        { el: 'C', pos: new THREE.Vector3(0.22, 0.04, 0.14), charge: 0.05 },
        { el: 'C', pos: new THREE.Vector3(0.24, -0.04, 0.36), charge: 0.08 },
        { el: 'O', pos: new THREE.Vector3(-0.22, 0.0, 0.62), charge: -0.35 },
        { el: 'C', pos: new THREE.Vector3(0.56, -0.08, 0.52), charge: 0.06 },
        { el: 'C', pos: new THREE.Vector3(0.42, 0.14, 0.92), charge: 0.02 },
        { el: 'C', pos: new THREE.Vector3(-0.12, 0.0, 1.05), charge: 0.14 }
    ];
    const bonds: Array<[number, number]> = [
        [0, 1], [0, 2], [0, 3], [3, 4], [4, 5], [5, 6], [6, 9], [5, 7], [7, 8], [8, 9]
    ];

    const z0 = 1.48;
    if (isPurine) {
        const o = atoms.length;
        atoms.push(
            { el: 'N', pos: new THREE.Vector3(0.0, 0, z0 + 0.0), charge: -0.15 },
            { el: 'C', pos: new THREE.Vector3(-0.58, 0, z0 + 0.36), charge: 0.2 },
            { el: 'N', pos: new THREE.Vector3(-0.36, 0, z0 + 0.98), charge: -0.42 },
            { el: 'C', pos: new THREE.Vector3(0.34, 0, z0 + 0.98), charge: 0.05 },
            { el: 'C', pos: new THREE.Vector3(0.54, 0, z0 + 0.36), charge: 0.12 },
            { el: 'C', pos: new THREE.Vector3(-0.06, 0, z0 + 1.62), charge: 0.25 },
            { el: 'N', pos: new THREE.Vector3(0.42, 0, z0 + 2.12), charge: baseType === 'G' ? 0.15 : -0.45 },
            { el: 'C', pos: new THREE.Vector3(1.14, 0, z0 + 1.96), charge: 0.22 },
            { el: 'N', pos: new THREE.Vector3(1.22, 0, z0 + 1.28), charge: -0.40 }
        );
        bonds.push(
            [9, o], [o, o + 1], [o + 1, o + 2], [o + 2, o + 3], [o + 3, o + 4], [o + 4, o],
            [o + 3, o + 5], [o + 5, o + 6], [o + 6, o + 7], [o + 7, o + 8], [o + 8, o + 4]
        );
        if (baseType === 'A') {
            atoms.push({ el: 'N', pos: new THREE.Vector3(-0.46, 0, z0 + 2.08), charge: 0.38 });
            bonds.push([o + 5, o + 9]);
        } else {
            atoms.push({ el: 'O', pos: new THREE.Vector3(-0.46, 0, z0 + 2.08), charge: -0.52 });
            atoms.push({ el: 'N', pos: new THREE.Vector3(1.52, 0, z0 + 2.38), charge: 0.35 });
            bonds.push([o + 5, o + 9], [o + 7, o + 10]);
        }
    } else {
        const o = atoms.length;
        atoms.push(
            { el: 'N', pos: new THREE.Vector3(0.0, 0, z0 + 0.0), charge: -0.15 },
            { el: 'C', pos: new THREE.Vector3(-0.60, 0, z0 + 0.36), charge: 0.06 },
            { el: 'C', pos: new THREE.Vector3(-0.60, 0, z0 + 1.08), charge: -0.05 },
            { el: 'C', pos: new THREE.Vector3(0.0, 0, z0 + 1.46), charge: 0.25 },
            { el: 'N', pos: new THREE.Vector3(0.60, 0, z0 + 1.08), charge: baseType === 'T' ? 0.16 : -0.42 },
            { el: 'C', pos: new THREE.Vector3(0.60, 0, z0 + 0.36), charge: 0.28 },
            { el: 'O', pos: new THREE.Vector3(1.08, 0, z0 + 0.14), charge: -0.52 }
        );
        bonds.push(
            [9, o], [o, o + 1], [o + 1, o + 2], [o + 2, o + 3], [o + 3, o + 4], [o + 4, o + 5], [o + 5, o],
            [o + 5, o + 6]
        );
        if (baseType === 'T') {
            atoms.push({ el: 'O', pos: new THREE.Vector3(-0.08, 0, z0 + 1.98), charge: -0.50 });
            atoms.push({ el: 'C', pos: new THREE.Vector3(-1.14, 0, z0 + 1.38), charge: 0.02 });
            bonds.push([o + 3, o + 7], [o + 2, o + 8]);
        } else {
            atoms.push({ el: 'N', pos: new THREE.Vector3(-0.08, 0, z0 + 1.98), charge: 0.42 });
            bonds.push([o + 3, o + 7]);
        }
    }

    return { atoms, bonds };
}

function buildBaseTemplate(
    baseType: 'A' | 'T' | 'G' | 'C',
    segAtom: number,
    segBond: number
): NucleotideTemplateGeos {
    const isPurine = baseType === 'A' || baseType === 'G';
    const frameParts: THREE.BufferGeometry[] = [];
    const nParts: THREE.BufferGeometry[] = [];
    const oParts: THREE.BufferGeometry[] = [];
    const hParts: THREE.BufferGeometry[] = [];

    const z0 = 1.48;
    const nodeR = 0.145;
    const subR = 0.165;
    const hR = 0.105;
    const bondR = 0.068;
    const thinBondR = 0.045;

    // Glycosidic bond C1' -> N9/N1
    frameParts.push(makeBondBetween(new THREE.Vector3(-0.12, 0, 1.05), new THREE.Vector3(0, 0, z0), 0.078, segBond));

    let ringFill: THREE.BufferGeometry;
    let badgePos: THREE.Vector3;

    if (isPurine) {
        const imi: Array<[THREE.Vector3, 'C' | 'N']> = [
            [new THREE.Vector3(0.0, 0, z0 + 0.0), 'N'],
            [new THREE.Vector3(-0.58, 0, z0 + 0.36), 'C'],
            [new THREE.Vector3(-0.36, 0, z0 + 0.98), 'N'],
            [new THREE.Vector3(0.34, 0, z0 + 0.98), 'C'],
            [new THREE.Vector3(0.54, 0, z0 + 0.36), 'C']
        ];
        const pyr: Array<[THREE.Vector3, 'C' | 'N']> = [
            [new THREE.Vector3(0.34, 0, z0 + 0.98), 'C'],
            [new THREE.Vector3(-0.06, 0, z0 + 1.62), 'C'],
            [new THREE.Vector3(0.42, 0, z0 + 2.12), 'N'],
            [new THREE.Vector3(1.14, 0, z0 + 1.96), 'C'],
            [new THREE.Vector3(1.22, 0, z0 + 1.28), 'N'],
            [new THREE.Vector3(0.54, 0, z0 + 0.36), 'C']
        ];

        for (let k = 0; k < imi.length; k++) {
            const [p, el] = imi[k];
            const [np] = imi[(k + 1) % imi.length];
            (el === 'N' ? nParts : frameParts).push(makeSphereAt(p, nodeR, segAtom));
            frameParts.push(makeBondBetween(p, np, bondR, segBond));
        }
        for (let k = 0; k < pyr.length; k++) {
            const [p, el] = pyr[k];
            const [np] = pyr[(k + 1) % pyr.length];
            if (k > 0 && k < 5) {
                (el === 'N' ? nParts : frameParts).push(makeSphereAt(p, nodeR, segAtom));
            }
            if (k !== 5) {
                frameParts.push(makeBondBetween(p, np, bondR, segBond));
            }
        }

        const imiFill = createPolygonExtrude(
            [[0.0, z0], [-0.58, z0 + 0.36], [-0.36, z0 + 0.98], [0.34, z0 + 0.98], [0.54, z0 + 0.36]],
            0.055
        );
        const pyrFill = createPolygonExtrude(
            [[0.34, z0 + 0.98], [-0.06, z0 + 1.62], [0.42, z0 + 2.12], [1.14, z0 + 1.96], [1.22, z0 + 1.28], [0.54, z0 + 0.36]],
            0.055
        );
        ringFill = safeMerge([imiFill, pyrFill])!;

        const c6 = pyr[1][0];
        const n1 = pyr[2][0];
        const c2 = pyr[3][0];
        if (baseType === 'A') {
            const n6 = new THREE.Vector3(-0.46, 0, z0 + 2.08);
            const h1 = new THREE.Vector3(-0.22, 0, z0 + 2.38);
            const h2 = new THREE.Vector3(-0.84, 0, z0 + 2.04);
            frameParts.push(makeBondBetween(c6, n6, bondR, segBond));
            nParts.push(makeSphereAt(n6, subR, segAtom));
            hParts.push(makeBondBetween(n6, h1, thinBondR, segBond), makeBondBetween(n6, h2, thinBondR, segBond));
            hParts.push(makeSphereAt(h1, hR, Math.max(6, segAtom - 2)), makeSphereAt(h2, hR, Math.max(6, segAtom - 2)));
        } else {
            const o6 = new THREE.Vector3(-0.46, 0, z0 + 2.08);
            oParts.push(makeBondBetween(c6, o6, bondR, segBond), makeSphereAt(o6, subR, segAtom));
            const h1 = new THREE.Vector3(0.32, 0, z0 + 2.46);
            hParts.push(makeBondBetween(n1, h1, thinBondR, segBond), makeSphereAt(h1, hR, Math.max(6, segAtom - 2)));
            const n2 = new THREE.Vector3(1.52, 0, z0 + 2.38);
            const h2 = new THREE.Vector3(1.30, 0, z0 + 2.66);
            frameParts.push(makeBondBetween(c2, n2, bondR, segBond));
            nParts.push(makeSphereAt(n2, subR, segAtom));
            hParts.push(makeBondBetween(n2, h2, thinBondR, segBond), makeSphereAt(h2, hR, Math.max(6, segAtom - 2)));
        }
        badgePos = new THREE.Vector3(0.56, 0.0, z0 + 1.38);
    } else {
        const hex: Array<[THREE.Vector3, 'C' | 'N']> = [
            [new THREE.Vector3(0.0, 0, z0 + 0.0), 'N'],
            [new THREE.Vector3(-0.60, 0, z0 + 0.36), 'C'],
            [new THREE.Vector3(-0.60, 0, z0 + 1.08), 'C'],
            [new THREE.Vector3(0.0, 0, z0 + 1.46), 'C'],
            [new THREE.Vector3(0.60, 0, z0 + 1.08), 'N'],
            [new THREE.Vector3(0.60, 0, z0 + 0.36), 'C']
        ];
        for (let k = 0; k < hex.length; k++) {
            const [p, el] = hex[k];
            const [np] = hex[(k + 1) % hex.length];
            (el === 'N' ? nParts : frameParts).push(makeSphereAt(p, nodeR, segAtom));
            frameParts.push(makeBondBetween(p, np, bondR, segBond));
        }
        ringFill = createPolygonExtrude(
            [[0.0, z0], [-0.60, z0 + 0.36], [-0.60, z0 + 1.08], [0.0, z0 + 1.46], [0.60, z0 + 1.08], [0.60, z0 + 0.36]],
            0.055
        );
        const c5 = hex[2][0];
        const c4 = hex[3][0];
        const n3 = hex[4][0];
        const c2 = hex[5][0];
        const o2 = new THREE.Vector3(1.08, 0, z0 + 0.14);
        oParts.push(makeBondBetween(c2, o2, thinBondR, segBond), makeSphereAt(o2, subR, segAtom));
        if (baseType === 'T') {
            const o4 = new THREE.Vector3(-0.08, 0, z0 + 1.98);
            oParts.push(makeBondBetween(c4, o4, bondR, segBond), makeSphereAt(o4, subR, segAtom));
            const h3 = new THREE.Vector3(0.92, 0, z0 + 1.36);
            hParts.push(makeBondBetween(n3, h3, thinBondR, segBond), makeSphereAt(h3, hR, Math.max(6, segAtom - 2)));
            const c5m = new THREE.Vector3(-1.14, 0, z0 + 1.38);
            frameParts.push(makeBondBetween(c5, c5m, bondR, segBond), makeSphereAt(c5m, subR, segAtom));
        } else {
            const n4 = new THREE.Vector3(-0.08, 0, z0 + 1.98);
            const h4 = new THREE.Vector3(0.16, 0, z0 + 2.28);
            frameParts.push(makeBondBetween(c4, n4, bondR, segBond));
            nParts.push(makeSphereAt(n4, subR, segAtom));
            hParts.push(makeBondBetween(n4, h4, thinBondR, segBond), makeSphereAt(h4, hR, Math.max(6, segAtom - 2)));
        }
        badgePos = new THREE.Vector3(0.0, 0.0, z0 + 0.73);
    }

    const badge = new THREE.CylinderGeometry(0.27, 0.27, 0.068, Math.max(12, segAtom * 2));
    badge.translate(badgePos.x, badgePos.y, badgePos.z);

    return {
        baseFrame: safeMerge(frameParts)!,
        atomsN: safeMerge(nParts),
        atomsO: safeMerge(oParts),
        atomsH: safeMerge(hParts),
        ringFill,
        badge,
        badgePos
    };
}

export function createDnaGeometryKit(profile: QualityProfile): DnaGeometryKit {
    const segHi = profile.sphereSegHigh;
    const segLo = profile.sphereSegLow;
    const segCyl = profile.cylSeg;

    // Deoxyribose sugar merged geometry
    const pPos = new THREE.Vector3(0.0, 0.36, -0.32);
    const o1p = new THREE.Vector3(-0.38, 0.58, -0.58);
    const o2p = new THREE.Vector3(0.38, 0.58, -0.58);
    const o5p = new THREE.Vector3(0.14, 0.10, -0.05);
    const c5p = new THREE.Vector3(0.22, 0.04, 0.14);
    const fVerts = [
        new THREE.Vector3(-0.12, 0.0, 1.05),  // C1'
        new THREE.Vector3(0.42, 0.14, 0.92),  // C2'
        new THREE.Vector3(0.56, -0.08, 0.52), // C3'
        new THREE.Vector3(0.24, -0.04, 0.36), // C4'
        new THREE.Vector3(-0.22, 0.0, 0.62)   // O4'
    ];

    const sFrameParts: THREE.BufferGeometry[] = [];
    const sOParts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < fVerts.length; k++) {
        const curr = fVerts[k];
        const next = fVerts[(k + 1) % fVerts.length];
        if (k === 4) sOParts.push(makeSphereAt(curr, 0.145, segLo));
        else sFrameParts.push(makeSphereAt(curr, 0.145, segLo));
        sFrameParts.push(makeBondBetween(curr, next, 0.048, segCyl));
    }
    sFrameParts.push(
        makeSphereAt(c5p, 0.145, segLo),
        makeBondBetween(o5p, c5p, 0.048, segCyl),
        makeBondBetween(c5p, fVerts[3], 0.048, segCyl)
    );
    const sugarFrame = safeMerge(sFrameParts)!;
    const sugarO = safeMerge(sOParts)!;
    const sugarFill = createPolygonExtrude(
        [[-0.12, 1.05], [0.42, 0.92], [0.56, 0.52], [0.24, 0.36], [-0.22, 0.62]],
        0.042
    );

    const phosphateCenter = safeMerge([
        makeSphereAt(pPos, 0.28, segHi),
        makeBondBetween(pPos, o5p, 0.048, segCyl)
    ])!;
    const phosphateO = safeMerge([
        makeSphereAt(o1p, 0.18, segLo),
        makeSphereAt(o2p, 0.18, segLo),
        makeBondBetween(pPos, o1p, 0.046, segCyl),
        makeBondBetween(pPos, o2p, 0.046, segCyl)
    ])!;

    const interShape = new THREE.Shape();
    interShape.moveTo(-2.2, -0.6);
    interShape.lineTo(-2.0, 0.6);
    interShape.lineTo(-0.8, 0.9);
    interShape.lineTo(0.8, 0.9);
    interShape.lineTo(2.0, 0.6);
    interShape.lineTo(2.2, -0.6);
    interShape.lineTo(0.8, -0.9);
    interShape.lineTo(-0.8, -0.9);
    interShape.closePath();
    const intercalatorGeo = new THREE.ExtrudeGeometry(interShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2
    });
    intercalatorGeo.center();

    const purineSlabGeo = createPolygonExtrude(
        [[0, 0], [-0.58, 0.36], [-0.36, 0.98], [-0.06, 1.62], [0.42, 2.12], [1.14, 1.96], [1.22, 1.28], [0.54, 0.36]],
        0.26
    );
    const pyrimidineSlabGeo = createPolygonExtrude(
        [[0, 0], [-0.60, 0.36], [-0.60, 1.08], [0, 1.46], [0.60, 1.08], [0.60, 0.36]],
        0.26
    );

    const sphereHigh = new THREE.SphereGeometry(1, segHi, Math.max(8, segHi - 2));
    const sphereLow = new THREE.SphereGeometry(1, segLo, Math.max(6, segLo - 2));
    const unitCyl = new THREE.CylinderGeometry(1, 1, 1, segCyl);
    const hbondDash = new THREE.CapsuleGeometry(0.048, 0.10, 4, Math.max(6, segCyl));
    const hbondGlowCyl = new THREE.CylinderGeometry(0.088, 0.088, 1.0, Math.max(6, segCyl));
    const methylCarbonGeo = new THREE.SphereGeometry(0.26, segLo, segLo);
    const methylHydrogenGeo = new THREE.SphereGeometry(0.13, Math.max(6, segLo - 2), Math.max(6, segLo - 2));
    const dimerCylGeo = new THREE.CylinderGeometry(0.085, 0.085, 1.45, segCyl);
    const mgGeo = new THREE.SphereGeometry(0.32, segLo, segLo);
    const waterOGeo = new THREE.SphereGeometry(0.20, segLo, segLo);
    const waterHGeo = new THREE.SphereGeometry(0.115, Math.max(6, segLo - 2), Math.max(6, segLo - 2));

    const bases = {
        A: buildBaseTemplate('A', segLo, segCyl),
        T: buildBaseTemplate('T', segLo, segCyl),
        G: buildBaseTemplate('G', segLo, segCyl),
        C: buildBaseTemplate('C', segLo, segCyl)
    };

    const dispose = () => {
        [
            sphereHigh, sphereLow, unitCyl, hbondDash, hbondGlowCyl,
            sugarFrame, sugarO, sugarFill, phosphateCenter, phosphateO,
            intercalatorGeo, methylCarbonGeo, methylHydrogenGeo, dimerCylGeo,
            mgGeo, waterOGeo, waterHGeo, purineSlabGeo, pyrimidineSlabGeo
        ].forEach(g => g.dispose());
        Object.values(bases).forEach(tpl => {
            tpl.baseFrame.dispose();
            tpl.atomsN?.dispose();
            tpl.atomsO?.dispose();
            tpl.atomsH?.dispose();
            tpl.ringFill.dispose();
            tpl.badge.dispose();
        });
    };

    return {
        sphereHigh,
        sphereLow,
        unitCyl,
        hbondDash,
        hbondGlowCyl,
        sugarFrame,
        sugarO,
        sugarFill,
        phosphateCenter,
        phosphateO,
        intercalatorGeo,
        methylCarbonGeo,
        methylHydrogenGeo,
        dimerCylGeo,
        mgGeo,
        waterOGeo,
        waterHGeo,
        purineSlabGeo,
        pyrimidineSlabGeo,
        bases,
        dispose
    };
}
