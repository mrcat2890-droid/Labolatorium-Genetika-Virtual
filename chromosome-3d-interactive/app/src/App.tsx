import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnnotationsOverlay } from './components/AnnotationsOverlay';
import { ChromosomeCanvas } from './components/ChromosomeCanvas';
import { CompareOverlay } from './components/CompareOverlay';
import { ControlsPanel } from './components/ControlsPanel';
import { Header } from './components/Header';
import { InspectorPanel } from './components/InspectorPanel';
import { InteractionHint } from './components/InteractionHint';
import { MeasurementOverlay } from './components/MeasurementOverlay';
import { ModeSelectModal } from './components/ModeSelectModal';
import { TransitionProgressBar } from './components/TransitionProgressBar';
import { TutorialModal } from './components/TutorialModal';
import { MobileShell } from './components/mobile/MobileShell';
import { MobileStudyShell } from './components/study/MobileStudyShell';
import { StudyOverlay } from './components/study/StudyOverlay';
import type { StudyMissionStep } from './data/studyContent';
import { useIsMobileViewport } from './hooks/useIsMobileViewport';
import { STRUCTURAL_MUTATIONS } from './science/iscnCytogenetics';
import { fetchRcsbPdb, parsePdbText } from './science/pdbParser';
import { ChromosomeScene } from './three/ChromosomeScene';
import {
  type LabDetailMode,
  type RenderPipelineTier,
  loadSavedLabDetailMode,
  saveLabDetailMode,
} from './three/renderTierConfig';
import {
  BLOOM_PRESETS,
  type AnnotationDomUpdater,
  type CameraControlMode,
  type CameraStepAction,
  type CameraViewPreset,
  type MeasurementOverlayUpdater,
  type TransitionDomUpdater,
} from './three/types';
import type {
  AssemblyState,
  ChromosomePartId,
  ClipPlaneState,
  ExperienceMode,
  FilterId,
  GlassTier,
  MeasureMode,
  MeasurePresetId,
  MeasureUnit,
  MeasurementResult,
  MorphologyId,
  ParsedPdbStructure,
  PerformanceStats,
  QualityTierSetting,
  StructuralMutationId,
  VisualModeId,
} from './types/chromosome';
import { detectAutoQualityTier } from './utils/deviceProfile';
import {
  loadSavedGlassTier,
  resolveInitialExperienceMode,
  saveExperienceMode,
  saveGlassTier,
} from './utils/learningMode';
import { loadColorblindMode, saveColorblindMode } from './utils/palette';
import { loadUserPreferences, saveUserPreferences } from './utils/preferences';
import {
  generateChromosomeJsonContent,
  parseKaryotypeReportJson,
  triggerDataUrlDownload,
  triggerFileDownload,
} from './utils/scienceExport';
import {
  buildShareableUrl,
  copyTextToClipboard,
  parseSharedUrlState,
} from './utils/shareState';
import type { ComparePresetId } from './utils/splitView';

