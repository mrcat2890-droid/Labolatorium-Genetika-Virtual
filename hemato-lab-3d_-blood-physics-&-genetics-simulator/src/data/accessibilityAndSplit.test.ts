import assert from 'node:assert/strict';
import test from 'node:test';
import { isTransfusionCompatible } from './bloodSystem';
import { HEMO_PALETTES } from '../utils/palette';
import { SPLIT_VIEW_PRESETS, computeSplitViewports } from '../utils/splitView';

test('Palet Okabe-Ito menyediakan warna aman buta warna sesuai standar', () => {
  const oi = HEMO_PALETTES['okabe-ito'];
  assert.equal(oi.statusSafeHex.toLowerCase(), '#0072b2');
  assert.equal(oi.statusLysisHex.toLowerCase(), '#d55e00');
  assert.equal(oi.statusWarnHex.toLowerCase(), '#e69f00');
  assert.equal(oi.antigenA.color.toLowerCase(), '#56b4e9');
  assert.equal(oi.antigenB.color.toLowerCase(), '#f0e442');
  assert.notEqual(oi.antigenA.color.toLowerCase(), oi.antigenD.color.toLowerCase());
  assert.notEqual(oi.statusSafeHex.toLowerCase(), oi.statusLysisHex.toLowerCase());
});

test('Preset Dual Sample Split View sesuai matriks kompatibilitas transfusi', () => {
  const sl = SPLIT_VIEW_PRESETS['safe-vs-lysis'];
  assert.equal(isTransfusionCompatible(sl.left.donorBloodType!, sl.left.bloodType), true);
  assert.equal(sl.left.triggerHemolysis, false);
  assert.equal(isTransfusionCompatible(sl.right.donorBloodType!, sl.right.bloodType), false);
  assert.equal(sl.right.triggerHemolysis, true);

  const ab = SPLIT_VIEW_PRESETS['a-vs-b'];
  assert.equal(ab.left.bloodType, 'A+');
  assert.equal(ab.right.bloodType, 'B+');
});

test('computeSplitViewports menghasilkan layout kiri-kanan (landscape) dan atas-bawah (portrait)', () => {
  const desk = computeSplitViewports(1440, 900);
  assert.equal(desk.orientation, 'horizontal');
  assert.deepEqual(desk.left, { x: 0, y: 0, w: 720, h: 900 });
  assert.deepEqual(desk.right, { x: 720, y: 0, w: 720, h: 900 });

  const mob = computeSplitViewports(390, 844);
  assert.equal(mob.orientation, 'vertical');
  assert.deepEqual(mob.left, { x: 0, y: 422, w: 390, h: 422 });
  assert.deepEqual(mob.right, { x: 0, y: 0, w: 390, h: 422 });
});