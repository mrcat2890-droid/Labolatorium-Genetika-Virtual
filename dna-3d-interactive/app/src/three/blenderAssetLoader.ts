import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DnaGeometryKit, NucleotideTemplateGeos } from './dnaGeometries';

export interface BlenderSugarGeos {
    sugarFrame: THREE.BufferGeometry;
    sugarO: THREE.BufferGeometry;
    sugarFill: THREE.BufferGeometry;
}

export interface BlenderCoreAssets {
    bases: Record<'A' | 'T' | 'G' | 'C' | 'U', NucleotideTemplateGeos>;
    sugarC2Endo: BlenderSugarGeos;
    sugarC3Endo: BlenderSugarGeos;
    sugarRiboseRna: BlenderSugarGeos;
    phosphateCenter: THREE.BufferGeometry;
    phosphateO: THREE.BufferGeometry;
    isBlenderAsset: true;
}

const MODEL_BASE = './models/lab';

const BADGE_CENTERS: Record<'A' | 'T' | 'G' | 'C' | 'U', THREE.Vector3> = {
    A: new THREE.Vector3(0.56, 0.0, 2.86),
    G: new THREE.Vector3(0.56, 0.0, 2.86),
    T: new THREE.Vector3(0.0, 0.0, 2.21),
    C: new THREE.Vector3(0.0, 0.0, 2.21),
    U: new THREE.Vector3(0.0, 0.0, 2.21)
};

let cachedAssets: BlenderCoreAssets | null = null;
let inflightPromise: Promise<BlenderCoreAssets | null> | null = null;

function extractMeshMap(scene: THREE.Group): Map<string, THREE.BufferGeometry> {
    const map = new Map<string, THREE.BufferGeometry>();
    scene.traverse(obj => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const pos = mesh.geometry.attributes.position;
        if (!pos || pos.count === 0) return;
        // Clone once and tag for shader/export identification; skip Blender default material disposal
        const geo = mesh.geometry;
        if (!geo.attributes.normal) {
            geo.computeVertexNormals();
        }
        geo.userData.blenderSubmesh = mesh.name;
        map.set(mesh.name, geo);
        // Dispose any placeholder material auto-created by GLTFLoader
        if (Array.isArray(mesh.material)) {
            mesh.material.forEach(m => m.dispose());
        } else if (mesh.material) {
            mesh.material.dispose();
        }
    });
    return map;
}

function loadGlb(loader: GLTFLoader, filename: string): Promise<Map<string, THREE.BufferGeometry>> {
    return new Promise((resolve, reject) => {
        loader.load(
            `${MODEL_BASE}/${filename}`,
            (gltf) => resolve(extractMeshMap(gltf.scene)),
            undefined,
            (err) => reject(err)
        );
    });
}

function buildTemplateFromMap(
    map: Map<string, THREE.BufferGeometry>,
    base: 'A' | 'T' | 'G' | 'C' | 'U'
): NucleotideTemplateGeos {
    const baseFrame = map.get('frame_C');
    const ringFill = map.get('ring_fill');
    const badge = map.get('badge_mount');
    if (!baseFrame || !ringFill || !badge) {
        throw new Error(`Incomplete Blender nucleotide GLB for ${base}`);
    }
    return {
        baseFrame,
        atomsN: map.get('atoms_N') ?? null,
        atomsO: map.get('atoms_O') ?? null,
        atomsH: map.get('atoms_H') ?? null,
        ringFill,
        badge,
        badgePos: BADGE_CENTERS[base].clone()
    };
}

function buildSugarFromMap(map: Map<string, THREE.BufferGeometry>, label: string): BlenderSugarGeos {
    const sugarFrame = map.get('sugar_frame');
    const sugarO = map.get('sugar_O');
    const sugarFill = map.get('sugar_fill');
    if (!sugarFrame || !sugarO || !sugarFill) {
        throw new Error(`Incomplete Blender sugar GLB for ${label}`);
    }
    return { sugarFrame, sugarO, sugarFill };
}

/**
 * Lazy-loads the Blender 5.2.3 LTS Paket A GLB assets once and caches them across Mode switches.
 * Returns null gracefully if offline/missing so the engine always falls back to dnaGeometries.ts.
 */
export function loadBlenderCoreAssets(): Promise<BlenderCoreAssets | null> {
    if (cachedAssets) return Promise.resolve(cachedAssets);
    if (inflightPromise) return inflightPromise;

    const loader = new GLTFLoader();
    inflightPromise = Promise.all([
        loadGlb(loader, 'nucleotide_A.glb'),
        loadGlb(loader, 'nucleotide_T.glb'),
        loadGlb(loader, 'nucleotide_G.glb'),
        loadGlb(loader, 'nucleotide_C.glb'),
        loadGlb(loader, 'nucleotide_U.glb'),
        loadGlb(loader, 'sugar_deoxyribose_c2endo.glb'),
        loadGlb(loader, 'sugar_deoxyribose_c3endo.glb'),
        loadGlb(loader, 'sugar_ribose_rna.glb'),
        loadGlb(loader, 'phosphate_group.glb')
    ])
        .then(([mapA, mapT, mapG, mapC, mapU, mapC2, mapC3, mapRib, mapP]) => {
            const phosphateCenter = mapP.get('phosphate_center');
            const phosphateO = mapP.get('phosphate_O');
            if (!phosphateCenter || !phosphateO) {
                throw new Error('Incomplete Blender phosphate_group.glb');
            }
            const loaded: BlenderCoreAssets = {
                bases: {
                    A: buildTemplateFromMap(mapA, 'A'),
                    T: buildTemplateFromMap(mapT, 'T'),
                    G: buildTemplateFromMap(mapG, 'G'),
                    C: buildTemplateFromMap(mapC, 'C'),
                    U: buildTemplateFromMap(mapU, 'U')
                },
                sugarC2Endo: buildSugarFromMap(mapC2, 'c2endo'),
                sugarC3Endo: buildSugarFromMap(mapC3, 'c3endo'),
                sugarRiboseRna: buildSugarFromMap(mapRib, 'ribose_rna'),
                phosphateCenter,
                phosphateO,
                isBlenderAsset: true
            };
            cachedAssets = loaded;
            return loaded;
        })
        .catch((err) => {
            console.warn('[GEN-OS Blender] Fallback to procedural geometry:', err);
            inflightPromise = null;
            return null;
        });

    return inflightPromise;
}

/**
 * Returns a DnaGeometryKit view that overrides Paket A slots with cached Blender HD meshes.
 * `dispose` is intentionally a no-op because baseKit and cached Blender geometries are owned separately.
 */
export function createBlenderPatchedKit(
    baseKit: DnaGeometryKit,
    assets: BlenderCoreAssets,
    sugarVariant: 'c2endo' | 'c3endo' = 'c2endo'
): DnaGeometryKit {
    const sugar = sugarVariant === 'c3endo' ? assets.sugarC3Endo : assets.sugarC2Endo;
    return {
        ...baseKit,
        sugarFrame: sugar.sugarFrame,
        sugarO: sugar.sugarO,
        sugarFill: sugar.sugarFill,
        phosphateCenter: assets.phosphateCenter,
        phosphateO: assets.phosphateO,
        bases: {
            A: assets.bases.A,
            T: assets.bases.T,
            G: assets.bases.G,
            C: assets.bases.C
        },
        dispose: () => {
            // Owned by baseKit and module cache respectively
        }
    };
}
