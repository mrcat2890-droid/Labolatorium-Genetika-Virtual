import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SICKLED_DEFORMATION_THRESHOLD,
  TRANSITION_DEFORMATION_THRESHOLD,
  computeMorphologyDistribution,
} from './morphology';

test('classifies healthy biconcave-only population as 100% biconcave and 0% sickled', () => {
  const dist = computeMorphologyDistribution([
    { deformation: 0.02 },
    { deformation: 0.1 },
    { deformation: 0.25 },
  ]);

  assert.equal(dist.visibleCount, 3);
  assert.equal(dist.biconcaveCount, 3);
  assert.equal(dist.sickledCount, 0);
  assert.equal(dist.biconcavePercent, 100);
  assert.equal(dist.sickledPercent, 0);
  assert.equal(dist.scopedToViewport, true);
});

test('splits mixed population accurately across threshold and sums cleanly to 100%', () => {
  const dist = computeMorphologyDistribution([
    { deformation: 0.1 },
    { deformation: SICKLED_DEFORMATION_THRESHOLD - 0.01 },
    { deformation: SICKLED_DEFORMATION_THRESHOLD },
    { deformation: 0.78 },
    { deformation: 0.94 },
  ]);

  assert.equal(dist.visibleCount, 5);
  assert.equal(dist.biconcaveCount, 2);
  assert.equal(dist.sickledCount, 3);
  assert.equal(dist.biconcavePercent, 40);
  assert.equal(dist.sickledPercent, 60);
  assert.equal(
    Number((dist.biconcavePercent + dist.sickledPercent).toFixed(1)),
    100,
  );
});

test('handles empty viewport safely without NaN', () => {
  const dist = computeMorphologyDistribution([], false);

  assert.equal(dist.visibleCount, 0);
  assert.equal(dist.biconcavePercent, 0);
  assert.equal(dist.sickledPercent, 0);
  assert.equal(dist.scopedToViewport, false);
});

test('exports canonical morphology thresholds (0.22 transition, 0.42 sickled)', () => {
  assert.equal(TRANSITION_DEFORMATION_THRESHOLD, 0.22);
  assert.equal(SICKLED_DEFORMATION_THRESHOLD, 0.42);
  const dist = computeMorphologyDistribution([
    { deformation: TRANSITION_DEFORMATION_THRESHOLD },
    { deformation: SICKLED_DEFORMATION_THRESHOLD },
  ]);
  assert.equal(dist.biconcaveCount, 1);
  assert.equal(dist.sickledCount, 1);
});
