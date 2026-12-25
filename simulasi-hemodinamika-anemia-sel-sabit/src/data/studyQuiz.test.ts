import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATIC_QUIZ_BANK,
  buildDynamicQuizQuestions,
  buildQuizSession,
  createEmptyProgress,
  getStudyPredicate,
} from './studyQuiz';
import { formatCertificateSummary } from '../utils/studyCertificate';
import {
  buildStudentShareUrl,
  isTeacherUrlEnabled,
  parseSharedClassParams,
} from '../utils/teacherMode';
import { CLINICAL_PRESETS, computeHemodynamicMetrics } from '../simulation/hemodynamics';

test('Quiz bank holds 12 verified conceptual + 6 dynamic questions (18 total pool)', () => {
  assert.equal(STATIC_QUIZ_BANK.length, 12);
  const dynamic = buildDynamicQuizQuestions(42);
  assert.equal(dynamic.length, 6);

  for (const q of [...STATIC_QUIZ_BANK, ...dynamic]) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
    assert.ok(q.explanation.length > 15);
    assert.equal(new Set(q.options).size, 4, `Duplicate option in ${q.id}`);
  }
});

test('buildQuizSession generates balanced 5- and 10-question sessions deterministically with Punnett & HBB transcription', () => {
  const s5 = buildQuizSession(5, 1337);
  assert.equal(s5.length, 5);
  assert.ok(s5.some((q) => q.category === 'Punnett'));
  assert.ok(s5.some((q) => q.category === 'Transkripsi'));
  assert.deepEqual(s5, buildQuizSession(5, 1337));

  const s10 = buildQuizSession(10, 99);
  assert.equal(s10.length, 10);
  assert.equal(new Set(s10.map((q) => q.id)).size, 10);
  assert.ok(s10.filter((q) => q.isDynamic).length >= 3);
});

test('getStudyPredicate and formatCertificateSummary format clean Indonesian outputs', () => {
  assert.equal(getStudyPredicate(null, 0), 'Pembelajar Awal Genetika');
  assert.equal(getStudyPredicate(65, 2), 'Penjelajah Sains Aktif');
  assert.equal(getStudyPredicate(90, 6), 'Peneliti Muda Hematologi');

  const p = CLINICAL_PRESETS[2].params;
  const m = computeHemodynamicMetrics(p, 0, 0, 104, 0.3);
  const progress = {
    ...createEmptyProgress(),
    completedMissions: [1, 2, 3, 4, 5],
    bestScorePct: 85,
  };
  const cert = formatCertificateSummary({
    studentName: '  ',
    progress,
    params: p,
    metrics: m,
    issuedAt: new Date('2026-12-24T10:00:00Z'),
  });
  assert.equal(cert.cleanName, 'Siswa Pembelajar SMA');
  assert.equal(cert.missionsLabel, '5 / 6');
  assert.equal(cert.scoreLabel, '85%');
  assert.equal(cert.predicate, 'Peneliti Muda Hematologi');
  assert.match(cert.scenarioLine, /HbS 86%/);
  assert.match(cert.scenarioLine, /SpO₂ 72%/);
});

test('teacherMode helpers strip guru=1 from student class links and clamp shared params safely', () => {
  assert.equal(isTeacherUrlEnabled('?guru=1'), true);
  assert.equal(isTeacherUrlEnabled('?mode=learn'), false);

  const shareUrl = buildStudentShareUrl(
    'https://contoh.id',
    '/sickle/',
    {
      mode: 'learn',
      params: {
        bloodPressure: 112,
        deformationSeverity: 86,
        oxygenSaturation: 72,
        hematocrit: 34,
        timeScale: 1,
      },
      missionNumber: 4,
    },
  );
  assert.ok(!shareUrl.includes('guru=1'), 'Student URL must never include guru=1');
  assert.match(shareUrl, /mode=learn/);
  assert.match(shareUrl, /bp=112/);
  assert.match(shareUrl, /hbs=86/);
  assert.match(shareUrl, /spo2=72/);
  assert.match(shareUrl, /hct=34/);
  assert.match(shareUrl, /misi=4/);

  const parsed = parseSharedClassParams('?mode=lab&bp=999&hbs=-5&spo2=40&hct=90&misi=9');
  assert.equal(parsed.hasShareParams, true);
  assert.equal(parsed.mode, 'lab');
  assert.equal(parsed.params?.bloodPressure, 180);
  assert.equal(parsed.params?.deformationSeverity, 0);
  assert.equal(parsed.params?.oxygenSaturation, 55);
  assert.equal(parsed.params?.hematocrit, 60);
  assert.equal(parsed.mission, 6);
});
