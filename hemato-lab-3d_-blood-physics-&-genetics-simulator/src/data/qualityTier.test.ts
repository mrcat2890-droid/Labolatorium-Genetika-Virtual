import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_TIER_OPTIONS,
  computeAdaptiveCameraOffsetY,
  getFpsToneClass,
  resolveQualityConfig,
} from '../utils/qualityTier';

test('QUALITY_TIER_OPTIONS exposes all 4 Indonesian adaptive tiers', () => {
  assert.deepEqual(
    QUALITY_TIER_OPTIONS.map((o) => o.id),
    ['auto', 'ultra', 'medium', 'low'],
  );
});

test('resolveQualityConfig adapts safely across hardware, mobile, and software WebGL', () => {
  const sw = resolveQualityConfig('ultra', {
    isSoftwareGl: true,
    isLowPowerGpu: true,
    isMobileOrCoarse: false,
  });
  assert.equal(sw.maxDpr, 1);
  assert.equal(sw.shadowEnabled, false);
  assert.equal(sw.adaptiveDpr, false);

  const low = resolveQualityConfig('low', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
    isMobileOrCoarse: false,
  });
  assert.equal(low.maxDpr, 1);
  assert.equal(low.shadowEnabled, false);
  assert.equal(low.trailsAllowed, false);

  const autoDesktop = resolveQualityConfig('auto', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
    isMobileOrCoarse: false,
  });
  assert.equal(autoDesktop.adaptiveDpr, true);
  assert.equal(autoDesktop.shadowEnabled, true);
  assert.equal(autoDesktop.trailsAllowed, true);
});

test('computeAdaptiveCameraOffsetY shifts vessel upward cleanly and clamps safely', () => {
  assert.equal(computeAdaptiveCameraOffsetY(0, 60, 200), 0);
  const shift = computeAdaptiveCameraOffsetY(844, 56, 360);
  assert.ok(shift > 0 && shift <= 844 * 0.22);
  const clamped = computeAdaptiveCameraOffsetY(400, 0, 900);
  assert.equal(clamped, 400 * 0.22);
});

test('getFpsToneClass assigns semantic color tiers', () => {
  assert.equal(getFpsToneClass(58), 'text-emerald-400');
  assert.equal(getFpsToneClass(35), 'text-amber-300');
  assert.equal(getFpsToneClass(18), 'text-rose-400');
});
