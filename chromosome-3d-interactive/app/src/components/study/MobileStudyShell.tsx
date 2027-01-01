import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FlaskConical,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  STUDY_COMPONENT_CARDS,
  STUDY_MISSIONS,
  type StudyMissionStep,
} from '../../data/studyContent';
import type {
  AssemblyState,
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

type StudySheetTab = 'lesson' | 'mutation' | 'builder' | 'explore' | 'quiz';

interface MobileStudyShellProps {
  glassTier: GlassTier;
  colorblindMode: boolean;
  comparePreset?: ComparePresetId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  visualMode: VisualModeId;
  assemblyState?: AssemblyState;
  autoRotate?: boolean;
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
  onAnaphase?: () => void;
  onExplode?: () => void;
  onResetAssembly?: () => void;
  onToggleAutoRotate?: () => void;
  onResetCamera?: () => void;
  isTeacherMode?: boolean;
  onCopyShareLink?: () => void;
  onSwitchToLab: () => void;
}

/**
 * Clear-View Zero-Backdrop mobile Learning Mode (1:1 parity with DNA 3D MobileStudyShell.tsx):
 * Compact bottom card for Misi/Mutasi/Susun/Kuis + 1-tap horizontal Quick-Strip for Coba,
 * dynamically shifting the 3D chromosome above active content.
 */
export const MobileStudyShell: React.FC<MobileStudyShellProps> = (props) => {
  const [tab, setTab] = useState<StudySheetTab>('lesson');
  const [missionIdx, setMissionIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState<number[]>(() => readCompletedMissions());

  useEffect(() => {
    if (props.isZenMode) {
      props.onSheetHeightChange(0);
    } else if (tab === 'lesson') {
      props.onSheetHeightChange(0.28);
    } else if (tab === 'mutation') {
      props.onSheetHeightChange(0.42);
    } else if (tab === 'builder' || tab === 'quiz') {
      props.onSheetHeightChange(0.38);
    } else {
      props.onSheetHeightChange(0.12);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.isZenMode, tab]);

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
  const assembly = props.assemblyState ?? 'assembled';

  const goToMission = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(STUDY_MISSIONS.length - 1, nextIdx));
    setMissionIdx(clamped);
    const mission = STUDY_MISSIONS[clamped];
    setCompletedIds(markMissionCompleted(mission.id));
    props.onApplyMission(mission);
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
            {props.isTeacherMode && props.onCopyShareLink && (
              <button
                type="button"
                onClick={props.onCopyShareLink}
                className="rounded-xl px-2 py-1.5 text-[10px] font-bold bg-amber-500/90 text-slate-950 cursor-pointer"
                title="Salin Link Kelas (tanpa guru=1)"
              >
                Link
              </button>
            )}
            <button
              type="button"
              onClick={props.onSwitchToLab}
              className="hud-surface-subtle rounded-xl px-2 py-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Lab
            </button>
            {props.onResetCamera && (
              <button
                type="button"
                onClick={props.onResetCamera}
                className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
                aria-label="Reset Kamera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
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

      {/* Compact Friendly Tap Info Banner (non-blocking above active card/strip) */}
      {quickCard && (
        <aside
          aria-label={quickCard.title}
          className="fixed z-30 left-2 right-2 top-[52px] flex justify-center pointer-events-none"
        >
          <div className="hud-surface rounded-xl px-3 py-2 flex items-center gap-2.5 w-full max-w-sm pointer-events-auto shadow-lg">
            <span
              className="w-2 h-7 rounded-full shrink-0"
              style={{ backgroundColor: quickCard.colorHex }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <strong className="block text-[11px] font-extrabold truncate">{quickCard.title}</strong>
              <span className="block text-[9.5px] hud-muted truncate">{quickCard.analogy}</span>
            </div>
            <button
              type="button"
              onClick={props.onClearSelectedPart}
              aria-label="Tutup kartu"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </aside>
      )}

      {/* Clear-View Compact Bottom Content Cards */}
      {tab === 'lesson' && (
        <section
          aria-label={step.title}
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="hud-surface rounded-2xl p-3 w-full max-w-sm space-y-2 pointer-events-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-full bg-indigo-600/15 text-indigo-800 text-[9.5px] font-bold">
                {step.badge}
              </span>
              <div className="flex items-center gap-1">
                {STUDY_MISSIONS.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-label={`Misi ${m.id}`}
                    onClick={() => goToMission(idx)}
                    className={`w-2 h-2 rounded-full cursor-pointer ${
                      idx === missionIdx
                        ? 'bg-indigo-600 scale-125'
                        : completedIds.includes(m.id)
                          ? 'bg-emerald-500'
                          : 'bg-slate-400/45'
                    }`}
                  />
                ))}
              </div>
            </div>
            <h3 className="text-xs font-extrabold leading-snug">{step.title}</h3>
            <p className="text-[10.5px] hud-muted leading-snug line-clamp-3">{step.summary}</p>
            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                disabled={missionIdx === 0}
                onClick={() => goToMission(missionIdx - 1)}
                className="px-2.5 py-1.5 rounded-xl hud-card text-[10.5px] font-bold disabled:opacity-40 cursor-pointer"
                aria-label="Misi sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goToMission(missionIdx)}
                className="px-2.5 py-1.5 rounded-xl hud-card text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-indigo-600" /> Terapkan
              </button>
              {missionIdx < STUDY_MISSIONS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goToMission(missionIdx + 1)}
                  className="flex-1 py-1.5 rounded-xl bg-indigo-600 text-white text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  Misi {missionIdx + 2} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('mutation')}
                  className="flex-1 py-1.5 rounded-xl bg-indigo-600 text-white text-[10.5px] font-bold cursor-pointer"
                >
                  Lab Mutasi →
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === 'mutation' && (
        <section
          aria-label="Lab Mutasi Struktural"
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="hud-surface rounded-2xl w-full max-w-sm max-h-[44vh] flex flex-col overflow-hidden pointer-events-auto">
            <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3 pr-1.5 mr-1 my-1.5 py-2">
              <StructuralMutationLab
                mutation={props.mutation}
                onSelectMutation={props.onSelectMutation}
                onFocusPart={props.onFocusPart}
                onSwitchToLab={props.onSwitchToLab}
              />
            </div>
          </div>
        </section>
      )}

      {tab === 'builder' && (
        <section
          aria-label="Susun Morfologi Kromosom"
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="hud-surface rounded-2xl w-full max-w-sm max-h-[42vh] flex flex-col overflow-hidden pointer-events-auto">
            <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3 pr-1.5 mr-1 my-1.5 py-2">
              <KaryotypeBuilderGame
                onLoadSpecimen={(morph, mut) => {
                  props.onSelectMorphology(morph);
                  props.onSelectMutation(mut);
                }}
                onFeedback3D={props.onBuilderFeedback3D}
              />
            </div>
          </div>
        </section>
      )}

      {tab === 'explore' && (
        <div
          role="toolbar"
          aria-label="Coba Aksi Kromosom"
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-sm w-full px-1.5 py-1 rounded-xl hud-surface-subtle pointer-events-auto whitespace-nowrap">
            {assembly === 'assembled' ? (
              <>
                {props.onAnaphase && (
                  <button
                    type="button"
                    onClick={props.onAnaphase}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold bg-sky-600 text-white shrink-0 cursor-pointer"
                  >
                    Anafase
                  </button>
                )}
                {props.onExplode && (
                  <button
                    type="button"
                    onClick={props.onExplode}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold bg-purple-600 text-white shrink-0 cursor-pointer"
                  >
                    Uraikan
                  </button>
                )}
              </>
            ) : (
              props.onResetAssembly && (
                <button
                  type="button"
                  onClick={props.onResetAssembly}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white shrink-0 cursor-pointer"
                >
                  Utuh
                </button>
              )
            )}
            <span className="h-4 w-px bg-slate-400/30 shrink-0 mx-0.5" />
            {(
              [
                { id: 'metacentric', label: 'Meta' },
                { id: 'submetacentric', label: 'Sub' },
                { id: 'acrocentric', label: 'Akro' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => props.onSelectMorphology(m.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  props.morphology === m.id ? 'bg-violet-600 text-white' : 'hud-card'
                }`}
              >
                {m.label}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-400/30 shrink-0 mx-0.5" />
            {(
              [
                { id: 'normal', label: 'Normal' },
                { id: 'del_5p', label: '5p−' },
                { id: 'inv_9', label: 'inv(9)' },
                { id: 'rob_14_21', label: 'rob' },
                { id: 't_9_22', label: 't(9;22)' },
              ] as const
            ).map((mut) => (
              <button
                key={mut.id}
                type="button"
                onClick={() => props.onSelectMutation(mut.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  props.mutation === mut.id ? 'bg-rose-600 text-white' : 'hud-card'
                }`}
              >
                {mut.label}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-400/30 shrink-0 mx-0.5" />
            {(
              [
                { id: 'sem', label: 'SEM' },
                { id: 'fluorescent', label: 'FISH' },
                { id: 'hierarchical', label: 'Hierarki' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => props.onSelectVisualMode(v.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  props.visualMode === v.id ? 'bg-indigo-600 text-white' : 'hud-card'
                }`}
              >
                {v.label}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-400/30 shrink-0 mx-0.5" />
            {props.onToggleAutoRotate && (
              <button
                type="button"
                onClick={props.onToggleAutoRotate}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  props.autoRotate ? 'bg-indigo-600 text-white' : 'hud-card'
                }`}
              >
                {props.autoRotate ? 'Putar: On' : 'Putar: Off'}
              </button>
            )}
            <button
              type="button"
              onClick={props.onToggleColorblind}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                props.colorblindMode ? 'bg-amber-500 text-slate-950' : 'hud-card'
              }`}
            >
              {props.colorblindMode ? 'Warna: Aman' : 'Warna: Normal'}
            </button>
            <button
              type="button"
              onClick={() => {
                const order: GlassTier[] = GLASS_TIER_OPTIONS.map((o) => o.id);
                const next = order[(order.indexOf(props.glassTier) + 1) % order.length];
                props.onChangeGlassTier(next);
              }}
              className="px-2 py-1 rounded-lg text-[10px] font-bold hud-card shrink-0 cursor-pointer"
            >
              Kaca: {GLASS_TIER_OPTIONS.find((o) => o.id === props.glassTier)?.label ?? 'Sedang'}
            </button>
            <span className="h-4 w-px bg-slate-400/30 shrink-0 mx-0.5" />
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
                    ? props.onChangeCompare(props.comparePreset === item.id ? 'off' : item.id)
                    : props.onOpenCompare()
                }
                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  props.comparePreset === item.id ? 'bg-indigo-600 text-white' : 'hud-card'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <section
          aria-label="Kuis Kromosom"
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="hud-surface rounded-2xl w-full max-w-sm max-h-[42vh] flex flex-col overflow-hidden pointer-events-auto">
            <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3 pr-1.5 mr-1 my-1.5 py-2">
              <StudyQuiz activeMorphology={props.morphology} />
            </div>
          </div>
        </section>
      )}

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
              onClick={() => setTab(item.id)}
              className={`flex-1 py-2 rounded-xl text-[10.5px] font-bold cursor-pointer transition-colors ${
                tab === item.id ? 'bg-indigo-600 text-white' : ''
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
