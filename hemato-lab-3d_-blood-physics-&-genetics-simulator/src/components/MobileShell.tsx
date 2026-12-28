import React, { useRef } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  Droplets,
  EyeOff,
  FlaskConical,
  Trophy,
  X,
  ZoomIn,
} from 'lucide-react';
import { BloodType } from '../data/bloodSystem';
import {
  CameraCommand,
  SimulationMetrics,
  ZoomPreset,
} from '../three/BloodSimulationScene';
import { ExperienceMode } from '../utils/learningMode';
import { QualityTier, ScenePerfStats } from '../utils/qualityTier';
import { HematoPipelineResolution, LabDetailMode } from '../three/renderTierConfig';
import { LabExportPayload } from '../utils/labExport';
import { LabBloodTab } from './dock/LabBloodTab';
import { LabExportTab } from './dock/LabExportTab';
import { LabPhysicsTab } from './dock/LabPhysicsTab';
import { LabTriageTab } from './dock/LabTriageTab';
import { LabZoomTab } from './dock/LabZoomTab';
import { LabDockTab, MobileSheetDetent } from './dock/dockTypes';

interface MobileShellProps {
  bloodType: BloodType;
  donorBloodType: BloodType | null;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  flowSpeedMultiplier: number;
  shearStressLevel: number;
  oxygenationLevel: number;
  showParticleTrails: boolean;
  triggerHemolysis: boolean;
  zoomPreset: ZoomPreset;
  metrics: SimulationMetrics;
  qualityTier: QualityTier;
  labDetailMode?: LabDetailMode;
  pipelineInfo?: HematoPipelineResolution | null;
  perfStats: ScenePerfStats | null;
  activeTab: LabDockTab;
  detent: MobileSheetDetent;
  quizActive: boolean;
  quizRound: number;
  quizScore: number;
  quizStreak: number;
  quizFeedback: { correct: boolean; guessed: BloodType; actual: BloodType } | null;
  onDetentChange: (d: MobileSheetDetent) => void;
  onTabChange: (t: LabDockTab) => void;
  onExperienceModeChange: (m: ExperienceMode) => void;
  onSelectBloodType: (bt: BloodType) => void;
  onToggleReagent: (key: 'antiA' | 'antiB' | 'antiD') => void;
  onRunForwardTypingTest: () => void;
  onClearSample: () => void;
  onFlowSpeedChange: (val: number) => void;
  onShearStressChange: (val: number) => void;
  onOxygenationChange: (val: number) => void;
  onToggleParticleTrails: () => void;
  onToggleHemolysis: () => void;
  onQualityTierChange: (tier: QualityTier) => void;
  onLabDetailModeChange?: (mode: LabDetailMode) => void;
  onSelectZoom: (preset: ZoomPreset) => void;
  onCameraCommand: (type: CameraCommand['type']) => void;
  onStartQuiz: () => void;
  onSubmitQuizAnswer: (bt: BloodType) => void;
  onNextQuizPatient: () => void;
  onToggleZen: () => void;
  onSelectView?: (v: 'vessel' | 'wells' | 'inspector') => void;
  onOpenModal?: (m: 'genetics' | 'transfusion' | 'bioscience') => void;
  exportPayload?: LabExportPayload;
  onCaptureCanvasPng?: (scale: 1 | 2) => string;
}

