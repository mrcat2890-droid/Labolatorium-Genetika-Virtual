import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateDynamicQuestions,
  generateQuizSession,
  getFullQuizBank,
} from './studyQuiz.ts';

function makeSeededRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Quiz bank holds 18 total questions (12 conceptual + 6 dynamic) with valid answers', () => {
  const bank = getFullQuizBank(makeSeededRng(1));
  assert.equal(bank.length, 18);
  assert.equal(bank.filter((q) => q.category === 'konsep').length, 12);
  assert.equal(bank.filter((q) => q.category === 'dinamis').length, 6);

  for (const q of bank) {
    assert.ok(q.options.length === 4, `Expected 4 options on ${q.id}`);
    assert.equal(new Set(q.options).size, 4, `Duplicate option text found on ${q.id}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid correctIndex on ${q.id}`);
    assert.ok(q.explanation.length > 10, `Missing explanation on ${q.id}`);
  }

  // Stress-test uniqueness across 20 seeds
  for (let seed = 1; seed <= 20; seed++) {
    for (const q of getFullQuizBank(makeSeededRng(seed * 13))) {
      assert.equal(new Set(q.options).size, 4, `Duplicate options on ${q.id} seed ${seed}`);
    }
  }
});

test('Quiz sessions return exact count (5 or 10) with both conceptual and dynamic questions', () => {
  const s5 = generateQuizSession(5, makeSeededRng(7));
  assert.equal(s5.length, 5);
  assert.equal(s5.filter((q) => q.category === 'dinamis').length, 2);

  const s10 = generateQuizSession(10, makeSeededRng(9));
  assert.equal(s10.length, 10);
  assert.equal(s10.filter((q) => q.category === 'dinamis').length, 4);

  const dyn = generateDynamicQuestions(makeSeededRng(12));
  assert.equal(dyn.length, 6);
});
