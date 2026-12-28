import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export interface HematoBlenderCoreAssets {
  rbcGeo: THREE.BufferGeometry;
  agAStalkGeo: THREE.BufferGeometry;
  agACapGeo: THREE.BufferGeometry;
  agBStalkGeo: THREE.BufferGeometry;
  agBCapGeo: THREE.BufferGeometry;
  agDHelixGeo: THREE.BufferGeometry;
  agDDomeGeo: THREE.BufferGeometry;
}

export interface HematoBlenderImmunoAssets {
  iggFcGeo: THREE.BufferGeometry;
  iggFabGeo: THREE.BufferGeometry;
  igmFcGeo: THREE.BufferGeometry;
  igmFabGeo: THREE.BufferGeometry;
  wellRimGeo: THREE.BufferGeometry;
  macPoreGeo: THREE.BufferGeometry;
}

export interface HematoBlenderAboAssets {
  coreGeo: THREE.BufferGeometry;
  donorGeo: THREE.BufferGeometry;
  specGeo: THREE.BufferGeometry;
  mnGeo: THREE.BufferGeometry;
}

export interface HematoLabPbrMaps {
  rbcNormal: THREE.Texture;
  rbcRoughness: THREE.Texture;
  endoNormal: THREE.Texture;
  endoRoughness: THREE.Texture;
  slideNormal: THREE.Texture;
  slideRoughness: THREE.Texture;
}

export interface HematoLabVisualBundle {
  envTexture: THREE.Texture;
  maps: HematoLabPbrMaps;
}

const MODEL_BASE = './models/lab';
const TEXTURE_BASE = './textures/lab';

let cachedCore: HematoBlenderCoreAssets | null = null;
let inflightCore: Promise<HematoBlenderCoreAssets | null> | null = null;
let cachedImmuno: HematoBlenderImmunoAssets | null = null;
let inflightImmuno: Promise<HematoBlenderImmunoAssets | null> | null = null;
let cachedAbo: HematoBlenderAboAssets | null = null;
let inflightAbo: Promise<HematoBlenderAboAssets | null> | null = null;
let cachedVisuals: HematoLabVisualBundle | null = null;
let inflightVisuals: Promise<HematoLabVisualBundle | null> | null = null;

function loadGlbNamedGeometries(
  loader: GLTFLoader,
  filename: string,
): Promise<Record<string, THREE.BufferGeometry>> {
  return new Promise((resolve, reject) => {
    loader.load(
      `${MODEL_BASE}/${filename}`,
      (gltf) => {
        const out: Record<string, THREE.BufferGeometry> = {};
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          if (mesh.geometry.attributes.position?.count > 0) {
            if (!mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }
            mesh.geometry.userData.blenderAsset = `${filename}:${mesh.name}`;
            out[mesh.name] = mesh.geometry;
          }
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        });
        resolve(out);
      },
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Lazy-loads HEMATO-LAB 3D Paket A GLB assets (Evans & Fung RBC + A/B/D epitopes with BVHTree AO)
 * once and caches them across Mode/Tier toggles. Returns null gracefully if offline.
 */
export function loadHematoBlenderCoreAssets(): Promise<HematoBlenderCoreAssets | null> {
  if (cachedCore) return Promise.resolve(cachedCore);
  if (inflightCore) return inflightCore;

  const loader = new GLTFLoader();
  inflightCore = Promise.all([
    loadGlbNamedGeometries(loader, 'rbc_evans_fung_hd.glb'),
    loadGlbNamedGeometries(loader, 'antigen_a_galnac_hd.glb'),
    loadGlbNamedGeometries(loader, 'antigen_b_dgal_hd.glb'),
    loadGlbNamedGeometries(loader, 'antigen_d_rhd_complex_hd.glb'),
  ])
    .then(([rbcMap, agAMap, agBMap, agDMap]) => {
      const rbcGeo = rbcMap.rbc_evans_fung_hd || Object.values(rbcMap)[0];
      const agAStalkGeo = agAMap.ag_a_stalk;
      const agACapGeo = agAMap.ag_a_cap;
      const agBStalkGeo = agBMap.ag_b_stalk;
      const agBCapGeo = agBMap.ag_b_cap;
      const agDHelixGeo = agDMap.ag_d_helices;
      const agDDomeGeo = agDMap.ag_d_dome;

      if (!rbcGeo || !agAStalkGeo || !agACapGeo || !agBStalkGeo || !agBCapGeo || !agDHelixGeo || !agDDomeGeo) {
        throw new Error('Missing expected submeshes in HEMATO-LAB Paket A GLBs');
      }

      const bundle: HematoBlenderCoreAssets = {
        rbcGeo,
        agAStalkGeo,
        agACapGeo,
        agBStalkGeo,
        agBCapGeo,
        agDHelixGeo,
        agDDomeGeo,
      };
      cachedCore = bundle;
      return bundle;
    })
    .catch((err) => {
      console.warn('[HEMATO-LAB Blender] Fallback to procedural Three.js geometry:', err);
      inflightCore = null;
      return null;
    });

  return inflightCore;
}

/**
 * Lazy-loads HEMATO-LAB 3D Paket B GLB assets (IgG monomer, schematic pentameric IgM,
 * beveled 3-well optical dish rim, and 16-subunit poly-C9 Complement C5b-9 pore ring).
 */
export function loadHematoBlenderImmunoAssets(): Promise<HematoBlenderImmunoAssets | null> {
  if (cachedImmuno) return Promise.resolve(cachedImmuno);
  if (inflightImmuno) return inflightImmuno;

  const loader = new GLTFLoader();
  inflightImmuno = Promise.all([
    loadGlbNamedGeometries(loader, 'antibody_igg_monomer_hd.glb'),
    loadGlbNamedGeometries(loader, 'antibody_igm_pentamer_hd.glb'),
    loadGlbNamedGeometries(loader, 'slide_well_dish_hd.glb'),
    loadGlbNamedGeometries(loader, 'mac_c5b9_pore_hd.glb'),
  ])
    .then(([iggMap, igmMap, wellMap, macMap]) => {
      const iggFcGeo = iggMap.igg_fc_stem;
      const iggFabGeo = iggMap.igg_fab_arms;
      const igmFcGeo = igmMap.igm_fc_jchain;
      const igmFabGeo = igmMap.igm_fab_arms;
      const wellRimGeo = wellMap.slide_well_rim_hd || Object.values(wellMap)[0];
      const macPoreGeo = macMap.mac_c5b9_ring || Object.values(macMap)[0];

      if (!iggFcGeo || !iggFabGeo || !igmFcGeo || !igmFabGeo || !wellRimGeo || !macPoreGeo) {
        throw new Error('Missing expected submeshes in HEMATO-LAB Paket B GLBs');
      }

      const bundle: HematoBlenderImmunoAssets = {
        iggFcGeo,
        iggFabGeo,
        igmFcGeo,
        igmFabGeo,
        wellRimGeo,
        macPoreGeo,
      };
      cachedImmuno = bundle;
      return bundle;
    })
    .catch((err) => {
      console.warn('[HEMATO-LAB Blender] Paket B unavailable, keeping procedural fallback:', err);
      inflightImmuno = null;
      return null;
    });

  return inflightImmuno;
}

/**
 * Lazy-loads HEMATO-LAB 3D Paket D (`abo_transferase_schematic.glb`) on demand ONLY when
 * opening `Struktur PDB/UniProt` -> `ABO·1LZ0` under `BLENDER HD` (+0 KB on initial startup).
 */
export function loadHematoBlenderAboAssets(): Promise<HematoBlenderAboAssets | null> {
  if (cachedAbo) return Promise.resolve(cachedAbo);
  if (inflightAbo) return inflightAbo;

  const loader = new GLTFLoader();
  inflightAbo = loadGlbNamedGeometries(loader, 'abo_transferase_schematic.glb')
    .then((map) => {
      const coreGeo = map.abo_core_domains;
      const donorGeo = map.abo_donor_pocket;
      const specGeo = map.abo_specificity_pair;
      const mnGeo = map.abo_mn_cofactor;
      if (!coreGeo || !donorGeo || !specGeo || !mnGeo) {
        throw new Error('Missing expected submeshes in abo_transferase_schematic.glb');
      }
      const bundle: HematoBlenderAboAssets = { coreGeo, donorGeo, specGeo, mnGeo };
      cachedAbo = bundle;
      return bundle;
    })
    .catch((err) => {
      console.warn('[HEMATO-LAB Blender] Paket D ABO transferase unavailable:', err);
      inflightAbo = null;
      return null;
    });

  return inflightAbo;
}

function loadLinearTexture(
  loader: THREE.TextureLoader,
  filename: string,
  rx: number,
  ry: number,
  maxAniso: number,
): Promise<THREE.Texture> {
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
      (err) => reject(err),
    );
  });
}

