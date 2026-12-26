import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Download,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { BloodType } from '../../data/bloodSystem';
import {
  QuizQuestion,
  StudyProgress,
  TOTAL_QUIZ_POOL_SIZE,
  buildQuizSession,
  getStudyPredicate,
} from '../../data/studyQuiz';
import { downloadStudyCertificate } from '../../utils/studyCertificate';

interface StudyQuizProps {
  activeBloodType: BloodType;
  progress: StudyProgress;
  totalMissions: number;
  onRecordQuiz: (correctCount: number, totalCount: number) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export const StudyQuiz: React.FC<StudyQuizProps> = ({
  activeBloodType,
  progress,
  totalMissions,
  onRecordQuiz,
}) => {
  const [session, setSession] = useState<QuizQuestion[] | null>(null);
  const [qIdx, setQIdx] = useState<number>(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [studentName, setStudentName] = useState<string>('');
  const [certDownloaded, setCertDownloaded] = useState<boolean>(false);

  const startSession = (count: 5 | 10) => {
    setSession(buildQuizSession(count));
    setQIdx(0);
    setSelectedOpt(null);
    setCorrectCount(0);
    setFinished(false);
    setCertDownloaded(false);
  };

  const handleSelectOption = (idx: number) => {
    if (!session || selectedOpt !== null) return;
    setSelectedOpt(idx);
    if (idx === session[qIdx].correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (!session) return;
    if (qIdx + 1 >= session.length) {
      setFinished(true);
      onRecordQuiz(correctCount, session.length);
    } else {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const handleDownloadCert = () => {
    downloadStudyCertificate({
      studentName,
      completedMissionCount: progress.completedMissions.length,
      totalMissions,
      bestScorePct: progress.bestScorePct,
      activeBloodType,
    });
    setCertDownloaded(true);
    setTimeout(() => setCertDownloaded(false), 2500);
  };

  const predicate = getStudyPredicate(progress.bestScorePct);

  // 1. Active question view
  if (session && !finished) {
    const q = session[qIdx];
    const isAnswered = selectedOpt !== null;
    const isCorrect = selectedOpt === q.correctIndex;

    return (
      <div
        data-testid="study-quiz-active"
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start"
      >
        <div className="md:col-span-7 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-600 text-white">
                Soal {qIdx + 1}/{session.length}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-slate-900/70 border border-slate-700/70 text-slate-300">
                {q.category}
              </span>
              {q.isDynamic && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/20 border border-amber-400/35 text-amber-300">
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  Acak
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10.5px] font-mono">
              <span className="text-emerald-400 font-bold">Benar: {correctCount}</span>
              <button
                type="button"
                onClick={() => {
                  setSession(null);
                  setFinished(false);
                }}
                className="text-slate-400 hover:text-white underline cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>

          <p className="text-xs font-semibold text-white leading-snug">{q.question}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {q.options.map((opt, idx) => {
              const isChosen = selectedOpt === idx;
              const isRight = idx === q.correctIndex;
              let btnStyle =
                'bg-slate-900/70 border-slate-700/70 text-slate-200 hover:border-sky-400/70';
              if (isAnswered) {
                if (isRight) {
                  btnStyle = 'bg-emerald-700 text-white border-emerald-500';
                } else if (isChosen) {
                  btnStyle = 'bg-red-600 text-white border-red-400';
                } else {
                  btnStyle = 'bg-slate-900/70 border-slate-700/70 text-slate-400 opacity-70';
                }
              }

              return (
                <button
                  key={`${q.id}-${idx}`}
                  type="button"
                  data-quiz-option={idx}
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(idx)}
                  className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug flex items-start gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                >
                  <span className="font-mono font-bold shrink-0">{OPTION_LABELS[idx]}.</span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-5 hud-card rounded-xl px-3 py-2.5 space-y-2">
          {!isAnswered ? (
            <p className="text-[11px] text-slate-300 leading-snug">
              Pilih salah satu jawaban di samping untuk melihat penjelasan ilmiah terverifikasi
              mengenai sistem <strong className="text-sky-400">ABO &amp; Rhesus</strong>.
            </p>
          ) : (
            <>
              <div
                role="status"
                aria-live="polite"
                data-testid="study-quiz-feedback"
                className={`flex items-center gap-1.5 text-xs font-bold ${
                  isCorrect ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Jawaban Tepat!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Kurang Tepat</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{q.explanation}</p>
              <button
                type="button"
                data-testid="study-quiz-next-btn"
                onClick={handleNext}
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
              >
                <span>{qIdx + 1 >= session.length ? 'Lihat Hasil & Bukti Belajar' : 'Soal Berikutnya'}</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // 2. Result summary view
  if (session && finished) {
    const pct = Math.round((correctCount / session.length) * 100);
    const sessionPredicate = getStudyPredicate(pct);

    return (
      <div
        data-testid="study-quiz-result"
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
      >
        <div className="md:col-span-6 space-y-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-white">
                Sesi Selesai · Skor {correctCount}/{session.length} ({pct}%)
              </div>
              <div className="text-[10.5px] font-mono text-emerald-400">
                Predikat: {sessionPredicate} · Skor Terbaik: {progress.bestScorePct}%
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => startSession(5)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ulangi 5 Soal</span>
            </button>
            <button
              type="button"
              onClick={() => startSession(10)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sesi 10 Soal</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-6 hud-card rounded-xl px-3 py-2 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              id="certificate-name-input"
              name="studentName"
              type="text"
              autoComplete="name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Nama siswa (opsional)"
              aria-label="Nama siswa untuk bukti belajar PNG"
              data-testid="certificate-name-input"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/15 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
            />
            <button
              type="button"
              data-testid="download-certificate-btn"
              onClick={handleDownloadCert}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{certDownloaded ? 'Terunduh!' : 'Unduh PNG'}</span>
            </button>
          </div>
          <p className="text-[10px] font-mono text-slate-400">
            Kartu bukti belajar 1200×675 mencakup misi ({progress.completedMissions.length}/{totalMissions}) &amp; skor terbaik ({progress.bestScorePct}%).
          </p>
        </div>
      </div>
    );
  }

  // 3. Landing starter & certificate panel
  return (
    <div
      data-testid="study-quiz-panel"
      className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
    >
      <div className="md:col-span-7 space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-white">
            Kuis Pemahaman ABO &amp; Rhesus
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/20 border border-amber-400/35 text-amber-300">
            {TOTAL_QUIZ_POOL_SIZE} Soal (12 Teori + 6 Acak)
          </span>
        </div>
        <p className="text-[11px] text-slate-300 leading-snug">
          Uji konsep antigen, antibodi IgM/IgG, komplemen C5b-9, genotipe mutasi, pembacaan 3-sumur, hingga kompatibilitas transfusi secara acak.
        </p>
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            data-testid="start-quiz-5-btn"
            onClick={() => startSession(5)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mulai 5 Soal</span>
          </button>
          <button
            type="button"
            data-testid="start-quiz-10-btn"
            onClick={() => startSession(10)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mulai 10 Soal</span>
          </button>
        </div>
      </div>

      <div className="md:col-span-5 hud-card rounded-xl px-3 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
          <span className="text-slate-300">
            Misi: <strong className="text-emerald-400">{progress.completedMissions.length}/{totalMissions}</strong>
          </span>
          <span className="text-slate-300">
            Terbaik: <strong className="text-sky-400">{progress.bestScorePct}%</strong>
          </span>
          <span className="text-slate-400">{predicate}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            id="certificate-name-input"
            name="studentName"
            type="text"
            autoComplete="name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Nama siswa (opsional)"
            aria-label="Nama siswa untuk bukti belajar PNG"
            data-testid="certificate-name-input"
            className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
          />
          <button
            type="button"
            data-testid="download-certificate-btn"
            onClick={handleDownloadCert}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10.5px] font-bold whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{certDownloaded ? 'Terunduh!' : 'Bukti Belajar (PNG)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};