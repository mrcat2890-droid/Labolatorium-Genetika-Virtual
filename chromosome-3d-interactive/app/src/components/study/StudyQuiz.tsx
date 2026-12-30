import React, { useState } from 'react';
import { Award, Download, RotateCcw } from 'lucide-react';
import { MORPHOLOGY_CONFIGS } from '../../data/chromosomeData';
import { generateQuizSession, type StudyQuizQuestion } from '../../data/studyQuiz';
import type { MorphologyId } from '../../types/chromosome';
import {
  collectCertificateSnapshot,
  downloadStudyCertificatePng,
  readQuizBestPct,
  saveQuizBestPct,
} from '../../utils/studyCertificate';

interface StudyQuizProps {
  activeMorphology: MorphologyId;
}

/**
 * Dynamic 18-question Cytogenetics Quiz Bank (12 conceptual + 6 dynamic generators)
 * with 5/10-question sessions, instant explanation, localStorage best score,
 * and 1200×675 PNG learning certificate (mirrors DNA 3D StudyQuiz.tsx).
 */
export const StudyQuiz: React.FC<StudyQuizProps> = ({ activeMorphology }) => {
  const [quizLen, setQuizLen] = useState<5 | 10>(5);
  const [questions, setQuestions] = useState<StudyQuizQuestion[]>(() => generateQuizSession(5));
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [bestPct, setBestPct] = useState(() => readQuizBestPct());
  const [studentName, setStudentName] = useState('');

  const q = questions[index];
  const total = questions.length;

  const startSession = (len: 5 | 10) => {
    setQuizLen(len);
    setQuestions(generateQuizSession(len));
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  const handleChoose = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === q.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 >= total) {
      const pct = Math.round((score / total) * 100);
      setBestPct(saveQuizBestPct(pct));
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
    }
  };

  const handleDownloadCert = () => {
    const morphLabel = MORPHOLOGY_CONFIGS[activeMorphology].shortName;
    downloadStudyCertificatePng(collectCertificateSnapshot(studentName, morphLabel));
  };

  if (finished) {
    const pct = Math.round((score / total) * 100);
    const feedbackMsg =
      pct === 100
        ? 'Luar biasa! Kamu menguasai anatomi kromosom & ISCN 2020 dengan sempurna.'
        : pct >= 70
          ? 'Bagus sekali! Sedikit latihan lagi pasti mencapai skor sempurna.'
          : 'Ayo coba lagi Misi 1–6 & tab Mutasi lalu ulangi kuisnya!';

    return (
      <div className="space-y-3 text-center py-1">
        <Award className="w-9 h-9 mx-auto text-indigo-600" />
        <div>
          <div className="text-3xl font-extrabold font-mono-num text-indigo-700">
            {score}/{total}
          </div>
          <p className="text-[11px] font-semibold hud-muted">
            Skor {pct}% · Rekor Terbaik {bestPct}%
          </p>
        </div>
        <p className="text-[11.5px] leading-relaxed">{feedbackMsg}</p>

        <div className="text-left space-y-1">
          <label htmlFor="study-cert-name" className="block text-[10px] font-bold hud-muted">
            Nama untuk Bukti Belajar PNG (opsional)
          </label>
          <input
            id="study-cert-name"
            name="studentName"
            type="text"
            autoComplete="name"
            maxLength={36}
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Contoh: Nadia Putri (XII IPA 2)"
            className="w-full rounded-xl px-3 py-2 text-xs hud-card focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => startSession(quizLen)}
            className="py-2 rounded-xl hud-card text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Ulangi
          </button>
          <button
            type="button"
            onClick={handleDownloadCert}
            className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Bukti PNG
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Jumlah Soal">
          {([5, 10] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => startSession(n)}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                quizLen === n ? 'bg-indigo-600 text-white' : 'hud-card'
              }`}
            >
              {n} Soal
            </button>
          ))}
        </div>
        <span className="text-[10.5px] font-bold font-mono-num hud-muted">Rekor {bestPct}%</span>
      </div>

      <div className="flex items-center justify-between text-[10px] font-bold">
        <span className="text-indigo-700">
          Soal {index + 1} dari {total}
        </span>
        <span className="px-2 py-0.5 rounded-full hud-card capitalize">{q.category}</span>
      </div>

      <div className="h-1.5 rounded-full bg-slate-400/30 overflow-hidden">
        <div
          className="h-full bg-indigo-600 transition-all duration-300"
          style={{ width: `${((index + (selected !== null ? 1 : 0)) / total) * 100}%` }}
        />
      </div>

      <p className="text-xs font-bold leading-snug">{q.prompt}</p>

      <div className="grid gap-1.5">
        {q.options.map((opt, idx) => {
          const isPicked = selected === idx;
          const isCorrect = idx === q.correctIndex;
          let tone = 'hud-card hover:ring-1 hover:ring-indigo-400';
          if (selected !== null) {
            if (isCorrect) tone = 'bg-emerald-600/20 border border-emerald-600 text-emerald-950 font-bold';
            else if (isPicked) tone = 'bg-rose-600/20 border border-rose-600 text-rose-950';
            else tone = 'hud-card opacity-55';
          }
          return (
            <button
              key={`${q.id}-${idx}`}
              type="button"
              disabled={selected !== null}
              onClick={() => handleChoose(idx)}
              className={`rounded-xl px-3 py-2 text-left text-[11px] leading-snug cursor-pointer transition-all disabled:cursor-default ${tone}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {selected !== null && (
        <div className="space-y-2 pt-0.5">
          <div
            className={`rounded-xl p-2.5 text-[10.5px] leading-relaxed border ${
              selected === q.correctIndex
                ? 'bg-emerald-500/15 border-emerald-600/30 text-emerald-950'
                : 'bg-rose-500/15 border-rose-600/30 text-rose-950'
            }`}
          >
            <strong>{selected === q.correctIndex ? 'Benar! ' : 'Kurang tepat. '}</strong>
            {q.explanation}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="w-full py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            {index + 1 >= total ? 'Lihat Skor & Bukti PNG' : 'Soal Berikutnya →'}
          </button>
        </div>
      )}
    </div>
  );
};
