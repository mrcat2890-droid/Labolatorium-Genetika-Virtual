import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KARYOTYPE_CHALLENGES,
  STRUCTURAL_MUTATIONS,
  STRUCTURAL_MUTATION_ORDER,
} from './iscnCytogenetics.ts';
import { STUDY_COMPONENT_CARDS, STUDY_MISSIONS } from '../data/studyContent.ts';
import { PART_ORDER, classifyLevanMorphology } from '../data/chromosomeData.ts';

test('Canonical ISCN structural mutations carry verified breakpoints and zero raw markup', () => {
  assert.equal(STRUCTURAL_MUTATION_ORDER.length, 5);
  assert.ok(STRUCTURAL_MUTATIONS.del_5p.iscnNotation.includes('del(5)(p15.2)'));
  assert.ok(STRUCTURAL_MUTATIONS.inv_9.iscnNotation.includes('inv(9)(p11q13)'));
  assert.ok(STRUCTURAL_MUTATIONS.rob_14_21.iscnNotation.includes('rob(14;21)(q10;q10)'));
  assert.ok(STRUCTURAL_MUTATIONS.t_9_22.iscnNotation.includes('t(9;22)(q34.1;q11.2)'));
  assert.ok(STRUCTURAL_MUTATIONS.t_9_22.molecularNote.includes('BCR'));
  assert.ok(STRUCTURAL_MUTATIONS.t_9_22.molecularNote.includes('ABL1'));

  for (const spec of Object.values(STRUCTURAL_MUTATIONS)) {
    const joined = `${spec.title} ${spec.studyExplanation} ${spec.molecularNote} ${spec.clinicalImpact}`;
    assert.ok(!joined.includes('\\rightarrow'), `Raw LaTeX in ${spec.id}`);
    assert.ok(!/\*[A-Za-z].*\*/.test(joined), `Raw markdown in ${spec.id}`);
  }
});

test('KaryotypeBuilder challenges agree mathematically with Levan (1964)', () => {
  assert.ok(KARYOTYPE_CHALLENGES.length >= 6);
  for (const c of KARYOTYPE_CHALLENGES) {
    assert.equal(
      classifyLevanMorphology(c.pLen, c.qLen),
      c.expectedMorph,
      `Mismatch for challenge ${c.id}`,
    );
  }
});

test('Study missions (6) and quick analogy cards cover all chromosome parts', () => {
  assert.equal(STUDY_MISSIONS.length, 6);
  for (const part of PART_ORDER) {
    const card = STUDY_COMPONENT_CARDS[part];
    assert.ok(card && card.title && card.analogy && card.whyItMatters, `Missing card for ${part}`);
  }
});
