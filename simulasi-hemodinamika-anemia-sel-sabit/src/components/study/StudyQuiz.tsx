import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  QuizQuestion,
  StudyProgress,
  buildQuizSession,
  getStudyPredicate,
} from '../../data/studyQuiz';
import {
  HemodynamicMetrics,
  SimulationParams,
} from '../../simulation/hemodynamics';
import { downloadStudyCertificatePng } from '../../utils/studyCertificate';

interface StudyQuizProps {
  progress: StudyProgress;
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  onRecordQuiz: (correctCount: number, totalCount: number) => void;
}

export const StudyQuiz: React.FC<StudyQuizProps> = ({
  progress,
  params,
  metrics,
  onRecordQuiz,
}) => {
  const [sessionSize, setSessionSize] = useState<5 | 10>(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [studentName, setStudentName] = useState<string>('');
  const [downloading, setDownloading] = useState<boolean>(false);

  const startSession = (size: 5 | 10) => {
    setSessionSize(size);
    setQuestions(buildQuizSession(size));
    setCurrentIdx(0);
    setSelectedOpt(null);
    setCorrectCount(0);
    setFinished(false);
  };

  const handleChoose = (optIdx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const q = questions[currentIdx];
    if (optIdx === q.correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOpt(null);
    } else {
      setFinished(true);
      onRecordQuiz(correctCount, questions.length);
    }
  };

  const handleDownloadCert = async () => {
    setDownloading(true);
    try {
      await downloadStudyCertificatePng({
        studentName,
        progress,
        params,
        metrics,
      });
    } finally {
      setDownloading(false);
    }
  };

  const predicate = getStudyPredicate(
    progress.bestScorePct,
    progress.completedMissions.length,
  );

  // Start / Overview Screen
  if (questions.length === 0) {
    return (
      <div
        data-testid="study-quiz"
        className="px-3.5 sm:px-5 py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch"
      >
        <div className="md:col-span-6 glass-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-sky-300">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kuis Dinamis &amp; Evaluasi</span>
            </div>
            <h3 className="text-sm font-display font-bold text-white">
              Uji Pemahaman Sel Sabit (18 Soal Acak)
            </h3>
            <p className="text-[11px] leading-relaxed text-slate-300">
              Mencakup mutasi gen HBB, transkripsi DNA→mRNA, persilangan Punnett, hukum Hagen-Poiseuille, dan interpretasi aliran darah.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="quiz-start-5"
              onClick={() => startSession(5)}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 shadow-sm hover:opacity-95"
            >
              Mulai 5 Soal
            </button>
            <button
              type="button"
              data-testid="quiz-start-10"
              onClick={() => startSession(10)}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 border border-white/15 text-slate-100 hover:bg-white/20"
            >
              Mulai 10 Soal
            </button>
          </div>
        </div>

        {/* Progress & PNG Certificate Card */}
        <div className="md:col-span-6 glass-well rounded-xl p-3 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-emerald-300">
              {predicate}
            </span>
            <span className="font-mono text-slate-300 whitespace-nowrap">
              Misi {progress.completedMissions.length}/6 · Terbaik{' '}
              {progress.bestScorePct === null ? '—' : `${progress.bestScorePct}%`}
            </span>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="cert-student-name"
              className="text-[10.5px] font-medium text-slate-300"
            >
              Nama pada Bukti Belajar (opsional)
            </label>
            <input
              id="cert-student-name"
              type="text"
              maxLength={48}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Contoh: Nadia Pratama — XI IPA 2"
              className="w-full min-h-[36px] px-2.5 py-1 rounded-lg text-xs bg-white/10 border border-white/20 text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
          </div>

          <button
            type="button"
            data-testid="download-cert-btn"
            disabled={downloading}
            onClick={() => void handleDownloadCert()}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/22 border border-emerald-400/50 text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {downloading ? 'Menyiapkan PNG...' : 'Unduh Bukti Belajar (PNG)'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // Final Result Screen
  if (finished) {
    const scorePct = Math.round((correctCount / questions.length) * 100);
    return (
      <div
        data-testid="study-quiz-result"
        className="px-3.5 sm:px-5 py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
      >
        <div className="md:col-span-6 glass-well rounded-xl p-3.5 text-center space-y-1.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-300">
            Sesi {sessionSize} Soal Selesai
          </div>
          <div className="text-3xl font-display font-bold text-white">
            {scorePct}%
          </div>
          <div className="text-xs text-slate-200">
            Benar <strong>{correctCount}</strong> dari <strong>{questions.length}</strong> soal · Predikat: <strong className="text-emerald-300">{predicate}</strong>
          </div>
        </div>

        <div className="md:col-span-6 glass-well rounded-xl p-3 space-y-2">
          <input
            type="text"
            aria-label="Nama siswa pada sertifikat"
            maxLength={48}
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Nama siswa (opsional)"
            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg text-xs bg-white/10 border border-white/20 text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startSession(sessionSize)}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 border border-white/15 text-slate-100 hover:bg-white/20"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ulangi</span>
            </button>
            <button
              type="button"
              data-testid="download-cert-btn"
              onClick={() => void handleDownloadCert()}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh PNG</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Question
  const q = questions[currentIdx];
  const answered = selectedOpt !== null;
  const isRight = selectedOpt === q.correctIndex;

  return (
    <div
      data-testid="study-quiz-active"
      className="px-3.5 sm:px-5 py-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 text-[10.5px]">
        <span className="px-2 py-0.5 rounded-full font-bold bg-sky-500/20 border border-sky-400/45 text-sky-200">
          Soal {currentIdx + 1}/{questions.length} · {q.category}
        </span>
        <button
          type="button"
          onClick={() => setQuestions([])}
          className="text-slate-300 hover:text-white underline text-[10.5px]"
        >
          Keluar Kuis
        </button>
      </div>

      <p className="text-xs sm:text-[13px] font-semibold leading-snug text-white">
        {q.prompt}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {q.options.map((opt, idx) => {
          const picked = selectedOpt === idx;
          const correct = idx === q.correctIndex;
          let tone = 'bg-white/10 border-white/15 text-slate-100 hover:bg-white/20';
          if (answered) {
            if (correct) {
              tone = 'bg-emerald-500/24 border-emerald-400/60 text-emerald-100';
            } else if (picked) {
              tone = 'bg-rose-500/24 border-rose-400/60 text-rose-100';
            } else {
              tone = 'bg-white/5 border-white/10 text-slate-300 opacity-65';
            }
          }
          return (
            <button
              key={idx}
              type="button"
              data-quiz-option={idx}
              disabled={answered}
              onClick={() => handleChoose(idx)}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left text-[11px] leading-snug font-medium flex items-center gap-1.5 transition-colors ${tone}`}
            >
              <span className="font-mono font-bold opacity-80 shrink-0">
                {String.fromCharCode(65 + idx)}.
              </span>
              <span className="flex-1">{opt}</span>
              {answered && correct && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              )}
              {answered && picked && !correct && (
                <XCircle className="w-3.5 h-3.5 text-rose-300 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="glass-well rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] leading-snug text-slate-100 flex-1 min-w-[180px]">
            <strong className={isRight ? 'text-emerald-300' : 'text-rose-300'}>
              {isRight ? 'Tepat! ' : 'Kurang tepat. '}
            </strong>
            {q.explanation}
          </p>
          <button
            type="button"
            data-testid="quiz-next-btn"
            onClick={handleNext}
            className="min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 shrink-0"
          >
            {currentIdx + 1 < questions.length ? 'Lanjut' : 'Lihat Skor'}
          </button>
        </div>
      )}
    </div>
  );
};
