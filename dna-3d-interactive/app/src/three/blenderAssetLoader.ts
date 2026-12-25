import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { DnaGeometryKit, NucleotideTemplateGeos } from './dnaGeometries';

export interface LabPbrMaps {
    atomNormal: THREE.Texture;
    atomRoughness: THREE.Texture;
    backboneNormal: THREE.Texture;
    backboneRoughness: THREE.Texture;
}

export interface LabVisualBundle {
    envTexture: THREE.Texture;
    maps: LabPbrMaps;
}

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
    // Paket B: condition & solvation assets
    intercalatorGeo: THREE.BufferGeometry;
    dimerCageGeo: THREE.BufferGeometry;
    methylCarbonGeo: THREE.BufferGeometry;
    methylGroupHGeo: THREE.BufferGeometry;
    waterOGeo: THREE.BufferGeometry;
    waterHGeo: THREE.BufferGeometry;
    // Paket C: schematic enzyme silhouettes
    enzymeHelicaseGeo: THREE.BufferGeometry;
    enzymeDnaPolGeo: THREE.BufferGeometry;
    enzymeRnaPolGeo: THREE.BufferGeometry;
    // Paket D: supplemental BIO components (v3.1.0)
    hbondDashGeo: THREE.BufferGeometry;
    ionMgGeo: THREE.BufferGeometry;
    isBlenderAsset: true;
}

const MODEL_BASE = './models/lab';
const TEXTURE_BASE = './textures/lab';

const BADGE_CENTERS: Record<'A' | 'T' | 'G' | 'C' | 'U', THREE.Vector3> = {
    A: new THREE.Vector3(0.56, 0.0, 2.86),
    G: new THREE.Vector3(0.56, 0.0, 2.86),
    T: new THREE.Vector3(0.0, 0.0, 2.21),
    C: new THREE.Vector3(0.0, 0.0, 2.21),
    U: new THREE.Vector3(0.0, 0.0, 2.21)
};

let cachedAssets: BlenderCoreAssets | null = null;
let inflightPromise: Promise<BlenderCoreAssets | null> | null = null;
let cachedVisuals: LabVisualBundle | null = null;
let inflightVisualsPromise: Promise<LabVisualBundle | null> | null = null;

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
        loadGlb(loader, 'phosphate_group.glb'),
        // Paket B
        loadGlb(loader, 'intercalator_ligand.glb'),
        loadGlb(loader, 'thymine_dimer_cpd.glb'),
        loadGlb(loader, 'methyl_group_5mc.glb'),
        loadGlb(loader, 'hydration_water.glb'),
        // Paket C
        loadGlb(loader, 'enzyme_helicase_ring.glb'),
        loadGlb(loader, 'enzyme_dnapol_clamp.glb'),
        loadGlb(loader, 'enzyme_rnap_shell.glb'),
        // Paket D (v3.1.0)
        loadGlb(loader, 'hbond_dash.glb'),
        loadGlb(loader, 'ion_mg_hexahydrate.glb')
    ])
        .then(([
            mapA, mapT, mapG, mapC, mapU, mapC2, mapC3, mapRib, mapP,
            mapInter, mapCpd, mapMet, mapWat,
            mapHel, mapPol, mapRnap,
            mapHb, mapMg
        ]) => {
            const phosphateCenter = mapP.get('phosphate_center');
            const phosphateO = mapP.get('phosphate_O');
            const intercalatorGeo = mapInter.get('intercalator_ligand');
            const dimerCageGeo = mapCpd.get('cpd_cage');
            const methylCarbonGeo = mapMet.get('methyl_C');
            const methylGroupHGeo = mapMet.get('methyl_H');
            const waterOGeo = mapWat.get('water_O');
            const waterHGeo = mapWat.get('water_H');
            const enzymeHelicaseGeo = mapHel.get('enzyme_helicase');
            const enzymeDnaPolGeo = mapPol.get('enzyme_dnapol');
            const enzymeRnaPolGeo = mapRnap.get('enzyme_rnap');
            const hbondDashGeo = mapHb.get('hbond_dash');
            const ionMgGeo = mapMg.get('ion_mg');
            if (
                !phosphateCenter || !phosphateO ||
                !intercalatorGeo || !dimerCageGeo ||
                !methylCarbonGeo || !methylGroupHGeo ||
                !waterOGeo || !waterHGeo ||
                !enzymeHelicaseGeo || !enzymeDnaPolGeo || !enzymeRnaPolGeo ||
                !hbondDashGeo || !ionMgGeo
            ) {
                throw new Error('Incomplete Blender GLB bundle (Paket A/B/C/D)');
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
                intercalatorGeo,
                dimerCageGeo,
                methylCarbonGeo,
                methylGroupHGeo,
                waterOGeo,
                waterHGeo,
                enzymeHelicaseGeo,
                enzymeDnaPolGeo,
                enzymeRnaPolGeo,
                hbondDashGeo,
                ionMgGeo,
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
        isBlenderKit: true,
        sugarFrame: sugar.sugarFrame,
        sugarO: sugar.sugarO,
        sugarFill: sugar.sugarFill,
        sugarFrameC3Endo: assets.sugarC3Endo.sugarFrame,
        sugarOC3Endo: assets.sugarC3Endo.sugarO,
        sugarFillC3Endo: assets.sugarC3Endo.sugarFill,
        sugarRiboseRna: {
            frame: assets.sugarRiboseRna.sugarFrame,
            o: assets.sugarRiboseRna.sugarO,
            fill: assets.sugarRiboseRna.sugarFill
        },
        baseU: assets.bases.U,
        phosphateCenter: assets.phosphateCenter,
        phosphateO: assets.phosphateO,
        intercalatorGeo: assets.intercalatorGeo,
        dimerCageGeo: assets.dimerCageGeo,
        methylCarbonGeo: assets.methylCarbonGeo,
        methylGroupHGeo: assets.methylGroupHGeo,
        waterOGeo: assets.waterOGeo,
        waterHGeo: assets.waterHGeo,
        enzymeHelicaseGeo: assets.enzymeHelicaseGeo,
        enzymeDnaPolGeo: assets.enzymeDnaPolGeo,
        enzymeRnaPolGeo: assets.enzymeRnaPolGeo,
        hbondDash: assets.hbondDashGeo,
        mgGeo: assets.ionMgGeo,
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

function loadTexture(loader: THREE.TextureLoader, filename: string, rx: number, ry: number, maxAniso: number): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
        loader.load(
            `${TEXTURE_BASE}/${filename}`,
            (tex) => {
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(rx, ry);
                tex.colorSpace = THREE.NoColorSpace;
                tex.anisotropy = maxAniso;
                tex.generateMipmaps = true;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.needsUpdate = true;
                resolve(tex);
            },
            undefined,
            (err) => reject(err)
        );
    });
}