export function App() {
  const sharedUrl = useMemo(
    () => parseSharedUrlState(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );
  const savedPrefs = useMemo(() => loadUserPreferences(), []);
  const initialModeConfig = useMemo(
    () => resolveInitialExperienceMode(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );
  const initialDevice = useMemo(() => detectAutoQualityTier(), []);
  const isMobileViewport = useIsMobileViewport();

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChromosomeScene | null>(null);
  const transitionUpdaterRef = useRef<TransitionDomUpdater | null>(null);
  const annotationUpdaterRef = useRef<AnnotationDomUpdater | null>(null);
  const measureOverlayUpdaterRef = useRef<MeasurementOverlayUpdater | null>(null);

  const [gateOpen, setGateOpen] = useState(
    !initialModeConfig.skipGate && !sharedUrl.hasExplicitScene,
  );
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(
    sharedUrl.mode ?? initialModeConfig.mode,
  );
  const [glassTier, setGlassTier] = useState<GlassTier>(() => loadSavedGlassTier());

  // Hidden Teacher Mode
  const [isTeacherMode, setIsTeacherMode] = useState<boolean>(() => Boolean(sharedUrl.guru));
  const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);
  const [activeMissionId, setActiveMissionId] = useState<number>(sharedUrl.mission ?? 1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [colorblindMode, setColorblindMode] = useState<boolean>(() => loadColorblindMode());
  const [comparePreset, setComparePreset] = useState<ComparePresetId>('off');

  // Chromosome State (URL params take priority over saved localStorage preferences)
  const [visualMode, setVisualMode] = useState<VisualModeId>(
    sharedUrl.view ?? savedPrefs.visualMode ?? 'sem',
  );
  const [morphology, setMorphology] = useState<MorphologyId>(
    sharedUrl.morph ?? savedPrefs.morphology ?? 'metacentric',
  );
  const [mutation, setMutation] = useState<StructuralMutationId>(sharedUrl.mut ?? 'normal');
  const [assemblyState, setAssemblyState] = useState<AssemblyState>('assembled');
  const [anaphaseProgress, setAnaphaseProgress] = useState<number>(0);
  const [filterId, setFilterId] = useState<FilterId>('all');
  const [selectedPart, setSelectedPart] = useState<ChromosomePartId | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [highlightedBand, setHighlightedBand] = useState<string | null>(null);

  // Quality, Post-Processing & Optics
  const [qualitySetting, setQualitySetting] = useState<QualityTierSetting>('auto');
  const [labDetailMode, setLabDetailMode] = useState<LabDetailMode>(() => loadSavedLabDetailMode());
  const [activePipeline, setActivePipeline] = useState<RenderPipelineTier>('three_procedural');
  const [perfStats, setPerfStats] = useState<PerformanceStats>({
    fps: 0,
    dpr: 1,
    drawCalls: 0,
    frameMs: 0,
    effectiveTier: initialDevice.tier,
    deviceFormFactor: initialDevice.formFactor,
  });
  const [cameraControlMode, setCameraControlMode] = useState<CameraControlMode>('orbit');
  const [bloomEnabled, setBloomEnabled] = useState<boolean>(savedPrefs.bloomEnabled ?? false);
  const [bloomStrength, setBloomStrength] = useState<number>(BLOOM_PRESETS.cinematic.strength);
  const [bloomThreshold, setBloomThreshold] = useState<number>(BLOOM_PRESETS.cinematic.threshold);
  const [dofEnabled, setDofEnabled] = useState<boolean>(false);
  const [dofAperture, setDofAperture] = useState<number>(0.00025);
  const [envReflectionIntensity, setEnvReflectionIntensity] = useState<number>(1.0);

  const [clipPlane, setClipPlane] = useState<ClipPlaneState>({
    enabled: false,
    axis: 'y',
    offset: 0,
    flipped: false,
  });

  const [measureMode, setMeasureMode] = useState<MeasureMode>('off');
  const [measureUnit, setMeasureUnit] = useState<MeasureUnit>('um');
  const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(null);

  // Local / RCSB PDB & .JSON Karyotype Report Import
  const [customPdb, setCustomPdb] = useState<ParsedPdbStructure | null>(null);
  const [pdbLoading, setPdbLoading] = useState<boolean>(false);
  const [pdbError, setPdbError] = useState<string | null>(null);

  const [labelsVisible, setLabelsVisible] = useState<boolean>(
    sharedUrl.labels ?? savedPrefs.labelsVisible ?? true,
  );
  const [spindleVisible, setSpindleVisible] = useState<boolean>(savedPrefs.spindleVisible ?? true);
  const [thermalActive, setThermalActive] = useState<boolean>(savedPrefs.thermalActive ?? true);
  const [autoRotate, setAutoRotate] = useState<boolean>(savedPrefs.autoRotate ?? true);
  const [metricScaleVisible, setMetricScaleVisible] = useState<boolean>(true);
  const [scaleBar, setScaleBar] = useState<{ label: string; widthPx: number }>({
    label: '1 µm',
    widthPx: 84,
  });

  const [controlsOpen, setControlsOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [mobileSheetFraction, setMobileSheetFraction] = useState(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Push post-processing settings whenever updated
  useEffect(() => {
    sceneRef.current?.setPostProcessing({
      bloomEnabled,
      bloomStrength,
      bloomThreshold,
      dofEnabled,
      dofAperture,
      envReflectionIntensity,
    });
  }, [bloomEnabled, bloomStrength, bloomThreshold, dofEnabled, dofAperture, envReflectionIntensity]);

  // Persist user preferences automatically (localStorage)
  useEffect(() => {
    saveUserPreferences({
      visualMode,
      morphology,
      labelsVisible,
      autoRotate,
      spindleVisible,
      thermalActive,
      bloomEnabled,
    });
  }, [visualMode, morphology, labelsVisible, autoRotate, spindleVisible, thermalActive, bloomEnabled]);

  // Global keyboard shortcuts (1:1 DNA 3D parity: R, Space, 1/2/3, Shift+G, layered Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (!typing && e.shiftKey && (e.key === 'G' || e.key === 'g')) {
        e.preventDefault();
        setIsTeacherMode((prev) => {
          const next = !prev;
          showToast(
            next ? 'Mode Guru aktif (Salin Link Kelas & Presentasi)' : 'Mode Guru disembunyikan',
          );
          return next;
        });
        return;
      }
      if (typing || gateOpen) return;

      if (e.key === 'Escape') {
        if (tutorialOpen) setTutorialOpen(false);
        else if (isZenMode) setIsZenMode(false);
        else if (selectedPart) setSelectedPart(null);
        else if (controlsOpen || inspectorOpen) {
          setControlsOpen(false);
          setInspectorOpen(false);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        sceneRef.current?.adjustCameraForViewport();
        showToast('Kamera di-reset ke tampilan awal');
      } else if (e.code === 'Space' && !isPresentationMode) {
        e.preventDefault();
        setAutoRotate((prev) => {
          const next = !prev;
          sceneRef.current?.setAutoRotate(next);
          return next;
        });
      } else if (e.key === '1') {
        setMorphology('metacentric');
        setSelectedPart((p) => (p === 'satellite' ? null : p));
        setAssemblyState('assembled');
        setAnaphaseProgress(0);
        setHighlightedBand(null);
        sceneRef.current?.setHighlightedBand(null);
        sceneRef.current?.setMorphology('metacentric');
      } else if (e.key === '2') {
        setMorphology('submetacentric');
        setSelectedPart((p) => (p === 'satellite' ? null : p));
        setAssemblyState('assembled');
        setAnaphaseProgress(0);
        setHighlightedBand(null);
        sceneRef.current?.setHighlightedBand(null);
        sceneRef.current?.setMorphology('submetacentric');
      } else if (e.key === '3') {
        setMorphology('acrocentric');
        setAssemblyState('assembled');
        setAnaphaseProgress(0);
        setHighlightedBand(null);
        sceneRef.current?.setHighlightedBand(null);
        sceneRef.current?.setMorphology('acrocentric');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gateOpen, tutorialOpen, isZenMode, selectedPart, controlsOpen, inspectorOpen, isPresentationMode, showToast]);

  // Keep isPresentationMode synchronized if user exits fullscreen via browser Esc
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsPresentationMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleCopyShareLink = useCallback(async () => {
    const url = buildShareableUrl(window.location.href, {
      mode: experienceMode,
      morph: morphology,
      view: visualMode,
      mut: mutation,
      labelsVisible,
      mission: activeMissionId,
    });
    const ok = await copyTextToClipboard(url);
    showToast(ok ? 'Link kelas disalin (tanpa guru=1)!' : 'Gagal menyalin link kelas');
  }, [experienceMode, morphology, visualMode, mutation, labelsVisible, activeMissionId, showToast]);

  const handleTogglePresentation = useCallback(() => {
    setIsPresentationMode((prev) => {
      const next = !prev;
      if (next && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const sync = () => {
      const w = window.innerWidth;
      setControlsOpen(w >= 1024);
      setInspectorOpen(w > 1180);
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new ChromosomeScene(
      host,
      {
        onSelectPart: (partId) => {
          setSelectedPart(partId);
          setInspectorOpen(true);
          if (window.innerWidth < 1024) setControlsOpen(false);
        },
        onAnnotationsUpdate: (items) => annotationUpdaterRef.current?.(items),
        onPerfStatsUpdate: setPerfStats,
        onMeasureUpdate: setMeasurementResult,
        onMeasureOverlayUpdate: (data) => measureOverlayUpdaterRef.current?.(data),
        onTransitionUpdate: (st) => transitionUpdaterRef.current?.(st),
        onScaleBarUpdate: setScaleBar,
        onPipelineChange: setActivePipeline,
        onContextLost: setContextLost,
      },
      sharedUrl.mode ?? initialModeConfig.mode,
    );
    sceneRef.current = engine;
    engine.setAnnotationDomUpdater((items) => annotationUpdaterRef.current?.(items));
    engine.setMeasureOverlayDomUpdater((data) => measureOverlayUpdaterRef.current?.(data));
    const initView = sharedUrl.view ?? savedPrefs.visualMode;
    const initMorph = sharedUrl.morph ?? savedPrefs.morphology;
    if (initView) engine.setVisualMode(initView);
    if (initMorph) engine.setMorphology(initMorph);
    if (sharedUrl.mut) engine.setStructuralMutation(sharedUrl.mut);
    if (typeof (sharedUrl.labels ?? savedPrefs.labelsVisible) === 'boolean') {
      engine.setLabelsVisible((sharedUrl.labels ?? savedPrefs.labelsVisible)!);
    }
    if (savedPrefs.spindleVisible === false) engine.setSpindleVisible(false);
    if (savedPrefs.thermalActive === false) engine.setThermalActive(false);
    if (savedPrefs.autoRotate === false) engine.setAutoRotate(false);
    engine.setColorblindMode(loadColorblindMode());
    engine.setLabDetailMode(loadSavedLabDetailMode());
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamic setViewOffset & direct-DOM annotation safe insets
  useEffect(() => {
    const engine = sceneRef.current;
    if (!engine) return;
    if (gateOpen || isZenMode) {
      engine.setViewOffset(0, 0);
      engine.setBottomSheetFraction(0);
      engine.setAnnotationInsets({ left: 44, right: 44 });
      return;
    }
    if (isMobileViewport) {
      const h = window.innerHeight || 844;
      engine.setViewOffset(0, Math.round(mobileSheetFraction * h * 0.36));
      engine.setBottomSheetFraction(mobileSheetFraction);
      engine.setAnnotationInsets({ left: 24, right: 24 });
    } else if (experienceMode === 'learn' && controlsOpen) {
      engine.setViewOffset(-130, 0);
      engine.setBottomSheetFraction(0);
      engine.setAnnotationInsets({ left: 390, right: selectedPart ? 380 : 90 });
    } else {
      // Asymmetric single-panel offset (mirrors DNA 3D sideOffsetDir: -1 / 0 / +1)
      const sideDir =
        controlsOpen && !inspectorOpen
          ? 1
          : !controlsOpen && inspectorOpen
            ? -1
            : 0;
      const w = window.innerWidth || 1280;
      const shiftPx = sideDir === 0 ? 0 : -sideDir * Math.round(w <= 1180 ? w * 0.14 : 130);
      engine.setViewOffset(shiftPx, 0);
      engine.setBottomSheetFraction(0);
      engine.setAnnotationInsets({
        left: controlsOpen ? 390 : 90,
        right: inspectorOpen ? 404 : 90,
      });
    }
  }, [gateOpen, isZenMode, isMobileViewport, mobileSheetFraction, experienceMode, controlsOpen, inspectorOpen, selectedPart]);

  const handlePreviewMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
  }, []);

  const handleToggleColorblind = useCallback(() => {
    setColorblindMode((prev) => {
      const next = !prev;
      saveColorblindMode(next);
      sceneRef.current?.setColorblindMode(next);
      showToast(next ? 'Palet Okabe-Ito aktif (ramah buta warna)' : 'Palet warna standar aktif');
      return next;
    });
  }, [showToast]);

  const handleChangeCompare = useCallback((preset: ComparePresetId) => {
    setComparePreset(preset);
    sceneRef.current?.setComparePreset(preset);
    if (preset !== 'off') {
      setMeasureMode('off');
      sceneRef.current?.setMeasureMode('off');
      setControlsOpen(false);
      setInspectorOpen(false);
      setSelectedPart(null);
    } else if (window.innerWidth >= 1024) {
      setControlsOpen(true);
      setInspectorOpen(true);
    }
  }, []);

  const handleSwitchMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    setIsZenMode(false);
    setMobileSheetFraction(0);
    setComparePreset('off');
    sceneRef.current?.setComparePreset('off');
    saveExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
    if (typeof window !== 'undefined' && window.location.search.includes('mode=')) {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', mode);
      window.history.replaceState({}, '', url.toString());
    }
    if (mode === 'learn') {
      setMeasureMode('off');
      sceneRef.current?.setMeasureMode('off');
      setAssemblyState('assembled');
      setAnaphaseProgress(0);
      sceneRef.current?.resetAssembly();
      if (window.innerWidth < 1024) {
        setInspectorOpen(false);
        setSelectedPart(null);
      }
    }
  }, []);

  const handleEnterMode = useCallback(
    (mode: ExperienceMode) => {
      handleSwitchMode(mode);
      setGateOpen(false);
    },
    [handleSwitchMode],
  );

  const handleGlassTier = useCallback((tier: GlassTier) => {
    setGlassTier(tier);
    saveGlassTier(tier);
  }, []);

  const handleVisualMode = useCallback((mode: VisualModeId) => {
    setVisualMode(mode);
    setAssemblyState('assembled');
    setAnaphaseProgress(0);
    setHighlightedBand(null);
    sceneRef.current?.setHighlightedBand(null);
    sceneRef.current?.setVisualMode(mode);
  }, []);

  const handleMorphology = useCallback((morph: MorphologyId) => {
    setMorphology(morph);
    if (morph !== 'acrocentric') {
      setSelectedPart((p) => (p === 'satellite' ? null : p));
    }
    setAssemblyState('assembled');
    setAnaphaseProgress(0);
    setHighlightedBand(null);
    sceneRef.current?.setHighlightedBand(null);
    sceneRef.current?.setMorphology(morph);
  }, []);

  const handleMutation = useCallback((mut: StructuralMutationId) => {
    const targetMorph = STRUCTURAL_MUTATIONS[mut].targetMorphology;
    setMutation(mut);
    setMorphology(targetMorph);
    if (targetMorph !== 'acrocentric' || mut === 'rob_14_21') {
      setSelectedPart((p) => (p === 'satellite' ? null : p));
    }
    setAssemblyState('assembled');
    setAnaphaseProgress(0);
    setHighlightedBand(null);
    sceneRef.current?.setHighlightedBand(null);
    sceneRef.current?.setMorphology(targetMorph);
    sceneRef.current?.setStructuralMutation(mut);
  }, []);

  const handleFilter = useCallback((filter: FilterId) => {
    setFilterId(filter);
    sceneRef.current?.setFilter(filter);
  }, []);

  const handleAnaphase = useCallback(() => {
    sceneRef.current?.runAnaphase();
    setAssemblyState('anaphase');
    setAnaphaseProgress(1);
  }, []);

  const handleExplode = useCallback(() => {
    sceneRef.current?.runExplode();
    setAssemblyState('exploded');
  }, []);

  const handleResetAssembly = useCallback(() => {
    sceneRef.current?.resetAssembly();
    setAssemblyState('assembled');
    setAnaphaseProgress(0);
  }, []);

  const handleScrubAnaphase = useCallback((t: number) => {
    setAnaphaseProgress(t);
    setAssemblyState(t > 0.08 ? 'anaphase' : 'assembled');
    sceneRef.current?.setAnaphaseProgress(t);
  }, []);

  const handleQualitySetting = useCallback((setting: QualityTierSetting) => {
    setQualitySetting(setting);
    sceneRef.current?.setQualitySetting(setting);
  }, []);

  const handleLabDetailMode = useCallback((mode: LabDetailMode) => {
    setLabDetailMode(mode);
    saveLabDetailMode(mode);
    sceneRef.current?.setLabDetailMode(mode);
  }, []);

  const handleClipPlane = useCallback((next: ClipPlaneState) => {
    setClipPlane(next);
    sceneRef.current?.setClipPlane(next);
  }, []);

  const handleMeasureMode = useCallback((mode: MeasureMode) => {
    setMeasureMode(mode);
    sceneRef.current?.setMeasureMode(mode);
  }, []);

  const handleApplyMeasurePreset = useCallback((preset: MeasurePresetId) => {
    setMeasureMode('distance');
    sceneRef.current?.applyMeasurePreset(preset);
  }, []);

  const handleClearMeasurements = useCallback(() => {
    sceneRef.current?.clearMeasurements();
  }, []);

  const handleHighlightBand = useCallback((label: string | null) => {
    setHighlightedBand(label);
    sceneRef.current?.setHighlightedBand(label);
  }, []);

  const handleCameraMode = useCallback((mode: CameraControlMode) => {
    setCameraControlMode(mode);
    sceneRef.current?.setCameraControlMode(mode);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraViewPreset) => {
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleCameraStep = useCallback((action: CameraStepAction) => {
    sceneRef.current?.stepCamera(action);
  }, []);

  const handleBloomPreset = useCallback((preset: 'subtle' | 'cinematic' | 'extreme') => {
    const cfg = BLOOM_PRESETS[preset];
    setBloomEnabled(true);
    setBloomStrength(cfg.strength);
    setBloomThreshold(cfg.threshold);
  }, []);

  const handleApplyMission = useCallback((step: StudyMissionStep) => {
    const s = step.applyState;
    if (s.morphology) {
      setMorphology(s.morphology);
      sceneRef.current?.setMorphology(s.morphology);
    }
    if (s.visualMode) {
      setVisualMode(s.visualMode);
      sceneRef.current?.setVisualMode(s.visualMode);
    }
    if (s.mutation) {
      setMutation(s.mutation);
      sceneRef.current?.setStructuralMutation(s.mutation);
    }
    if (s.filterId) {
      setFilterId(s.filterId);
      sceneRef.current?.setFilter(s.filterId);
    }
    if (typeof s.spindleVisible === 'boolean') {
      setSpindleVisible(s.spindleVisible);
      sceneRef.current?.setSpindleVisible(s.spindleVisible);
    }
    if (typeof s.labelsVisible === 'boolean') {
      setLabelsVisible(s.labelsVisible);
      sceneRef.current?.setLabelsVisible(s.labelsVisible);
    }
    if (typeof s.autoRotate === 'boolean') {
      setAutoRotate(s.autoRotate);
      sceneRef.current?.setAutoRotate(s.autoRotate);
    }
    if (s.triggerAnaphase) {
      setTimeout(() => {
        sceneRef.current?.runAnaphase();
        setAssemblyState('anaphase');
        setAnaphaseProgress(1);
      }, 120);
    } else {
      setAssemblyState('assembled');
      setAnaphaseProgress(0);
    }
  }, []);

  const handleSelectPartAndFocus = useCallback((partId: ChromosomePartId) => {
    setSelectedPart(partId);
    sceneRef.current?.focusPart(partId);
  }, []);

  const handleCyclePartFocus = useCallback((partId: ChromosomePartId) => {
    setSelectedPart(partId);
    sceneRef.current?.cycleFocusPart(partId);
  }, []);

  const handleResetFocusAndCamera = useCallback(() => {
    setSelectedPart(null);
    setHighlightedBand(null);
    sceneRef.current?.setHighlightedBand(null);
    sceneRef.current?.adjustCameraForViewport();
  }, []);

  const handleQuickSnapshotPng = useCallback(() => {
    const dataUrl = sceneRef.current?.captureSnapshotPng(1);
    if (!dataUrl) {
      showToast('Kanvas 3D belum siap');
      return;
    }
    triggerDataUrlDownload(dataUrl, `kromo-lab-${morphology}-${mutation}.png`);
    showToast('Snapshot PNG berhasil diunduh!');
  }, [morphology, mutation, showToast]);

  const handleQuickExportJson = useCallback(() => {
    const json = generateChromosomeJsonContent({
      morphology,
      mutation,
      visualMode,
      colorblindMode,
      measurementResult,
    });
    triggerFileDownload(
      json,
      `kromo-lab-${morphology}-${mutation}.json`,
      'application/json;charset=utf-8',
    );
    showToast('Laporan kariotipe .JSON berhasil diunduh!');
  }, [morphology, mutation, visualMode, colorblindMode, measurementResult, showToast]);

  const handleImportLocalFile = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      setPdbError(null);
      try {
        const text = await file.text();
        if (lower.endsWith('.json')) {
          const report = parseKaryotypeReportJson(text);
          setCustomPdb(null);
          sceneRef.current?.setCustomPdb(null);
          if (report.morphology) {
            setMorphology(report.morphology);
            sceneRef.current?.setMorphology(report.morphology);
          }
          if (report.mutation) {
            setMutation(report.mutation);
            sceneRef.current?.setStructuralMutation(report.mutation);
          }
          if (report.visualMode) {
            setVisualMode(report.visualMode);
            sceneRef.current?.setVisualMode(report.visualMode);
          }
          if (typeof report.okabeItoColorblindSafe === 'boolean') {
            setColorblindMode(report.okabeItoColorblindSafe);
            saveColorblindMode(report.okabeItoColorblindSafe);
            sceneRef.current?.setColorblindMode(report.okabeItoColorblindSafe);
          }
          showToast(`Laporan dimuat: ${report.label}`);
          return;
        }
        const parsed = parsePdbText(text, file.name.replace(/\.(pdb|ent)$/i, '').slice(0, 6).toUpperCase(), 'file');
        setCustomPdb(parsed);
        sceneRef.current?.setCustomPdb(parsed);
        showToast(`Kristal ${parsed.id} dimuat (${parsed.sampledAtomCount} atom)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membaca file lokal.';
        setPdbError(msg);
        showToast(msg);
      }
    },
    [showToast],
  );

  const handleFetchRcsb = useCallback(
    async (pdbId: string) => {
      setPdbLoading(true);
      setPdbError(null);
      try {
        const parsed = await fetchRcsbPdb(pdbId);
        setCustomPdb(parsed);
        sceneRef.current?.setCustomPdb(parsed);
        showToast(`Kristal RCSB ${parsed.id} dimuat (${parsed.sampledAtomCount} atom)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunduh RCSB PDB.';
        setPdbError(msg);
        showToast(msg);
      } finally {
        setPdbLoading(false);
      }
    },
    [showToast],
  );

  const handleClearCustomPdb = useCallback(() => {
    setCustomPdb(null);
    setPdbError(null);
    sceneRef.current?.setCustomPdb(null);
    showToast('Kembali ke model kromosom 3D');
  }, [showToast]);

  const isStudy = experienceMode === 'learn';

  return (
    <div
      className={`app-shell ${isStudy ? 'theme-study' : 'theme-lab'} ${colorblindMode ? 'is-colorblind' : ''} ${isPresentationMode ? 'is-presentation' : ''}`}
      data-glass={isStudy ? glassTier : undefined}
    >
      <ChromosomeCanvas
        hostRef={canvasHostRef}
        contextLost={contextLost}
        onDropFile={handleImportLocalFile}
      />

      <AnnotationsOverlay
        visible={
          !gateOpen &&
          !isZenMode &&
          !isMobileViewport &&
          labelsVisible &&
          !clipPlane.enabled &&
          measureMode === 'off' &&
          comparePreset === 'off' &&
          !customPdb
        }
        colorblindMode={colorblindMode}
        updaterRef={annotationUpdaterRef}
        onSelectPart={(id) => {
          setSelectedPart(id);
          setInspectorOpen(true);
        }}
      />

      {!gateOpen && (
        <CompareOverlay
          preset={comparePreset}
          activeMutation={mutation}
          onChangePreset={handleChangeCompare}
          onClose={() => handleChangeCompare('off')}
        />
      )}

      {!gateOpen && !isZenMode && !isStudy && comparePreset === 'off' && (
        <MeasurementOverlay
          overlayUpdaterRef={measureOverlayUpdaterRef}
          measureMode={measureMode}
          measureUnit={measureUnit}
          result={measurementResult}
          onClear={handleClearMeasurements}
          onExit={() => handleMeasureMode('off')}
        />
      )}

      {/* Calibrated Metric Scale Bar (µm) */}
      {!gateOpen && !isZenMode && metricScaleVisible && comparePreset === 'off' && (
        <div
          className="fixed bottom-16 right-3 lg:bottom-4 lg:right-[352px] z-10 pointer-events-none hidden sm:flex flex-col items-end gap-0.5"
          aria-hidden="true"
        >
          <span className="font-mono-num text-[10px] font-bold hud-muted">{scaleBar.label}</span>
          <div
            className="h-1.5 border-x-2 border-b-2 border-current opacity-80"
            style={{ width: `${scaleBar.widthPx}px` }}
          />
        </div>
      )}

      <TransitionProgressBar updaterRef={transitionUpdaterRef} />

      {/* Mobile & Tablet Shells */}
      {!gateOpen && isMobileViewport && isStudy && comparePreset === 'off' && (
        <MobileStudyShell
          glassTier={glassTier}
          colorblindMode={colorblindMode}
          comparePreset={comparePreset}
          morphology={morphology}
          mutation={mutation}
          visualMode={visualMode}
          assemblyState={assemblyState}
          autoRotate={autoRotate}
          selectedPart={selectedPart}
          isZenMode={isZenMode}
          onToggleZenMode={() => setIsZenMode((z) => !z)}
          onSheetHeightChange={setMobileSheetFraction}
          onClearSelectedPart={() => setSelectedPart(null)}
          onFocusPart={handleSelectPartAndFocus}
          onBuilderFeedback3D={(ok) => sceneRef.current?.triggerBuilderFeedback(ok)}
          onChangeGlassTier={handleGlassTier}
          onToggleColorblind={handleToggleColorblind}
          onChangeCompare={handleChangeCompare}
          onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
          onApplyMission={handleApplyMission}
          onSelectMorphology={handleMorphology}
          onSelectMutation={handleMutation}
          onSelectVisualMode={handleVisualMode}
          onAnaphase={handleAnaphase}
          onExplode={handleExplode}
          onResetAssembly={handleResetAssembly}
          onToggleAutoRotate={() =>
            setAutoRotate((p) => {
              sceneRef.current?.setAutoRotate(!p);
              return !p;
            })
          }
          onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
          isTeacherMode={isTeacherMode}
          onCopyShareLink={handleCopyShareLink}
          onSwitchToLab={() => handleSwitchMode('lab')}
        />
      )}

      {!gateOpen && isMobileViewport && !isStudy && comparePreset === 'off' && (
        <MobileShell
          visualMode={visualMode}
          morphology={morphology}
          mutation={mutation}
          assemblyState={assemblyState}
          filterId={filterId}
          selectedPart={selectedPart}
          spindleVisible={spindleVisible}
          thermalActive={thermalActive}
          labelsVisible={labelsVisible}
          metricScaleVisible={metricScaleVisible}
          anaphaseProgress={anaphaseProgress}
          autoRotate={autoRotate}
          cameraControlMode={cameraControlMode}
          bloomEnabled={bloomEnabled}
          bloomStrength={bloomStrength}
          bloomThreshold={bloomThreshold}
          dofEnabled={dofEnabled}
          dofAperture={dofAperture}
          envReflectionIntensity={envReflectionIntensity}
          qualitySetting={qualitySetting}
          labDetailMode={labDetailMode}
          activePipeline={activePipeline}
          perfStats={perfStats}
          clipPlane={clipPlane}
          measureMode={measureMode}
          measureUnit={measureUnit}
          measurementResult={measurementResult}
          customPdb={customPdb}
          pdbLoading={pdbLoading}
          pdbError={pdbError}
          isTeacherMode={isTeacherMode}
          isZenMode={isZenMode}
          onToggleZenMode={() => setIsZenMode((z) => !z)}
          onSheetHeightChange={setMobileSheetFraction}
          onOpenTutorial={() => setTutorialOpen(true)}
          onSwitchToStudy={() => handleSwitchMode('learn')}
          onSelectVisualMode={handleVisualMode}
          onSelectMorphology={handleMorphology}
          onSelectMutation={handleMutation}
          onSelectFilter={handleFilter}
          onSelectPartAndFocus={handleSelectPartAndFocus}
          onClearSelectedPart={() => setSelectedPart(null)}
          onCyclePartFocus={handleCyclePartFocus}
          onAnaphase={handleAnaphase}
          onExplode={handleExplode}
          onResetAssembly={handleResetAssembly}
          onScrubAnaphase={handleScrubAnaphase}
          onToggleSpindle={() =>
            setSpindleVisible((p) => {
              sceneRef.current?.setSpindleVisible(!p);
              return !p;
            })
          }
          onToggleThermal={() =>
            setThermalActive((p) => {
              sceneRef.current?.setThermalActive(!p);
              return !p;
            })
          }
          onToggleLabels={() =>
            setLabelsVisible((p) => {
              sceneRef.current?.setLabelsVisible(!p);
              return !p;
            })
          }
          onToggleMetricScale={() => setMetricScaleVisible((v) => !v)}
          onToggleAutoRotate={() =>
            setAutoRotate((p) => {
              sceneRef.current?.setAutoRotate(!p);
              return !p;
            })
          }
          onSelectCameraMode={handleCameraMode}
          onCameraPreset={handleCameraPreset}
          onCameraStep={handleCameraStep}
          onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
          onChangeQualitySetting={handleQualitySetting}
          onChangeLabDetailMode={handleLabDetailMode}
          onChangeClipPlane={handleClipPlane}
          onChangeMeasureMode={handleMeasureMode}
          onChangeMeasureUnit={setMeasureUnit}
          onApplyMeasurePreset={handleApplyMeasurePreset}
          onClearMeasurements={handleClearMeasurements}
          onImportLocalFile={handleImportLocalFile}
          onFetchRcsb={handleFetchRcsb}
          onClearCustomPdb={handleClearCustomPdb}
          onCopyShareLink={handleCopyShareLink}
          onToggleBloom={() => setBloomEnabled((b) => !b)}
          onChangeBloomPreset={handleBloomPreset}
          onChangeBloomStrength={setBloomStrength}
          onChangeBloomThreshold={setBloomThreshold}
          onToggleDof={() => setDofEnabled((d) => !d)}
          onChangeDofAperture={setDofAperture}
          onChangeEnvReflection={setEnvReflectionIntensity}
          colorblindMode={colorblindMode}
          comparePreset={comparePreset}
          onChangeCompare={handleChangeCompare}
          onToggleColorblind={handleToggleColorblind}
          onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
          onCapturePng={(scale) => sceneRef.current?.captureSnapshotPng(scale) ?? null}
          onExportGlb={(name) => sceneRef.current?.exportGlb(name) ?? Promise.resolve()}
          onExportStl={(name) => sceneRef.current?.exportStl(name)}
          onNotify={showToast}
        />
      )}

      {/* Desktop Shells */}
      {!isMobileViewport && (
        <>
          <Header
            experienceMode={experienceMode}
            morphology={morphology}
            visualMode={visualMode}
            activePipeline={activePipeline}
            fps={perfStats.fps}
            gateOpen={gateOpen}
            controlsOpen={controlsOpen}
            inspectorOpen={inspectorOpen}
            colorblindMode={colorblindMode}
            compareActive={comparePreset !== 'off'}
            isTeacherMode={isTeacherMode}
            isPresentationMode={isPresentationMode}
            onToggleColorblind={handleToggleColorblind}
            onToggleCompare={() =>
              handleChangeCompare(comparePreset === 'off' ? 'meta_vs_acro' : 'off')
            }
            onQuickSnapshotPng={handleQuickSnapshotPng}
            onQuickExportJson={handleQuickExportJson}
            onCopyShareLink={handleCopyShareLink}
            onTogglePresentation={handleTogglePresentation}
            onSwitchMode={handleSwitchMode}
            onOpenTutorial={() => setTutorialOpen(true)}
            onToggleControls={() => {
              setControlsOpen((v) => {
                const next = !v;
                if (next && window.innerWidth <= 1180) setInspectorOpen(false);
                return next;
              });
            }}
            onToggleInspector={() => {
              setInspectorOpen((v) => {
                const next = !v;
                if (next && window.innerWidth <= 1180) setControlsOpen(false);
                return next;
              });
            }}
          />

          {!gateOpen && isStudy && comparePreset === 'off' && (
            <StudyOverlay
              open={controlsOpen}
              onClose={() => setControlsOpen(false)}
              onOpenPanel={() => setControlsOpen(true)}
              glassTier={glassTier}
              colorblindMode={colorblindMode}
              comparePreset={comparePreset}
              onChangeGlassTier={handleGlassTier}
              onToggleColorblind={handleToggleColorblind}
              onChangeCompare={handleChangeCompare}
              onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
              visualMode={visualMode}
              morphology={morphology}
              mutation={mutation}
              assemblyState={assemblyState}
              autoRotate={autoRotate}
              selectedPart={selectedPart}
              initialMissionId={activeMissionId}
              isPresentationMode={isPresentationMode}
              onMissionChange={setActiveMissionId}
              onTogglePresentation={handleTogglePresentation}
              onToggleAutoRotate={() =>
                setAutoRotate((p) => {
                  sceneRef.current?.setAutoRotate(!p);
                  return !p;
                })
              }
              onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
              onClearSelectedPart={() => setSelectedPart(null)}
              onFocusPart={handleSelectPartAndFocus}
              onBuilderFeedback3D={(ok) => sceneRef.current?.triggerBuilderFeedback(ok)}
              onApplyMission={handleApplyMission}
              onSelectVisualMode={handleVisualMode}
              onSelectMorphology={handleMorphology}
              onSelectMutation={handleMutation}
              onAnaphase={handleAnaphase}
              onExplode={handleExplode}
              onResetAssembly={handleResetAssembly}
              onSwitchToLab={() => handleSwitchMode('lab')}
            />
          )}

          {!gateOpen && !isStudy && comparePreset === 'off' && (
            <>
              <ControlsPanel
                open={controlsOpen}
                visualMode={visualMode}
                morphology={morphology}
                mutation={mutation}
                assemblyState={assemblyState}
                filterId={filterId}
                spindleVisible={spindleVisible}
                thermalActive={thermalActive}
                labelsVisible={labelsVisible}
                metricScaleVisible={metricScaleVisible}
                anaphaseProgress={anaphaseProgress}
                autoRotate={autoRotate}
                cameraControlMode={cameraControlMode}
                bloomEnabled={bloomEnabled}
                bloomStrength={bloomStrength}
                bloomThreshold={bloomThreshold}
                dofEnabled={dofEnabled}
                dofAperture={dofAperture}
                envReflectionIntensity={envReflectionIntensity}
                qualitySetting={qualitySetting}
                labDetailMode={labDetailMode}
                activePipeline={activePipeline}
                perfStats={perfStats}
                clipPlane={clipPlane}
                measureMode={measureMode}
                measureUnit={measureUnit}
                measurementResult={measurementResult}
                colorblindMode={colorblindMode}
                comparePreset={comparePreset}
                customPdb={customPdb}
                pdbLoading={pdbLoading}
                pdbError={pdbError}
                isTeacherMode={isTeacherMode}
                onToggleColorblind={handleToggleColorblind}
                onChangeCompare={handleChangeCompare}
                onImportLocalFile={handleImportLocalFile}
                onFetchRcsb={handleFetchRcsb}
                onClearCustomPdb={handleClearCustomPdb}
                onCopyShareLink={handleCopyShareLink}
                onCapturePng={(scale) => sceneRef.current?.captureSnapshotPng(scale) ?? null}
                onExportGlb={(name) => sceneRef.current?.exportGlb(name) ?? Promise.resolve()}
                onExportStl={(name) => sceneRef.current?.exportStl(name)}
                onNotify={showToast}
                onClose={() => setControlsOpen(false)}
                onSelectVisualMode={handleVisualMode}
                onSelectMorphology={handleMorphology}
                onSelectMutation={handleMutation}
                onSelectFilter={handleFilter}
                onAnaphase={handleAnaphase}
                onExplode={handleExplode}
                onResetAssembly={handleResetAssembly}
                onScrubAnaphase={handleScrubAnaphase}
                onToggleSpindle={() =>
                  setSpindleVisible((p) => {
                    sceneRef.current?.setSpindleVisible(!p);
                    return !p;
                  })
                }
                onToggleThermal={() =>
                  setThermalActive((p) => {
                    sceneRef.current?.setThermalActive(!p);
                    return !p;
                  })
                }
                onToggleLabels={() =>
                  setLabelsVisible((p) => {
                    sceneRef.current?.setLabelsVisible(!p);
                    return !p;
                  })
                }
                onToggleMetricScale={() => setMetricScaleVisible((v) => !v)}
                onToggleAutoRotate={() =>
                  setAutoRotate((p) => {
                    sceneRef.current?.setAutoRotate(!p);
                    return !p;
                  })
                }
                onSelectCameraMode={handleCameraMode}
                onCameraPreset={handleCameraPreset}
                onCameraStep={handleCameraStep}
                onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
                onChangeQualitySetting={handleQualitySetting}
                onChangeLabDetailMode={handleLabDetailMode}
                onChangeClipPlane={handleClipPlane}
                onChangeMeasureMode={handleMeasureMode}
                onChangeMeasureUnit={setMeasureUnit}
                onApplyMeasurePreset={handleApplyMeasurePreset}
                onClearMeasurements={handleClearMeasurements}
                onToggleBloom={() => setBloomEnabled((b) => !b)}
                onChangeBloomPreset={handleBloomPreset}
                onChangeBloomStrength={setBloomStrength}
                onChangeBloomThreshold={setBloomThreshold}
                onToggleDof={() => setDofEnabled((d) => !d)}
                onChangeDofAperture={setDofAperture}
                onChangeEnvReflection={setEnvReflectionIntensity}
              />

              <InspectorPanel
                open={inspectorOpen}
                morphology={morphology}
                mutation={mutation}
                selectedPart={selectedPart}
                highlightedBand={highlightedBand}
                activePipeline={activePipeline}
                colorblindMode={colorblindMode}
                onSelectPartAndFocus={handleSelectPartAndFocus}
                onCyclePartFocus={handleCyclePartFocus}
                onHighlightBand={handleHighlightBand}
                onResetFocusAndCamera={handleResetFocusAndCamera}
                onLoadNucleosome={() =>
                  sceneRef.current?.loadNucleosomePreview() ?? Promise.resolve(false)
                }
                onRenderNucleosome={(canvas, yaw, pitch) =>
                  sceneRef.current?.renderNucleosomePreviewToCanvas(canvas, yaw, pitch) ?? false
                }
                onClose={() => setInspectorOpen(false)}
              />
            </>
          )}

          <InteractionHint
            visible={!gateOpen && comparePreset === 'off' && !isPresentationMode}
            cameraControlMode={cameraControlMode}
            onSelectCameraMode={handleCameraMode}
            onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
          />
        </>
      )}

      {gateOpen && (
        <ModeSelectModal
          selectedMode={experienceMode}
          isTeacherMode={isTeacherMode}
          onPreviewMode={handlePreviewMode}
          onEnterMode={handleEnterMode}
          onToggleTeacherMode={() => {
            setIsTeacherMode((prev) => {
              const next = !prev;
              showToast(
                next
                  ? 'Akses Guru aktif (Salin Link Kelas & Presentasi)'
                  : 'Akses Guru dinonaktifkan',
              );
              return next;
            });
          }}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/92 text-white text-xs font-semibold shadow-xl border border-indigo-400/40"
        >
          {toastMsg}
        </div>
      )}

      <TutorialModal open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
    </div>
  );
}

export default App;
