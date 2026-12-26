import React from 'react';
import { BT_ORDER, BloodType } from '../../data/bloodSystem';

interface LabTriageTabProps {
  quizRound: number;
  quizScore: number;
  quizStreak: number;
  quizFeedback: {
    correct: boolean;
    guessed: BloodType;
    actual: BloodType;
  } | null;
  onSubmitAnswer: (bt: BloodType) => void;
  onNextPatient: () => void;
}

export const LabTriageTab: React.FC<LabTriageTabProps> = ({
  quizRound,
  quizScore,
  quizStreak,
  quizFeedback,
  onSubmitAnswer,
  onNextPatient,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-4 text-xs font-mono">
        <span>
          Pasien: <strong className="text-white">{quizRound}/5</strong>
        </span>
        <span>
          Skor: <strong className="text-amber-400">{quizScore}</strong>
        </span>
        <span>
          Streak: <strong className="text-emerald-400">{quizStreak}x</strong>
        </span>
      </div>

      {!quizFeedback ? (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-mono text-amber-300 mr-1">
            Identifikasi Golongan Darah:
          </span>
          {BT_ORDER.map((bt) => (
            <button
              key={bt}
              type="button"
              onClick={() => onSubmitAnswer(bt)}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white border border-slate-700 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              {bt}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`text-xs font-mono font-bold ${
              quizFeedback.correct ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {quizFeedback.correct
              ? `✓ TEPAT! Sampel adalah ${quizFeedback.actual}`
              : `✗ SALAH (Tebakan: ${quizFeedback.guessed}). Sampel sebenarnya: ${quizFeedback.actual}`}
          </span>
          <button
            type="button"
            onClick={onNextPatient}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-display font-bold cursor-pointer"
          >
            {quizRound >= 5 ? 'Lihat Hasil Akhir' : 'Pasien Berikutnya →'}
          </button>
        </div>
      )}
    </div>
  );
};