/**
 * Lazy-loads the hematology darkfield HDR studio environment (via HDRLoader -> PMREM)
 * and 6 seamless PBR maps. Cached across switches; falls back gracefully to RoomEnvironment.
 */
export function loadHematoLabVisualBundle(
  renderer: THREE.WebGLRenderer,
): Promise<HematoLabVisualBundle | null> {
  if (cachedVisuals) return Promise.resolve(cachedVisuals);
  if (inflightVisuals) return inflightVisuals;

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const hdrLoader = new HDRLoader();
  const texLoader = new THREE.TextureLoader();

  const envPromise = new Promise<THREE.Texture>((resolve, reject) => {
    hdrLoader.load(
      `${TEXTURE_BASE}/hemato_lab_studio.hdr`,
      (equirect) => {
        equirect.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const rt = pmrem.fromEquirectangular(equirect);
        equirect.dispose();
        pmrem.dispose();
        resolve(rt.texture);
      },
      undefined,
      (err) => reject(err),
    );
  });

  inflightVisuals = Promise.all([
    envPromise,
    loadLinearTexture(texLoader, 'rbc_lipid_normal.png', 3, 3, maxAniso),
    loadLinearTexture(texLoader, 'rbc_lipid_roughness.png', 3, 3, maxAniso),
    loadLinearTexture(texLoader, 'endothelium_hd_normal.png', 5.0, 2.5, maxAniso),
    loadLinearTexture(texLoader, 'endothelium_hd_roughness.png', 5.0, 2.5, maxAniso),
    loadLinearTexture(texLoader, 'slide_glass_normal.png', 4.0, 1.5, maxAniso),
    loadLinearTexture(texLoader, 'slide_glass_roughness.png', 4.0, 1.5, maxAniso),
  ])
    .then(([envTexture, rbcNormal, rbcRoughness, endoNormal, endoRoughness, slideNormal, slideRoughness]) => {
      const bundle: HematoLabVisualBundle = {
        envTexture,
        maps: {
          rbcNormal,
          rbcRoughness,
          endoNormal,
          endoRoughness,
          slideNormal,
          slideRoughness,
        },
      };
      cachedVisuals = bundle;
      return bundle;
    })
    .catch((err) => {
      console.warn('[HEMATO-LAB Blender] Fallback to RoomEnvironment PBR:', err);
      inflightVisuals = null;
      return null;
    });

  return inflightVisuals;
}
