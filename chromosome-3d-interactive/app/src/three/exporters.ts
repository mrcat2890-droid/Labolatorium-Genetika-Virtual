import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { triggerFileDownload } from '../utils/scienceExport';

/**
 * Clones all visible geometry in the active chromosome group into clean standalone
 * meshes so GLB (Blender/Web) and STL (3D printing) exports capture the full model.
 */
function buildExportableGroup(source: THREE.Object3D): THREE.Group {
  source.updateMatrixWorld(true);
  const out = new THREE.Group();
  const rootInv = new THREE.Matrix4().copy(source.matrixWorld).invert();
  const localMat = new THREE.Matrix4();

  source.traverse((obj) => {
    if (!obj.visible) return;
    let p: THREE.Object3D | null = obj.parent;
    while (p && p !== source) {
      if (!p.visible) return;
      p = p.parent;
    }
    if (!(obj as THREE.Mesh).isMesh) return;
    const srcMesh = obj as THREE.Mesh;
    const mat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
    // Skip fully invisible overlay helper rings (e.g. hidden G-band highlight rings)
    if (mat && mat.transparent && mat.opacity <= 0.02) return;
    const clone = new THREE.Mesh(srcMesh.geometry, mat);
    localMat.multiplyMatrices(rootInv, srcMesh.matrixWorld);
    clone.applyMatrix4(localMat);
    out.add(clone);
  });

  return out;
}

export async function exportObjectToGlb(source: THREE.Object3D, filename: string): Promise<void> {
  const group = buildExportableGroup(source);
  const exporter = new GLTFExporter();
  try {
    const result = await new Promise<ArrayBuffer | Record<string, unknown>>((resolve, reject) => {
      exporter.parse(
        group,
        (res) => resolve(res as ArrayBuffer | Record<string, unknown>),
        (err) => reject(err),
        { binary: true },
      );
    });
    if (result instanceof ArrayBuffer) {
      triggerFileDownload(new Blob([result], { type: 'model/gltf-binary' }), filename);
    } else {
      triggerFileDownload(
        JSON.stringify(result),
        filename.replace(/\.glb$/i, '.gltf'),
        'model/gltf+json',
      );
    }
  } finally {
    group.clear();
  }
}

export function exportObjectToStl(source: THREE.Object3D, filename: string): void {
  const group = buildExportableGroup(source);
  const exporter = new STLExporter();
  try {
    const data = exporter.parse(group, { binary: true });
    triggerFileDownload(new Blob([data.buffer as ArrayBuffer], { type: 'model/stl' }), filename);
  } finally {
    group.clear();
  }
}
