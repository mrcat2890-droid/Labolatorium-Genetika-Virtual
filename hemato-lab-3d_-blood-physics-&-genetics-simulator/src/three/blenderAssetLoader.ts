import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface HematoBlenderCoreAssets {
  rbcGeo: THREE.BufferGeometry;
  agAStalkGeo: THREE.BufferGeometry;
  agACapGeo: THREE.BufferGeometry;
  agBStalkGeo: THREE.BufferGeometry;
  agBCapGeo: THREE.BufferGeometry;
  agDHelixGeo: THREE.BufferGeometry;
  agDDomeGeo: THREE.BufferGeometry;
}

const MODEL_BASE = './models/lab';

let cachedCore: HematoBlenderCoreAssets | null = null;
let inflightCore: Promise<HematoBlenderCoreAssets | null> | null = null;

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
