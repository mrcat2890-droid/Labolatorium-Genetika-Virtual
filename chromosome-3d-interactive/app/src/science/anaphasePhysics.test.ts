import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAnaphaseCurve } from './anaphasePhysics.ts';

test('buildAnaphaseCurve tracks metaphase cohesin integrity, cleavage, and separation', () => {
  const pts = buildAnaphaseCurve(40);
  assert.equal(pts.length, 41);
  assert.equal(pts[0].phase, 'Metafase');
  assert.equal(pts[0].cohesinIntegrity, 1);
  assert.equal(pts[40].phase, 'Anafase B');
  assert.equal(pts[40].cohesinIntegrity, 0);
  assert.ok(pts[40].separationUm > pts[0].separationUm + 10);
});
