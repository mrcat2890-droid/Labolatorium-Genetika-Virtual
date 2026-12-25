import test from 'node:test';
import assert from 'node:assert/strict';
import { CLINICAL_PRESETS } from '../simulation/hemodynamics';
import {
  LEARN_SCENARIOS,
  buildPlainLanguageNarration,
  getFriendlyMutationLabel,
  getFriendlyOxygenLabel,
  getFriendlyStatusDisplay,
  getFriendlyViscosityLabel,
} from './learningMode';

test('LEARN_SCENARIOS derives strictly from CLINICAL_PRESETS without parameter drift', () => {
  assert.equal(LEARN_SCENARIOS.length, 3);
  assert.deepEqual(
    LEARN_SCENARIOS.map((s) => s.id),
    ['normal', 'carrier', 'crisis'],
  );
  assert.deepEqual(LEARN_SCENARIOS[0].preset.params, CLINICAL_PRESETS[0].params);
  assert.deepEqual(LEARN_SCENARIOS[1].preset.params, CLINICAL_PRESETS[1].params);
  assert.deepEqual(LEARN_SCENARIOS[2].preset.params, CLINICAL_PRESETS[2].params);
});

test('maps technical hemodynamic metrics to friendly Indonesian labels', () => {
  assert.equal(getFriendlyStatusDisplay('optimal').badge, 'Aliran Lancar');
  assert.equal(getFriendlyStatusDisplay('impaired').badge, 'Aliran Melambat');
  assert.equal(getFriendlyStatusDisplay('occlusion').badge, 'Terjadi Sumbatan');

  assert.equal(getFriendlyViscosityLabel(4.1), 'Normal');
  assert.equal(getFriendlyViscosityLabel(7.5), 'Agak Kental');
  assert.equal(getFriendlyViscosityLabel(12.7), 'Sangat Kental');

  assert.equal(getFriendlyOxygenLabel(98), 'Cukup');
  assert.equal(getFriendlyOxygenLabel(86), 'Mulai Kurang');
  assert.equal(getFriendlyOxygenLabel(72), 'Kurang');

  assert.equal(getFriendlyMutationLabel(0), 'Sehat');
  assert.equal(getFriendlyMutationLabel(36), 'Sebagian');
  assert.equal(getFriendlyMutationLabel(86), 'Tinggi');
});

test('buildPlainLanguageNarration adapts headline, analogy, and tone to simulation state', () => {
  const healthy = buildPlainLanguageNarration(
    { deformationSeverity: 0, oxygenSaturation: 98 },
    { status: 'optimal', occlusionPercent: 0, effectiveViscosity: 4.0 },
  );
  assert.equal(healthy.tone, 'emerald');
  assert.match(healthy.body, /donat/i);

  const carrierSmooth = buildPlainLanguageNarration(
    { deformationSeverity: 36, oxygenSaturation: 90 },
    { status: 'optimal', occlusionPercent: 0, effectiveViscosity: 4.3 },
  );
  assert.equal(carrierSmooth.tone, 'emerald');
  assert.match(carrierSmooth.headline, /membawa sifat/i);

  const impaired = buildPlainLanguageNarration(
    { deformationSeverity: 45, oxygenSaturation: 84 },
    { status: 'impaired', occlusionPercent: 18, effectiveViscosity: 7.4 },
  );
  assert.equal(impaired.tone, 'amber');
  assert.match(impaired.headline, /melambat/i);

  const hypoxiaSickle = buildPlainLanguageNarration(
    { deformationSeverity: 86, oxygenSaturation: 72 },
    { status: 'impaired', occlusionPercent: 10, effectiveViscosity: 12.7 },
  );
  assert.equal(hypoxiaSickle.tone, 'rose');
  assert.match(hypoxiaSickle.body, /bulan sabit/i);

  const occluded = buildPlainLanguageNarration(
    { deformationSeverity: 86, oxygenSaturation: 72 },
    { status: 'occlusion', occlusionPercent: 60, effectiveViscosity: 12.7 },
  );
  assert.equal(occluded.tone, 'rose');
  assert.match(occluded.body, /kemacetan/i);
});
