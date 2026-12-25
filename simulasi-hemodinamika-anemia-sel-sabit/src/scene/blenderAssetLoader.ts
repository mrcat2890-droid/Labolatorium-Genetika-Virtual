import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface BloodBlenderCoreAssets {
  rbcGeo: THREE.BufferGeometry;
  leukocyteGeo: THREE.BufferGeometry;
  plateletGeo: THREE.BufferGeometry;
  vcam1Geo: THREE.BufferGeometry;
}

const MODEL_BASE = './models/lab';

let cachedCore: BloodBlenderCoreAssets | null = null;
let inflightCore: Promise<BloodBlenderCoreAssets | null> | null = null;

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
