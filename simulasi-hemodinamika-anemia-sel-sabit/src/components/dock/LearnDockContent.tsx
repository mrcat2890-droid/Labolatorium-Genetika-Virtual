import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  HbbMutationResult,
  STUDY_MISSIONS,
  StudyMission,
} from '../../data/studyContent';
import { StudyProgress, createEmptyProgress } from '../../data/studyQuiz';
import {
  HemodynamicMetrics,
  SimulationParams,
} from '../../simulation/hemodynamics';
import {
  PlainLanguageNarration,
  getFriendlyMutationLabel,
  getFriendlyOxygenLabel,
} from '../../utils/learningMode';
import { HbbMutationLab } from '../study/HbbMutationLab';
import { StudyQuiz } from '../study/StudyQuiz';
import { LearnDockTab, sliderStyle } from './dockTypes';

interface LearnDockContentProps {
  learnTab: LearnDockTab;
  onLearnTabChange: (tab: LearnDockTab) => void;
  missionIdx: number;
  onMissionIdxChange: (idx: number) => void;
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  narration: PlainLanguageNarration;
  studyProgress?: StudyProgress;
  onRecordQuiz?: (correctCount: number, totalCount: number) => void;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onApplyMission?: (mission: StudyMission) => void;
  onApplyHbbMutation?: (result: HbbMutationResult) => void;
  onOpenGenetics?: () => void;
}

