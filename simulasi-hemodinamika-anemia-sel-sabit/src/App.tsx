import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Eye, Pause, Play, RefreshCw } from 'lucide-react';
import {
  AcousticParameters,
  computeAcousticParameters,
} from './audio/audioMapping';
import { HemodynamicAudioEngine } from './audio/hemodynamicAudio';
import {
  BloodVesselScene,
  CameraPresetId,
  SelectedCellInfo,
} from './scene/BloodVesselScene';
import { ClinicalToast } from './components/ClinicalToast';
import { ControlDock, DockTab } from './components/ControlDock';
import { MobileShell } from './components/MobileShell';
import { MobileStudyShell } from './components/MobileStudyShell';
import { MobileSheetDetent } from './components/dock/dockTypes';
import { GeneticsReferenceView } from './components/GeneticsReferenceView';
import { ModeSelectModal } from './components/ModeSelectModal';
import { StudyCellAnalogyToast } from './components/study/StudyCellAnalogyToast';
import { HbbMutationResult, STUDY_MISSIONS, StudyMission } from './data/studyContent';
import {
  StudyProgress,
  markMissionCompleted,
  readStudyProgress,
  recordQuizResult,
} from './data/studyQuiz';
import { TeacherBar } from './components/teacher/TeacherBar';
import { PresentationOverlay } from './components/teacher/PresentationOverlay';
import {
  buildStudentShareUrl,
  isTeacherUrlEnabled,
  parseSharedClassParams,
} from './utils/teacherMode';
import { QualityTier, ScenePerfStats } from './utils/qualityTier';
import { BloodRenderPipelineTier, LabDetailMode } from './scene/renderTierConfig';
import { SplitViewMode, SPLIT_VIEW_PRESETS } from './utils/splitView';
import { SplitViewOverlay } from './components/SplitViewOverlay';
import { downloadDataUrlPng } from './utils/labExport';
import {
  MicroscopeOverlay,
  MicroscopeOverlayHandle,
  MicroscopeZoom,
} from './components/MicroscopeOverlay';
import {
  CLINICAL_PRESETS,
  HemodynamicMetrics,
  PerfusionStatus,
  SimulationParams,
  TelemetrySample,
  computeHemodynamicMetrics,
} from './simulation/hemodynamics';
import { MorphologyDistribution } from './simulation/morphology';
import {
  OcclusionToastPayload,
  buildOcclusionToastPayload,
  evaluateOcclusionToastTransition,
} from './utils/clinicalToast';
import { evaluateTelemetryHudAlert } from './utils/telemetryHudAlert';
import {
  ExperienceMode,
  GlassLevelType,
  getFriendlyOxygenLabel,
  getFriendlyStatusDisplay,
  getFriendlyViscosityLabel,
} from './utils/learningMode';

const EXPERIENCE_MODE_KEY = 'sickle_experience_mode';
const GLASS_LEVEL_KEY = 'sickle_glass_level';
const QUALITY_TIER_KEY = 'sickle_quality_tier';
const LAB_DETAIL_MODE_KEY = 'sickle_lab_detail_mode';
const OKABE_ITO_KEY = 'sickle_okabe_ito';

function readStoredOkabeIto(): boolean {
  try {
    return localStorage.getItem(OKABE_ITO_KEY) === '1';
  } catch {
    return false;
  }
}

