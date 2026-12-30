import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRenderPipeline } from './renderTierConfig.ts';

test('Mode Belajar always stays on lightweight Three.js (+0 KB Blender)', () => {
  for (const mode of ['auto', 'three', 'blender'] as const) {
    const res = resolveRenderPipeline('learn', mode, 'high');
    assert.equal(res.pipeline, 'three_procedural');
    assert.equal(res.wantsBlenderAssets, false);
    assert.equal(res.shortBadge, 'THREE.JS');
  }
});

test('Mode Lab resolves dual pipeline cleanly across tiers and manual overrides', () => {
  assert.equal(resolveRenderPipeline('lab', 'auto', 'low').pipeline, 'three_procedural');
  assert.equal(resolveRenderPipeline('lab', 'auto', 'medium').pipeline, 'blender_hd');
  assert.equal(resolveRenderPipeline('lab', 'auto', 'high').pipeline, 'blender_hd');
  assert.equal(resolveRenderPipeline('lab', 'three', 'high').pipeline, 'three_procedural');
  assert.equal(resolveRenderPipeline('lab', 'blender', 'low').pipeline, 'blender_hd');
});
