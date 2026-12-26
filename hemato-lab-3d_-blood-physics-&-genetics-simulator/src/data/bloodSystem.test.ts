import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOSCIENCE_TARGETS,
  BLOOD_DATA,
  BT_ORDER,
  calculateInheritance,
  getTransfusionConflicts,
  isTransfusionCompatible,
} from './bloodSystem';
import { buildBloodPlainNarration } from '../utils/learningMode';

test('BLOOD_DATA covers all 8 ABO/Rh blood types summing to 100%', () => {
  assert.equal(BT_ORDER.length, 8);
  const sum = BT_ORDER.reduce((acc, bt) => acc + BLOOD_DATA[bt].populationIdPct, 0);
  assert.ok(Math.abs(sum - 100) < 0.2, `Expected ~100%, got ${sum}`);
});

test('Transfusion matrix enforces O- universal RBC donor and AB+ universal recipient', () => {
  for (const recipient of BT_ORDER) {
    assert.equal(isTransfusionCompatible('O-', recipient), true, `O- must be safe for ${recipient}`);
  }
  for (const donor of BT_ORDER) {
    assert.equal(isTransfusionCompatible(donor, 'AB+'), true, `${donor} must be safe for AB+`);
  }
  assert.equal(isTransfusionCompatible('AB+', 'O-'), false);
  assert.equal(getTransfusionConflicts('AB+', 'O-').length, 3);
  assert.equal(isTransfusionCompatible('A+', 'A-'), false);
  assert.equal(getTransfusionConflicts('A+', 'A-').length, 1);
});

test('Inheritance calculator handles ABO codominance and RhD erythroblastosis risk', () => {
  const res = calculateInheritance('IAi', 'DD', 'IBi', 'dd');
  assert.equal(res.fatherPheno, 'A+');
  assert.equal(res.motherPheno, 'B-');
  assert.equal(res.erythroblastosisRisk.hasRisk, true);
  assert.equal(res.erythroblastosisRisk.severity, 'HIGH');
  assert.equal(res.erythroblastosisRisk.fetusRhPosChancePct, 100);
  assert.ok(res.sortedProbabilities.some((p) => p.bloodType === 'AB+' && p.percentage === 25));
  assert.ok(res.sortedProbabilities.some((p) => p.bloodType === 'O+' && p.percentage === 25));

  const safe = calculateInheritance('ii', 'dd', 'IAIA', 'DD');
  assert.equal(safe.erythroblastosisRisk.hasRisk, false);
  assert.equal(safe.erythroblastosisRisk.severity, 'NONE');
});

test('BIOSCIENCE_TARGETS uses verified RHD homologous template 3HD6 and Weak D rs121912763', () => {
  const rhd = BIOSCIENCE_TARGETS.find((t) => t.symbol === 'RHD');
  assert.ok(rhd);
  assert.equal(rhd.pdbId, '3HD6');
  assert.notEqual(rhd.pdbId, '4C9G');
  assert.ok(rhd.keyVariants.some((v) => v.rsId === 'rs121912763' && v.hgvs.includes('c.809T>G')));

  const abo = BIOSCIENCE_TARGETS.find((t) => t.symbol === 'ABO');
  assert.equal(abo?.pdbId, '1LZ0');
});

test('buildBloodPlainNarration produces accurate SMA-friendly states', () => {
  const clash = buildBloodPlainNarration('O-', 'AB+', { antiA: false, antiB: false, antiD: false }, false);
  assert.equal(clash.tone, 'rose');
  assert.match(clash.headline, /Bahaya/i);

  const safe = buildBloodPlainNarration('A+', 'O-', { antiA: false, antiB: false, antiD: false }, false);
  assert.equal(safe.tone, 'emerald');

  const clump = buildBloodPlainNarration('A+', null, { antiA: true, antiB: false, antiD: false }, false);
  assert.equal(clump.tone, 'amber');
  assert.match(clump.headline, /Anti-A/);
});
