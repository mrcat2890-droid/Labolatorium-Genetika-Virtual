import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  angleDegreesABC,
  distanceToUm,
  formatMeasureLabel,
  formatMeasureLength,
} from './measurementTool.ts';

test('distanceToUm scales scene units to canonical metaphase µm', () => {
  const a = new THREE.Vector3(0, 0, 0);
  const b = new THREE.Vector3(0, 25, 0);
  const um = distanceToUm(a, b);
  assert.equal(um, 5);
});

test('angleDegreesABC computes right, straight, and acute angles', () => {
  const b = new THREE.Vector3(0, 0, 0);
  assert.ok(Math.abs(angleDegreesABC(new THREE.Vector3(1, 0, 0), b, new THREE.Vector3(0, 1, 0)) - 90) < 0.001);
  assert.ok(Math.abs(angleDegreesABC(new THREE.Vector3(-1, 0, 0), b, new THREE.Vector3(1, 0, 0)) - 180) < 0.001);
  assert.ok(Math.abs(angleDegreesABC(new THREE.Vector3(1, 0, 0), b, new THREE.Vector3(1, 1, 0)) - 45) < 0.001);
});

test('formatMeasureLength formats µm and nm cleanly', () => {
  assert.equal(formatMeasureLength(2.456, 'um'), '2.46 µm');
  assert.equal(formatMeasureLength(1.25, 'nm'), '1,250 nm');
  assert.equal(formatMeasureLabel(new THREE.Vector3(5, -10, 0)), '(1.00, -2.00 µm)');
});
