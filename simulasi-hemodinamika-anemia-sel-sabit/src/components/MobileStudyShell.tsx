import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Columns2,
  Dna,
  EyeOff,
  FlaskConical,
  Palette,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { HbbMutationResult, StudyMission } from '../data/studyContent';
import { StudyProgress } from '../data/studyQuiz';
import { SplitViewMode } from '../utils/splitView';
import {
  HemodynamicMetrics,
  SimulationParams,
} from '../simulation/hemodynamics';
import {
  ExperienceMode,
  GLASS_LEVEL_OPTIONS,
  GlassLevelType,
  LEARN_SCENARIOS,
  buildPlainLanguageNarration,
} from '../utils/learningMode';
import { LearnDockTab, MobileSheetDetent } from './dock/dockTypes';
import { LearnDockContent } from './dock/LearnDockContent';

const SHORT_SCENARIO_LABEL: Record<string, string> = {
  normal: 'Normal',
  carrier: 'Karier',
  crisis: 'Krisis',
};

interface MobileStudyShellProps {
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  activePresetId: string | null;
  detent: MobileSheetDetent;
  onDetentChange: (detent: MobileSheetDetent) => void;
  glassLevel: GlassLevelType;
  onGlassLevelChange: (level: GlassLevelType) => void;
  onExperienceModeChange: (mode: ExperienceMode) => void;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onApplyPreset: (presetId: string) => void;
  onApplyMission: (mission: StudyMission) => void;
  onApplyHbbMutation: (result: HbbMutationResult) => void;
  onOpenGenetics: () => void;
  onToggleZen: () => void;
  studyProgress?: StudyProgress;
  onRecordQuiz?: (correctCount: number, totalCount: number) => void;
  initialLearnTab?: LearnDockTab;
  initialMissionIdx?: number;
  okabeIto?: boolean;
  onToggleOkabeIto?: () => void;
  onSplitViewChange?: (mode: SplitViewMode) => void;
}

