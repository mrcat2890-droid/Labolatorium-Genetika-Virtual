import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACROCENTRIC_AUTOSOMES,
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  TUTORIAL_SLIDES,
  VISUAL_MODES,
  calculateArmRatio,
  calculateCentromereIndex,
  classifyLevanMorphology,
} from './chromosomeData.ts';
import { parseModeParam, resolveInitialExperienceMode } from '../utils/learningMode.ts';

test('Levan (1964) centromere index and morphology classification', () => {
  assert.equal(classifyLevanMorphology(12.2, 13.0), 'metacentric');
  assert.equal(classifyLevanMorphology(6.8, 18.2), 'submetacentric');
  assert.equal(classifyLevanMorphology(4.0, 18.0), 'subtelocentric');
  assert.equal(classifyLevanMorphology(2.6, 20.4), 'acrocentric');
  assert.equal(classifyLevanMorphology(0, 10), 'telocentric');

  const metaCi = calculateCentromereIndex(12.2, 13.0);
  assert.ok(metaCi > 46 && metaCi <= 50, `Expected metacentric CI near 48%, got ${metaCi}`);
  assert.ok(calculateArmRatio(12.2, 13.0) < 1.7);

  const subCi = calculateCentromereIndex(6.8, 18.2);
  assert.ok(subCi >= 25.0 && subCi < 36.8, `Expected submetacentric CI in [25, 36.8), got ${subCi}`);

  const acroCi = calculateCentromereIndex(2.6, 20.4);
  assert.ok(acroCi < 12.5, `Expected acrocentric CI < 12.5%, got ${acroCi}`);
  assert.ok(calculateArmRatio(2.6, 20.4) > 7.0);
});

test('Morphology presets strictly match their Levan classification', () => {
  assert.equal(
    classifyLevanMorphology(
      MORPHOLOGY_CONFIGS.metacentric.pLength,
      MORPHOLOGY_CONFIGS.metacentric.qLength,
    ),
    'metacentric',
  );
  assert.equal(
    classifyLevanMorphology(
      MORPHOLOGY_CONFIGS.submetacentric.pLength,
      MORPHOLOGY_CONFIGS.submetacentric.qLength,
    ),
    'submetacentric',
  );
  assert.equal(
    classifyLevanMorphology(
      MORPHOLOGY_CONFIGS.acrocentric.pLength,
      MORPHOLOGY_CONFIGS.acrocentric.qLength,
    ),
    'acrocentric',
  );
  assert.equal(MORPHOLOGY_CONFIGS.acrocentric.hasSatellite, true);
  assert.deepEqual([...ACROCENTRIC_AUTOSOMES], [13, 14, 15, 21, 22]);
});

test('Scientific text hygiene: no raw LaTeX, literal markdown asterisks, or 30-nm myth claim', () => {
  const allStrings: string[] = [];
  for (const part of Object.values(CHROMOSOME_PARTS)) {
    allStrings.push(
      part.name,
      part.classification,
      part.composition,
      part.location,
      part.role,
      part.clinical,
      part.description,
      part.functionText,
      part.studySummary,
    );
  }
  for (const m of VISUAL_MODES) {
    allStrings.push(m.name, m.subtitle);
  }
  for (const s of TUTORIAL_SLIDES) {
    allStrings.push(s.title, s.lead, ...s.cards.flatMap((c) => [c.title, c.body]));
  }
  const combined = allStrings.join('\n');
  assert.ok(!combined.includes('\\rightarrow'), 'Found raw LaTeX \\rightarrow');
  assert.ok(!combined.includes('\\approx'), 'Found raw LaTeX \\approx');
  assert.ok(!/\*[A-Za-z].*\*/.test(combined), 'Found literal markdown *italic*');
  assert.ok(
    combined.includes('10–11 nm') && combined.includes('kondensin II'),
    'Expected modern nucleosome/condensin II description',
  );
  assert.ok(
    CHROMOSOME_PARTS.satellite.location.includes('13, 14, 15, 21, 22') &&
      CHROMOSOME_PARTS.satellite.location.includes('Y'),
    'Expected full acrocentric list with Y note',
  );
});

test('learningMode URL parsing and defaults', () => {
  assert.equal(parseModeParam('learn'), 'learn');
  assert.equal(parseModeParam('belajar'), 'learn');
  assert.equal(parseModeParam('lab'), 'lab');
  assert.equal(parseModeParam('invalid'), null);
  assert.deepEqual(resolveInitialExperienceMode('?mode=lab'), {
    mode: 'lab',
    skipGate: true,
  });
  assert.deepEqual(resolveInitialExperienceMode('?mode=belajar'), {
    mode: 'learn',
    skipGate: true,
  });
});