/**
 * Lazy-loads the Mode Lab HDR darkfield studio environment (PMREM) and seamless 512px PBR maps.
 * Cached across mode switches; returns null gracefully if offline/missing so RoomEnvironment stays active.
 */
export function loadLabVisualBundle(renderer: THREE.WebGLRenderer): Promise<LabVisualBundle | null> {
    if (cachedVisuals) return Promise.resolve(cachedVisuals);
    if (inflightVisualsPromise) return inflightVisualsPromise;

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const rgbeLoader = new RGBELoader();
    const texLoader = new THREE.TextureLoader();

    const envPromise = new Promise<THREE.Texture>((resolve, reject) => {
        rgbeLoader.load(
            `${TEXTURE_BASE}/lab_studio_env.hdr`,
            (equirect) => {
                const pmrem = new THREE.PMREMGenerator(renderer);
                pmrem.compileEquirectangularShader();
                const rt = pmrem.fromEquirectangular(equirect);
                equirect.dispose();
                pmrem.dispose();
                resolve(rt.texture);
            },
            undefined,
            (err) => reject(err)
        );
    });

    inflightVisualsPromise = Promise.all([
        envPromise,
        loadTexture(texLoader, 'dna_atom_normal.png', 2, 2, maxAniso),
        loadTexture(texLoader, 'dna_atom_roughness.png', 2, 2, maxAniso),
        loadTexture(texLoader, 'dna_backbone_normal.png', 10, 2, maxAniso),
        loadTexture(texLoader, 'dna_backbone_roughness.png', 10, 2, maxAniso)
    ])
        .then(([envTexture, atomNormal, atomRoughness, backboneNormal, backboneRoughness]) => {
            const bundle: LabVisualBundle = {
                envTexture,
                maps: { atomNormal, atomRoughness, backboneNormal, backboneRoughness }
            };
            cachedVisuals = bundle;
            return bundle;
        })
        .catch((err) => {
            console.warn('[GEN-OS Blender] Fallback to RoomEnvironment PBR:', err);
            inflightVisualsPromise = null;
            return null;
        });

    return inflightVisualsPromise;
}
