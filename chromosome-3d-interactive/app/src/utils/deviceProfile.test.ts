import assert from 'node:assert/strict';
import test from 'node:test';
import {
  QUALITY_PROFILES,
  detectDeviceFormFactor,
  resolveEffectiveTier,
} from './deviceProfile.ts';

test('detectDeviceFormFactor handles desktop, tablet, mobile, and short landscape', () => {
  assert.equal(detectDeviceFormFactor(1440, 900), 'desktop');
  assert.equal(detectDeviceFormFactor(820, 1180), 'tablet');
  assert.equal(detectDeviceFormFactor(390, 844), 'mobile');
  assert.equal(detectDeviceFormFactor(844, 390), 'mobile');
});

test('resolveEffectiveTier and QUALITY_PROFILES ordering', () => {
  assert.equal(resolveEffectiveTier('auto', 'medium'), 'medium');
  assert.equal(resolveEffectiveTier('high', 'low'), 'high');
  assert.equal(resolveEffectiveTier('low', 'high'), 'low');
  assert.ok(QUALITY_PROFILES.high.maxDpr > QUALITY_PROFILES.medium.maxDpr);
  assert.ok(QUALITY_PROFILES.medium.maxDpr > QUALITY_PROFILES.low.maxDpr);
  assert.ok(QUALITY_PROFILES.high.tubularSegmentsQ > QUALITY_PROFILES.low.tubularSegmentsQ);
  assert.equal(QUALITY_PROFILES.high.msaaSamples, 4);
  assert.equal(QUALITY_PROFILES.high.allowBloom, true);
  assert.equal(QUALITY_PROFILES.high.allowDof, true);
  assert.equal(QUALITY_PROFILES.medium.allowDof, false);
  assert.equal(QUALITY_PROFILES.low.allowBloom, false);
  assert.equal(QUALITY_PROFILES.low.allowDof, false);
  assert.ok(QUALITY_PROFILES.high.bloomResolutionScale > QUALITY_PROFILES.low.bloomResolutionScale);
});
