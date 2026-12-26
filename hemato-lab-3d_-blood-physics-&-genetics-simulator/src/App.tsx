import React, { useCallback, useEffect, useState } from 'react';
import {
  AboGenotype,
  BLOOD_DATA,
  BloodType,
  BT_ORDER,
  RhGenotype,
  isTransfusionCompatible
} from './data/bloodSystem';
import {
  AboRhdMutationResult,
  BLOOD_STUDY_MISSIONS,
  BloodStudyMission,
} from './data/studyContent';
import { AboMutationLab } from './components/study/AboMutationLab';
import { StudyCellAnalogyToast } from './components/study/StudyCellAnalogyToast';
import {
  BloodSimulationScene,
  CameraCommand,
  SceneViewMode,
  SelectedCellTelemetry,
  SimulationMetrics,
  ZoomPreset
} from './three/BloodSimulationScene';
import { soundEngine } from './utils/soundEngine';
import { GeneticsModal } from './components/GeneticsModal';
import { TransfusionModal } from './components/TransfusionModal';
import { BioscienceModal } from './components/BioscienceModal';
import { TutorialModal } from './components/TutorialModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import {
  ExperienceMode,
  GLASS_LEVEL_OPTIONS,
  GlassLevelType,
  buildBloodPlainNarration,
} from './utils/learningMode';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dna,
  Target,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Crosshair,
  FlaskConical,
  Trophy,
  Compass
} from 'lucide-react';

const EXPERIENCE_MODE_KEY = 'hemato_experience_mode';
const GLASS_LEVEL_KEY = 'hemato_glass_level';

function readStoredMode(): ExperienceMode {
  try {
    const param = new URLSearchParams(window.location.search).get('mode');
    if (param === 'learn' || param === 'lab') return param;
    const saved = localStorage.getItem(EXPERIENCE_MODE_KEY);
    if (saved === 'learn' || saved === 'lab') return saved;
  } catch {
    // ignore storage errors
  }
  return 'learn';
}

function readStoredGlassLevel(): GlassLevelType {
  try {
    const saved = localStorage.getItem(GLASS_LEVEL_KEY);
    if (saved === 'clear' || saved === 'medium' || saved === 'solid') return saved;
  } catch {
    // ignore storage errors
  }
  return 'medium';
}

function hasExplicitModeUrlParam(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get('mode');
    return param === 'learn' || param === 'lab';
  } catch {
    return false;
  }
}

type ShellState = 'title' | 'active' | 'quiz-gameover' | 'quiz-victory';

