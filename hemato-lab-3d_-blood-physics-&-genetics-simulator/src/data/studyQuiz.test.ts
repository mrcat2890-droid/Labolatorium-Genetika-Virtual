import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  STATIC_QUIZ_BANK,
  TOTAL_QUIZ_POOL_SIZE,
  buildDynamicQuestions,
  buildQuizSession,
  createEmptyProgress,
  getStudyPredicate,
} from './studyQuiz';
import {
  buildStudentShareUrl,
  isTeacherUrlEnabled,
  parseSharedClassParams,
} from '../utils/teacherMode';
import { StudyQuiz } from '../components/study/StudyQuiz';
import { TeacherBar } from '../components/teacher/TeacherBar';
import { PresentationOverlay } from '../components/teacher/PresentationOverlay';

test('Bank kuis berisi 12 soal statis + 6 generator dinamis = 18 soal valid', () => {
  assert.equal(STATIC_QUIZ_BANK.length, 12);
  assert.equal(TOTAL_QUIZ_POOL_SIZE, 18);

  const dyn = buildDynamicQuestions(202612);
  assert.equal(dyn.length, 6);
  for (const q of [...STATIC_QUIZ_BANK, ...dyn]) {
    assert.equal(q.options.length, 4, `Soal ${q.id} harus punya 4 opsi`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4, `correctIndex tidak valid pada ${q.id}`);
    assert.ok(q.explanation.length > 10, `penjelasan kosong pada ${q.id}`);
  }
});

test('buildQuizSession mendukung sesi 5 dan 10 soal unik', () => {
  const s5 = buildQuizSession(5, 42);
  assert.equal(s5.length, 5);
  assert.equal(new Set(s5.map((q) => q.id)).size, 5);

  const s10 = buildQuizSession(10, 99);
  assert.equal(s10.length, 10);
  assert.equal(new Set(s10.map((q) => q.id)).size, 10);
});

test('getStudyPredicate memetakan rentang skor ke predikat yang sesuai', () => {
  assert.equal(getStudyPredicate(95), 'Istimewa');
  assert.equal(getStudyPredicate(80), 'Sangat Baik');
  assert.equal(getStudyPredicate(60), 'Baik');
  assert.equal(getStudyPredicate(40), 'Terus Berlatih');
});

test('teacherMode strips guru=1 from share links and round-trips class params', () => {
  assert.equal(isTeacherUrlEnabled('?guru=1&mode=learn'), true);
  assert.equal(isTeacherUrlEnabled('?mode=learn'), false);

  const shareUrl = buildStudentShareUrl('https://example.edu', '/hemato/', {
    mode: 'learn',
    bloodType: 'AB+',
    donorBloodType: 'O-',
    viewMode: 'wells',
    missionNumber: 3,
  });

  assert.equal(shareUrl.includes('guru='), false, 'Link kelas tidak boleh membocorkan guru=1');
  const qs = shareUrl.slice(shareUrl.indexOf('?'));
  const parsed = parseSharedClassParams(qs);
  assert.equal(parsed.hasShareParams, true);
  assert.equal(parsed.mode, 'learn');
  assert.equal(parsed.bloodType, 'AB+');
  assert.equal(parsed.donorBloodType, 'O-');
  assert.equal(parsed.viewMode, 'wells');
  assert.equal(parsed.missionNumber, 3);
});

test('Komponen SSR StudyQuiz, TeacherBar, dan PresentationOverlay merender bersih', () => {
  const quizHtml = renderToStaticMarkup(
    React.createElement(StudyQuiz, {
      activeBloodType: 'A+',
      progress: createEmptyProgress(),
      totalMissions: 6,
      onRecordQuiz: () => {},
    }),
  );
  assert.ok(quizHtml.includes('Mulai 5 Soal'));
  assert.ok(quizHtml.includes('Bukti Belajar (PNG)'));

  const teacherHtml = renderToStaticMarkup(
    React.createElement(TeacherBar, {
      onCopyClassLink: () => true,
      onStartPresentation: () => {},
      onClose: () => {},
    }),
  );
  assert.ok(teacherHtml.includes('Salin Link Kelas'));
  assert.ok(teacherHtml.includes('Mode Presentasi'));

  const presHtml = renderToStaticMarkup(
    React.createElement(PresentationOverlay, {
      slideIdx: 1,
      onChangeSlide: () => {},
      onExit: () => {},
    }),
  );
  assert.ok(presHtml.includes('Slide 2 / 6'));
});