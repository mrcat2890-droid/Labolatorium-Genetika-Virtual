import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  FlaskConical,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { QUICK_INSPECTOR_COMPONENTS, VISUAL_MODES } from '../../data/chromosomeData';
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

type StudyTab = 'lesson' | 'mutation' | 'builder' | 'explore' | 'quiz';

interface StudyOverlayProps {
  open: boolean;
  onClose: () => void;
  onOpenPanel?: () => void;
  glassTier: GlassTier;
  colorblindMode: boolean;
  comparePreset?: ComparePresetId;
  onChangeGlassTier: (tier: GlassTier) => void;
  onToggleColorblind: () => void;
  onChangeCompare?: (preset: ComparePresetId) => void;
  onOpenCompare: () => void;
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  assemblyState: AssemblyState;
  autoRotate?: boolean;
  selectedPart: ChromosomePartId | null;
  initialMissionId?: number;
  isPresentationMode?: boolean;
  onMissionChange?: (missionId: number) => void;
  onTogglePresentation?: () => void;
  onToggleAutoRotate?: () => void;
  onResetCamera?: () => void;
  onClearSelectedPart: () => void;
  onFocusPart?: (partId: ChromosomePartId) => void;
  onBuilderFeedback3D?: (ok: boolean) => void;
  onApplyMission: (step: StudyMissionStep) => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onAnaphase: () => void;
  onExplode: () => void;
  onResetAssembly: () => void;
  onSwitchToLab: () => void;
}

/**
 * 5-Tab Mode Belajar Workspace mirroring dna-3d-interactive/app/src/components/study/StudyOverlay.tsx:
 * Misi · Mutasi · Susun · Coba · Kuis + floating 3D tap Analogy Card.
 */
