import React from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Target,
} from 'lucide-react';
import { AboGenotype, BloodType, RhGenotype } from '../../data/bloodSystem';
import {
  AboRhdMutationResult,
  BLOOD_STUDY_MISSIONS,
  BloodStudyMission,
} from '../../data/studyContent';
import { StudyProgress } from '../../data/studyQuiz';
import { PlainBloodNarration } from '../../utils/learningMode';
import { AboMutationLab } from '../study/AboMutationLab';
import { StudyQuiz } from '../study/StudyQuiz';
import { LearnDockTab } from './dockTypes';

interface LearnDockContentProps {
  learnTab: LearnDockTab;
  bloodType: BloodType;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  learnNarration: PlainBloodNarration;
  missionIdx: number;
  completedMissions: number[];
  labAboGeno: AboGenotype;
  labRhGeno: RhGenotype;
  studyProgress: StudyProgress;
  onMissionIdxChange: (idx: number) => void;
  onToggleReagent: (key: 'antiA' | 'antiB' | 'antiD') => void;
  onRunWellsTest: () => void;
  onApplyMission: (mission: BloodStudyMission) => void;
  onChangeGenotype: (res: AboRhdMutationResult) => void;
  onFocusEpitopes: () => void;
  onRecordQuiz: (correctCount: number, totalCount: number) => void;
}

export const LearnDockContent: React.FC<LearnDockContentProps> = ({
  learnTab,
  bloodType,
  activeReagents,
  learnNarration,
  missionIdx,
  completedMissions,
  labAboGeno,
  labRhGeno,
  studyProgress,
  onMissionIdxChange,
  onToggleReagent,
  onRunWellsTest,
  onApplyMission,
  onChangeGenotype,
  onFocusEpitopes,
  onRecordQuiz,
}) => {
  if (learnTab === 'coba') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
        <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleReagent('antiA')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
              activeReagents.antiA
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-900 text-sky-400 border-slate-800'
            }`}
          >
            {activeReagents.antiA ? '✓ Anti-A' : '+ Anti-A'}
          </button>
          <button
            type="button"
            onClick={() => onToggleReagent('antiB')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
              activeReagents.antiB
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900 text-amber-400 border-slate-800'
            }`}
          >
            {activeReagents.antiB ? '✓ Anti-B' : '+ Anti-B'}
          </button>
          <button
            type="button"
            onClick={() => onToggleReagent('antiD')}
            className={`reagent-d-chip px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
              activeReagents.antiD
                ? 'is-active bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-900 text-emerald-400 border-slate-800'
            }`}
          >
            {activeReagents.antiD ? '✓ Anti-D' : '+ Anti-D'}
          </button>
          <button
            type="button"
            onClick={onRunWellsTest}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Uji 3-Sumur</span>
          </button>
        </div>

        <div
          role="status"
          aria-live="polite"
          data-testid="learn-narration"
          className="md:col-span-6 hud-card rounded-xl px-3 py-2 space-y-0.5"
        >
          <div
            className={`text-xs font-bold ${
              learnNarration.tone === 'rose'
                ? 'text-red-400'
                : learnNarration.tone === 'amber'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          >
            {learnNarration.headline}
          </div>
          <p className="text-[11px] leading-snug text-slate-300">
            {learnNarration.body}
          </p>
        </div>
      </div>
    );
  }

  if (learnTab === 'misi') {
    const mission = BLOOD_STUDY_MISSIONS[missionIdx] ?? BLOOD_STUDY_MISSIONS[0];
    const isDone = completedMissions.includes(mission.id);
    return (
      <div
        data-testid="study-missions-panel"
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
      >
        <div className="md:col-span-7 space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {BLOOD_STUDY_MISSIONS.map((m, idx) => {
              const active = idx === missionIdx;
              const done = completedMissions.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  data-mission-btn={m.id}
                  aria-pressed={active}
                  onClick={() => onMissionIdxChange(idx)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-400'
                      : done
                        ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-900/70 text-slate-300 border-slate-700/70'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
                  <span>{m.id}</span>
                </button>
              );
            })}
            <span className="px-2 py-0.5 rounded-full font-mono text-[9.5px] bg-amber-500/20 border border-amber-400/35 text-amber-300">
              {mission.badge}
            </span>
          </div>
          <div className="text-xs font-bold text-white">
            Misi {mission.id}: {mission.title}
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{mission.goal}</p>
        </div>

        <div className="md:col-span-5 hud-card rounded-xl px-3 py-2 space-y-2">
          <p className="text-[10.5px] leading-snug text-slate-300">
            <strong className="text-emerald-400">Inti:</strong> {mission.takeaway}
          </p>
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              disabled={missionIdx === 0}
              onClick={() => onMissionIdxChange(Math.max(0, missionIdx - 1))}
              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-900 text-slate-200 border border-slate-700 text-[10.5px] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              data-testid="apply-mission-btn"
              onClick={() => onApplyMission(mission)}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isDone ? 'Ulangi Misi' : 'Jalankan Misi'}</span>
            </button>
            <button
              type="button"
              disabled={missionIdx === BLOOD_STUDY_MISSIONS.length - 1}
              onClick={() =>
                onMissionIdxChange(Math.min(BLOOD_STUDY_MISSIONS.length - 1, missionIdx + 1))
              }
              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-900 text-slate-200 border border-slate-700 text-[10.5px] disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (learnTab === 'kuis') {
    return (
      <StudyQuiz
        activeBloodType={bloodType}
        progress={studyProgress}
        totalMissions={BLOOD_STUDY_MISSIONS.length}
        onRecordQuiz={onRecordQuiz}
      />
    );
  }

  return (
    <AboMutationLab
      aboGeno={labAboGeno}
      rhGeno={labRhGeno}
      onChangeGenotype={onChangeGenotype}
      onFocusEpitopes={onFocusEpitopes}
    />
  );
};