export const MobileShell: React.FC<MobileShellProps> = ({
  bloodType,
  donorBloodType,
  activeReagents,
  flowSpeedMultiplier,
  shearStressLevel,
  oxygenationLevel,
  showParticleTrails,
  triggerHemolysis,
  zoomPreset,
  metrics,
  qualityTier,
  labDetailMode,
  pipelineInfo,
  perfStats,
  activeTab,
  detent,
  quizActive,
  quizRound,
  quizScore,
  quizStreak,
  quizFeedback,
  onDetentChange,
  onTabChange,
  onExperienceModeChange,
  onSelectBloodType,
  onToggleReagent,
  onRunForwardTypingTest,
  onClearSample,
  onFlowSpeedChange,
  onShearStressChange,
  onOxygenationChange,
  onToggleParticleTrails,
  onToggleHemolysis,
  onQualityTierChange,
  onLabDetailModeChange,
  onSelectZoom,
  onCameraCommand,
  onStartQuiz,
  onSubmitQuizAnswer,
  onNextQuizPatient,
  onToggleZen,
  onSelectView,
  onOpenModal,
  exportPayload,
  onCaptureCanvasPng,
}) => {
  const dragStartYRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const openTab = (t: LabDockTab) => {
    if (t === 'quiz' && !quizActive) onStartQuiz();
    else onTabChange(t);
    onDetentChange(t === 'physics' ? 'full' : 'half');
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
      data-testid="mobile-lab-shell"
      data-detent={detent}
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none"
    >
      {detent !== 'closed' && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Panel Mode Lab"
          data-testid="mobile-lab-sheet"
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
            <span className="w-10 h-1 rounded-full bg-white/30" aria-hidden="true" />
            <div className="w-full flex items-center justify-between gap-2 mt-1.5">
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-testid="mode-btn-learn"
                  aria-pressed="false"
                  onClick={() => onExperienceModeChange('learn')}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold text-slate-300"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Belajar</span>
                </button>
                <button
                  type="button"
                  data-testid="mode-btn-lab"
                  aria-pressed="true"
                  onClick={() => onExperienceModeChange('lab')}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold bg-sky-600 text-white"
                >
                  <FlaskConical className="w-3 h-3" aria-hidden="true" />
                  <span>Lab</span>
                </button>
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
                    <button type="button" onClick={() => onOpenModal('bioscience')} className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-900 text-emerald-300 border border-slate-800 whitespace-nowrap shrink-0">PDB</button>
                  </>
                )}
              </div>
            )}
            <div role="tablist" className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800 w-full">
              {([
                { id: 'blood', label: 'Sampel', Icon: Droplets },
                { id: 'physics', label: 'Fisika', Icon: Activity },
                { id: 'zoom', label: 'Lensa', Icon: ZoomIn },
                { id: 'quiz', label: 'Triage', Icon: Trophy },
                { id: 'export', label: 'Ekspor', Icon: Download },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => {
                    if (id === 'quiz' && !quizActive) onStartQuiz();
                    else onTabChange(id);
                  }}
                  className={`flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[10.5px] font-semibold whitespace-nowrap ${
                    activeTab === id
                      ? id === 'quiz'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-red-600 text-white'
                      : 'text-slate-300'
                  }`}
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y p-3">
            {activeTab === 'blood' && (
              <LabBloodTab
                bloodType={bloodType}
                donorBloodType={donorBloodType}
                activeReagents={activeReagents}
                typingReport={exportPayload?.typing}
                onSelectBloodType={onSelectBloodType}
                onToggleReagent={onToggleReagent}
                onRunForwardTypingTest={onRunForwardTypingTest}
                onClearSample={onClearSample}
              />
            )}
            {activeTab === 'physics' && (
              <LabPhysicsTab
                flowSpeedMultiplier={flowSpeedMultiplier}
                shearStressLevel={shearStressLevel}
                oxygenationLevel={oxygenationLevel}
                showParticleTrails={showParticleTrails}
                triggerHemolysis={triggerHemolysis}
                metrics={metrics}
                qualityTier={qualityTier}
                labDetailMode={labDetailMode}
                pipelineInfo={pipelineInfo}
                perfStats={perfStats}
                onFlowSpeedChange={onFlowSpeedChange}
                onShearStressChange={onShearStressChange}
                onOxygenationChange={onOxygenationChange}
                onToggleParticleTrails={onToggleParticleTrails}
                onToggleHemolysis={onToggleHemolysis}
                onQualityTierChange={onQualityTierChange}
                onLabDetailModeChange={onLabDetailModeChange}
              />
            )}
            {activeTab === 'zoom' && (
              <LabZoomTab
                zoomPreset={zoomPreset}
                onSelectZoom={onSelectZoom}
                onCameraCommand={onCameraCommand}
              />
            )}
            {activeTab === 'quiz' && (
              <LabTriageTab
                quizRound={quizRound}
                quizScore={quizScore}
                quizStreak={quizStreak}
                quizFeedback={quizFeedback}
                onSubmitAnswer={onSubmitQuizAnswer}
                onNextPatient={onNextQuizPatient}
              />
            )}
            {activeTab === 'export' && exportPayload && onCaptureCanvasPng && (
              <LabExportTab
                payload={exportPayload}
                onCaptureCanvasPng={onCaptureCanvasPng}
              />
            )}
          </div>
        </section>
      )}

      {detent === 'closed' && (
        <nav
          aria-label="Aksi cepat Mode Lab"
          data-testid="mobile-lab-quick-strip"
          className="mobile-quick-strip hud-surface pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] px-1.5 py-1.5 rounded-2xl flex items-center justify-between gap-1"
        >
          <button
            type="button"
            data-testid="mobile-lab-open-blood"
            onClick={() => openTab('blood')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-bold text-white bg-red-600 rounded-xl whitespace-nowrap"
          >
            <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sampel</span>
          </button>
          <button
            type="button"
            data-testid="mobile-lab-open-physics"
            onClick={() => openTab('physics')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>Fisika</span>
          </button>
          <button
            type="button"
            data-testid="mobile-lab-open-zoom"
            onClick={() => openTab('zoom')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <ZoomIn className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>Lensa</span>
          </button>
          <button
            type="button"
            data-testid="mobile-lab-open-quiz"
            onClick={() => openTab('quiz')}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-200 rounded-xl whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Triage</span>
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
