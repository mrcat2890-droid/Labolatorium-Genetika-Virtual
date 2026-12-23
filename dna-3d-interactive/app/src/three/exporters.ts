import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { triggerFileDownload } from '../utils/scienceExport';

/**
 * Clones visible geometry inside a 3D group while baking InstancedMesh matrices
 * into standard Meshes so both GLB and STL (3D printing) exporters capture the
 * entire structure — including CPK atoms, Ball & Stick bonds, and spline ribbons.
 */
function buildExportableGroup(source: THREE.Object3D): { group: THREE.Group; dispose: () => void } {
    source.updateMatrixWorld(true);
    const out = new THREE.Group();
    const rootInv = new THREE.Matrix4().copy(source.matrixWorld).invert();
    const localMat = new THREE.Matrix4();
    const instMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    const tempScale = new THREE.Vector3();
    const tempColor = new THREE.Color();
    const ownedMats: THREE.Material[] = [];

    source.traverse(obj => {
        if (!obj.visible) return;
        // Skip hidden ancestors
        let p: THREE.Object3D | null = obj.parent;
        while (p && p !== source) {
            if (!p.visible) return;
            p = p.parent;
        }

        if ((obj as THREE.InstancedMesh).isInstancedMesh) {
            const inst = obj as THREE.InstancedMesh;
            const baseMat = Array.isArray(inst.material) ? inst.material[0] : inst.material;
            for (let i = 0; i < inst.count; i++) {
                inst.getMatrixAt(i, instMat);
                // Ignore zero-scaled hidden segments (e.g. unused Okazaki / mRNA segments)
                tempScale.setFromMatrixScale(instMat);
                if (tempScale.x < 0.002 && tempScale.y < 0.002 && tempScale.z < 0.002) continue;

                worldMat.multiplyMatrices(inst.matrixWorld, instMat);
                localMat.multiplyMatrices(rootInv, worldMat);

                let useMat = baseMat;
                if (inst.instanceColor) {
                    inst.getColorAt(i, tempColor);
                    const cloned = (baseMat as THREE.MeshStandardMaterial).clone();
                    cloned.color.copy(tempColor);
                    ownedMats.push(cloned);
                    useMat = cloned;
                }
                const mesh = new THREE.Mesh(inst.geometry, useMat);
                mesh.applyMatrix4(localMat);
                out.add(mesh);
            }
        } else if ((obj as THREE.Mesh).isMesh) {
            const srcMesh = obj as THREE.Mesh;
            const mat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
            const mesh = new THREE.Mesh(srcMesh.geometry, mat);
            localMat.multiplyMatrices(rootInv, srcMesh.matrixWorld);
            mesh.applyMatrix4(localMat);
            out.add(mesh);
        }
    });

    return {
        group: out,
        dispose: () => {
            ownedMats.forEach(m => m.dispose());
            out.clear();
        }
    };
}

export async function exportObjectToGlb(source: THREE.Object3D, filename: string): Promise<void> {
    const { group, dispose } = buildExportableGroup(source);
    const exporter = new GLTFExporter();
    try {
        const result = await new Promise<ArrayBuffer | Record<string, unknown>>((resolve, reject) => {
            exporter.parse(
                group,
                (res) => resolve(res as ArrayBuffer | Record<string, unknown>),
                (err) => reject(err),
                { binary: true }
            );
        });
        if (result instanceof ArrayBuffer) {
            triggerFileDownload(new Blob([result], { type: 'model/gltf-binary' }), filename);
        } else {
            triggerFileDownload(JSON.stringify(result), filename.replace(/\.glb$/i, '.gltf'), 'model/gltf+json');
        }
    } finally {
        dispose();
    }
}

export function exportObjectToStl(source: THREE.Object3D, filename: string): void {
    const { group, dispose } = buildExportableGroup(source);
    const exporter = new STLExporter();
    try {
        const dataView = exporter.parse(group, { binary: true });
        const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
        triggerFileDownload(new Blob([bytes as unknown as BlobPart], { type: 'model/stl' }), filename);
    } finally {
        dispose();
    }
}
