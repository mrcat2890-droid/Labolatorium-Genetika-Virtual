import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { computePresetCameraPose, computeStepCameraPose } from './cameraController.ts';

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
});
