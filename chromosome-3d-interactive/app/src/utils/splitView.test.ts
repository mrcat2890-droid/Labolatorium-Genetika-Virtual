import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPARE_PRESET_ORDER, resolveSplitPreset } from './splitView.ts';

test('resolveSplitPreset builds valid dual configurations', () => {
  assert.deepEqual(COMPARE_PRESET_ORDER, ['meta_vs_acro', 'normal_vs_mut', 'meta_vs_ana']);

  const ma = resolveSplitPreset('meta_vs_acro', 'normal');
  assert.equal(ma.left.morphology, 'metacentric');
  assert.equal(ma.right.morphology, 'acrocentric');

  const nmDefault = resolveSplitPreset('normal_vs_mut', 'normal');
  assert.equal(nmDefault.left.mutation, 'normal');
  assert.equal(nmDefault.right.mutation, 't_9_22');

  const nmCustom = resolveSplitPreset('normal_vs_mut', 'del_5p');
  assert.equal(nmCustom.left.morphology, 'submetacentric');
  assert.equal(nmCustom.right.mutation, 'del_5p');

  const ana = resolveSplitPreset('meta_vs_ana', 'normal');
  assert.equal(ana.left.anaphase, false);
  assert.equal(ana.right.anaphase, true);
});
