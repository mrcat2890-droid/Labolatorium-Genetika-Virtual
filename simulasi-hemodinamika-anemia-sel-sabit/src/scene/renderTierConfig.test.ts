import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBloodRenderPipeline } from './renderTierConfig';

test('Mode Belajar always stays on lightweight three_procedural (+0 KB)', () => {
  const res = resolveBloodRenderPipeline('learn', 'blender', 'ultra', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(res.pipeline, 'three_procedural');
  assert.equal(res.wantsBlenderAssets, false);
  assert.equal(res.shortBadge, 'THREE.JS');
});

test('Mode Lab auto picks blender_hd on capable hardware and falls back on low/software GL', () => {
  const hd = resolveBloodRenderPipeline('lab', 'auto', 'auto', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(hd.pipeline, 'blender_hd');
  assert.equal(hd.wantsBlenderAssets, true);
  assert.equal(hd.shortBadge, 'BLENDER HD');

  const lowTier = resolveBloodRenderPipeline('lab', 'auto', 'low', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(lowTier.pipeline, 'three_procedural');
  assert.equal(lowTier.wantsBlenderAssets, false);

  const swGl = resolveBloodRenderPipeline('lab', 'auto', 'ultra', {
    isSoftwareGl: true,
    isLowPowerGpu: false,
  });
  assert.equal(swGl.pipeline, 'three_procedural');

  const integratedGpu = resolveBloodRenderPipeline('lab', 'auto', 'auto', {
    isSoftwareGl: false,
    isLowPowerGpu: true,
  });
  assert.equal(integratedGpu.pipeline, 'blender_hd');
  assert.equal(integratedGpu.wantsBlenderAssets, true);
});

test('Manual override works deterministically in Mode Lab', () => {
  const forceStd = resolveBloodRenderPipeline('lab', 'standard', 'ultra', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(forceStd.pipeline, 'three_procedural');
  assert.equal(forceStd.wantsBlenderAssets, false);

  const forceBlender = resolveBloodRenderPipeline('lab', 'blender', 'low', {
    isSoftwareGl: true,
    isLowPowerGpu: true,
  });
  assert.equal(forceBlender.pipeline, 'blender_hd');
  assert.equal(forceBlender.wantsBlenderAssets, true);
});
