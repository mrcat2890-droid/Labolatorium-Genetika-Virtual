import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveHematoRenderPipeline } from './renderTierConfig';

test('Mode Belajar selalu memakai jalur THREE.JS (+0 KB) walau GPU mendukung', () => {
  const res = resolveHematoRenderPipeline('learn', 'blender', 'ultra', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(res.pipeline, 'three_procedural');
  assert.equal(res.wantsBlenderAssets, false);
  assert.equal(res.shortBadge, 'THREE.JS');
});

test('Mode Lab auto memilih BLENDER HD di GPU hardware dan THREE.JS di low/SwiftShader', () => {
  const hw = resolveHematoRenderPipeline('lab', 'auto', 'auto', {
    isSoftwareGl: false,
    isLowPowerGpu: true,
  });
  assert.equal(hw.pipeline, 'blender_hd');
  assert.equal(hw.wantsBlenderAssets, true);
  assert.equal(hw.shortBadge, 'BLENDER HD');

  const low = resolveHematoRenderPipeline('lab', 'auto', 'low', {
    isSoftwareGl: false,
    isLowPowerGpu: true,
  });
  assert.equal(low.pipeline, 'three_procedural');
  assert.equal(low.wantsBlenderAssets, false);

  const sw = resolveHematoRenderPipeline('lab', 'auto', 'ultra', {
    isSoftwareGl: true,
    isLowPowerGpu: true,
  });
  assert.equal(sw.pipeline, 'three_procedural');
  assert.equal(sw.wantsBlenderAssets, false);
});

test('Toggle manual Three.js dan Blender HD di Mode Lab dihormati', () => {
  const std = resolveHematoRenderPipeline('lab', 'standard', 'ultra', {
    isSoftwareGl: false,
    isLowPowerGpu: false,
  });
  assert.equal(std.pipeline, 'three_procedural');
  assert.equal(std.wantsBlenderAssets, false);

  const hd = resolveHematoRenderPipeline('lab', 'blender', 'low', {
    isSoftwareGl: true,
    isLowPowerGpu: true,
  });
  assert.equal(hd.pipeline, 'blender_hd');
  assert.equal(hd.wantsBlenderAssets, true);
});
