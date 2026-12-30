import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FlaskConical,
  Sparkles,
  X,
} from 'lucide-react';
import {
  STUDY_COMPONENT_CARDS,
  STUDY_MISSIONS,
  type StudyMissionStep,
} from '../../data/studyContent';
import type {
  ChromosomePartId,
  GlassTier,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../../types/chromosome';
import type { ComparePresetId } from '../../utils/splitView';
import { GLASS_TIER_OPTIONS } from '../../utils/learningMode';
import { markMissionCompleted, readCompletedMissions } from '../../utils/studyProgress';
import { KaryotypeBuilderGame } from './KaryotypeBuilderGame';
import { StructuralMutationLab } from './StructuralMutationLab';
import { StudyQuiz } from './StudyQuiz';

type SheetDetent = 'closed' | 'half' | 'full';
type StudySheetTab = 'lesson' | 'mutation' | 'builder' | 'explore' | 'quiz';

interface MobileStudyShellProps {
  glassTier: GlassTier;
  colorblindMode: boolean;
  comparePreset?: ComparePresetId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  visualMode: VisualModeId;
  selectedPart: ChromosomePartId | null;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  onSheetHeightChange: (fraction: number) => void;
  onClearSelectedPart: () => void;
  onFocusPart?: (partId: ChromosomePartId) => void;
  onBuilderFeedback3D?: (ok: boolean) => void;
  onChangeGlassTier: (tier: GlassTier) => void;
  onToggleColorblind: () => void;
  onChangeCompare?: (preset: ComparePresetId) => void;
  onOpenCompare: () => void;
  onApplyMission: (step: StudyMissionStep) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSwitchToLab: () => void;
}

/**
 * Mobile & short-landscape Mode Belajar shell (mirrors DNA 3D MobileStudyShell.tsx).
 * Mutually dismisses analogy card and bottom sheet to prevent any overlap.
 */
export const MobileStudyShell: React.FC<MobileStudyShellProps> = (props) => {
  const [detent, setDetent] = useState<SheetDetent>('closed');
  const [sheetTab, setSheetTab] = useState<StudySheetTab>('lesson');
  const [missionIdx, setMissionIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState<number[]>(() => readCompletedMissions());
  const dragStartY = useRef<number | null>(null);

  useEffect(() => {
    const frac = detent === 'full' ? 0.72 : detent === 'half' ? 0.44 : 0;
    props.onSheetHeightChange(frac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detent]);

  useEffect(() => {
    if (props.selectedPart) setDetent('closed');
  }, [props.selectedPart]);

  if (props.isZenMode) {
    return (
      <button
        type="button"
        onClick={props.onToggleZenMode}
        className="fixed top-3 right-3 z-40 hud-surface-subtle rounded-full px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5" /> Tampilkan UI
      </button>
    );
  }

  const step = STUDY_MISSIONS[missionIdx];
  const quickCard = props.selectedPart ? STUDY_COMPONENT_CARDS[props.selectedPart] : null;

  const goToMission = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(STUDY_MISSIONS.length - 1, nextIdx));
    setMissionIdx(clamped);
    const mission = STUDY_MISSIONS[clamped];
    setCompletedIds(markMissionCompleted(mission.id));
    props.onApplyMission(mission);
  };

  const openTab = (tab: StudySheetTab) => {
    props.onClearSelectedPart();
    if (detent !== 'closed' && sheetTab === tab) {
      setDetent('closed');
    } else {
      setSheetTab(tab);
      setDetent('half');
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    const dy = e.changedTouches[0].clientY - dragStartY.current;
    dragStartY.current = null;
    if (dy > 55) setDetent((d) => (d === 'full' ? 'half' : 'closed'));
    else if (dy < -55) setDetent('full');
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-30 p-2 pointer-events-none">
        <div className="flex items-center justify-between gap-1.5">
          <div className="hud-surface-subtle rounded-xl px-2 py-1.5 flex items-center gap-1.5 pointer-events-auto min-w-0">
            <a href="../index.html" className="p-1 rounded-lg hud-card shrink-0" aria-label="Beranda">
              <ArrowLeft className="w-3.5 h-3.5" />
            </a>
            <span className="font-display text-[10.5px] font-extrabold tracking-wide truncate">
              KROMO-LAB
            </span>
          </div>

          <div className="flex items-center gap-1 pointer-events-auto shrink-0">
            <button
              type="button"
              onClick={props.onSwitchToLab}
              className="hud-surface-subtle rounded-xl px-2 py-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Mode Lab
            </button>
            <button
              type="button"
              onClick={props.onToggleZenMode}
              className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
              aria-label="Mode Zen"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Floating Tap Analogy Card (never collides with sheet) */}
      {quickCard && detent === 'closed' && (
        <aside className="hud-surface fixed z-30 left-2 right-2 bottom-[66px] rounded-2xl p-3">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div>
              <strong className="text-xs">{quickCard.title}</strong>
              <span className="block text-[10px] hud-muted">{quickCard.nickname}</span>
            </div>
            <button
              type="button"
              onClick={props.onClearSelectedPart}
              aria-label="Tutup kartu"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] hud-muted leading-snug">{quickCard.analogy}</p>
          <button
            type="button"
            onClick={props.onSwitchToLab}
            className="w-full mt-2 py-1.5 rounded-xl bg-violet-700 text-white text-[10.5px] font-bold cursor-pointer"
          >
            Detail di Mode Lab →
          </button>
        </aside>
      )}

      {/* 2-Detent Study Bottom Sheet */}
      {detent !== 'closed' && (
        <section
          className="hud-surface fixed z-30 left-2 right-2 bottom-[66px] rounded-2xl flex flex-col overflow-hidden transition-all duration-200"
          style={{ height: detent === 'full' ? '72vh' : '46vh' }}
          aria-label="Panel Mobile Belajar"
        >
          <div
            className="flex items-center justify-between px-3 pt-2 pb-1.5 border-b border-indigo-400/20 shrink-0"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <button
              type="button"
              onClick={() => setDetent((d) => (d === 'full' ? 'half' : 'full'))}
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 cursor-pointer"
            >
              <span className="w-8 h-1 rounded-full bg-slate-400/50 inline-block" />
              {detent === 'full' ? 'Perkecil' : 'Perbesar'}
            </button>
            <button
              type="button"
              onClick={() => setDetent('closed')}
              aria-label="Tutup panel"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="thin-scroll overflow-y-auto p-3 flex-1">
            {sheetTab === 'lesson' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-indigo-700">{step.badge}</span>
                  <span className="hud-muted">{completedIds.length}/6 selesai</span>
                </div>
                <h3 className="text-sm font-extrabold">{step.title}</h3>
                <p className="text-[11px] hud-muted leading-relaxed">{step.summary}</p>
                <button
                  type="button"
                  onClick={() => goToMission(missionIdx)}
                  className="w-full py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Terapkan Adegan
                </button>
                <div className="flex justify-between gap-2">
                  <button
                    type="button"
                    disabled={missionIdx === 0}
                    onClick={() => goToMission(missionIdx - 1)}
                    className="px-3 py-1 rounded-lg hud-card text-[10.5px] font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Sebelum
                  </button>
                  <button
                    type="button"
                    disabled={missionIdx === STUDY_MISSIONS.length - 1}
                    onClick={() => goToMission(missionIdx + 1)}
                    className="px-3 py-1 rounded-lg bg-indigo-700 text-white text-[10.5px] font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                  >
                    Lanjut <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {sheetTab === 'mutation' && (
              <StructuralMutationLab
                mutation={props.mutation}
                onSelectMutation={props.onSelectMutation}
                onFocusPart={props.onFocusPart}
                onSwitchToLab={props.onSwitchToLab}
              />
            )}

            {sheetTab === 'builder' && (
              <KaryotypeBuilderGame
                onLoadSpecimen={(morph, mut) => {
                  props.onSelectMorphology(morph);
                  props.onSelectMutation(mut);
                }}
                onFeedback3D={props.onBuilderFeedback3D}
              />
            )}

            {sheetTab === 'quiz' && <StudyQuiz activeMorphology={props.morphology} />}

            {sheetTab === 'explore' && (
              <div className="space-y-2.5">
                <p className="text-[10.5px] font-bold uppercase hud-muted">Tingkat Kaca iOS</p>
                <div className="grid grid-cols-3 gap-1">
                  {GLASS_TIER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => props.onChangeGlassTier(opt.id)}
                      className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        props.glassTier === opt.id ? 'bg-indigo-600 text-white' : 'hud-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10.5px] font-bold uppercase hud-muted pt-1">Mode Visual</p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'sem', label: 'SEM' },
                      { id: 'fluorescent', label: 'FISH' },
                      { id: 'hierarchical', label: 'Hierarki' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => props.onSelectVisualMode(m.id)}
                      className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        props.visualMode === m.id ? 'bg-violet-600 text-white' : 'hud-card'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={props.onToggleColorblind}
                  className={`w-full py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                    props.colorblindMode ? 'bg-amber-500 text-slate-950' : 'hud-card'
                  }`}
                >
                  Okabe-Ito {props.colorblindMode ? 'On' : 'Off'}
                </button>
                <div className="grid grid-cols-3 gap-1 pt-1">
                  {(
                    [
                      { id: 'meta_vs_acro', label: 'Meta/Akro' },
                      { id: 'normal_vs_mut', label: 'Norm/Mut' },
                      { id: 'meta_vs_ana', label: 'Meta/Ana' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        props.onChangeCompare
                          ? props.onChangeCompare(item.id)
                          : props.onOpenCompare()
                      }
                      className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                        props.comparePreset === item.id ? 'bg-indigo-600 text-white' : 'hud-card'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 1-Tap Bottom Quick-Strip */}
      <nav className="fixed bottom-2 left-2 right-2 z-30 flex justify-center">
        <div className="hud-surface-subtle rounded-2xl p-1 flex items-center gap-1 w-full max-w-sm">
          {(
            [
              { id: 'lesson', label: 'Misi' },
              { id: 'mutation', label: 'Mutasi' },
              { id: 'builder', label: 'Susun' },
              { id: 'explore', label: 'Coba' },
              { id: 'quiz', label: 'Kuis' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openTab(item.id)}
              className={`flex-1 py-2 rounded-xl text-[10.5px] font-bold cursor-pointer transition-colors ${
                detent !== 'closed' && sheetTab === item.id ? 'bg-indigo-600 text-white' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};