export default function App() {
  // Game & Simulation Shell State
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(() => readStoredMode());
  const [previewMode, setPreviewMode] = useState<ExperienceMode>(() => readStoredMode());
  const [showModeGate, setShowModeGate] = useState<boolean>(() => !hasExplicitModeUrlParam());
  const [glassLevel, setGlassLevel] = useState<GlassLevelType>(() => readStoredGlassLevel());
  const [shellState, setShellState] = useState<ShellState>(() =>
    hasExplicitModeUrlParam() ? 'active' : 'title'
  );
  const [viewMode, setViewMode] = useState<SceneViewMode>('vessel');
  const [bloodType, setBloodType] = useState<BloodType>('A+');
  const [donorBloodType, setDonorBloodType] = useState<BloodType | null>(null);

  // Reagent states
  const [activeReagents, setActiveReagents] = useState({
    antiA: false,
    antiB: false,
    antiD: false
  });
  const [triggerHemolysis, setTriggerHemolysis] = useState<boolean>(false);
  const [testRunTrigger, setTestRunTrigger] = useState<number>(0);

  // Physics & Shader Sliders
  const [flowSpeedMultiplier, setFlowSpeedMultiplier] = useState<number>(1.0);
  const [shearStressLevel, setShearStressLevel] = useState<number>(0.45);
  const [oxygenationLevel, setOxygenationLevel] = useState<number>(0.95);
  const [showParticleTrails, setShowParticleTrails] = useState<boolean>(true);

  // Optical Zoom & Gesture Navigation
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>('400x');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [showGesturePad, setShowGesturePad] = useState<boolean>(false);

  // Dock Collapse ("Cinema / Zen Mode")
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [dockTab, setDockTab] = useState<'blood' | 'physics' | 'zoom' | 'quiz'>('blood');

  // Mode Belajar Fase 2 State (Guided Missions & ABO/RHD Mutation Mini-Lab)
  const [learnTab, setLearnTab] = useState<'coba' | 'misi' | 'mutasi'>('coba');
  const [missionIdx, setMissionIdx] = useState<number>(0);
  const [completedMissions, setCompletedMissions] = useState<number[]>([]);
  const [labAboGeno, setLabAboGeno] = useState<AboGenotype>('IAi');
  const [labRhGeno, setLabRhGeno] = useState<RhGenotype>('Dd');

  // Audio Mute State
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Modals
  const [openModal, setOpenModal] = useState<'genetics' | 'transfusion' | 'bioscience' | 'tutorial' | null>(null);

  // Live 3D Telemetry
  const [selectedCell, setSelectedCell] = useState<SelectedCellTelemetry | null>(null);
  const [metrics, setMetrics] = useState<SimulationMetrics>({
    meanVelocityUmSec: 420,
    shearRateInverseSec: 145,
    agglutinationIndexPct: 0,
    hemolysisIndexPct: 0,
    activeCrossLinks: 0,
    currentMagnification: 400,
    reynoldsNumber: 78,
    wallShearStressDynCm2: 14.2,
    wallShearStressPa: 1.42,
    bloodViscosityCp: 3.85,
    flowRegime: 'LAMINAR'
  });

  // Clinical Emergency Triage Quiz Game State
  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizMysteryType, setQuizMysteryType] = useState<BloodType>('AB+');
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizStreak, setQuizStreak] = useState<number>(0);
  const [quizRound, setQuizRound] = useState<number>(1);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    guessed: BloodType;
    actual: BloodType;
  } | null>(null);

  // Toggle Audio Mute
  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.muted = next;
  };

  const handleExperienceModeChange = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    setPreviewMode(mode);
    try {
      localStorage.setItem(EXPERIENCE_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleEnterMode = useCallback((mode: ExperienceMode) => {
    handleExperienceModeChange(mode);
    setShowModeGate(false);
    setShellState('active');
    if (mode === 'learn') {
      setIsMuted(true);
      soundEngine.muted = true;
    } else {
      soundEngine.playZoomSound(1);
    }
  }, [handleExperienceModeChange]);

  const handleGlassLevelChange = useCallback((level: GlassLevelType) => {
    setGlassLevel(level);
    try {
      localStorage.setItem(GLASS_LEVEL_KEY, level);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleApplyStudyMission = useCallback((mission: BloodStudyMission) => {
    setQuizActive(false);
    setBloodType(mission.bloodType);
    setDonorBloodType(mission.donorBloodType);
    setViewMode(mission.viewMode);
    setZoomPreset(mission.zoomPreset);
    setActiveReagents(mission.activeReagents);
    setTriggerHemolysis(mission.triggerHemolysis);
    if (mission.runForwardTest) {
      setTestRunTrigger((prev) => prev + 1);
      soundEngine.playDropSound(0);
    } else {
      soundEngine.playZoomSound(1);
    }
    setCompletedMissions((prev) =>
      prev.includes(mission.id) ? prev : [...prev, mission.id],
    );
  }, []);

  const handleApplyAboRhdMutation = useCallback((res: AboRhdMutationResult) => {
    setQuizActive(false);
    setLabAboGeno(res.aboGeno);
    setLabRhGeno(res.rhGeno);
    setBloodType(res.bloodType);
    setDonorBloodType(null);
    setTriggerHemolysis(false);
    setActiveReagents({ antiA: false, antiB: false, antiD: false });
  }, []);

  // Issue Camera Command
  const sendCameraCommand = useCallback(
    (type: CameraCommand['type']) => {
      setCameraCommand({ type, timestamp: performance.now() });
    },
    []
  );

  // Run Full Forward-Typing Agglutination Test
  const handleRunForwardTypingTest = useCallback(() => {
    soundEngine.playDropSound(0);
    soundEngine.playDropSound(0.12);
    soundEngine.playDropSound(0.24);
    setActiveReagents({ antiA: true, antiB: true, antiD: true });
    setTestRunTrigger((prev) => prev + 1);

    const currentBT = quizActive ? quizMysteryType : bloodType;
    const spec = BLOOD_DATA[currentBT];
    if (spec.antigens.length > 0) {
      setTimeout(() => soundEngine.playClumpSound(), 650);
    }
  }, [quizActive, quizMysteryType, bloodType]);

  // Start Clinical Triage Quiz Game
  const startClinicalQuizGame = useCallback(() => {
    const randomBT = BT_ORDER[Math.floor(Math.random() * BT_ORDER.length)];
    setQuizMysteryType(randomBT);
    setBloodType(randomBT);
    setDonorBloodType(null);
    setQuizActive(true);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizRound(1);
    setQuizFeedback(null);
    setViewMode('wells');
    setZoomPreset('100x');
    setDockTab('quiz');
    setShellState('active');
    setActiveReagents({ antiA: true, antiB: true, antiD: true });
    setTestRunTrigger((prev) => prev + 1);
    soundEngine.playDropSound(0);
  }, []);

  // Next Quiz Round
  const nextQuizPatient = useCallback(() => {
    if (quizRound >= 5) {
      setShellState('quiz-victory');
      soundEngine.playQuizFeedback(true);
      return;
    }
    const randomBT = BT_ORDER[Math.floor(Math.random() * BT_ORDER.length)];
    setQuizMysteryType(randomBT);
    setBloodType(randomBT);
    setQuizRound((r) => r + 1);
    setQuizFeedback(null);
    setActiveReagents({ antiA: true, antiB: true, antiD: true });
    setTestRunTrigger((prev) => prev + 1);
    soundEngine.playDropSound(0);
  }, [quizRound]);

  // Submit Quiz Guess
  const submitQuizAnswer = (guess: BloodType) => {
    if (quizFeedback) return;
    const isCorrect = guess === quizMysteryType;
    soundEngine.playQuizFeedback(isCorrect);

    if (isCorrect) {
      setQuizScore((s) => s + 200 + quizStreak * 50);
      setQuizStreak((st) => st + 1);
    } else {
      setQuizStreak(0);
    }
    setQuizFeedback({
      correct: isCorrect,
      guessed: guess,
      actual: quizMysteryType
    });
  };

  // Keyboard Shortcuts (Enter/Space to start on Title Screen, H to toggle dock, Esc to close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shellState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setShellState('active');
        soundEngine.playZoomSound(1);
        return;
      }
      if (e.code === 'KeyH' && openModal === null) {
        setDockCollapsed((prev) => !prev);
      }
      if (e.code === 'Escape') {
        if (openModal !== null) {
          setOpenModal(null);
        } else if (selectedCell !== null) {
          sendCameraCommand('reset');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shellState, openModal, selectedCell, sendCameraCommand]);

  const currentSpec = BLOOD_DATA[bloodType];
  const wellAgglutination = {
    antiA: activeReagents.antiA && currentSpec.antigens.includes('A'),
    antiB: activeReagents.antiB && currentSpec.antigens.includes('B'),
    antiD: activeReagents.antiD && currentSpec.antigens.includes('D')
  };
  const activeVisualTheme: ExperienceMode = showModeGate ? previewMode : experienceMode;
  const isStudyTheme = activeVisualTheme === 'learn';
  const isLearnMode = experienceMode === 'learn';
  const learnNarration = buildBloodPlainNarration(
    bloodType,
    donorBloodType,
    activeReagents,
    triggerHemolysis,
  );
  const modeSwitch = (
    <div
      role="group"
      aria-label="Mode tampilan simulasi"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
    >
      <button
        type="button"
        data-testid="mode-btn-learn"
        aria-pressed={isLearnMode}
        onClick={() => handleExperienceModeChange('learn')}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          isLearnMode
            ? 'bg-emerald-600 text-white'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <BookOpen className="w-3 h-3" aria-hidden="true" />
        <span>Belajar</span>
      </button>
      <button
        type="button"
        data-testid="mode-btn-lab"
        aria-pressed={!isLearnMode}
        onClick={() => handleExperienceModeChange('lab')}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          !isLearnMode
            ? 'bg-sky-600 text-white'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <FlaskConical className="w-3 h-3" aria-hidden="true" />
        <span>Mode Lab</span>
      </button>
    </div>
  );

  return (
    <div
      className={`relative w-screen h-dvh overflow-hidden select-none transition-colors duration-500 ${
        isStudyTheme ? 'theme-study bg-[#dfeff7] text-slate-900' : 'bg-[#080406] text-slate-100'
      }`}
      data-mode={activeVisualTheme}
      data-glass={glassLevel}
    >
      {/* 1. Full-Viewport Isolated Three.js + Cannon.js WebGL Canvas */}
      <BloodSimulationScene
        viewMode={viewMode}
        bloodType={bloodType}
        donorBloodType={donorBloodType}
        activeReagents={activeReagents}
        flowSpeedMultiplier={flowSpeedMultiplier}
        shearStressLevel={shearStressLevel}
        oxygenationLevel={oxygenationLevel}
        triggerHemolysis={triggerHemolysis}
        showParticleTrails={showParticleTrails}
        zoomPreset={zoomPreset}
        testRunTrigger={testRunTrigger}
        cameraCommand={cameraCommand}
        isInspectorOpen={openModal !== null}
        themeMode={activeVisualTheme}
        onSelectCell={setSelectedCell}
        onMetricsUpdate={setMetrics}
      />

      {/* 2. LIVE-PREVIEW MODE SELECT MODAL */}
      {showModeGate && (
        <ModeSelectModal
          selectedMode={previewMode}
          onPreviewMode={setPreviewMode}
          onEnterMode={handleEnterMode}
        />
      )}

      {/* 3. VICTORY MODAL FOR CLINICAL QUIZ GAME (Compact non-blocking grid dialog) */}
      {shellState === 'quiz-victory' && (
        <div className="fixed inset-x-3 top-16 bottom-24 z-50 flex items-center justify-center pointer-events-none">
          <div className="hud-surface max-w-sm w-full rounded-2xl p-4 pointer-events-auto grid grid-cols-12 gap-3 text-center shadow-2xl border border-amber-500/40">
            <div className="col-span-12 flex items-center justify-center gap-2.5">
              <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
              <div className="text-left">
                <h2 className="text-base font-display font-bold text-white">
                  Triage Laboratorium Selesai!
                </h2>
                <p className="text-[11px] text-slate-400">
                  5 sampel uji aglutinasi darah pasien telah dianalisis.
                </p>
              </div>
            </div>

            <div className="col-span-6 p-2.5 rounded-xl bg-black/40 border border-slate-800 font-mono">
              <span className="text-[10px] text-slate-400 block">SKOR TOTAL</span>
              <span className="text-xl font-bold text-amber-400">{quizScore}</span>
            </div>
            <div className="col-span-6 p-2.5 rounded-xl bg-black/40 border border-slate-800 font-mono">
              <span className="text-[10px] text-slate-400 block">STREAK TERBAIK</span>
              <span className="text-xl font-bold text-emerald-400">{quizStreak}x</span>
            </div>

            <button
              onClick={startClinicalQuizGame}
              className="col-span-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs tracking-wider cursor-pointer"
            >
              MAIN LAGI
            </button>
            <button
              onClick={() => {
                setQuizActive(false);
                setShellState('active');
                setDockTab('blood');
              }}
              className="col-span-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-display font-bold text-xs tracking-wider cursor-pointer"
            >
              MODE EKSPLORASI
            </button>
          </div>
        </div>
      )}

      {/* 4. ACTIVE SIMULATION HUD OVERLAY (Pointer-events-none wrapper, >=85% unobstructed viewport) */}
      {shellState === 'active' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
          <div>
            {/* TOP BAR CONTRACT: 3 Zones (Brand | Concise Nav Links | Primary Actions) */}
            <header className="w-full px-3 md:px-5 py-2 hud-surface border-t-0 border-x-0 flex items-center justify-between gap-3 pointer-events-auto">
              {/* Zone 1: Back to Theory + Single-line Brand Wordmark */}
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="../../Simulasi%20Penggolongan%20Darah/Simulasi-Penggolongan-Darah.html?view=theory"
                  title="Kembali ke Mode Belajar Teori Penggolongan Darah ABO & Rh"
                  aria-label="Kembali ke Mode Belajar Teori"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <span aria-hidden="true">←</span>
                  <span className="hidden sm:inline">Teori</span>
                </a>
                <button
                  onClick={() => {
                    setPreviewMode(experienceMode);
                    setShowModeGate(true);
                  }}
                  className="text-sm md:text-base font-display font-bold tracking-wider text-white whitespace-nowrap shrink-0 cursor-pointer"
                  title="Kembali ke pilihan Mode Belajar / Mode Lab"
                >
                  HEMATO-<span className="text-red-500">LAB</span> 3D
                </button>
              </div>

              {/* Zone 2: Concise Single-Line Navigation Links */}
              <nav className="flex items-center gap-2 md:gap-4 text-xs font-medium text-slate-300 overflow-x-auto">
                <button
                  onClick={() => {
                    setViewMode('vessel');
                    setQuizActive(false);
                  }}
                  className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-1.5 rounded ${
                    viewMode === 'vessel' && !quizActive
                      ? 'text-white bg-red-600/20 border-b-2 border-red-500 font-semibold'
                      : ''
                  }`}
                >
                  Aliran Vaskular 3D
                </button>
                <button
                  onClick={() => {
                    setViewMode('wells');
                  }}
                  className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-1.5 rounded ${
                    viewMode === 'wells'
                      ? 'text-white bg-red-600/20 border-b-2 border-red-500 font-semibold'
                      : ''
                  }`}
                >
                  Slide Aglutinasi 3D
                </button>
                <button
                  onClick={() => {
                    setViewMode('inspector');
                    setZoomPreset('10000x');
                  }}
                  className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-1.5 rounded ${
                    viewMode === 'inspector'
                      ? 'text-white bg-red-600/20 border-b-2 border-red-500 font-semibold'
                      : ''
                  }`}
                >
                  Epitop Sel 10.000x
                </button>

                <span className="text-slate-700 hidden sm:inline">|</span>

                <button
                  onClick={() =>
                    setOpenModal((m) => (m === 'genetics' ? null : 'genetics'))
                  }
                  className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-2 rounded-lg border ${
                    openModal === 'genetics'
                      ? 'bg-red-600 text-white border-red-400 font-semibold'
                      : 'border-transparent hover:bg-slate-800/70'
                  }`}
                >
                  Pewarisan Genetik
                </button>
                <button
                  onClick={() =>
                    setOpenModal((m) => (m === 'transfusion' ? null : 'transfusion'))
                  }
                  className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-2 rounded-lg border ${
                    openModal === 'transfusion'
                      ? 'bg-red-600 text-white border-red-400 font-semibold'
                      : 'border-transparent hover:bg-slate-800/70'
                  }`}
                >
                  Matriks Transfusi
                </button>
                <button
                  onClick={() =>
                    setOpenModal((m) => (m === 'bioscience' ? null : 'bioscience'))
                  }
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 px-2 rounded-lg border ${
                    openModal === 'bioscience'
                      ? 'bg-sky-600 text-white border-sky-400 font-semibold'
                      : 'text-sky-300 hover:text-white border-transparent hover:bg-slate-800/70'
                  }`}
                >
                  Struktur PDB/UniProt
                </button>
              </nav>

              {/* Zone 3: Primary Action */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Aktifkan Suara' : 'Bisukan Suara'}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() =>
                    setOpenModal((m) => (m === 'tutorial' ? null : 'tutorial'))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    openModal === 'tutorial'
                      ? 'bg-white text-slate-950'
                      : 'bg-red-600 hover:bg-red-500 text-white'
                  }`}
                >
                  Panduan Lab
                </button>
              </div>
            </header>

            {/* TOP-LEFT COMPACT TELEMETRY & SELECTED CELL LOCK-ON STACK (Leaves Top-Right free for Inspector Panels) */}
            <div className="px-3 md:px-5 pt-2 flex flex-col items-start gap-2 pointer-events-none max-w-xl">
              {/* Compact Biophysical Telemetry Readout */}
              <div className="hud-surface-subtle px-3 py-1.5 rounded-xl text-[11px] font-mono text-slate-300 flex flex-wrap items-center gap-2 pointer-events-auto">
                <span>
                  Sampel:{' '}
                  <strong className="text-white font-display">
                    {quizActive && !quizFeedback ? 'MISTERI (?)' : bloodType}
                  </strong>
                </span>
                {donorBloodType && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>
                      Donor:{' '}
                      <strong className="text-sky-400 font-display">{donorBloodType}</strong> (
                      {isTransfusionCompatible(donorBloodType, bloodType) ? (
                        <span className="text-emerald-400">Aman</span>
                      ) : (
                        <span className="text-red-400">Lisis</span>
                      )}
                      )
                    </span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span>
                  Lensa: <strong className="text-sky-400">{metrics.currentMagnification}x</strong>
                </span>
                <span className="text-slate-600">·</span>
                <span>
                  Aliran: <strong className="text-white">{metrics.meanVelocityUmSec} μm/s</strong>
                </span>
                <span className="text-slate-600">·</span>
                <span>
                  Aglutinasi:{' '}
                  <strong
                    className={
                      metrics.agglutinationIndexPct > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }
                  >
                    {metrics.agglutinationIndexPct}% ({metrics.activeCrossLinks} ikatan)
                  </strong>
                </span>
              </div>

              {/* Selected 3D Cell Card: friendly Analogy in Mode Belajar vs Technical Telemetry in Mode Lab */}
              <AnimatePresence mode="wait">
                {selectedCell && isLearnMode && (
                  <motion.div
                    key={`study-${selectedCell.id}`}
                    initial={{ opacity: 0, y: -10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  >
                    <StudyCellAnalogyToast
                      cell={selectedCell}
                      onClose={() => sendCameraCommand('reset')}
                      onInspectInLab={() => handleExperienceModeChange('lab')}
                    />
                  </motion.div>
                )}
                {selectedCell && !isLearnMode && (
                  <motion.div
                    key={selectedCell.id}
                    initial={{ opacity: 0, y: -10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                    className="hud-surface px-3 py-2 rounded-xl max-w-xs text-[11px] space-y-1 pointer-events-auto border-sky-500/50 relative overflow-hidden"
                  >
                    <motion.div
                      className="absolute inset-0 rounded-xl border border-sky-400/40 pointer-events-none"
                      animate={{ opacity: [0.25, 0.85, 0.25] }}
                      transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <div className="flex items-center justify-between gap-3 relative z-10">
                      <span className="font-display font-bold text-sky-400 flex items-center gap-1.5">
                        <motion.span
                          className="inline-block w-2 h-2 rounded-full bg-sky-400"
                          animate={{ scale: [1, 1.45, 1], opacity: [0.6, 1, 0.6] }}
                          transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                        />
                        LOCK-ON SEL #{selectedCell.id}{' '}
                        {selectedCell.isDonorCell ? '(DONOR)' : '(PASIEN)'}
                      </span>
                      <button
                        onClick={() => sendCameraCommand('reset')}
                        className="text-[10px] font-mono text-slate-400 hover:text-white underline cursor-pointer"
                      >
                        Lepas [Esc]
                      </button>
                    </div>
                    <div className="font-mono text-slate-300 relative z-10">
                      Gol. <strong className="text-white">{selectedCell.bloodType}</strong> · Epitop:{' '}
                      <strong className="text-amber-300">
                        {selectedCell.antigens.length > 0
                          ? selectedCell.antigens.join(', ')
                          : 'H-Antigen Dasar'}
                      </strong>
                    </div>
                    <div className="font-mono text-slate-400 relative z-10">
                      Status:{' '}
                      {selectedCell.isHemolyzed ? (
                        <span className="text-red-400 font-semibold">Lisis Komplemen C5b-9</span>
                      ) : selectedCell.isAgglutinated ? (
                        <span className="text-amber-400 font-semibold">
                          Teraglutinasi ({selectedCell.boundAntibodies.join(' + ')})
                        </span>
                      ) : (
                        <span className="text-emerald-400">Suspensi Bikonkaf Normal</span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* SUBTLE PULSING OPTICAL LOCK-ON HALO RETICLE IN CENTER VIEWPORT */}
          <AnimatePresence>
            {selectedCell && viewMode === 'vessel' && (
              <motion.div
                key={`reticle-${selectedCell.id}`}
                initial={{ opacity: 0, scale: 1.45 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.75 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="fixed inset-0 pointer-events-none flex items-center justify-center z-0"
              >
                <div className="relative flex items-center justify-center">
                  <motion.div
                    className={`w-36 h-36 md:w-44 md:h-44 rounded-full border ${
                      selectedCell.isHemolyzed
                        ? 'border-red-500/35'
                        : selectedCell.isAgglutinated
                        ? 'border-amber-400/35'
                        : 'border-sky-400/35'
                    }`}
                    animate={{
                      scale: [1, 1.08, 1],
                      opacity: [0.3, 0.65, 0.3]
                    }}
                    transition={{
                      duration: 2.1,
                      repeat: Infinity,
                      ease: 'easeInOut'
                    }}
                  />
                  <motion.div
                    className={`absolute w-48 h-48 md:w-56 md:h-56 rounded-full border border-dashed ${
                      selectedCell.isHemolyzed
                        ? 'border-red-500/20'
                        : selectedCell.isAgglutinated
                        ? 'border-amber-400/20'
                        : 'border-sky-400/20'
                    }`}
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 18,
                      repeat: Infinity,
                      ease: 'linear'
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* BOTTOM ZONE: Slide Wells Strip + Gesture Pad + Unified Collapsible Dock */}
          <div className="w-full max-w-[1140px] mx-auto px-3 pb-2.5 flex flex-col items-center pointer-events-none">
            {/* 3D SLIDE WELLS COMPACT STRIP (Anchored neatly above dock when in 'wells' mode) */}
            {viewMode === 'wells' && (
              <div className="w-full max-w-2xl mb-2 grid grid-cols-3 gap-2 text-center pointer-events-none">
                <div className="hud-surface-subtle py-1.5 px-2.5 rounded-xl">
                  <span className="text-[11px] font-display font-bold text-sky-400 block">
                    SUMUR 1: ANTI-A
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      wellAgglutination.antiA ? 'text-red-400' : 'text-slate-400'
                    }`}
                  >
                    {activeReagents.antiA
                      ? wellAgglutination.antiA
                        ? '⊕ AGLUTINASI (+)'
                        : '⊖ NEGATIF (−)'
                      : 'Menunggu Reagen'}
                  </span>
                </div>

                <div className="hud-surface-subtle py-1.5 px-2.5 rounded-xl">
                  <span className="text-[11px] font-display font-bold text-amber-400 block">
                    SUMUR 2: ANTI-B
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      wellAgglutination.antiB ? 'text-red-400' : 'text-slate-400'
                    }`}
                  >
                    {activeReagents.antiB
                      ? wellAgglutination.antiB
                        ? '⊕ AGLUTINASI (+)'
                        : '⊖ NEGATIF (−)'
                      : 'Menunggu Reagen'}
                  </span>
                </div>

                <div className="hud-surface-subtle py-1.5 px-2.5 rounded-xl">
                  <span className="text-[11px] font-display font-bold text-emerald-400 block">
                    SUMUR 3: ANTI-D (Rh)
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      wellAgglutination.antiD ? 'text-red-400' : 'text-slate-400'
                    }`}
                  >
                    {activeReagents.antiD
                      ? wellAgglutination.antiD
                        ? '⊕ POSITIF (Rh+)'
                        : '⊖ NEGATIF (Rh−)'
                      : 'Menunggu Reagen'}
                  </span>
                </div>
              </div>
            )}

            {/* ON-SCREEN GESTURE & GIMBAL TOUCH PAD */}
            {showGesturePad && (
              <div className="mx-auto mb-2 hud-surface p-2.5 rounded-2xl flex items-center gap-3 pointer-events-auto">
                <div className="grid grid-cols-3 gap-1 w-24">
                  <div />
                  <button
                    onClick={() => sendCameraCommand('orbit-up')}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-center font-mono cursor-pointer"
                    title="Orbit Atas"
                  >
                    ▲
                  </button>
                  <div />
                  <button
                    onClick={() => sendCameraCommand('orbit-left')}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-center font-mono cursor-pointer"
                    title="Orbit Kiri"
                  >
                    ◀
                  </button>
                  <button
                    onClick={() => sendCameraCommand('reset')}
                    className="p-1 rounded bg-red-900/60 hover:bg-red-700 text-[10px] text-center font-mono cursor-pointer"
                    title="Reset Kamera"
                  >
                    RST
                  </button>
                  <button
                    onClick={() => sendCameraCommand('orbit-right')}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-center font-mono cursor-pointer"
                    title="Orbit Kanan"
                  >
                    ▶
                  </button>
                  <div />
                  <button
                    onClick={() => sendCameraCommand('orbit-down')}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-center font-mono cursor-pointer"
                    title="Orbit Bawah"
                  >
                    ▼
                  </button>
                  <div />
                </div>

                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => sendCameraCommand('zoom-in')}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <ZoomIn className="w-3 h-3 text-sky-400" /> Perbesar Optik
                  </button>
                  <button
                    onClick={() => sendCameraCommand('zoom-out')}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <ZoomOut className="w-3 h-3 text-sky-400" /> Perkecil Optik
                  </button>
                  <button
                    onClick={() => sendCameraCommand('lock-cell')}
                    className="px-2.5 py-1 rounded-lg bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/40 text-sky-300 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" /> Lock-On Sel 3D
                  </button>
                </div>
              </div>
            )}

            {/* Collapse / Expand Toggle Tab */}
            <div className="flex items-center gap-2 mb-1 pointer-events-auto">
              <button
                onClick={() => setDockCollapsed((c) => !c)}
                className="hud-surface px-3.5 py-1 rounded-t-xl border-b-0 text-[11px] font-mono text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5 text-red-400" /> Tampilkan Kontrol [H]
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5 text-red-400" /> Mode Sinema / Sembunyikan [H]
                  </>
                )}
              </button>

              <button
                onClick={() => setShowGesturePad((g) => !g)}
                className={`hud-surface px-3 py-1 rounded-t-xl border-b-0 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer ${
                  showGesturePad ? 'text-sky-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" /> Gimbal Gestur 3D
              </button>
            </div>

            {!dockCollapsed && isLearnMode && (
              <div
                data-testid="learn-dock"
                className="hud-surface w-full rounded-2xl p-2.5 md:p-3.5 space-y-2.5 max-h-[38vh] sm:max-h-none overflow-y-auto overscroll-contain pointer-events-auto"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2 flex-wrap">
                    {modeSwitch}
                    <div
                      role="group"
                      aria-label="Tingkat transparansi kaca"
                      data-testid="glass-tier-toggle"
                      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                    >
                      {GLASS_LEVEL_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-glass-btn={opt.id}
                          aria-pressed={glassLevel === opt.id}
                          onClick={() => handleGlassLevelChange(opt.id)}
                          className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer whitespace-nowrap ${
                            glassLevel === opt.id
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div
                      role="tablist"
                      aria-label="Menu Mode Belajar"
                      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0"
                    >
                      {([
                        { id: 'coba', label: 'Coba' },
                        { id: 'misi', label: 'Misi (6)' },
                        { id: 'mutasi', label: 'Mutasi' },
                      ] as const).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={learnTab === t.id}
                          data-learn-tab={t.id}
                          onClick={() => setLearnTab(t.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                            learnTab === t.id
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {t.id === 'misi' && <Target className="w-3 h-3" aria-hidden="true" />}
                          {t.id === 'mutasi' && <Dna className="w-3 h-3" aria-hidden="true" />}
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {learnTab === 'coba' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {BT_ORDER.map((bt) => (
                        <button
                          key={bt}
                          type="button"
                          onClick={() => {
                            setBloodType(bt);
                            setDonorBloodType(null);
                            setTriggerHemolysis(false);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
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

                  {learnTab === 'misi' && (
                    <span className="text-[11px] font-mono text-emerald-400 font-semibold whitespace-nowrap">
                      Selesai: {completedMissions.length}/{BLOOD_STUDY_MISSIONS.length}
                    </span>
                  )}
                </div>

                {learnTab === 'coba' && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                    <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiA: !r.antiA }));
                        }}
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
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiB: !r.antiB }));
                        }}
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
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiD: !r.antiD }));
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          activeReagents.antiD
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-900 text-emerald-400 border-slate-800'
                        }`}
                      >
                        {activeReagents.antiD ? '✓ Anti-D' : '+ Anti-D'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('wells');
                          setZoomPreset('100x');
                          handleRunForwardTypingTest();
                        }}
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
                )}

                {learnTab === 'misi' && (() => {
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
                                onClick={() => setMissionIdx(idx)}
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
                        <p className="text-[11px] text-slate-300 leading-snug">
                          {mission.goal}
                        </p>
                      </div>

                      <div className="md:col-span-5 hud-card rounded-xl px-3 py-2 space-y-2">
                        <p className="text-[10.5px] leading-snug text-slate-300">
                          <strong className="text-emerald-400">Inti:</strong> {mission.takeaway}
                        </p>
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            disabled={missionIdx === 0}
                            onClick={() => setMissionIdx((i) => Math.max(0, i - 1))}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-900 text-slate-200 border border-slate-700 text-[10.5px] disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Prev</span>
                          </button>
                          <button
                            type="button"
                            data-testid="apply-mission-btn"
                            onClick={() => handleApplyStudyMission(mission)}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Target className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isDone ? 'Ulangi Misi' : 'Jalankan Misi'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={missionIdx === BLOOD_STUDY_MISSIONS.length - 1}
                            onClick={() =>
                              setMissionIdx((i) => Math.min(BLOOD_STUDY_MISSIONS.length - 1, i + 1))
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
                })()}

                {learnTab === 'mutasi' && (
                  <AboMutationLab
                    aboGeno={labAboGeno}
                    rhGeno={labRhGeno}
                    onChangeGenotype={handleApplyAboRhdMutation}
                    onFocusEpitopes={() => {
                      setViewMode('inspector');
                      setZoomPreset('10000x');
                    }}
                  />
                )}
              </div>
            )}

            {!dockCollapsed && !isLearnMode && (
              <div className="hud-surface w-full rounded-2xl p-2 md:p-3 space-y-2 max-h-[28vh] sm:max-h-none overflow-y-auto overscroll-contain pointer-events-auto">
                {/* Dock Sub-Navigation Tabs + Quick Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {modeSwitch}
                    <button
                      onClick={() => {
                        setDockTab('blood');
                        setQuizActive(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                        dockTab === 'blood'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      1. Sampel &amp; Reagen
                    </button>
                    <button
                      onClick={() => setDockTab('physics')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                        dockTab === 'physics'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      2. Fisika &amp; Shader
                    </button>
                    <button
                      onClick={() => setDockTab('zoom')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                        dockTab === 'zoom'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      3. Lensa &amp; Sel
                    </button>
                    <button
                      onClick={() => {
                        if (!quizActive) startClinicalQuizGame();
                        else setDockTab('quiz');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                        dockTab === 'quiz'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 text-amber-400 hover:bg-slate-800'
                      }`}
                    >
                      4. Kuis Triage
                    </button>
                  </div>

                  {/* Epitope 3D Legend */}
                  <div className="hidden xl:flex items-center gap-3 text-[11px] font-mono text-slate-400">
                    <span>▲ Biru: Antigen A (GalNAc)</span>
                    <span>⬡ Emas: Antigen B (D-Gal)</span>
                    <span>● Hijau: Antigen D (RhD)</span>
                  </div>
                </div>

                {/* TAB 1: BLOOD TYPE & REAGENT DROP CONTROLS */}
                {dockTab === 'blood' && (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    {/* 8 Blood Type Buttons */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-mono text-slate-400 mr-1">Darah:</span>
                      {BT_ORDER.map((bt) => (
                        <button
                          key={bt}
                          onClick={() => {
                            setBloodType(bt);
                            setDonorBloodType(null);
                            setTriggerHemolysis(false);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                            bloodType === bt
                              ? 'bg-red-600 text-white shadow-sm scale-105'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                          }`}
                        >
                          {bt}
                        </button>
                      ))}
                    </div>

                    {/* 3 Reagent Toggles + Forward Typing Run */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiA: !r.antiA }));
                          soundEngine.playDropSound(0);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                          activeReagents.antiA
                            ? 'bg-sky-600 text-white border-sky-400'
                            : 'bg-slate-900 text-sky-400 border-slate-800 hover:border-sky-500/50'
                        }`}
                      >
                        {activeReagents.antiA ? '✓ Serum Anti-A' : '+ Serum Anti-A'}
                      </button>

                      <button
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiB: !r.antiB }));
                          soundEngine.playDropSound(0);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                          activeReagents.antiB
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-amber-400 border-slate-800 hover:border-amber-500/50'
                        }`}
                      >
                        {activeReagents.antiB ? '✓ Serum Anti-B' : '+ Serum Anti-B'}
                      </button>

                      <button
                        onClick={() => {
                          setActiveReagents((r) => ({ ...r, antiD: !r.antiD }));
                          soundEngine.playDropSound(0);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                          activeReagents.antiD
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-900 text-emerald-400 border-slate-800 hover:border-emerald-500/50'
                        }`}
                      >
                        {activeReagents.antiD ? '✓ Serum Anti-D' : '+ Serum Anti-D'}
                      </button>

                      <button
                        onClick={handleRunForwardTypingTest}
                        className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-display font-bold tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FlaskConical className="w-3.5 h-3.5" /> Uji Aglutinasi 3-Sumur
                      </button>

                      {(activeReagents.antiA || activeReagents.antiB || activeReagents.antiD || donorBloodType) && (
                        <button
                          onClick={() => {
                            setActiveReagents({ antiA: false, antiB: false, antiD: false });
                            setDonorBloodType(null);
                            setTriggerHemolysis(false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                        >
                          Bersihkan
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: CANNON.JS HEMODYNAMICS & CUSTOM SHADER PARAMETERS */}
                {dockTab === 'physics' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5 items-center">
                      <div>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-slate-400">Kecepatan Aliran:</span>
                          <span className="text-white font-bold">{flowSpeedMultiplier.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="2.5"
                          step="0.1"
                          value={flowSpeedMultiplier}
                          onChange={(e) => setFlowSpeedMultiplier(parseFloat(e.target.value))}
                          className="w-full accent-red-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-slate-400">Deformasi Geser (Shear):</span>
                          <span className="text-white font-bold">{Math.round(shearStressLevel * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0.0"
                          max="1.0"
                          step="0.05"
                          value={shearStressLevel}
                          onChange={(e) => setShearStressLevel(parseFloat(e.target.value))}
                          className="w-full accent-sky-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-slate-400">Saturasi Oksigen (SpO₂):</span>
                          <span className="text-white font-bold">{Math.round(oxygenationLevel * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0.2"
                          max="1.0"
                          step="0.05"
                          value={oxygenationLevel}
                          onChange={(e) => setOxygenationLevel(parseFloat(e.target.value))}
                          className="w-full accent-emerald-500 cursor-pointer"
                        />
                      </div>

                      <div className="flex flex-col justify-end">
                        <button
                          onClick={() => {
                            setShowParticleTrails((prev) => !prev);
                            soundEngine.playZoomSound(1);
                          }}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            showParticleTrails
                              ? 'bg-sky-600 text-white border-sky-400'
                              : 'bg-slate-900 text-sky-400 border-sky-500/30 hover:bg-slate-800'
                          }`}
                          title="Biru Sian = Aliran Laminar Poiseuille · Oranye/Merah = Pusaran Turbulen & Aglutinasi"
                        >
                          {showParticleTrails ? '✓ Particle Trails: ON' : 'Particle Trails: OFF'}
                        </button>
                      </div>

                      <div className="flex flex-col justify-end">
                        <button
                          onClick={() => {
                            const next = !triggerHemolysis;
                            setTriggerHemolysis(next);
                            if (next) {
                              setActiveReagents({ antiA: true, antiB: true, antiD: true });
                              soundEngine.playLysisAlert();
                            }
                          }}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            triggerHemolysis
                              ? 'bg-red-600 text-white border-red-400'
                              : 'bg-slate-900 text-red-400 border-red-500/30 hover:bg-red-950/50'
                          }`}
                        >
                          {triggerHemolysis
                            ? '⚡ Lisis Komplemen Aktif'
                            : 'Simulasikan Lisis (MAC)'}
                        </button>
                      </div>
                    </div>

                    {/* REAL-TIME HEMODYNAMICS BIOPHYSICS PANEL */}
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-display font-bold text-sky-400 tracking-wider">
                          HEMODYNAMICS
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            metrics.flowRegime === 'TURBULENT'
                              ? 'bg-red-950/80 text-red-400 border border-red-500/40'
                              : metrics.flowRegime === 'TRANSITIONAL'
                              ? 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
                              : 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
                          }`}
                        >
                          {metrics.flowRegime === 'TURBULENT'
                            ? '⚡ TURBULENT / VORTEX'
                            : metrics.flowRegime === 'TRANSITIONAL'
                            ? '≈ TRANSITIONAL FLOW'
                            : 'LAMINAR POISEUILLE'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-slate-300">
                        <div title="Bilangan Reynolds (Re = ρ·v·D / μ) — Mengukur rasio gaya inersia terhadap gaya viskos">
                          <span className="text-slate-400">Reynolds (Re): </span>
                          <strong
                            className={
                              metrics.reynoldsNumber > 310
                                ? 'text-red-400'
                                : metrics.reynoldsNumber > 180
                                ? 'text-amber-300'
                                : 'text-sky-300'
                            }
                          >
                            {metrics.reynoldsNumber}
                          </strong>
                        </div>

                        <span className="text-slate-700">|</span>

                        <div title="Tegangan Geser Dinding Endotel (Wall Shear Stress, τ_w = 4·μ·v / R)">
                          <span className="text-slate-400">Wall Shear Stress (WSS): </span>
                          <strong className="text-amber-300">
                            {metrics.wallShearStressDynCm2.toFixed(1)} dyn/cm²
                          </strong>{' '}
                          <span className="text-slate-500">
                            ({metrics.wallShearStressPa.toFixed(2)} Pa)
                          </span>
                        </div>

                        <span className="text-slate-700">|</span>

                        <div title="Viskositas Darah Non-Newtonian (Model Casson / Carreau-Yasuda dipengaruhi SpO₂, laju geser, dan aglutinasi)">
                          <span className="text-slate-400">Viskositas Darah (μ): </span>
                          <strong className="text-emerald-300">
                            {metrics.bloodViscosityCp.toFixed(2)} cP
                          </strong>{' '}
                          <span className="text-slate-500">(mPa·s)</span>
                        </div>

                        <span className="text-slate-700">|</span>

                        <div title="Laju Geser Vaskular (Shear Rate γ̇)">
                          <span className="text-slate-400">Shear Rate (γ̇): </span>
                          <strong className="text-white">{metrics.shearRateInverseSec} s⁻¹</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: OPTICAL ZOOM PRESETS & CELLULAR GESTURE CONTROLS */}
                {dockTab === 'zoom' && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-slate-400">Perbesaran Mikroskop:</span>
                      {(
                        [
                          { id: '100x', label: '100x Makro Pembuluh' },
                          { id: '400x', label: '400x Suspensi Seluler' },
                          { id: '1000x', label: '1000x Imersi Klaster' },
                          { id: '10000x', label: '10.000x Epitop Molekuler' }
                        ] as { id: ZoomPreset; label: string }[]
                      ).map((z) => (
                        <button
                          key={z.id}
                          onClick={() => {
                            setZoomPreset(z.id);
                            soundEngine.playZoomSound(
                              ['100x', '400x', '1000x', '10000x'].indexOf(z.id)
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                            zoomPreset === z.id
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                          }`}
                        >
                          {z.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => sendCameraCommand('lock-cell')}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" /> Kunci Eritrosit Terdekat
                      </button>
                      <button
                        onClick={() => sendCameraCommand('reset')}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset Sudut Pandang
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 4: CLINICAL TRIAGE QUIZ GAME MODE */}
                {dockTab === 'quiz' && (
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
                            onClick={() => submitQuizAnswer(bt)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white border border-slate-700 text-xs font-mono font-bold transition-colors cursor-pointer"
                          >
                            {bt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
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
                          onClick={nextQuizPatient}
                          className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-display font-bold cursor-pointer"
                        >
                          {quizRound >= 5 ? 'Lihat Hasil Akhir' : 'Pasien Berikutnya →'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. SCIENTIFIC & CLINICAL MODALS */}
      <GeneticsModal
        isOpen={openModal === 'genetics'}
        onClose={() => setOpenModal(null)}
        onSimulateOffspringIn3D={(childBt) => {
          setBloodType(childBt);
          setDonorBloodType(null);
          setViewMode('vessel');
          setZoomPreset('1000x');
          soundEngine.playZoomSound(2);
        }}
      />

      <TransfusionModal
        isOpen={openModal === 'transfusion'}
        onClose={() => setOpenModal(null)}
        currentRecipient={bloodType}
        currentDonor={donorBloodType}
        onRun3DTransfusion={(donor, recipient, compatible) => {
          setBloodType(recipient);
          setDonorBloodType(donor);
          setViewMode('vessel');
          setTriggerHemolysis(!compatible);
          setZoomPreset('400x');
          if (!compatible) {
            soundEngine.playLysisAlert();
          } else {
            soundEngine.playZoomSound(1);
          }
        }}
      />

      <BioscienceModal
        isOpen={openModal === 'bioscience'}
        onClose={() => setOpenModal(null)}
        onFocusEpitopeIn3D={() => {
          setViewMode('inspector');
          setZoomPreset('10000x');
          soundEngine.playZoomSound(3);
        }}
      />

      <TutorialModal
        isOpen={openModal === 'tutorial'}
        onClose={() => setOpenModal(null)}
      />
    </div>
  );
}