export const MobileStudyShell: React.FC<MobileStudyShellProps> = ({
  params,
  metrics,
  activePresetId,
  detent,
  onDetentChange,
  glassLevel,
  onGlassLevelChange,
  onExperienceModeChange,
  onParamChange,
  onApplyPreset,
  onApplyMission,
  onApplyHbbMutation,
  onOpenGenetics,
  onToggleZen,
  studyProgress,
  onRecordQuiz,
  initialLearnTab = 'coba',
  initialMissionIdx = 0,
  okabeIto = false,
  onToggleOkabeIto,
  onSplitViewChange,
}) => {
  const [learnTab, setLearnTab] = useState<LearnDockTab>(initialLearnTab);
  const [missionIdx, setMissionIdx] = useState<number>(initialMissionIdx);
  const dragStartYRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const narration = buildPlainLanguageNarration(params, metrics);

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
      // Swipe down steps detent down smoothly
      onDetentChange(detent === 'full' ? 'half' : 'closed');
    } else if (dy < -42) {
      onDetentChange('full');
    } else if (!dragMovedRef.current) {
      // Tap toggles between half and full
      onDetentChange(detent === 'half' ? 'full' : 'half');
    }
  };

  return (
    <div
      data-testid="mobile-study-shell"
      data-detent={detent}
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none"
    >
      {/* Non-blocking 2-detent Bottom Sheet (no dark backdrop!) */}
      {detent !== 'closed' && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Panel Mode Belajar"
          data-testid="mobile-study-sheet"
          data-detent={detent}
          className={`mobile-sheet glass-surface pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] rounded-2xl flex flex-col overflow-hidden ${
            detent === 'full' ? 'is-full' : 'is-half'
          }`}
        >
          {/* Swipe-down / Tap Drag Handle */}
          <div
            data-testid="mobile-sheet-handle"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="flex flex-col items-center pt-2 pb-1 px-3 cursor-grab active:cursor-grabbing touch-none shrink-0 select-none"
          >
            <span className="w-10 h-1 rounded-full bg-white/35" aria-hidden="true" />
            <div className="w-full flex items-center justify-between gap-2 mt-1.5">
              {/* Compact Mode Switch */}
              <div
                role="group"
                aria-label="Mode tampilan simulasi"
                className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-testid="mode-btn-learn"
                  aria-pressed="true"
                  onClick={() => onExperienceModeChange('learn')}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-emerald-500/24 text-emerald-100 whitespace-nowrap"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Belajar</span>
                </button>
                <button
                  type="button"
                  data-testid="mode-btn-lab"
                  aria-pressed="false"
                  onClick={() => onExperienceModeChange('lab')}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg text-slate-200/85 whitespace-nowrap"
                >
                  <FlaskConical className="w-3 h-3" aria-hidden="true" />
                  <span>Lab</span>
                </button>
              </div>

              <div
                className="flex items-center gap-1"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {/* Glass Tier Switch */}
                <div
                  role="group"
                  aria-label="Tingkat transparansi kaca"
                  data-testid="glass-tier-toggle"
                  className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
                >
                  {GLASS_LEVEL_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-glass-btn={opt.id}
                      aria-pressed={glassLevel === opt.id}
                      onClick={() => onGlassLevelChange(opt.id)}
                      className={`min-h-[34px] px-1.5 py-1 text-[10px] font-medium rounded-lg whitespace-nowrap ${
                        glassLevel === opt.id
                          ? 'bg-sky-500/24 text-sky-100'
                          : 'text-slate-200/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onDetentChange('closed')}
                  aria-label="Tutup panel bawah"
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Tabs inside sheet */}
          <div className="px-3 pb-1.5 shrink-0">
            <div
              role="tablist"
              aria-label="Bagian Mode Belajar"
              className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl w-full"
            >
              {([
                { id: 'coba', label: 'Coba' },
                { id: 'misi', label: 'Misi' },
                { id: 'mutasi', label: 'Mutasi' },
                { id: 'kuis', label: 'Kuis' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={learnTab === t.id}
                  data-learn-tab={t.id}
                  onClick={() => {
                    setLearnTab(t.id);
                    if (t.id !== 'coba' && detent === 'half') {
                      onDetentChange('full');
                    }
                  }}
                  className={`flex-1 min-h-[36px] px-1.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    learnTab === t.id
                      ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                      : 'text-slate-200/80'
                  }`}
                >
                  {t.id === 'mutasi' && (
                    <Dna className="w-3 h-3 inline mr-0.5 -mt-0.5" aria-hidden="true" />
                  )}
                  {t.id === 'kuis' && (
                    <Award className="w-3 h-3 inline mr-0.5 -mt-0.5" aria-hidden="true" />
                  )}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Sheet Body */}
          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y pb-2">
            {(onToggleOkabeIto || onSplitViewChange) && (
              <div className="px-3 pb-2 flex items-center gap-1.5">
                {onToggleOkabeIto && (
                  <button
                    type="button"
                    data-testid="okabe-ito-toggle"
                    aria-pressed={okabeIto}
                    onClick={onToggleOkabeIto}
                    className={`flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-semibold whitespace-nowrap ${
                      okabeIto
                        ? 'bg-[#0072B2]/25 border-[#56B4E9]/60 text-sky-100'
                        : 'bg-white/10 border-white/15 text-slate-100'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Okabe-Ito</span>
                  </button>
                )}
                {onSplitViewChange && (
                  <button
                    type="button"
                    data-testid="split-view-toggle"
                    onClick={() => {
                      onSplitViewChange('genotype');
                      onDetentChange('closed');
                    }}
                    className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-semibold bg-white/10 border-white/15 text-slate-100 whitespace-nowrap"
                  >
                    <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bandingkan HbAA/HbSS</span>
                  </button>
                )}
              </div>
            )}
            <LearnDockContent
              learnTab={learnTab}
              onLearnTabChange={setLearnTab}
              missionIdx={missionIdx}
              onMissionIdxChange={setMissionIdx}
              params={params}
              metrics={metrics}
              narration={narration}
              studyProgress={studyProgress}
              onRecordQuiz={onRecordQuiz}
              onParamChange={onParamChange}
              onApplyMission={onApplyMission}
              onApplyHbbMutation={onApplyHbbMutation}
              onOpenGenetics={onOpenGenetics}
            />
          </div>
        </section>
      )}

      {/* Compact 1-Tap Bottom Quick-Strip (visible when sheet is closed) */}
      {detent === 'closed' && (
        <nav
          aria-label="Aksi cepat Mode Belajar"
          data-testid="mobile-study-quick-strip"
          className="mobile-quick-strip glass-hud pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] px-1.5 py-1.5 rounded-2xl flex items-center justify-between gap-1"
        >
          <div
            role="group"
            aria-label="Pilih kondisi darah"
            className="inline-flex items-center gap-1 flex-1 min-w-0"
          >
            {LEARN_SCENARIOS.map((item) => {
              const isActive = activePresetId === item.id;
              const activeTone =
                item.id === 'crisis'
                  ? 'bg-rose-500/24 text-rose-100 shadow-[inset_0_0_0_1px_rgba(244,63,94,0.48)]'
                  : item.id === 'carrier'
                    ? 'bg-amber-500/22 text-amber-100 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.45)]'
                    : 'bg-emerald-500/22 text-emerald-100 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.45)]';
              return (
                <button
                  key={item.id}
                  type="button"
                  data-learn-preset={item.id}
                  aria-pressed={isActive}
                  onClick={() => onApplyPreset(item.id)}
                  className={`flex-1 min-h-[42px] px-1.5 py-1.5 text-[11px] font-semibold rounded-xl transition-colors whitespace-nowrap truncate ${
                    isActive
                      ? activeTone
                      : 'text-slate-100 hover:bg-white/10'
                  }`}
                >
                  {SHORT_SCENARIO_LABEL[item.id] ?? item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="mobile-open-panel-btn"
            onClick={() => onDetentChange('half')}
            className="min-h-[42px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Panel</span>
          </button>

          <button
            type="button"
            data-testid="mobile-zen-btn"
            onClick={onToggleZen}
            aria-label="Aktifkan Mode Zen"
            className="min-h-[42px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 shrink-0"
          >
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
};
