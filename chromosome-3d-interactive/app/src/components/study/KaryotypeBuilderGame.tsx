import React, { useEffect, useState } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import {
  calculateArmRatio,
  calculateCentromereIndex,
} from '../../data/chromosomeData';
import { KARYOTYPE_CHALLENGES } from '../../science/iscnCytogenetics';
import type { MorphologyId, StructuralMutationId } from '../../types/chromosome';
import {
  readBuilderBestAccuracy,
  saveBuilderBestAccuracy,
} from '../../utils/studyProgress';

interface KaryotypeBuilderGameProps {
  onLoadSpecimen: (morph: MorphologyId, mut: StructuralMutationId) => void;
  onFeedback3D?: (ok: boolean) => void;
}

const CHOICES: Array<{ id: MorphologyId; label: string; range: string }> = [
  { id: 'metacentric', label: 'Metasentris', range: 'CI 36,8–50,0%' },
  { id: 'submetacentric', label: 'Submetasentris', range: 'CI 25,0–36,8%' },
  { id: 'acrocentric', label: 'Akrosentris + NOR', range: 'CI < 12,5%' },
];

/**
 * Interactive Morphology Classification Mini-Game inside Mode Belajar (mirrors BaseBuilderGame in DNA 3D).
 * Automatically displays each mystery specimen on the 3D canvas while students classify via p/(p+q).
 */
export const KaryotypeBuilderGame: React.FC<KaryotypeBuilderGameProps> = ({
  onLoadSpecimen,
  onFeedback3D,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestAccuracy, setBestAccuracy] = useState(() => readBuilderBestAccuracy());
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  const current = KARYOTYPE_CHALLENGES[stepIdx];
  const ci = calculateCentromereIndex(current.pLen, current.qLen);
  const ratio = calculateArmRatio(current.pLen, current.qLen);
  const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;

  // Sync live 3D chromosome to active mystery specimen
  useEffect(() => {
    if (!done) {
      onLoadSpecimen(current.expectedMorph, 'normal');
    }
    // Only sync when active challenge changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx, done]);

  const handleGuess = (choice: MorphologyId) => {
    if (done) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (choice === current.expectedMorph) {
      const nextCorrect = correct + 1;
      setCorrect(nextCorrect);
      setStreak((s) => s + 1);
      onFeedback3D?.(true);
      setFeedback({
        ok: true,
        text: `Benar! ${current.iscnGroupHint} memiliki CI ${ci.toFixed(1)}% (r = ${ratio.toFixed(2)}).`,
      });

      if (stepIdx + 1 >= KARYOTYPE_CHALLENGES.length) {
        const finalAcc = Math.round((nextCorrect / nextAttempts) * 100);
        setBestAccuracy(saveBuilderBestAccuracy(finalAcc));
        setDone(true);
      } else {
        setTimeout(() => {
          setStepIdx((i) => i + 1);
          setFeedback(null);
        }, 1400);
      }
    } else {
      setStreak(0);
      onFeedback3D?.(false);
      setFeedback({
        ok: false,
        text: `Belum tepat — perhatikan petunjuk: ${current.clue}`,
      });
    }
  };

  const handleRestart = () => {
    setStepIdx(0);
    setCorrect(0);
    setAttempts(0);
    setStreak(0);
    setFeedback(null);
    setDone(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            Tantangan Klasifikasi · {Math.min(stepIdx + 1, KARYOTYPE_CHALLENGES.length)}/
            {KARYOTYPE_CHALLENGES.length}
          </span>
          <h3 className="text-sm font-extrabold mt-0.5">Tebak Morfologi Kromosom 3D</h3>
        </div>
        <span className="hud-card rounded-lg px-2 py-1 text-[10px] font-bold font-mono-num shrink-0">
          Rekor {bestAccuracy}%
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="hud-card rounded-lg py-1.5">
          <span className="block text-[9.5px] hud-muted">Benar</span>
          <strong className="text-xs font-mono-num">
            {correct}/{KARYOTYPE_CHALLENGES.length}
          </strong>
        </div>
        <div className="hud-card rounded-lg py-1.5">
          <span className="block text-[9.5px] hud-muted">Streak</span>
          <strong className="text-xs font-mono-num">{streak}×</strong>
        </div>
        <div className="hud-card rounded-lg py-1.5">
          <span className="block text-[9.5px] hud-muted">Akurasi</span>
          <strong className="text-xs font-mono-num">
            {accuracy === null ? '—' : `${accuracy}%`}
          </strong>
        </div>
      </div>

      {done ? (
        <div className="rounded-xl p-4 bg-emerald-500/15 border border-emerald-600/30 text-center space-y-2">
          <Award className="w-8 h-8 mx-auto text-emerald-700" />
          <h4 className="text-sm font-extrabold">Seluruh Sampel Selesai!</h4>
          <p className="text-[11.5px] hud-muted">
            Akurasi akhir: <strong>{accuracy ?? 100}%</strong> (Rekor terbaik: {bestAccuracy}%).
          </p>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Main Lagi
          </button>
        </div>
      ) : (
        <>
          <div className="hud-card rounded-xl p-3 space-y-1.5 text-[11px]">
            <strong className="block text-xs">{current.label}</strong>
            <div className="flex items-center justify-between gap-2 font-mono-num text-[10px]">
              <span className="hud-muted whitespace-nowrap">
                p = {current.pLen.toFixed(1)} · q = {current.qLen.toFixed(1)}
              </span>
              <span className="font-bold text-indigo-700 whitespace-nowrap">CI = p/(p+q)</span>
            </div>
            <p className="text-[10.5px] hud-muted leading-snug">
              Satelit NOR: <strong>{current.hasSatellite ? 'Ada' : 'Tidak ada'}</strong> ·{' '}
              {current.clue}
            </p>
          </div>

          <div className="grid gap-1.5">
            {CHOICES.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleGuess(ch.id)}
                className="hud-card rounded-xl px-3 py-2 text-left hover:ring-1 hover:ring-indigo-500 cursor-pointer flex items-center justify-between"
              >
                <strong className="text-xs">{ch.label}</strong>
                <span className="font-mono-num text-[10px] hud-muted">{ch.range}</span>
              </button>
            ))}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3 py-2 text-[11px] font-semibold border ${
                feedback.ok
                  ? 'bg-emerald-500/15 border-emerald-600/35 text-emerald-900'
                  : 'bg-rose-500/15 border-rose-600/35 text-rose-900'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </>
      )}
    </div>
  );
};