export const StudyOverlay: React.FC<StudyOverlayProps> = ({
  open,
  onClose,
  onOpenPanel,
  glassTier,
  colorblindMode,
  comparePreset = 'off',
  onChangeGlassTier,
  onToggleColorblind,
  onChangeCompare,
  onOpenCompare,
  visualMode,
  morphology,
  mutation,
  assemblyState,
  autoRotate = true,
  selectedPart,
  initialMissionId,
  isPresentationMode = false,
  onMissionChange,
  onTogglePresentation,
  onToggleAutoRotate,
  onResetCamera,
  onClearSelectedPart,
  onFocusPart,
  onBuilderFeedback3D,
  onApplyMission,
  onSelectVisualMode,
  onSelectMorphology,
  onSelectMutation,
  onAnaphase,
  onExplode,
  onResetAssembly,
  onSwitchToLab,
}) => {
  const [activeTab, setActiveTab] = useState<StudyTab>('lesson');
  const [missionIdx, setMissionIdx] = useState(() =>
    initialMissionId ? Math.max(0, Math.min(STUDY_MISSIONS.length - 1, initialMissionId - 1)) : 0,
  );
  const [completedIds, setCompletedIds] = useState<number[]>(() => readCompletedMissions());

  const step = STUDY_MISSIONS[missionIdx];
  const quickCard = selectedPart ? STUDY_COMPONENT_CARDS[selectedPart] : null;

  const goToMission = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(STUDY_MISSIONS.length - 1, nextIdx));
    setMissionIdx(clamped);
    const mission = STUDY_MISSIONS[clamped];
    setCompletedIds(markMissionCompleted(mission.id));
    onMissionChange?.(mission.id);
    onApplyMission(mission);
  };

  // Wireless clicker / arrow key support while Presentation Mode is active
  useEffect(() => {
    if (!isPresentationMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToMission(missionIdx + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToMission(missionIdx - 1);
      } else if (e.key === 'Escape') {
        onTogglePresentation?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresentationMode, missionIdx]);

  return (
    <>
      {!open && onOpenPanel && (
        <button
          type="button"
          onClick={onOpenPanel}
          className="hud-surface-subtle fixed z-30 left-3 top-[76px] rounded-full px-3 py-1.5 text-[11px] font-bold cursor-pointer hidden lg:inline-flex items-center gap-1.5"
        >
          Buka Panel
        </button>
      )}
      {/* Left 5-tab study panel (mirrors DNA 3D study-left-card) */}
      {open && (
        <aside
          aria-label="Panduan Belajar Kromosom"
          className="hud-surface fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[60vh] lg:right-auto lg:top-[76px] lg:bottom-4 lg:w-[320px] lg:max-h-none flex flex-col overflow-hidden rounded-2xl"
        >
          <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 border-b border-indigo-500/15">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold tracking-wider uppercase text-indigo-700">
                Mode Belajar SMA
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="hidden lg:inline-flex px-2 py-0.5 rounded-lg hud-card text-[9.5px] font-bold cursor-pointer"
                  aria-label="Sembunyikan panel belajar"
                >
                  Sembunyikan
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
                  aria-label="Tutup panel belajar"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 5-Tab Bar matching DNA 3D StudyOverlay */}
            <div
              className="grid grid-cols-5 gap-1 p-1 rounded-xl hud-card"
              role="tablist"
              aria-label="Tab Belajar"
            >
              {(
                [
                  { key: 'lesson', label: 'Misi' },
                  { key: 'mutation', label: 'Mutasi' },
                  { key: 'builder', label: 'Susun' },
                  { key: 'explore', label: 'Coba' },
                  { key: 'quiz', label: 'Kuis' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                    activeTab === t.key ? 'bg-indigo-600 text-white shadow-sm' : 'hover:opacity-80'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3.5 pr-1.5 mr-1 my-1 pt-2.5 pb-3">

          {/* Tab 1: 6 Guided SMA Missions */}
          {activeTab === 'lesson' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full bg-indigo-600/15 text-indigo-800 text-[10px] font-bold">
                  {step.badge}
                </span>
                <span className="text-[10px] font-semibold hud-muted">
                  {completedIds.length}/{STUDY_MISSIONS.length} selesai
                </span>
              </div>

              <div className="flex gap-1">
                {STUDY_MISSIONS.map((m, i) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-label={`Misi ${m.id}`}
                    onClick={() => goToMission(i)}
                    className={`h-1.5 flex-1 rounded-full cursor-pointer transition-all ${
                      i === missionIdx
                        ? 'bg-indigo-600'
                        : completedIds.includes(m.id)
                          ? 'bg-emerald-500'
                          : 'bg-slate-400/40'
                    }`}
                  />
                ))}
              </div>

              <div>
                <h3 className="text-sm font-extrabold leading-snug">{step.title}</h3>
                <p className="text-[11.5px] leading-relaxed hud-muted mt-1.5">{step.summary}</p>
              </div>

              <div className="hud-card rounded-xl p-2.5 text-[11px] space-y-1.5">
                <p className="leading-snug">
                  <strong className="text-indigo-700">Tips: </strong>
                  {step.tip}
                </p>
                <p className="leading-snug">
                  <strong className="text-violet-700">Fakta Unik: </strong>
                  {step.funFact}
                </p>
              </div>

              {/* Interactive Component Legend Strip (mirrors DNA 3D study-legend-strip) */}
              <div className="flex flex-wrap gap-1 pt-0.5" aria-label="Legenda bagian kromosom">
                {QUICK_INSPECTOR_COMPONENTS.filter(
                  (item) =>
                    item.key !== 'satellite' ||
                    (morphology === 'acrocentric' && mutation !== 'rob_14_21'),
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onFocusPart?.(item.key)}
                    className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      selectedPart === item.key ? 'bg-indigo-600 text-white' : 'hud-card hover:opacity-90'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.code}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => goToMission(missionIdx)}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Terapkan Adegan Misi Ini
              </button>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={missionIdx === 0}
                  onClick={() => goToMission(missionIdx - 1)}
                  className="px-3 py-1.5 rounded-xl hud-card text-[11px] font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Sebelum
                </button>
                <button
                  type="button"
                  disabled={missionIdx === STUDY_MISSIONS.length - 1}
                  onClick={() => goToMission(missionIdx + 1)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  Lanjut <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: Structural Mutation Lab */}
          {activeTab === 'mutation' && (
            <StructuralMutationLab
              mutation={mutation}
              onSelectMutation={onSelectMutation}
              onFocusPart={onFocusPart}
              onSwitchToLab={onSwitchToLab}
            />
          )}

          {/* Tab 3: Karyotype Morphology Builder Game */}
          {activeTab === 'builder' && (
            <KaryotypeBuilderGame
              onLoadSpecimen={(morph, mut) => {
                onSelectMorphology(morph);
                onSelectMutation(mut);
              }}
              onFeedback3D={onBuilderFeedback3D}
            />
          )}

          {/* Tab 4: Free Exploration & iOS Glass Tier */}
          {activeTab === 'explore' && (
            <div className="space-y-3">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
                  Tingkat Kaca iOS
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {GLASS_TIER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeGlassTier(opt.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        glassTier === opt.id ? 'bg-indigo-600 text-white' : 'hud-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
                  Mode Visual
                </p>
                <div className="grid gap-1.5">
                  {VISUAL_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectVisualMode(m.id)}
                      className={`w-full text-left rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                        visualMode === m.id ? 'bg-indigo-600 text-white' : 'hud-card'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
                  Bentuk Kromosom
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'metacentric', label: 'Meta' },
                      { id: 'submetacentric', label: 'Submeta' },
                      { id: 'acrocentric', label: 'Akro+NOR' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectMorphology(item.id)}
                      className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        morphology === item.id ? 'bg-violet-600 text-white' : 'hud-card'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleColorblind}
                className={`w-full py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                  colorblindMode ? 'bg-amber-500 text-slate-950' : 'hud-card'
                }`}
              >
                Palet Okabe-Ito {colorblindMode ? 'ON' : 'OFF'}
              </button>

              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
                  Bandingkan Berdampingan (Split View)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'off', label: 'Tunggal' },
                      { id: 'meta_vs_acro', label: 'Meta vs Akro' },
                      { id: 'normal_vs_mut', label: 'Norm vs Mut' },
                      { id: 'meta_vs_ana', label: 'Meta vs Ana' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => (onChangeCompare ? onChangeCompare(p.id) : onOpenCompare())}
                      className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        comparePreset === p.id ? 'bg-indigo-600 text-white' : 'hud-card'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5">
                {assemblyState === 'assembled' ? (
                  <>
                    <button
                      type="button"
                      onClick={onAnaphase}
                      className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" /> Pisahkan Kromatid (Anafase)
                    </button>
                    <button
                      type="button"
                      onClick={onExplode}
                      className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Expand className="w-3.5 h-3.5" /> Uraikan Bagian
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onResetAssembly}
                    className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Gabungkan Kembali
                  </button>
                )}
              </div>

              {(onToggleAutoRotate || onResetCamera) && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  {onToggleAutoRotate && (
                    <button
                      type="button"
                      onClick={onToggleAutoRotate}
                      className="py-1.5 rounded-xl hud-card text-[10.5px] font-bold cursor-pointer"
                    >
                      {autoRotate ? 'Jeda Putar' : 'Putar Otomatis'}
                    </button>
                  )}
                  {onResetCamera && (
                    <button
                      type="button"
                      onClick={onResetCamera}
                      className="py-1.5 rounded-xl hud-card text-[10.5px] font-bold cursor-pointer"
                    >
                      Reset Kamera
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tab 5: Dynamic 18-Question Quiz Bank & PNG Certificate */}
          {activeTab === 'quiz' && <StudyQuiz activeMorphology={morphology} />}
          </div>
        </aside>
      )}

      {/* Floating 3D Tap Analogy Card (right side, mirrors DNA 3D study quick card) */}
      {quickCard && (
        <aside
          aria-label="Kartu Analogi Komponen"
          className="hud-surface fixed z-30 right-2.5 left-2.5 bottom-[74px] lg:left-auto lg:top-[76px] lg:bottom-auto lg:w-[290px] rounded-2xl p-3.5 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: quickCard.colorHex }}
              />
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold leading-tight truncate">{quickCard.title}</h3>
                <span className="text-[10px] hud-muted block truncate">{quickCard.nickname}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearSelectedPart}
              aria-label="Tutup kartu analogi"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-600/12 text-indigo-800 mb-2">
            {quickCard.pairLabel}
          </span>

          <div className="space-y-1.5 text-[11px] leading-relaxed">
            <p>
              <strong>Analogi: </strong>
              <span className="hud-muted">{quickCard.analogy}</span>
            </p>
            <p>
              <strong>Kenapa Penting: </strong>
              <span className="hud-muted">{quickCard.whyItMatters}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 mt-2.5">
            <button
              type="button"
              onClick={onClearSelectedPart}
              className="py-1.5 rounded-xl hud-card text-[11px] font-bold cursor-pointer"
            >
              Mengerti!
            </button>
            <button
              type="button"
              onClick={onSwitchToLab}
              className="py-1.5 rounded-xl bg-violet-700 hover:bg-violet-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Mode Lab
            </button>
          </div>
        </aside>
      )}

      {/* Floating Presenter Toolbar (mirrors DNA 3D .study-pres-bar during Teacher Presentation Mode) */}
      {isPresentationMode && (
        <div
          role="toolbar"
          aria-label="Kontrol Presentasi"
          className="study-pres-bar hud-surface fixed bottom-4 left-1/2 -translate-x-1/2 z-40 rounded-full px-3 py-1.5 flex items-center gap-2.5 shadow-2xl"
        >
          <button
            type="button"
            disabled={missionIdx === 0}
            onClick={() => goToMission(Math.max(0, missionIdx - 1))}
            className="px-3 py-1 rounded-full hud-card text-[11px] font-bold disabled:opacity-40 cursor-pointer"
          >
            ← Sebelumnya
          </button>
          <span className="text-[11px] font-bold whitespace-nowrap">
            Misi {missionIdx + 1}/{STUDY_MISSIONS.length}: {step.title}
          </span>
          <button
            type="button"
            disabled={missionIdx >= STUDY_MISSIONS.length - 1}
            onClick={() => goToMission(Math.min(STUDY_MISSIONS.length - 1, missionIdx + 1))}
            className="px-3 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
          >
            Lanjut →
          </button>
        </div>
      )}
    </>
  );
};
