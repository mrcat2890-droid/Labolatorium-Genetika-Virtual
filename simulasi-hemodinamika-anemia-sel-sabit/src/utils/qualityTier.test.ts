import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_TIER_OPTIONS,
  computeAdaptiveCameraOffset,
  getFpsToneClass,
  resolveQualityConfig,
} from './qualityTier';

test('QUALITY_TIER_OPTIONS exposes all 4 adaptive tiers in Indonesian', () => {
  assert.deepEqual(
    QUALITY_TIER_OPTIONS.map((o) => o.id),
    ['auto', 'ultra', 'medium', 'low'],
  );
  assert.deepEqual(
    QUALITY_TIER_OPTIONS.map((o) => o.label),
    ['Auto', 'Ultra', 'Sedang', 'Ringan'],
  );
});

test('resolveQualityConfig tunes DPR, shadow, plasma ratio, and volumetric flags safely', () => {
  const autoDiscrete = resolveQualityConfig('auto', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
    isMobileOrCoarse: false,
  });
  assert.equal(autoDiscrete.adaptiveDpr, true);
  assert.equal(autoDiscrete.maxDpr, 1.75);
  assert.equal(autoDiscrete.shadowEnabled, true);
  assert.equal(autoDiscrete.plasmaRatio, 1.0);

  const ultra = resolveQualityConfig('ultra', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
    isMobileOrCoarse: false,
  });
  assert.equal(ultra.adaptiveDpr, false);
  assert.equal(ultra.maxDpr, 2.0);
  assert.equal(ultra.shadowStride, 1);

  const low = resolveQualityConfig('low', {
    isSoftwareGl: false,
    isLowPowerGpu: true,
    isMobileOrCoarse: true,
  });
  assert.equal(low.shadowEnabled, false);
  assert.equal(low.volumetricAllowed, false);
  assert.equal(low.plasmaRatio, 0.4);
  assert.equal(low.maxDpr, 1.0);

  const sw = resolveQualityConfig('ultra', {
    isSoftwareGl: true,
    isLowPowerGpu: true,
    isMobileOrCoarse: false,
  });
  assert.equal(sw.maxDpr, 1);
  assert.equal(sw.shadowEnabled, false);
  assert.equal(sw.adaptiveDpr, false);
});

test('computeAdaptiveCameraOffset shifts vessel upward into unobstructed viewport band with safe clamping', () => {
  // Mobile portrait 390x844 with half-sheet (bottom 380px, top 96px) -> positive shift upward
  const halfOffset = computeAdaptiveCameraOffset(390, 844, 96, 380);
  assert.equal(halfOffset, 142);

  // Full sheet (bottom 560px) clamps to 24% of height = 202.6px
  const fullOffset = computeAdaptiveCameraOffset(390, 844, 96, 560);
  assert.equal(fullOffset, Math.round(844 * 0.24 * 10) / 10);

  // Zen mode (0, 0) yields exact center 0
  assert.equal(computeAdaptiveCameraOffset(1440, 900, 0, 0), 0);

  // Guards invalid dimensions cleanly
  assert.equal(computeAdaptiveCameraOffset(0, 0, 96, 300), 0);
  assert.equal(computeAdaptiveCameraOffset(Number.NaN, 844, 96, 300), 0);
});

test('getFpsToneClass assigns semantic color tiers', () => {
  assert.equal(getFpsToneClass(60), 'text-emerald-300');
  assert.equal(getFpsToneClass(35), 'text-amber-300');
  assert.equal(getFpsToneClass(18), 'text-rose-300');
});
