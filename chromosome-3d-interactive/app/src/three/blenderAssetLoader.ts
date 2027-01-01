import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export interface BlenderChromosomeCoreAssets {
  armLooped: THREE.BufferGeometry;
  cohesinRing: THREE.BufferGeometry;
  kinetochoreTrilaminar: THREE.BufferGeometry;
  telomereTloop: THREE.BufferGeometry;
  norSatellite: THREE.BufferGeometry;
  centrosomePair: THREE.BufferGeometry;
  kfiberBundle: THREE.BufferGeometry;
  condensinScaffold: THREE.BufferGeometry;
}

export interface BlenderLabPbrMaps {
  chromatinLoopNormal: THREE.Texture;
  chromatinLoopRoughness: THREE.Texture;
  giemsaBandNormal: THREE.Texture;
  giemsaBandRoughness: THREE.Texture;
  kinetochoreMetalNormal: THREE.Texture;
  kinetochoreMetalRoughness: THREE.Texture;
}

export interface BlenderLabVisualBundle {
  envTexture: THREE.Texture;
  maps: BlenderLabPbrMaps;
}

export interface BlenderNucleosomeSubmesh {
  name: string;
  geometry: THREE.BufferGeometry;
}

const MODEL_BASE = './models/lab';
const TEXTURE_BASE = './textures/lab';

let cachedCore: BlenderChromosomeCoreAssets | null = null;
let inflightCore: Promise<BlenderChromosomeCoreAssets | null> | null = null;
let cachedVisuals: BlenderLabVisualBundle | null = null;
let inflightVisuals: Promise<BlenderLabVisualBundle | null> | null = null;
let cachedNucleosome: BlenderNucleosomeSubmesh[] | null = null;
let inflightNucleosome: Promise<BlenderNucleosomeSubmesh[] | null> | null = null;

function extractPrimaryGeometry(scene: THREE.Group, key: string): THREE.BufferGeometry {
  let found: THREE.BufferGeometry | null = null;
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!found && mesh.geometry.attributes.position?.count > 0) {
      found = mesh.geometry;
      if (!found.attributes.normal) {
        found.computeVertexNormals();
      }
      found.userData.blenderKey = key;
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
  if (!found) {
    throw new Error(`Missing mesh geometry inside Blender GLB: ${key}`);
  }
  return found;
}

