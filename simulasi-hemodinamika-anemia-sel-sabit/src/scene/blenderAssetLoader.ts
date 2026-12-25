import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export interface BloodBlenderCoreAssets {
  rbcGeo: THREE.BufferGeometry;
  leukocyteGeo: THREE.BufferGeometry;
  plateletGeo: THREE.BufferGeometry;
  vcam1Geo: THREE.BufferGeometry;
}

export interface BloodLabPbrMaps {
  rbcNormal: THREE.Texture;
  rbcRoughness: THREE.Texture;
  endoNormal: THREE.Texture;
  endoRoughness: THREE.Texture;
  mediaNormal: THREE.Texture;
  mediaRoughness: THREE.Texture;
}

export interface BloodLabVisualBundle {
  envTexture: THREE.Texture;
  maps: BloodLabPbrMaps;
}

const MODEL_BASE = './models/lab';
const TEXTURE_BASE = './textures/lab';

let cachedCore: BloodBlenderCoreAssets | null = null;
let inflightCore: Promise<BloodBlenderCoreAssets | null> | null = null;
let cachedVisuals: BloodLabVisualBundle | null = null;
let inflightVisuals: Promise<BloodLabVisualBundle | null> | null = null;

function extractFirstGeometry(scene: THREE.Group, label: string): THREE.BufferGeometry {
  let found: THREE.BufferGeometry | null = null;
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!found && mesh.geometry.attributes.position?.count > 0) {
      found = mesh.geometry;
      if (!found.attributes.normal) {
        found.computeVertexNormals();
      }
      found.userData.blenderAsset = label;
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
  if (!found) {
    throw new Error(`No valid mesh geometry found in ${label}`);
  }
  return found;
}

function loadGlbGeometry(loader: GLTFLoader, filename: string): Promise<THREE.BufferGeometry> {
  return new Promise((resolve, reject) => {
    loader.load(
      `${MODEL_BASE}/${filename}`,
      (gltf) => resolve(extractFirstGeometry(gltf.scene, filename)),
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Lazy-loads Sickle-Mut 3D Paket A GLB assets once and caches them across Mode/Tier toggles.
 * Returns null gracefully if offline or unavailable so Three.js procedural geometry stays active.
 */
export function loadBloodBlenderCoreAssets(): Promise<BloodBlenderCoreAssets | null> {
  if (cachedCore) return Promise.resolve(cachedCore);
  if (inflightCore) return inflightCore;

  const loader = new GLTFLoader();
  inflightCore = Promise.all([
    loadGlbGeometry(loader, 'rbc_evans_fung_hd.glb'),
    loadGlbGeometry(loader, 'leukocyte_neutrophil_hd.glb'),
    loadGlbGeometry(loader, 'platelet_discoid_hd.glb'),
    loadGlbGeometry(loader, 'adhesion_vcam1_tuft.glb'),
  ])
    .then(([rbcGeo, leukocyteGeo, plateletGeo, vcam1Geo]) => {
      const assets: BloodBlenderCoreAssets = {
        rbcGeo,
        leukocyteGeo,
        plateletGeo,
        vcam1Geo,
      };
      cachedCore = assets;
      return assets;
    })
    .catch((err) => {
      console.warn('[Sickle-Mut Blender] Fallback to procedural Three.js geometry:', err);
      inflightCore = null;
      return null;
    });

  return inflightCore;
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
 * Lazy-loads the endoscopic darkfield HDR studio environment (PMREM) and 6 seamless PBR maps.
 * Cached across switches; returns null gracefully if offline so RoomEnvironment remains active.
 */
export function loadBloodLabVisualBundle(
  renderer: THREE.WebGLRenderer,
): Promise<BloodLabVisualBundle | null> {
  if (cachedVisuals) return Promise.resolve(cachedVisuals);
  if (inflightVisuals) return inflightVisuals;

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const hdrLoader = new HDRLoader();
  const texLoader = new THREE.TextureLoader();

  const envPromise = new Promise<THREE.Texture>((resolve, reject) => {
    hdrLoader.load(
      `${TEXTURE_BASE}/blood_lab_studio.hdr`,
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
    loadLinearTexture(texLoader, 'endothelium_hd_normal.png', 5.5, 2.8, maxAniso),
    loadLinearTexture(texLoader, 'endothelium_hd_roughness.png', 5.5, 2.8, maxAniso),
    loadLinearTexture(texLoader, 'media_hd_normal.png', 5.0, 2.6, maxAniso),
    loadLinearTexture(texLoader, 'media_hd_roughness.png', 5.0, 2.6, maxAniso),
  ])
    .then(([envTexture, rbcNormal, rbcRoughness, endoNormal, endoRoughness, mediaNormal, mediaRoughness]) => {
      const bundle: BloodLabVisualBundle = {
        envTexture,
        maps: {
          rbcNormal,
          rbcRoughness,
          endoNormal,
          endoRoughness,
          mediaNormal,
          mediaRoughness,
        },
      };
      cachedVisuals = bundle;
      return bundle;
    })
    .catch((err) => {
      console.warn('[Sickle-Mut Blender] Fallback to RoomEnvironment PBR:', err);
      inflightVisuals = null;
      return null;
    });

  return inflightVisuals;
}
