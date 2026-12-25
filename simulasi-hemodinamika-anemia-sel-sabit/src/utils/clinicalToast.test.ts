import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOcclusionToastPayload,
  computeRemainingAutoDismissMs,
  evaluateOcclusionToastTransition,
} from './clinicalToast';

test('shows toast once on transition into occlusion and avoids spam on repeated occlusion ticks', () => {
  const enter = evaluateOcclusionToastTransition('impaired', 'occlusion', 0);
  assert.equal(enter.action, 'show');
  assert.equal(enter.nextId, 1);

  const steady = evaluateOcclusionToastTransition('occlusion', 'occlusion', enter.nextId);
  assert.equal(steady.action, 'keep');
  assert.equal(steady.nextId, 1);
});

test('clears toast on recovery to optimal and allows fresh toast on subsequent crisis', () => {
  const recover = evaluateOcclusionToastTransition('occlusion', 'optimal', 1);
  assert.equal(recover.action, 'clear');

  const reenter = evaluateOcclusionToastTransition('optimal', 'occlusion', recover.nextId);
  assert.equal(reenter.action, 'show');
  assert.equal(reenter.nextId, 2);
});

test('tailors clinical suggestion to severe viscosity or polymerization drivers', () => {
  const highVisc = buildOcclusionToastPayload(1, {
    effectiveViscosity: 15.2,
    occlusionPercent: 48,
    flowVelocity: 5.1,
    polymerizationIndex: 74,
  });
  assert.match(highVisc.title, /Krisis Vaso-Oklusi/i);
  assert.match(highVisc.suggestion, /Viskositas darah sangat tinggi/i);

  const highPoly = buildOcclusionToastPayload(2, {
    effectiveViscosity: 9.5,
    occlusionPercent: 42,
    flowVelocity: 6.4,
    polymerizationIndex: 78,
  });
  assert.match(highPoly.suggestion, /Polimerisasi deoxy-HbS/i);
});

test('preserves exact remaining auto-dismiss duration across hover pause and resume', () => {
  const remainingAfterHover = computeRemainingAutoDismissMs(9500, 1000, 4200);
  assert.equal(remainingAfterHover, 6300);

  const remainingWhenNotRunning = computeRemainingAutoDismissMs(6300, null, 8000);
  assert.equal(remainingWhenNotRunning, 6300);

  const clampedAtZero = computeRemainingAutoDismissMs(1200, 5000, 9000);
  assert.equal(clampedAtZero, 0);
});
