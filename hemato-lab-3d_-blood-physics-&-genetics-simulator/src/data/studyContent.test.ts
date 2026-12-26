import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AboGenotype, RhGenotype } from './bloodSystem';
import {
  BLOOD_STUDY_MISSIONS,
  evaluateAboRhdGenotype,
  getBloodCellAnalogyCard,
} from './studyContent';
import { AboMutationLab } from '../components/study/AboMutationLab';
import { StudyCellAnalogyToast } from '../components/study/StudyCellAnalogyToast';

test('BLOOD_STUDY_MISSIONS defines 6 balanced guided SMA missions', () => {
  assert.equal(BLOOD_STUDY_MISSIONS.length, 6);
  assert.equal(BLOOD_STUDY_MISSIONS[0].viewMode, 'inspector');
  assert.equal(BLOOD_STUDY_MISSIONS[1].viewMode, 'wells');
  assert.equal(BLOOD_STUDY_MISSIONS[2].donorBloodType, 'O-');
  assert.equal(BLOOD_STUDY_MISSIONS[3].triggerHemolysis, true);
  assert.equal(BLOOD_STUDY_MISSIONS[4].bloodType, 'AB-');
  assert.equal(BLOOD_STUDY_MISSIONS[5].activeReagents.antiD, true);
});

test('evaluateAboRhdGenotype covers all 18 ABO x RHD genotypes with verified HGVS tags', () => {
  const abos: AboGenotype[] = ['IAIA', 'IAi', 'IBIB', 'IBi', 'IAIB', 'ii'];
  const rhs: RhGenotype[] = ['DD', 'Dd', 'dd'];
  for (const a of abos) {
    for (const r of rhs) {
      const res = evaluateAboRhdGenotype(a, r);
      assert.ok(res.bloodType.length >= 2);
      assert.ok(res.hgvsTags.length >= 2);
    }
  }

  const ab = evaluateAboRhdGenotype('IAIB', 'Dd');
  assert.equal(ab.bloodType, 'AB+');
  assert.equal(ab.isCodominant, true);
  assert.ok(ab.hgvsTags.some((t) => t.includes('c.796C>A')));

  const oNeg = evaluateAboRhdGenotype('ii', 'dd');
  assert.equal(oNeg.bloodType, 'O-');
  assert.equal(oNeg.hasAntiDRisk, true);
  assert.ok(oNeg.hgvsTags.some((t) => t.includes('c.261delG')));
  assert.ok(oNeg.hgvsTags.some((t) => t.includes('delesi homozigot')));
});

test('getBloodCellAnalogyCard maps all 4 cell states cleanly', () => {
  const base = {
    id: 5,
    bloodType: 'A+' as const,
    antigens: ['A' as const, 'D' as const],
    isDonorCell: false,
    isAgglutinated: false,
    isHemolyzed: false,
    velocityUmSec: 340,
    boundAntibodies: [],
  };

  assert.equal(getBloodCellAnalogyCard(base).key, 'normal');
  assert.equal(getBloodCellAnalogyCard({ ...base, isDonorCell: true }).key, 'donor');
  assert.equal(
    getBloodCellAnalogyCard({ ...base, isAgglutinated: true, boundAntibodies: ['Anti-A'] }).key,
    'agglutinated',
  );
  assert.equal(
    getBloodCellAnalogyCard({ ...base, isHemolyzed: true }).key,
    'hemolyzed',
  );
});

test('AboMutationLab and StudyCellAnalogyToast render cleanly via SSR', () => {
  const labHtml = renderToStaticMarkup(
    React.createElement(AboMutationLab, {
      aboGeno: 'IAIB',
      rhGeno: 'Dd',
      onChangeGenotype: () => {},
      onFocusEpitopes: () => {},
    }),
  );
  assert.match(labHtml, /data-testid="abo-mutation-lab"/);
  assert.match(labHtml, /data-abo-geno="IAIB"/);
  assert.match(labHtml, /data-rh-geno="Dd"/);
  assert.match(labHtml, /Fenotipe: AB\+/);

  const toastHtml = renderToStaticMarkup(
    React.createElement(StudyCellAnalogyToast, {
      cell: {
        id: 2,
        bloodType: 'O-',
        antigens: [],
        isDonorCell: true,
        isAgglutinated: false,
        isHemolyzed: false,
        velocityUmSec: 300,
        boundAntibodies: [],
      },
      onClose: () => {},
      onInspectInLab: () => {},
    }),
  );
  assert.match(toastHtml, /data-testid="study-cell-analogy"/);
  assert.match(toastHtml, /H-Antigen dasar/);
});
