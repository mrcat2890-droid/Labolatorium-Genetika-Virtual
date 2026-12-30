import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  computeOutwardFocusPose,
  computePresetCameraPose,
  computeStepCameraPose,
} from './cameraController.ts';

test('computePresetCameraPose generates distinct front, side, and top views', () => {
  const f = computePresetCameraPose('front', 50, -1);
  const s = computePresetCameraPose('side', 50, -1);
  const t = computePresetCameraPose('top', 50, -1);

  assert.ok(f.position.z > 40 && Math.abs(f.position.x) < 1);
  assert.ok(s.position.x > 40 && Math.abs(s.position.z) < 5);
  assert.ok(t.position.y > 40);
});

test('computeStepCameraPose zooms within bounds and rotates safely', () => {
  const target = new THREE.Vector3(0, 0, 0);
  const cur = new THREE.Vector3(0, 0, 50);

  const zi = computeStepCameraPose('zoom_in', cur, target, 14, 160);
  assert.ok(zi && zi.position.length() < 50 && zi.position.length() >= 14);

  const zo = computeStepCameraPose('zoom_out', cur, target, 14, 160);
  assert.ok(zo && zo.position.length() > 50 && zo.position.length() <= 160);

  assert.equal(computeStepCameraPose('reset', cur, target, 14, 160), null);

  const pu = computeStepCameraPose('pan_up', cur, target, 14, 160);
  assert.ok(pu && pu.target.y > 0 && pu.position.y > 0);

  const pl = computeStepCameraPose('pan_left', cur, target, 14, 160);
  assert.ok(pl && pl.target.x < 0 && pl.position.x < 0);

  const cp = computeStepCameraPose('center_pan', pu!.position, pu!.target, 14, 160, -1);
  assert.ok(cp && cp.target.x === 0 && cp.target.y === -1 && cp.target.z === 0);

  const ru = computeStepCameraPose('rotate_up', cur, target, 14, 160);
  assert.ok(ru && ru.position.y > 0);

  const rd = computeStepCameraPose('rotate_down', cur, target, 14, 160);
  assert.ok(rd && rd.position.y < 0);
});

test('computeOutwardFocusPose orients camera on the outward radial face of the part', () => {
  const center = new THREE.Vector3(0, 0, 0);
  const rightPart = new THREE.Vector3(6, 1, 0);
  const leftPart = new THREE.Vector3(-6, 1, 0);

  const poseR = computeOutwardFocusPose(rightPart, center, 24);
  const poseL = computeOutwardFocusPose(leftPart, center, 24);

  assert.ok(poseR.position.x > rightPart.x);
  assert.ok(poseL.position.x < leftPart.x);
  assert.ok(Math.abs(poseR.position.distanceTo(rightPart) - 24) < 0.01);
});