export const LearnDockContent: React.FC<LearnDockContentProps> = ({
  learnTab,
  onLearnTabChange,
  missionIdx,
  onMissionIdxChange,
  params,
  metrics,
  narration,
  studyProgress,
  onRecordQuiz,
  onParamChange,
  onApplyMission,
  onApplyHbbMutation,
  onOpenGenetics,
}) => {
  const safeProgress = studyProgress ?? createEmptyProgress();
  const narrationDotClass =
    narration.tone === 'rose'
      ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
      : narration.tone === 'amber'
        ? 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
        : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]';
  const narrationHeadingClass =
    narration.tone === 'rose'
      ? 'text-rose-200'
      : narration.tone === 'amber'
        ? 'text-amber-200'
        : 'text-emerald-200';

  if (learnTab === 'misi') {
    const mission = STUDY_MISSIONS[missionIdx];
    const goToMission = (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(STUDY_MISSIONS.length - 1, nextIdx));
      onMissionIdxChange(clamped);
      onApplyMission?.(STUDY_MISSIONS[clamped]);
    };

    return (
      <div
        data-testid="learn-missions"
        className="px-3.5 sm:px-5 py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
      >
        <div className="md:col-span-7 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 border border-sky-400/45 text-sky-200">
              {mission.badge}
            </span>
            <div className="flex items-center gap-1.5" aria-label="Pilih misi">
              {STUDY_MISSIONS.map((m, i) => {
                const done = safeProgress.completedMissions.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => goToMission(i)}
                    aria-label={`Buka ${m.badge}${done ? ' (selesai)' : ''}`}
                    className={`w-2.5 h-2.5 rounded-full transition-all ${
                      i === missionIdx
                        ? 'bg-sky-400 scale-125'
                        : done || i < missionIdx
                          ? 'bg-emerald-400/85'
                          : 'bg-white/25'
                    }`}
                  />
                );
              })}
            </div>
          </div>
          <h3 className="text-sm sm:text-[15px] font-display font-bold text-white leading-snug">
            {mission.title}
          </h3>
          <p className="text-xs leading-relaxed text-slate-200/90">
            {mission.summary}
          </p>
        </div>

        <div className="md:col-span-5 glass-well rounded-xl p-3 space-y-2">
          <p className="text-[11px] leading-relaxed text-slate-100">
            <strong className="text-sky-300">Coba ini:</strong> {mission.tip}
          </p>
          <p className="text-[10.5px] leading-relaxed text-slate-300">
            <strong className="text-amber-300">Tahukah kamu?</strong> {mission.funFact}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={missionIdx === 0}
              onClick={() => goToMission(missionIdx - 1)}
              className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 border border-white/15 text-slate-100 disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() =>
                missionIdx < STUDY_MISSIONS.length - 1
                  ? goToMission(missionIdx + 1)
                  : onLearnTabChange('mutasi')
              }
              className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 shadow-sm"
            >
              <span>
                {missionIdx < STUDY_MISSIONS.length - 1
                  ? 'Misi Berikutnya'
                  : 'Coba Mutasi HBB'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (learnTab === 'mutasi') {
    return (
      <div className="px-3.5 sm:px-5 py-3">
        <HbbMutationLab
          onApplyMutation={(res) => onApplyHbbMutation?.(res)}
          onOpenFullGenetics={onOpenGenetics}
        />
      </div>
    );
  }

  if (learnTab === 'kuis') {
    return (
      <StudyQuiz
        progress={safeProgress}
        params={params}
        metrics={metrics}
        onRecordQuiz={(correct, total) => onRecordQuiz?.(correct, total)}
      />
    );
  }

  return (
    <div className="px-3.5 sm:px-5 py-3 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
      <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-3.5">
        {/* Simple Slider 1: Mutasi Gen */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="learn-slider-mutation"
              className="text-xs font-medium text-slate-100 whitespace-nowrap"
            >
              Mutasi Gen Sel Sabit
            </label>
            <span className="font-mono text-xs font-semibold text-rose-300 whitespace-nowrap">
              {getFriendlyMutationLabel(params.deformationSeverity)} ({params.deformationSeverity}%)
            </span>
          </div>
          <input
            id="learn-slider-mutation"
            type="range"
            min={0}
            max={100}
            step={1}
            value={params.deformationSeverity}
            style={sliderStyle(
              params.deformationSeverity,
              0,
              100,
              '#f43f5e',
              'rgba(244, 63, 94, 0.38)',
            )}
            onChange={(e) =>
              onParamChange('deformationSeverity', Number(e.target.value))
            }
            className="bio-slider block"
          />
          <div className="flex justify-between text-[10px] text-slate-300/80 whitespace-nowrap">
            <span>Sehat</span>
            <span>Pembawa Sifat</span>
            <span>Tinggi</span>
          </div>
        </div>

        {/* Simple Slider 2: Kadar Oksigen */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="learn-slider-oxygen"
              className="text-xs font-medium text-slate-100 whitespace-nowrap"
            >
              Kadar Oksigen dalam Darah
            </label>
            <span
              className={`font-mono text-xs font-semibold whitespace-nowrap ${
                params.oxygenSaturation < 80
                  ? 'text-rose-300'
                  : params.oxygenSaturation < 92
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {getFriendlyOxygenLabel(params.oxygenSaturation)} ({params.oxygenSaturation}%)
            </span>
          </div>
          <input
            id="learn-slider-oxygen"
            type="range"
            min={55}
            max={100}
            step={1}
            value={params.oxygenSaturation}
            style={sliderStyle(
              params.oxygenSaturation,
              55,
              100,
              params.oxygenSaturation < 80
                ? '#f43f5e'
                : params.oxygenSaturation < 92
                  ? '#f59e0b'
                  : '#34d399',
              params.oxygenSaturation < 80
                ? 'rgba(244, 63, 94, 0.36)'
                : params.oxygenSaturation < 92
                  ? 'rgba(245, 158, 11, 0.36)'
                  : 'rgba(52, 211, 153, 0.36)',
            )}
            onChange={(e) =>
              onParamChange('oxygenSaturation', Number(e.target.value))
            }
            className="bio-slider block"
          />
          <div className="flex justify-between text-[10px] text-slate-300/80 whitespace-nowrap">
            <span>Kurang</span>
            <span>Sedang</span>
            <span>Cukup</span>
          </div>
        </div>
      </div>

      {/* Right: Plain-Language Live Explanation */}
      <div
        role="status"
        aria-live="polite"
        data-testid="learn-narration"
        className="md:col-span-6 glass-well rounded-xl p-3.5 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${narrationDotClass}`}
            />
            <span className="text-[10.5px] font-medium tracking-wide text-slate-300/90 uppercase">
              Apa yang Sedang Terjadi?
            </span>
          </div>
          {onOpenGenetics && (
            <button
              type="button"
              onClick={onOpenGenetics}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 rounded"
            >
              <span>Pelajari DNA</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className={`text-sm font-semibold leading-snug ${narrationHeadingClass}`}>
          {narration.headline}
        </div>
        <p className="text-xs leading-relaxed text-slate-200/90">
          {narration.body}
        </p>
      </div>
    </div>
  );
};
