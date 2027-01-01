import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { deformArmAlongCurve } from './blenderAssetLoader';

function computeSignedVolume(geo: THREE.BufferGeometry): number {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const idx = geo.index;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let vol = 0;
  const count = idx ? idx.count : pos.count;
  for (let i = 0; i < count; i += 3) {
    const i0 = idx ? idx.getX(i) : i;
    const i1 = idx ? idx.getX(i + 1) : i + 1;
    const i2 = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    vol += a.dot(cross) / 6;
  }
  return vol;
}

test('deformArmAlongCurve preserves outward winding, updates boundingBox, and raycasts front wall', () => {
  const unitArm = new THREE.CylinderGeometry(1, 1, 1, 16, 8, false);
  unitArm.translate(0, 0.5, 0);
  // Simulate GLTFLoader precomputing a unit bounding box [y in 0..1]
  unitArm.computeBoundingBox();
  unitArm.computeBoundingSphere();
  assert.ok(computeSignedVolume(unitArm) > 0, 'template cylinder should have outward winding');

  const pCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.92, 0.25, 0),
    new THREE.Vector3(-1.48, 4.0, -0.14),
    new THREE.Vector3(-2.57, 10.0, 0.1),
  ]);

  const deformed = deformArmAlongCurve(unitArm, pCurve, 1.15, false);

  assert.ok(deformed.boundingBox, 'boundingBox must be computed');
  assert.ok(
    deformed.boundingBox.max.y > 9.0,
    `boundingBox.max.y should span bent arm (got ${deformed.boundingBox.max.y})`,
  );
  assert.ok(
    computeSignedVolume(deformed) > 0,
    'deformed arm must preserve outward triangle winding (positive signed volume)',
  );

  const mesh = new THREE.Mesh(deformed, new THREE.MeshBasicMaterial({ side: THREE.FrontSide }));
  mesh.updateMatrixWorld(true);
  const mid = pCurve.getPointAt(0.45);
  const rc = new THREE.Raycaster(new THREE.Vector3(mid.x, mid.y, 20), new THREE.Vector3(0, 0, -1));
  const hits = rc.intersectObject(mesh, false);
  assert.ok(hits.length > 0, 'ray aimed at deformed arm body must hit FrontSide mesh');
  assert.ok(
    hits[0].point.z > mid.z,
    `first hit must land on the front wall (z=${hits[0].point.z} > curve.z=${mid.z})`,
  );
  (mesh.material as THREE.Material).dispose();
  deformed.dispose();
  unitArm.dispose();
});