function readStoredQualityTier(): QualityTier {
  try {
    const saved = localStorage.getItem(QUALITY_TIER_KEY);
    if (saved === 'auto' || saved === 'ultra' || saved === 'medium' || saved === 'low') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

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

type AppView = 'simulation' | 'genetics' | 'inheritance';

function getStatusDisplay(status: PerfusionStatus): {
  label: string;
  glyph: string;
  colorClass: string;
} {
  if (status === 'occlusion') {
    return {
      label: 'Krisis Vaso-Oklusi',
      glyph: '✖',
      colorClass: 'text-rose-400',
    };
  }
  if (status === 'impaired') {
    return {
      label: 'Hambatan Parsial',
      glyph: '▲',
      colorClass: 'text-amber-300',
    };
  }
  return {
    label: 'Perfusi Lancar',
    glyph: '●',
    colorClass: 'text-emerald-400',
  };
}

export default function App() {
  const initialShared =
    typeof window !== 'undefined' ? parseSharedClassParams(window.location.search) : { hasShareParams: false };
  const initialPreset = CLINICAL_PRESETS[1]; // Start on Carrier HbAS so both normal biconcave & deformed sickled cells are immediately visible in 3D!
  const initialMissionObj = initialShared.mission ? STUDY_MISSIONS[initialShared.mission - 1] : undefined;
  const initialParams: SimulationParams = initialShared.params
    ? { ...initialPreset.params, ...initialShared.params }
    : initialMissionObj
      ? { ...initialMissionObj.params }
      : initialPreset.params;

  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(() =>
    initialShared.mode ?? readStoredMode(),
  );
  const [previewMode, setPreviewMode] = useState<ExperienceMode>(() =>
    initialShared.mode ?? readStoredMode(),
  );
  const [showModeGate, setShowModeGate] = useState<boolean>(
    () => !hasExplicitModeUrlParam() && !initialShared.hasShareParams,
  );
  const [glassLevel, setGlassLevel] = useState<GlassLevelType>(() => readStoredGlassLevel());
  const [okabeIto, setOkabeIto] = useState<boolean>(() => readStoredOkabeIto());
  const [splitViewMode, setSplitViewMode] = useState<SplitViewMode>('off');
  const [splitLeftMetrics, setSplitLeftMetrics] = useState<HemodynamicMetrics>(() =>
    computeHemodynamicMetrics(SPLIT_VIEW_PRESETS.genotype.leftParams, 0, 0, 104, 0.05),
  );
  const [splitRightMetrics, setSplitRightMetrics] = useState<HemodynamicMetrics>(() =>
    computeHemodynamicMetrics(SPLIT_VIEW_PRESETS.genotype.rightParams, 0, 38, 104, 0.72),
  );
  const [qualityTier, setQualityTier] = useState<QualityTier>(() => readStoredQualityTier());
  const [labDetailMode, setLabDetailMode] = useState<LabDetailMode>(() => {
    try {
      const saved = localStorage.getItem(LAB_DETAIL_MODE_KEY);
      if (saved === 'auto' || saved === 'standard' || saved === 'blender') return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });
  const [activePipeline, setActivePipeline] = useState<BloodRenderPipelineTier>('three_procedural');
  const [perfStats, setPerfStats] = useState<ScenePerfStats | null>(null);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [teacherMode, setTeacherMode] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isTeacherUrlEnabled(window.location.search) : false,
  );
  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [presentationSlideIdx, setPresentationSlideIdx] = useState<number>(
    initialShared.mission ? initialShared.mission - 1 : 0,
  );
  const [activeMissionNumber, setActiveMissionNumber] = useState<number | undefined>(
    initialShared.mission,
  );
  const [studyProgress, setStudyProgress] = useState<StudyProgress>(() => readStudyProgress());
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 768px), (max-height: 500px) and (orientation: landscape)').matches
      : false,
  );
  const [mobileSheetDetent, setMobileSheetDetent] = useState<MobileSheetDetent>('closed');
  const [params, setParams] = useState<SimulationParams>(initialParams);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialShared.params ? null : initialMissionObj ? initialMissionObj.presetId : initialPreset.id,
  );
  const [paused, setPaused] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<AppView>('simulation');
  const [dockTab, setDockTab] = useState<DockTab>('controls');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('perspective');
  const [cutawayOpen, setCutawayOpen] = useState<boolean>(true);
  const [volumetricEnabled, setVolumetricEnabled] = useState<boolean>(true);
  const [microscopeEnabled, setMicroscopeEnabled] = useState<boolean>(false);
  const [microscopeZoom, setMicroscopeZoom] = useState<MicroscopeZoom>(3.5);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [audioVolume, setAudioVolume] = useState<number>(0.72);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<HemodynamicMetrics>(() =>
    computeHemodynamicMetrics(initialParams, 0, 0, 104, 0.3),
  );
  const [acousticParams, setAcousticParams] = useState<AcousticParameters>(() => {
    const initialMetrics = computeHemodynamicMetrics(
      initialParams,
      0,
      0,
      104,
      0.3,
    );
    return computeAcousticParameters({
      bloodPressure: initialParams.bloodPressure,
      flowVelocity: initialMetrics.flowVelocity,
      occlusionPercent: initialMetrics.occlusionPercent,
      effectiveViscosity: initialMetrics.effectiveViscosity,
    });
  });
  const [history, setHistory] = useState<TelemetrySample[]>([]);
  const [selectedCell, setSelectedCell] = useState<SelectedCellInfo | null>(null);
  const [morphology, setMorphology] = useState<MorphologyDistribution>({
    visibleCount: 104,
    biconcaveCount: 68,
    sickledCount: 36,
    biconcavePercent: 65.4,
    sickledPercent: 34.6,
    scopedToViewport: true,
  });
  const [occlusionToast, setOcclusionToast] = useState<OcclusionToastPayload | null>(
    null,
  );

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BloodVesselScene | null>(null);
  const microscopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const microscopeOverlayRef = useRef<MicroscopeOverlayHandle | null>(null);
  const audioEngineRef = useRef<HemodynamicAudioEngine | null>(null);
  const latestParamsRef = useRef<SimulationParams>(initialParams);
  const latestMetricsRef = useRef<HemodynamicMetrics>(metrics);
  const experienceModeRef = useRef<ExperienceMode>(experienceMode);
  experienceModeRef.current = experienceMode;
  const prevPerfusionStatusRef = useRef<PerfusionStatus | null>(metrics.status);
  const toastSequenceRef = useRef<number>(0);

  // Trigger clinical toast once upon entering 'occlusion' and auto-clear on recovery
  useEffect(() => {
    const transition = evaluateOcclusionToastTransition(
      prevPerfusionStatusRef.current,
      metrics.status,
      toastSequenceRef.current,
    );
    prevPerfusionStatusRef.current = metrics.status;

    if (transition.action === 'show') {
      toastSequenceRef.current = transition.nextId;
      setOcclusionToast(
        buildOcclusionToastPayload(transition.nextId, latestMetricsRef.current),
      );
    } else if (transition.action === 'clear') {
      setOcclusionToast(null);
    }
  }, [metrics.status]);

  const syncAudioHemodynamics = useCallback(
    (nextParams: SimulationParams, nextMetrics: HemodynamicMetrics) => {
      const acousticInput = {
        bloodPressure: nextParams.bloodPressure,
        flowVelocity: nextMetrics.flowVelocity,
        occlusionPercent: nextMetrics.occlusionPercent,
        effectiveViscosity: nextMetrics.effectiveViscosity,
      };
      const computed = audioEngineRef.current
        ? audioEngineRef.current.updateHemodynamics(acousticInput)
        : computeAcousticParameters(acousticInput);
      setAcousticParams(computed);
    },
    [],
  );

  // Initialize Web Audio API hemodynamic engine once and clean up on unmount
  useEffect(() => {
    const initialMetrics = latestMetricsRef.current;
    const engine = new HemodynamicAudioEngine({
      bloodPressure: latestParamsRef.current.bloodPressure,
      flowVelocity: initialMetrics.flowVelocity,
      occlusionPercent: initialMetrics.occlusionPercent,
      effectiveViscosity: initialMetrics.effectiveViscosity,
    });
    audioEngineRef.current = engine;

    return () => {
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  // Mount Three.js WebGL scene ONCE outside React state re-renders
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = new BloodVesselScene(mountEl, latestParamsRef.current, {
      onTelemetryUpdate: (nextMetrics, nextHistory, nextSelected, nextMorphology) => {
        latestMetricsRef.current = nextMetrics;
        setMetrics(nextMetrics);
        setHistory(nextHistory);
        setSelectedCell(nextSelected);
        setMorphology(nextMorphology);
        syncAudioHemodynamics(latestParamsRef.current, nextMetrics);
      },
      onCellSelected: (cell) => {
        setSelectedCell(cell);
        if (cell && experienceModeRef.current === 'lab') {
          setDockTab('inspector');
          setDockCollapsed(false);
          setMobileSheetDetent((prev) => (prev === 'closed' ? 'half' : prev));
        }
      },
      onPerfUpdate: (perf) => {
        setPerfStats(perf);
      },
      onSplitTelemetryUpdate: (left, right) => {
        setSplitLeftMetrics(left);
        setSplitRightMetrics(right);
      },
      onMicroscopeCellChange: (cell, scaleBarMicrons) => {
        microscopeOverlayRef.current?.updateCellAndScale(cell, scaleBarMicrons);
      },
      onMicroscopeCursorMove: (cursor) => {
        microscopeOverlayRef.current?.updateCursor(cursor);
      },
      onWebGLError: (message) => {
        setWebglError(message);
      },
      onPipelineChange: (pipeline) => {
        setActivePipeline(pipeline);
      },
    });
    sceneRef.current = controller;
    controller.setThemeMode(showModeGate ? previewMode : experienceMode, true);
    controller.setLabDetailMode(labDetailMode);
    controller.setQualityTier(qualityTier);
    controller.setOkabeIto(okabeIto);

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, [syncAudioHemodynamics]);

  // Track mobile breakpoint (<= 768px OR short phone landscape <= 500px tall) reactively
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px), (max-height: 500px) and (orientation: landscape)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Sync adaptive quality tier with Three.js renderer
  useEffect(() => {
    sceneRef.current?.setQualityTier(qualityTier);
  }, [qualityTier]);

  useEffect(() => {
    sceneRef.current?.setLabDetailMode(labDetailMode);
  }, [labDetailMode]);

  const handleLabDetailModeChange = useCallback((mode: LabDetailMode) => {
    setLabDetailMode(mode);
    try {
      localStorage.setItem(LAB_DETAIL_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Sync Okabe-Ito colorblind-safe erythrocyte shader uniform
  useEffect(() => {
    sceneRef.current?.setOkabeIto(okabeIto);
  }, [okabeIto]);

  const handleToggleOkabeIto = useCallback(() => {
    setOkabeIto((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(OKABE_ITO_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleSplitViewChange = useCallback((mode: SplitViewMode) => {
    setSplitViewMode(mode);
    sceneRef.current?.setSplitViewMode(mode);
    if (mode !== 'off') {
      // Auto-collapse dock & bottom sheet so both vessels are unobstructed
      setDockCollapsed(true);
      setMobileSheetDetent('closed');
      setMicroscopeEnabled(false);
    }
  }, []);

  const handleApplyClinicalPresetParams = useCallback(
    (nextParams: SimulationParams) => {
      setActivePresetId(null);
      latestParamsRef.current = nextParams;
      setParams(nextParams);
      sceneRef.current?.transitionToParams(nextParams, 0.9);
      syncAudioHemodynamics(nextParams, latestMetricsRef.current);
    },
    [syncAudioHemodynamics],
  );

  const handleExportPng = useCallback((scale: 1 | 2) => {
    const dataUrl = sceneRef.current?.captureCanvasDataUrl(scale);
    if (dataUrl) {
      downloadDataUrlPng(dataUrl, scale);
    }
  }, []);

  // Shift 3D camera sub-window (`setViewOffset`) so the vessel stays centered in unobstructed space
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (showModeGate || activeView !== 'simulation' || zenMode || splitViewMode !== 'off') {
      scene.setViewportInsets(0, 0);
      return;
    }

    if (presentationMode) {
      scene.setViewportInsets(0, Math.min(230, Math.round(window.innerHeight * 0.28)));
      return;
    }

    const computeAndApply = () => {
      const h = window.innerHeight;
      if (isMobileViewport) {
        const isShortLandscape = h <= 500 && window.innerWidth > h;
        const topPx = isShortLandscape ? 82 : 96;
        let bottomPx = isShortLandscape ? 60 : 68;
        if (mobileSheetDetent === 'half') {
          bottomPx = isShortLandscape
            ? Math.round(Math.min(h * 0.58, 224))
            : Math.round(Math.min(h * 0.46, 380));
        } else if (mobileSheetDetent === 'full') {
          bottomPx = isShortLandscape
            ? Math.round(Math.min(h * 0.82, 310))
            : Math.round(Math.min(h * 0.72, 560));
        }
        scene.setViewportInsets(topPx, bottomPx);
      } else {
        const topPx = 108;
        const bottomPx = dockCollapsed ? 48 : Math.min(300, Math.round(h * 0.34));
        scene.setViewportInsets(topPx, bottomPx);
      }
    };

    computeAndApply();
    window.addEventListener('resize', computeAndApply);
    return () => window.removeEventListener('resize', computeAndApply);
  }, [showModeGate, activeView, zenMode, presentationMode, splitViewMode, isMobileViewport, mobileSheetDetent, dockCollapsed]);

  const handleQualityTierChange = useCallback((tier: QualityTier) => {
    setQualityTier(tier);
    try {
      localStorage.setItem(QUALITY_TIER_KEY, tier);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleToggleZen = useCallback(() => {
    setZenMode((prev) => !prev);
  }, []);

  // Synchronize live 3D studio lighting theme with Mode Belajar (bright clinical) vs Mode Lab (darkfield)
  const activeVisualTheme: ExperienceMode = showModeGate ? previewMode : experienceMode;
  useEffect(() => {
    sceneRef.current?.setThemeMode(activeVisualTheme);
  }, [activeVisualTheme]);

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
    if (mode === 'learn' && audioEngineRef.current?.isEnabled()) {
      void audioEngineRef.current.setEnabled(false).then((active) => setAudioEnabled(active));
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

  const microscopeStateRef = useRef({
    activeView,
    microscopeEnabled,
    microscopeZoom,
  });
  microscopeStateRef.current = {
    activeView,
    microscopeEnabled,
    microscopeZoom,
  };

  // Synchronize optical magnification lens state & target canvas with Three.js scene
  useEffect(() => {
    const active = activeView === 'simulation' && microscopeEnabled;
    sceneRef.current?.setMicroscopeConfig(
      active,
      microscopeZoom,
      active ? microscopeCanvasRef.current : null,
    );
  }, [activeView, microscopeEnabled, microscopeZoom]);

  const handleMicroscopeCanvasReady = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      microscopeCanvasRef.current = canvas;
      const state = microscopeStateRef.current;
      const active =
        state.activeView === 'simulation' &&
        state.microscopeEnabled &&
        Boolean(canvas);
      sceneRef.current?.setMicroscopeConfig(active, state.microscopeZoom, canvas);
    },
    [],
  );

  const handleToggleMicroscope = useCallback(() => {
    setMicroscopeEnabled((prev) => !prev);
  }, []);

  const handleCloseMicroscope = useCallback(() => {
    setMicroscopeEnabled(false);
  }, []);

  const handleDismissToast = useCallback(() => {
    setOcclusionToast(null);
  }, []);

  const handleOpenChartsFromToast = useCallback(() => {
    setExperienceMode('lab');
    setDockTab('charts');
    setDockCollapsed(false);
  }, []);

  const handleOpenGenetics = useCallback(() => {
    setActiveView('genetics');
  }, []);

  const handleToggleCollapsed = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const handleToggleAudio = useCallback(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    const target = !engine.isEnabled();
    void engine.setEnabled(target).then((active) => {
      setAudioEnabled(active);
    });
  }, []);

  const handleAudioVolumeChange = useCallback((vol: number) => {
    setAudioVolume(vol);
    audioEngineRef.current?.setVolume(vol);
  }, []);

  // Keyboard shortcuts (simulation view only, guarded against modifiers & interactive elements)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showModeGate || activeView !== 'simulation') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          target.isContentEditable ||
          target.closest('[role="tab"], [role="slider"], button, input, textarea, select')
        ) {
          return;
        }
      }

      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
        return;
      }

      if (e.shiftKey && (e.key === 'G' || e.key === 'g')) {
        e.preventDefault();
        setTeacherMode((prev) => !prev);
        return;
      }

      if (presentationMode) {
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        if (isMobileViewport) {
          setMobileSheetDetent((prev) => (prev === 'closed' ? 'half' : 'closed'));
        } else {
          setDockCollapsed((prev) => !prev);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleAudio();
      } else if (e.key === 'z' || e.key === 'Z') {
        setMicroscopeEnabled((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          sceneRef.current?.setPaused(next);
          audioEngineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModeGate, activeView, zenMode, presentationMode, isMobileViewport, handleToggleAudio]);

  const handleParamChange = useCallback(
    <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
      setActivePresetId(null);
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        latestParamsRef.current = next;
        sceneRef.current?.setParams(next);
        syncAudioHemodynamics(next, latestMetricsRef.current);
        return next;
      });
    },
    [syncAudioHemodynamics],
  );

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = CLINICAL_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setActivePresetId(preset.id);
      latestParamsRef.current = preset.params;
      setParams(preset.params);
      if (experienceModeRef.current === 'learn') {
        sceneRef.current?.transitionToParams(preset.params, 1.0);
      } else {
        sceneRef.current?.setParams(preset.params);
      }
      syncAudioHemodynamics(preset.params, latestMetricsRef.current);
    },
    [syncAudioHemodynamics],
  );

  const handleApplyMission = useCallback(
    (mission: StudyMission) => {
      setActiveMissionNumber(mission.id);
      setPresentationSlideIdx(Math.max(0, mission.id - 1));
      setStudyProgress((prev) => markMissionCompleted(prev, mission.id));
      setActivePresetId(mission.presetId);
      latestParamsRef.current = mission.params;
      setParams(mission.params);
      setActiveCamera(mission.camera);
      sceneRef.current?.setCameraPreset(mission.camera);
      sceneRef.current?.transitionToParams(mission.params, 1.05);
      syncAudioHemodynamics(mission.params, latestMetricsRef.current);
    },
    [syncAudioHemodynamics],
  );

  const handleRecordQuiz = useCallback((correctCount: number, totalCount: number) => {
    setStudyProgress((prev) => recordQuizResult(prev, correctCount, totalCount));
  }, []);

  const handleCopyClassLink = useCallback(async (): Promise<boolean> => {
    const shareUrl = buildStudentShareUrl(
      window.location.origin,
      window.location.pathname,
      {
        mode: experienceModeRef.current,
        params: latestParamsRef.current,
        missionNumber: activeMissionNumber,
      },
    );
    try {
      await navigator.clipboard.writeText(shareUrl);
      return true;
    } catch {
      window.prompt('Salin tautan kelas untuk siswa:', shareUrl);
      return true;
    }
  }, [activeMissionNumber]);

  const handleStartPresentation = useCallback(() => {
    setActiveView('simulation');
    setZenMode(false);
    setPresentationMode(true);
    const mission = STUDY_MISSIONS[presentationSlideIdx] ?? STUDY_MISSIONS[0];
    handleApplyMission(mission);
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore fullscreen permission errors
    }
  }, [presentationSlideIdx, handleApplyMission]);

  const handleExitPresentation = useCallback(() => {
    setPresentationMode(false);
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore fullscreen errors
    }
  }, []);

  const handleApplyHbbMutation = useCallback(
    (res: HbbMutationResult) => {
      setActivePresetId(res.codingDna === 'GAG' ? 'normal' : res.codingDna === 'GTG' ? 'crisis' : null);
      latestParamsRef.current = res.simParams;
      setParams(res.simParams);
      sceneRef.current?.transitionToParams(res.simParams, 1.05);
      syncAudioHemodynamics(res.simParams, latestMetricsRef.current);
    },
    [syncAudioHemodynamics],
  );

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      sceneRef.current?.setPaused(next);
      audioEngineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setActiveCamera(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleToggleCutaway = useCallback(() => {
    setCutawayOpen((prev) => {
      const next = !prev;
      sceneRef.current?.setCutawayOpen(next);
      return next;
    });
  }, []);

  const handleToggleVolumetric = useCallback(() => {
    setVolumetricEnabled((prev) => {
      const next = !prev;
      sceneRef.current?.setVolumetricEnabled(next);
      return next;
    });
  }, []);

  const handleResetFlow = useCallback(() => {
    sceneRef.current?.resetFlow();
  }, []);

  const handleClearSelectedCell = useCallback(() => {
    sceneRef.current?.selectCellById(null);
  }, []);

  const handleHbsCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
    sceneRef.current?.setHbsPreviewCanvas(canvas);
  }, []);

  const handleTetramerCanvasReady = useCallback(
    (canvas: HTMLCanvasElement | null, variant: 'HbAA' | 'HbSS') => {
      sceneRef.current?.setTetramerPreview(canvas, variant);
    },
    [],
  );

  const handleRotateTetramer = useCallback((deltaX: number, deltaY: number) => {
    sceneRef.current?.rotateTetramerBy(deltaX, deltaY);
  }, []);

  const isLearnMode = experienceMode === 'learn';
  const isStudyTheme = activeVisualTheme === 'learn';
  const statusInfo = getStatusDisplay(metrics.status);
  const friendlyStatus = getFriendlyStatusDisplay(metrics.status);
  const isVasoOcclusionCrisis =
    activeView === 'simulation' && metrics.status === 'occlusion';
  const hudAlert = evaluateTelemetryHudAlert({
    status: metrics.status,
    systolicPressure: params.bloodPressure,
    instantPressure: metrics.instantPressure,
  });

  const hudWidthConstraintClass =
    microscopeEnabled && occlusionToast
      ? 'xl:max-w-[calc(100vw-736px)]'
      : occlusionToast
        ? 'xl:max-w-[calc(100vw-430px)]'
        : microscopeEnabled
          ? 'xl:max-w-[calc(100vw-360px)]'
          : 'xl:max-w-[calc(100vw-48px)]';

  return (
    <div
      className={`relative w-screen h-dvh overflow-hidden transition-colors duration-500 ${
        isStudyTheme
          ? 'theme-study bg-[#dfeff7] text-slate-900'
          : 'bg-[#090306] text-slate-100'
      }`}
      data-mode={activeVisualTheme}
      data-palette={okabeIto ? 'okabe' : 'standard'}
      data-glass={glassLevel}
      data-state={paused ? 'paused' : 'running'}
      data-perfusion={metrics.status}
      data-audio={audioEnabled ? 'on' : 'off'}
      data-microscope={microscopeEnabled ? 'on' : 'off'}
    >
      {/* Isolated Full-Bleed Three.js WebGL Viewport */}
      <div
        ref={canvasMountRef}
        data-testid="three-canvas-container"
        className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing select-none touch-none"
      />

      {/* Graceful Indonesian WebGL Error Fallback Card */}
      {activeView === 'simulation' && webglError && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="webgl-error-fallback"
          className="fixed inset-0 z-30 flex items-center justify-center px-4 bg-[#090306]/85 backdrop-blur-md"
        >
          <div className="glass-surface glass-surface-crimson max-w-md w-full rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-300" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-display font-semibold text-white">
                  Render 3D WebGL Tidak Tersedia
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Perangkat atau peramban Anda gagal menginisialisasi konteks grafis WebGL untuk
                  simulasi pembuluh darah 3D. Anda tetap dapat membaca materi Analisis Genetik HBB
                  atau memuat ulang halaman.
                </p>
              </div>
            </div>
            <div className="glass-well rounded-xl px-3 py-2 text-[11px] font-mono text-rose-200 break-words">
              {webglError}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveView('genetics')}
                className="min-h-[44px] lg:min-h-0 px-3.5 py-2 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors"
              >
                Buka Analisis Genetik
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Muat Ulang Simulasi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Red Pulsing Urgency Glow Framing the Three.js Viewport During Vaso-Occlusion Crisis */}
      <div
        aria-hidden="true"
        data-testid="vaso-occlusion-glow"
        data-active={isVasoOcclusionCrisis ? 'true' : 'false'}
        className={`fixed top-[calc(3rem+env(safe-area-inset-top))] sm:top-[calc(3.5rem+env(safe-area-inset-top))] inset-x-0 bottom-0 z-10 pointer-events-none transition-opacity duration-500 ${
          isVasoOcclusionCrisis ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          data-paused={paused ? 'true' : 'false'}
          className={`w-full h-full ${isVasoOcclusionCrisis ? 'vaso-occlusion-glow' : ''}`}
        />
      </div>

      {/* Clean 3-Zone Frosted Glass Top Navigation Bar */}
      {!showModeGate && !zenMode && !presentationMode && (
      <header className="glass-topbar fixed top-0 left-0 right-0 z-40 min-h-[calc(3rem+env(safe-area-inset-top))] sm:min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-1.5 sm:gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark + Back link to 7-step Theory */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <a
            href="../../Simulasi%20Mutasi%20Genetik/Simulasi-Anemia-Sel-Sabit.html?view=theory"
            title="Kembali ke Mode Belajar Teori 7 Langkah"
            aria-label="Kembali ke Mode Belajar Teori"
            className="min-h-[34px] sm:min-h-[36px] inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-[10.5px] sm:text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden sm:inline">Teori</span>
          </a>
          <h1 className="text-[12.5px] sm:text-base font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Sickle-Mut 3D
          </h1>
          {!isLearnMode && (
            <span
              data-testid="pipeline-badge"
              className={`hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[9.5px] font-semibold tracking-wider border whitespace-nowrap ${
                activePipeline === 'blender_hd'
                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                  : 'border-white/20 bg-white/8 text-slate-300'
              }`}
              title={
                activePipeline === 'blender_hd'
                  ? 'Jalur aset GLB Blender 5.2.3 LTS aktif'
                  : 'Jalur geometri prosedural Three.js murni'
              }
            >
              {activePipeline === 'blender_hd' ? 'BLENDER HD' : 'THREE.JS'}
            </span>
          )}
        </div>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-1.5 sm:gap-3 lg:gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0"
        >
          <button
            type="button"
            aria-current={activeView === 'simulation' ? 'page' : undefined}
            onClick={() => setActiveView('simulation')}
            className={`min-h-[38px] sm:min-h-[44px] lg:min-h-0 px-1 sm:px-1.5 text-[11px] sm:text-xs lg:text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
              activeView === 'simulation'
                ? 'border-rose-500 text-white'
                : 'border-transparent text-slate-300/90 hover:text-white'
            }`}
          >
            <span className="lg:hidden">3D</span>
            <span className="hidden lg:inline">Simulasi 3D</span>
          </button>
          <button
            type="button"
            aria-current={activeView === 'genetics' ? 'page' : undefined}
            onClick={() => setActiveView('genetics')}
            className={`min-h-[38px] sm:min-h-[44px] lg:min-h-0 px-1 sm:px-1.5 text-[11px] sm:text-xs lg:text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
              activeView === 'genetics'
                ? 'border-rose-500 text-white'
                : 'border-transparent text-slate-300/90 hover:text-white'
            }`}
          >
            <span className="lg:hidden">Genetik</span>
            <span className="hidden lg:inline">Analisis Genetik HBB</span>
          </button>
          <button
            type="button"
            aria-current={activeView === 'inheritance' ? 'page' : undefined}
            onClick={() => setActiveView('inheritance')}
            className={`min-h-[38px] sm:min-h-[44px] lg:min-h-0 px-1 sm:px-1.5 text-[11px] sm:text-xs lg:text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
              activeView === 'inheritance'
                ? 'border-rose-500 text-white'
                : 'border-transparent text-slate-300/90 hover:text-white'
            }`}
          >
            <span className="lg:hidden">Pewarisan</span>
            <span className="hidden lg:inline">Pewarisan &amp; Malaria</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            aria-pressed={paused}
            onClick={handleTogglePause}
            className="min-h-[36px] sm:min-h-[44px] lg:min-h-0 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-white bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_16px_-2px_rgba(244,63,94,0.45)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
          >
            {paused ? (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lanjutkan</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Jeda</span>
              </>
            )}
          </button>
        </div>
      </header>
      )}

      {/* Non-Overlapping Coordinated Top Overlay Layer (Mobile Flow Stack / Tablet 2-Col Top-Left + Top-Right / Desktop 3-Zone) */}
      {!showModeGate && !zenMode && !presentationMode && splitViewMode === 'off' && activeView === 'simulation' && (
        <div
          data-testid="top-overlay-layer"
          className="fixed top-[calc(56px+env(safe-area-inset-top))] sm:top-[calc(64px+env(safe-area-inset-top))] xl:top-[calc(68px+env(safe-area-inset-top))] inset-x-3 sm:inset-x-4 md:inset-x-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-3 xl:block pointer-events-none"
        >
          {/* Left Column: Telemetry HUD + Clinical Toast (Tablet 640-1279px) */}
          <div className="contents sm:flex sm:flex-col sm:gap-2 sm:items-start sm:min-w-0 sm:flex-1 xl:contents">
            {/* Telemetry HUD */}
            <aside
              aria-label="Ringkasan telemetri hemodinamika langsung"
              className={`order-1 relative z-20 pointer-events-none max-w-full xl:fixed xl:top-[calc(68px+env(safe-area-inset-top))] xl:left-6 xl:z-20 ${hudWidthConstraintClass}`}
            >
              <div
                data-testid="telemetry-hud"
                data-alert={hudAlert.mode}
                data-pulsing={hudAlert.shouldPulse ? 'true' : 'false'}
                data-paused={paused ? 'true' : 'false'}
                className="glass-hud inline-flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5 sm:gap-y-1 px-2.5 sm:px-3.5 py-1 sm:py-2 rounded-xl text-[10.5px] sm:text-xs transition-colors duration-300 max-w-full"
              >
                {hudAlert.shouldPulse && (
                  <span
                    aria-hidden="true"
                    data-testid="telemetry-hud-pulse"
                    data-alert={hudAlert.mode}
                    data-paused={paused ? 'true' : 'false'}
                    style={{ animationDuration: `${hudAlert.pulseDurationSec}s` }}
                    className="hud-alert-pulse"
                  />
                )}
                {isLearnMode ? (
                  <>
                    <span className={`relative z-10 font-medium whitespace-nowrap ${friendlyStatus.colorClass}`}>
                      <span aria-hidden="true">{friendlyStatus.glyph}</span> {friendlyStatus.badge}
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22" />
                    <span className="relative z-10 text-slate-100 whitespace-nowrap">
                      <span className="text-slate-200/80 mr-1">Darah:</span>
                      <span className="font-medium text-amber-300">
                        {getFriendlyViscosityLabel(metrics.effectiveViscosity)}
                      </span>
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22 hidden sm:inline-block" />
                    <span className="relative z-10 text-slate-100 whitespace-nowrap hidden sm:inline">
                      <span className="text-slate-200/80 mr-1">Oksigen:</span>
                      <span
                        className={`font-medium ${
                          params.oxygenSaturation < 80
                            ? 'text-rose-300'
                            : params.oxygenSaturation < 92
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {getFriendlyOxygenLabel(params.oxygenSaturation)}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className={`relative z-10 font-medium whitespace-nowrap ${statusInfo.colorClass}`}>
                      <span aria-hidden="true">{statusInfo.glyph}</span> {statusInfo.label}
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22" />
                    <span className="relative z-10 font-mono text-slate-100 whitespace-nowrap">
                      <span className="text-slate-200/80 font-sans font-normal mr-1">Aliran</span>
                      {metrics.flowVelocity.toFixed(1)} mm/s
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22" />
                    <span className="relative z-10 font-mono text-amber-300 whitespace-nowrap">
                      <span className="text-slate-200/80 font-sans font-normal mr-1">Viskositas</span>
                      {metrics.effectiveViscosity.toFixed(2)} cP
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22 hidden sm:inline-block" />
                    <span className="relative z-10 font-mono text-rose-300 whitespace-nowrap hidden sm:inline">
                      <span className="text-slate-200/80 font-sans font-normal mr-1">Oklusi</span>
                      {metrics.occlusionPercent.toFixed(1)}%
                    </span>
                    <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22 hidden md:inline-block" />
                    <span
                      className={`relative z-10 font-mono whitespace-nowrap hidden md:inline ${
                        hudAlert.isHighBloodPressure
                          ? 'text-amber-300 font-semibold'
                          : 'text-sky-300'
                      }`}
                    >
                      {hudAlert.isHighBloodPressure && (
                        <span aria-hidden="true" className="mr-1">
                          ▲
                        </span>
                      )}
                      {metrics.instantPressure.toFixed(0)} mmHg
                    </span>
                    {audioEnabled && (
                      <>
                        <span aria-hidden="true" className="relative z-10 w-px h-3.5 bg-white/22 hidden lg:inline-block" />
                        <span className="relative z-10 font-mono text-emerald-300 whitespace-nowrap hidden lg:inline">
                          {Math.round(acousticParams.bpm)} BPM · {Math.round(acousticParams.flowCenterHz)} Hz
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>
            </aside>

            {occlusionToast && (
              <div className="order-3 sm:order-2 w-full sm:w-auto max-w-full xl:contents">
                <ClinicalToast
                  toast={occlusionToast}
                  metrics={metrics}
                  shiftLeftForMicroscope={microscopeEnabled}
                  onDismiss={handleDismissToast}
                  onOpenCharts={handleOpenChartsFromToast}
                  onResetFlow={handleResetFlow}
                />
              </div>
            )}
          </div>

          {/* Right Column: Microscope Overlay (Mobile order-2 / Tablet top-right / Desktop fixed top-right) */}
          {microscopeEnabled && (
            <div className="order-2 sm:order-2 w-full sm:w-auto shrink-0 xl:contents">
              <MicroscopeOverlay
                ref={microscopeOverlayRef}
                zoom={microscopeZoom}
                onZoomChange={setMicroscopeZoom}
                onClose={handleCloseMicroscope}
                onCanvasReady={handleMicroscopeCanvasReady}
              />
            </div>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Desktop/Tablet) vs Non-Blocking Quick-Strip & Bottom Sheet (Mobile <= 768px) */}
      {!showModeGate && !zenMode && !presentationMode && splitViewMode === 'off' && activeView === 'simulation' && !isMobileViewport && (
        <ControlDock
          experienceMode={experienceMode}
          params={params}
          metrics={metrics}
          history={history}
          selectedCell={selectedCell}
          morphology={morphology}
          activeTab={dockTab}
          collapsed={dockCollapsed}
          activePresetId={activePresetId}
          activeCamera={activeCamera}
          cutawayOpen={cutawayOpen}
          volumetricEnabled={volumetricEnabled}
          microscopeEnabled={microscopeEnabled}
          audioEnabled={audioEnabled}
          audioVolume={audioVolume}
          acousticParams={acousticParams}
          qualityTier={qualityTier}
          labDetailMode={labDetailMode}
          activePipeline={activePipeline}
          perfStats={perfStats}
          onQualityTierChange={handleQualityTierChange}
          onLabDetailModeChange={handleLabDetailModeChange}
          onToggleZen={handleToggleZen}
          onTabChange={setDockTab}
          onToggleCollapsed={handleToggleCollapsed}
          onParamChange={handleParamChange}
          onApplyPreset={handleApplyPreset}
          onSelectCamera={handleSelectCamera}
          onToggleCutaway={handleToggleCutaway}
          onToggleVolumetric={handleToggleVolumetric}
          onToggleMicroscope={handleToggleMicroscope}
          onToggleAudio={handleToggleAudio}
          onAudioVolumeChange={handleAudioVolumeChange}
          onResetFlow={handleResetFlow}
          onClearSelectedCell={handleClearSelectedCell}
          onExperienceModeChange={handleExperienceModeChange}
          glassLevel={glassLevel}
          onGlassLevelChange={handleGlassLevelChange}
          onApplyMission={handleApplyMission}
          onApplyHbbMutation={handleApplyHbbMutation}
          onOpenGenetics={handleOpenGenetics}
          studyProgress={studyProgress}
          onRecordQuiz={handleRecordQuiz}
          initialLearnTab={initialShared.mission ? 'misi' : 'coba'}
          initialMissionIdx={initialShared.mission ? initialShared.mission - 1 : 0}
          okabeIto={okabeIto}
          onToggleOkabeIto={handleToggleOkabeIto}
          splitViewMode={splitViewMode}
          onSplitViewChange={handleSplitViewChange}
          onApplyClinicalPreset={handleApplyClinicalPresetParams}
          onExportPng={handleExportPng}
          onHbsCanvasReady={handleHbsCanvasReady}
        />
      )}

      {!showModeGate && !zenMode && !presentationMode && splitViewMode === 'off' && activeView === 'simulation' && isMobileViewport && isLearnMode && (
        <MobileStudyShell
          params={params}
          metrics={metrics}
          activePresetId={activePresetId}
          detent={mobileSheetDetent}
          onDetentChange={setMobileSheetDetent}
          glassLevel={glassLevel}
          onGlassLevelChange={handleGlassLevelChange}
          onExperienceModeChange={handleExperienceModeChange}
          onParamChange={handleParamChange}
          onApplyPreset={handleApplyPreset}
          onApplyMission={handleApplyMission}
          onApplyHbbMutation={handleApplyHbbMutation}
          onOpenGenetics={handleOpenGenetics}
          onToggleZen={handleToggleZen}
          studyProgress={studyProgress}
          onRecordQuiz={handleRecordQuiz}
          initialLearnTab={initialShared.mission ? 'misi' : 'coba'}
          initialMissionIdx={initialShared.mission ? initialShared.mission - 1 : 0}
          okabeIto={okabeIto}
          onToggleOkabeIto={handleToggleOkabeIto}
          onSplitViewChange={handleSplitViewChange}
        />
      )}

      {!showModeGate && !zenMode && !presentationMode && splitViewMode === 'off' && activeView === 'simulation' && isMobileViewport && !isLearnMode && (
        <MobileShell
          params={params}
          metrics={metrics}
          history={history}
          selectedCell={selectedCell}
          morphology={morphology}
          activeTab={dockTab}
          detent={mobileSheetDetent}
          activePresetId={activePresetId}
          activeCamera={activeCamera}
          cutawayOpen={cutawayOpen}
          volumetricEnabled={volumetricEnabled}
          microscopeEnabled={microscopeEnabled}
          audioEnabled={audioEnabled}
          audioVolume={audioVolume}
          acousticParams={acousticParams}
          qualityTier={qualityTier}
          labDetailMode={labDetailMode}
          activePipeline={activePipeline}
          perfStats={perfStats}
          onQualityTierChange={handleQualityTierChange}
          onLabDetailModeChange={handleLabDetailModeChange}
          onDetentChange={setMobileSheetDetent}
          onTabChange={setDockTab}
          onExperienceModeChange={handleExperienceModeChange}
          onParamChange={handleParamChange}
          onApplyPreset={handleApplyPreset}
          onSelectCamera={handleSelectCamera}
          onToggleCutaway={handleToggleCutaway}
          onToggleVolumetric={handleToggleVolumetric}
          onToggleMicroscope={handleToggleMicroscope}
          onToggleAudio={handleToggleAudio}
          onAudioVolumeChange={handleAudioVolumeChange}
          onResetFlow={handleResetFlow}
          onClearSelectedCell={handleClearSelectedCell}
          onToggleZen={handleToggleZen}
          okabeIto={okabeIto}
          onToggleOkabeIto={handleToggleOkabeIto}
          onSplitViewChange={handleSplitViewChange}
          onApplyClinicalPreset={handleApplyClinicalPresetParams}
          onExportPng={handleExportPng}
          onHbsCanvasReady={handleHbsCanvasReady}
        />
      )}

      {/* Dual Vessel Split View Divider & Live Badges (1 WebGLRenderer) */}
      {!showModeGate && !zenMode && !presentationMode && splitViewMode !== 'off' && activeView === 'simulation' && (
        <SplitViewOverlay
          mode={splitViewMode}
          leftMetrics={splitLeftMetrics}
          rightMetrics={splitRightMetrics}
          okabeIto={okabeIto}
          onChangeMode={handleSplitViewChange}
        />
      )}

      {/* Floating Exit Button for Zen Mode */}
      {!showModeGate && zenMode && activeView === 'simulation' && (
        <button
          type="button"
          data-testid="zen-exit-btn"
          onClick={handleToggleZen}
          aria-label="Keluar dari Mode Zen"
          className="glass-hud pointer-events-auto cursor-pointer fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom))] right-4 z-40 min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white hover:bg-white/15 transition-colors"
        >
          <Eye className="w-4 h-4 text-sky-300" aria-hidden="true" />
          <span>Tampilkan UI</span>
        </button>
      )}

      {/* Friendly Mode Belajar Cell Tap Analogy Popover */}
      {!showModeGate && !zenMode && !presentationMode && splitViewMode === 'off' && activeView === 'simulation' && isLearnMode && selectedCell && (
        <StudyCellAnalogyToast
          cell={selectedCell}
          offsetForToast={Boolean(occlusionToast)}
          offsetForTeacherBar={teacherMode && !presentationMode}
          shiftLeftForMicroscope={microscopeEnabled}
          onClose={handleClearSelectedCell}
          onInspectInLab={() => {
            handleExperienceModeChange('lab');
            setDockTab('inspector');
            setDockCollapsed(false);
            setMobileSheetDetent('half');
          }}
        />
      )}

      {/* Educational Molecular Genetics & Inheritance Reference Views */}
      {!showModeGate && activeView !== 'simulation' && (
        <GeneticsReferenceView
          mode={activeView}
          activePipeline={activePipeline}
          onTetramerCanvasReady={handleTetramerCanvasReady}
          onRotateTetramer={handleRotateTetramer}
          onBackTo3D={() => setActiveView('simulation')}
        />
      )}

      {/* Hidden Teacher Mode Toolbar (only when ?guru=1, Shift+G, or Akses Guru link) */}
      {!showModeGate && teacherMode && !presentationMode && !zenMode && splitViewMode === 'off' && activeView === 'simulation' && (
        <TeacherBar
          onCopyClassLink={handleCopyClassLink}
          onStartPresentation={handleStartPresentation}
          onHide={() => setTeacherMode(false)}
        />
      )}

      {/* Projector-Friendly Presentation Overlay */}
      {!showModeGate && presentationMode && (
        <PresentationOverlay
          slideIdx={presentationSlideIdx}
          onSlideChange={setPresentationSlideIdx}
          onExit={handleExitPresentation}
          onApplyMission={handleApplyMission}
        />
      )}

      {/* Interactive Welcome Mode Gate with Live 3D Theme Preview */}
      {showModeGate && (
        <ModeSelectModal
          selectedMode={previewMode}
          onPreviewMode={setPreviewMode}
          onEnterMode={handleEnterMode}
          onOpenTeacherMode={() => setTeacherMode(true)}
        />
      )}
    </div>
  );
}
