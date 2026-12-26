import React, { useRef } from 'react';
import { Award, BookOpen, Dna, EyeOff, FlaskConical, Target, X } from 'lucide-react';
import { AboGenotype, BT_ORDER, BloodType, RhGenotype } from '../data/bloodSystem';
import {
  AboRhdMutationResult,
  BLOOD_STUDY_MISSIONS,
  BloodStudyMission,
} from '../data/studyContent';
import { StudyProgress } from '../data/studyQuiz';
import {
  ExperienceMode,
  GLASS_LEVEL_OPTIONS,
  GlassLevelType,
  PlainBloodNarration,
} from '../utils/learningMode';
import { LearnDockTab, MobileSheetDetent } from './dock/dockTypes';
import { LearnDockContent } from './dock/LearnDockContent';

interface MobileStudyShellProps {
  bloodType: BloodType;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  learnNarration: PlainBloodNarration;
  learnTab: LearnDockTab;
  detent: MobileSheetDetent;
  glassLevel: GlassLevelType;
  missionIdx: number;
  completedMissions: number[];
  labAboGeno: AboGenotype;
  labRhGeno: RhGenotype;
  studyProgress: StudyProgress;
  onDetentChange: (d: MobileSheetDetent) => void;
  onLearnTabChange: (t: LearnDockTab) => void;
  onGlassLevelChange: (g: GlassLevelType) => void;
  onExperienceModeChange: (m: ExperienceMode) => void;
  onSelectBloodType: (bt: BloodType) => void;
  onToggleReagent: (key: 'antiA' | 'antiB' | 'antiD') => void;
  onRunWellsTest: () => void;
  onMissionIdxChange: (idx: number) => void;
  onApplyMission: (mission: BloodStudyMission) => void;
  onChangeGenotype: (res: AboRhdMutationResult) => void;
  onFocusEpitopes: () => void;
  onRecordQuiz: (correctCount: number, totalCount: number) => void;
  onToggleZen: () => void;
  onSelectView?: (v: 'vessel' | 'wells' | 'inspector') => void;
  onOpenModal?: (m: 'genetics' | 'transfusion' | 'bioscience') => void;
}