function loadGlbGeo(loader: GLTFLoader, filename: string, key: string): Promise<THREE.BufferGeometry> {
  return new Promise((resolve, reject) => {
    loader.load(
      `${MODEL_BASE}/${filename}`,
      (gltf) => {
        try {
          resolve(extractPrimaryGeometry(gltf.scene, key));
        } catch (err) {
          reject(err);
        }
      },
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Lazy-loads the Blender 5.2.3 LTS Paket A + B GLB assets (8 files) once and caches them in memory.
 * Falls back gracefully to null if offline or missing so Three.js procedural geometry stays active.
 */
export function loadBlenderCoreAssets(): Promise<BlenderChromosomeCoreAssets | null> {
  if (cachedCore) return Promise.resolve(cachedCore);
  if (inflightCore) return inflightCore;

  const loader = new GLTFLoader();
  inflightCore = Promise.all([
    loadGlbGeo(loader, 'chromatid_arm_looped_hd.glb', 'chromatid_arm_looped_hd'),
    loadGlbGeo(loader, 'centromere_cohesin_ring_hd.glb', 'centromere_cohesin_ring_hd'),
    loadGlbGeo(loader, 'kinetochore_trilaminar_hd.glb', 'kinetochore_trilaminar_hd'),
    loadGlbGeo(loader, 'telomere_tloop_cap_hd.glb', 'telomere_tloop_cap_hd'),
    loadGlbGeo(loader, 'nor_satellite_stalk_hd.glb', 'nor_satellite_stalk_hd'),
    loadGlbGeo(loader, 'centrosome_centriole_pair_hd.glb', 'centrosome_centriole_pair_hd'),
    loadGlbGeo(loader, 'kfiber_microtubule_bundle_hd.glb', 'kfiber_microtubule_bundle_hd'),
    loadGlbGeo(loader, 'condensin_loop_scaffold_hd.glb', 'condensin_loop_scaffold_hd'),
  ])
    .then(
      ([
        armLooped,
        cohesinRing,
        kinetochoreTrilaminar,
        telomereTloop,
        norSatellite,
        centrosomePair,
        kfiberBundle,
        condensinScaffold,
      ]) => {
        cachedCore = {
          armLooped,
          cohesinRing,
          kinetochoreTrilaminar,
          telomereTloop,
          norSatellite,
          centrosomePair,
          kfiberBundle,
          condensinScaffold,
        };
        return cachedCore;
      },
    )
    .catch(() => {
      inflightCore = null;
      return null;
    });

  return inflightCore;
}

/**
 * Bends a unit straight Blender chromatin-loop arm (Y in [0, 1], base radius ≈ 1.0)
 * along an arbitrary CatmullRomCurve3 while preserving UVs and baked BVHTree COLOR_0 AO.
 */
export function deformArmAlongCurve(
  templateGeo: THREE.BufferGeometry,
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  isHierarchical: boolean,
): THREE.BufferGeometry {
  const geo = templateGeo.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const samples = 64;
  const frames = curve.computeFrenetFrames(samples, false);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  // Dampen relief slightly in translucent Hierarchical mode so internal condensin loops read cleanly
  const reliefScale = isHierarchical ? baseRadius * 0.96 : baseRadius;

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const t = THREE.MathUtils.clamp(ly, 0, 1);
    const fIdx = Math.min(samples, Math.round(t * samples));

    curve.getPointAt(t, p);
    n.copy(frames.normals[fIdx]);
    b.copy(frames.binormals[fIdx]);

    const rx = lx * reliefScale;
    const rz = lz * reliefScale;
    // Use right-handed basis (B, T, N) since computeFrenetFrames yields B = T × N,
    // so det(B, T, N) = +1 and triangle winding stays outward-facing (FrontSide raycasts cleanly).
    pos.setXYZ(
      i,
      p.x + rx * b.x + rz * n.x,
      p.y + rx * b.y + rz * n.y,
      p.z + rx * b.z + rz * n.z,
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function loadSeamlessTexture(
  loader: THREE.TextureLoader,
  filename: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      `${TEXTURE_BASE}/${filename}`,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = maxAnisotropy;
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
 * Lazy-loads the darkfield HDR studio environment (via Three.js r187 HDRLoader + PMREM)
 * and 6 seamless PBR normal/roughness maps for Mode Lab only (+0 KB in Mode Belajar).
 * Returns null gracefully if offline/missing so RoomEnvironment stays active.
 */
export function loadBlenderLabVisuals(
  renderer: THREE.WebGLRenderer,
): Promise<BlenderLabVisualBundle | null> {
  if (cachedVisuals) return Promise.resolve(cachedVisuals);
  if (inflightVisuals) return inflightVisuals;

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const hdrLoader = new HDRLoader();
  const texLoader = new THREE.TextureLoader();

  const envPromise = new Promise<THREE.Texture>((resolve, reject) => {
    hdrLoader.load(
      `${TEXTURE_BASE}/karyo_lab_studio.hdr`,
      (equirect) => {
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
    loadSeamlessTexture(texLoader, 'chromatin_loop_normal.png', 2, 4, maxAniso),
    loadSeamlessTexture(texLoader, 'chromatin_loop_roughness.png', 2, 4, maxAniso),
    loadSeamlessTexture(texLoader, 'giemsa_band_normal.png', 1, 3, maxAniso),
    loadSeamlessTexture(texLoader, 'giemsa_band_roughness.png', 1, 3, maxAniso),
    loadSeamlessTexture(texLoader, 'kinetochore_metal_normal.png', 2, 2, maxAniso),
    loadSeamlessTexture(texLoader, 'kinetochore_metal_roughness.png', 2, 2, maxAniso),
  ])
    .then(
      ([
        envTexture,
        chromatinLoopNormal,
        chromatinLoopRoughness,
        giemsaBandNormal,
        giemsaBandRoughness,
        kinetochoreMetalNormal,
        kinetochoreMetalRoughness,
      ]) => {
        cachedVisuals = {
          envTexture,
          maps: {
            chromatinLoopNormal,
            chromatinLoopRoughness,
            giemsaBandNormal,
            giemsaBandRoughness,
            kinetochoreMetalNormal,
            kinetochoreMetalRoughness,
          },
        };
        return cachedVisuals;
      },
    )
    .catch(() => {
      inflightVisuals = null;
      return null;
    });

  return inflightVisuals;
}

/**
 * Lazy on-demand loader for Paket D hero schematic GLB (ref. PDB:1AOI).
 * NEVER invoked on initial Mode Belajar or Mode Lab entry — fetched strictly when user
 * opens the 360° Nucleosome preview inside Bioinformatics.
 */
export function loadBlenderNucleosomeSchematic(): Promise<BlenderNucleosomeSubmesh[] | null> {
  if (cachedNucleosome) return Promise.resolve(cachedNucleosome);
  if (inflightNucleosome) return inflightNucleosome;

  const loader = new GLTFLoader();
  inflightNucleosome = new Promise<BlenderNucleosomeSubmesh[] | null>((resolve) => {
    loader.load(
      `${MODEL_BASE}/nucleosome_core_11nm_schematic.glb`,
      (gltf) => {
        const parts: BlenderNucleosomeSubmesh[] = [];
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          if (!mesh.geometry.attributes.normal) {
            mesh.geometry.computeVertexNormals();
          }
          mesh.geometry.computeBoundingBox();
          mesh.geometry.computeBoundingSphere();
          parts.push({
            name: mesh.name || `part_${parts.length}`,
            geometry: mesh.geometry,
          });
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        });
        if (parts.length === 0) {
          inflightNucleosome = null;
          resolve(null);
          return;
        }
        cachedNucleosome = parts;
        resolve(parts);
      },
      undefined,
      () => {
        inflightNucleosome = null;
        resolve(null);
      },
    );
  });

  return inflightNucleosome;
}