export const MobileStudyShell: React.FC<MobileStudyShellProps> = ({
  bloodType,
  activeReagents,
  learnNarration,
  learnTab,
  detent,
  glassLevel,
  missionIdx,
  completedMissions,
  labAboGeno,
  labRhGeno,
  studyProgress,
  onDetentChange,
  onLearnTabChange,
  onGlassLevelChange,
  onExperienceModeChange,
  onSelectBloodType,
  onToggleReagent,
  onRunWellsTest,
  onMissionIdxChange,
  onApplyMission,
  onChangeGenotype,
  onFocusEpitopes,
  onRecordQuiz,
  onToggleZen,
  onSelectView,
  onOpenModal,
}) => {
  const dragStartYRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const openTab = (t: LearnDockTab) => {
    onLearnTabChange(t);
    onDetentChange(t === 'mutasi' || t === 'kuis' ? 'full' : 'half');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    dragMovedRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    if (Math.abs(e.clientY - dragStartYRef.current) > 8) {
      dragMovedRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (dy > 42) {
      onDetentChange(detent === 'full' ? 'half' : 'closed');
    } else if (dy < -42) {
      onDetentChange('full');
    } else if (!dragMovedRef.current) {
      onDetentChange(detent === 'half' ? 'full' : 'half');
    }
  };

  return (
    <div
      data-testid="mobile-study-shell"
      data-detent={detent}
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none"
    >
      {detent !== 'closed' && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Panel Mode Belajar"
          data-testid="mobile-study-sheet"
          data-detent={detent}
          className={`mobile-sheet hud-surface pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] rounded-2xl flex flex-col overflow-hidden ${
            detent === 'full' ? 'is-full' : 'is-half'
          }`}
        >
          <div
            data-testid="mobile-sheet-handle"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="flex flex-col items-center pt-2 pb-1.5 px-3 cursor-grab active:cursor-grabbing touch-none shrink-0 select-none"
          >
            <span className="w-10 h-1 rounded-full bg-slate-500/40" aria-hidden="true" />
            <div className="w-full flex items-center justify-between gap-2 mt-1.5">
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-testid="mode-btn-learn"
                  aria-pressed="true"
                  onClick={() => onExperienceModeChange('learn')}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold bg-emerald-600 text-white"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Belajar</span>
                </button>
                <button
                  type="button"
                  data-testid="mode-btn-lab"
                  aria-pressed="false"
                  onClick={() => onExperienceModeChange('lab')}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold text-slate-300"
                >
                  <FlaskConical className="w-3 h-3" aria-hidden="true" />
                  <span>Lab</span>
                </button>
              </div>

              <div
                data-testid="glass-tier-toggle"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {GLASS_LEVEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-glass-btn={opt.id}
                    aria-pressed={glassLevel === opt.id}
                    onClick={() => onGlassLevelChange(opt.id)}
                    className={`min-h-[30px] px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      glassLevel === opt.id ? 'bg-sky-600 text-white' : 'text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="Tutup panel bawah"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onDetentChange('closed')}
                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="px-3 pb-2 space-y-1.5 border-b border-slate-800 shrink-0">
            {(onSelectView || onOpenModal) && (
              <div className="flex items-center gap-1 overflow-x-auto sm:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {onSelectView && (
                  <>
                    <button type="button" onClick={() => { onSelectView('vessel'); onDetentChange('closed'); }} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-slate-200 border border-slate-800 whitespace-nowrap shrink-0">Aliran</button>
                    <button type="button" onClick={() => { onSelectView('wells'); onDetentChange('closed'); }} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-slate-200 border border-slate-800 whitespace-nowrap shrink-0">3-Sumur</button>
                    <button type="button" onClick={() => { onSelectView('inspector'); onDetentChange('closed'); }} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-slate-200 border border-slate-800 whitespace-nowrap shrink-0">Epitop</button>
                  </>
                )}
                {onOpenModal && (
                  <>
                    <button type="button" onClick={() => onOpenModal('genetics')} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-sky-300 border border-slate-800 whitespace-nowrap shrink-0">Genetika</button>
                    <button type="button" onClick={() => onOpenModal('transfusion')} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-amber-300 border border-slate-800 whitespace-nowrap shrink-0">Transfusi</button>
                  </>
                )}
              </div>
            )}
            <div role="tablist" className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800 w-full">
              {([
                { id: 'coba', label: 'Coba' },
                { id: 'misi', label: `Misi (${completedMissions.length}/${BLOOD_STUDY_MISSIONS.length})` },
                { id: 'mutasi', label: 'Mutasi' },
                { id: 'kuis', label: 'Kuis' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={learnTab === t.id}
                  data-learn-tab={t.id}
                  onClick={() => onLearnTabChange(t.id)}
                  className={`flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[10.5px] font-semibold whitespace-nowrap ${
                    learnTab === t.id ? 'bg-sky-600 text-white' : 'text-slate-300'
                  }`}
                >
                  {t.id === 'misi' && <Target className="w-3 h-3" aria-hidden="true" />}
                  {t.id === 'mutasi' && <Dna className="w-3 h-3" aria-hidden="true" />}
                  {t.id === 'kuis' && <Award className="w-3 h-3" aria-hidden="true" />}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {learnTab === 'coba' && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {BT_ORDER.map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => onSelectBloodType(bt)}
                    className={`flex-1 min-w-[38px] min-h-[30px] rounded-lg text-[10.5px] font-mono font-bold ${
                      bloodType === bt
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {bt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y p-3">
            <LearnDockContent
              learnTab={learnTab}
              bloodType={bloodType}
              activeReagents={activeReagents}
              learnNarration={learnNarration}
              missionIdx={missionIdx}
              completedMissions={completedMissions}
              labAboGeno={labAboGeno}
              labRhGeno={labRhGeno}
              studyProgress={studyProgress}
              onMissionIdxChange={onMissionIdxChange}
              onToggleReagent={onToggleReagent}
              onRunWellsTest={onRunWellsTest}
              onApplyMission={onApplyMission}
              onChangeGenotype={onChangeGenotype}
              onFocusEpitopes={() => {
                onFocusEpitopes();
                onDetentChange('closed');
              }}
              onRecordQuiz={onRecordQuiz}
            />
          </div>
        </section>
      )}

      {detent === 'closed' && (
        <nav
          aria-label="Aksi cepat Mode Belajar"
          data-testid="mobile-study-quick-strip"
          className="mobile-quick-strip hud-surface pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] px-1.5 py-1.5 rounded-2xl flex items-center justify-between gap-1"
        >
          <button
            type="button"
            onClick={() => openTab('coba')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-bold text-white bg-emerald-700 rounded-xl whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba ({bloodType})</span>
          </button>
          <button
            type="button"
            onClick={() => openTab('misi')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <Target className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>Misi ({completedMissions.length}/6)</span>
          </button>
          <button
            type="button"
            onClick={() => openTab('mutasi')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10.5px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <Dna className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>Mutasi</span>
          </button>
          <button
            type="button"
            onClick={() => openTab('kuis')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10.5px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Kuis</span>
          </button>
          <button
            type="button"
            data-testid="mobile-zen-btn"
            aria-label="Aktifkan Mode Zen"
            onClick={onToggleZen}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-300 shrink-0"
          >
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
};
