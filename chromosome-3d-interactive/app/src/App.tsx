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
import { ChromosomeScene } from './three/ChromosomeScene';
import {
  BLOOM_PRESETS,
  type CameraControlMode,
  type CameraStepAction,
  type CameraViewPreset,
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
  MeasureOverlayData,
  MeasurePresetId,
  MeasurementResult,
  MorphologyId,
  PerformanceStats,
  QualityTierSetting,
  ScreenAnnotation,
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
  const initialModeConfig = useMemo(
    () => resolveInitialExperienceMode(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );
  const initialDevice = useMemo(() => detectAutoQualityTier(), []);
  const isMobileViewport = useIsMobileViewport();

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChromosomeScene | null>(null);
  const transitionUpdaterRef = useRef<TransitionDomUpdater | null>(null);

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

  // Chromosome State
  const [visualMode, setVisualMode] = useState<VisualModeId>(sharedUrl.view ?? 'sem');
  const [morphology, setMorphology] = useState<MorphologyId>(sharedUrl.morph ?? 'metacentric');
  const [mutation, setMutation] = useState<StructuralMutationId>(sharedUrl.mut ?? 'normal');
  const [assemblyState, setAssemblyState] = useState<AssemblyState>('assembled');
  const [anaphaseProgress, setAnaphaseProgress] = useState<number>(0);
  const [filterId, setFilterId] = useState<FilterId>('all');
  const [selectedPart, setSelectedPart] = useState<ChromosomePartId | null>(null);
  const [highlightedBand, setHighlightedBand] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<ScreenAnnotation[]>([]);

  // Quality, Post-Processing & Optics
  const [qualitySetting, setQualitySetting] = useState<QualityTierSetting>('auto');
  const [perfStats, setPerfStats] = useState<PerformanceStats>({
    fps: 0,
    dpr: 1,
    drawCalls: 0,
    frameMs: 0,
    effectiveTier: initialDevice.tier,
    deviceFormFactor: initialDevice.formFactor,
  });
  const [cameraControlMode, setCameraControlMode] = useState<CameraControlMode>('orbit');
  const [bloomEnabled, setBloomEnabled] = useState<boolean>(false);
  const [bloomStrength, setBloomStrength] = useState<number>(BLOOM_PRESETS.cinematic.strength);
  const [bloomThreshold, setBloomThreshold] = useState<number>(BLOOM_PRESETS.cinematic.threshold);
  const [dofEnabled, setDofEnabled] = useState<boolean>(false);
  const [dofAperture, setDofAperture] = useState<number>(0.00025);
  const [envReflectionIntensity, setEnvReflectionIntensity] = useState<number>(1.0);

  const [clipPlane, setClipPlane] = useState<ClipPlaneState>({
    enabled: false,
    axis: 'y',
    offset: 0,
  });

  const [measureMode, setMeasureMode] = useState<MeasureMode>('off');
  const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(null);
  const [measureOverlay, setMeasureOverlay] = useState<MeasureOverlayData>({
    active: false,
    pins: [],
    badge: null,
  });

  const [labelsVisible, setLabelsVisible] = useState<boolean>(sharedUrl.labels ?? true);
  const [spindleVisible, setSpindleVisible] = useState<boolean>(true);
  const [thermalActive, setThermalActive] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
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

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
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

  // Esc exits Mode Zen; Shift+G toggles hidden Teacher Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.key === 'Escape' && isZenMode) {
        setIsZenMode(false);
      } else if (!typing && e.shiftKey && (e.key === 'G' || e.key === 'g')) {
        setIsTeacherMode((prev) => {
          const next = !prev;
          showToast(
            next ? 'Mode Guru aktif (Salin Link Kelas & Presentasi)' : 'Mode Guru disembunyikan',
          );
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isZenMode, showToast]);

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
      const wide = window.innerWidth >= 1024;
      setControlsOpen(wide);
      setInspectorOpen(wide);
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
        onAnnotationsUpdate: setAnnotations,
        onPerfStatsUpdate: setPerfStats,
        onMeasureUpdate: setMeasurementResult,
        onMeasureOverlayUpdate: setMeasureOverlay,
        onTransitionUpdate: (st) => transitionUpdaterRef.current?.(st),
        onScaleBarUpdate: setScaleBar,
      },
      initialModeConfig.mode,
    );
    sceneRef.current = engine;
    if (sharedUrl.view) engine.setVisualMode(sharedUrl.view);
    if (sharedUrl.morph) engine.setMorphology(sharedUrl.morph);
    if (sharedUrl.mut) engine.setStructuralMutation(sharedUrl.mut);
    if (typeof sharedUrl.labels === 'boolean') engine.setLabelsVisible(sharedUrl.labels);
    engine.setColorblindMode(loadColorblindMode());
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamic setViewOffset
  useEffect(() => {
    const engine = sceneRef.current;
    if (!engine) return;
    if (gateOpen || isZenMode) {
      engine.setViewOffset(0, 0);
      return;
    }
    if (isMobileViewport) {
      const h = window.innerHeight || 844;
      engine.setViewOffset(0, Math.round(mobileSheetFraction * h * 0.36));
    } else if (experienceMode === 'learn' && controlsOpen) {
      engine.setViewOffset(-130, 0);
    } else {
      engine.setViewOffset(0, 0);
    }
  }, [gateOpen, isZenMode, isMobileViewport, mobileSheetFraction, experienceMode, controlsOpen]);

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

  const isStudy = experienceMode === 'learn';

  return (
    <div
      className={`app-shell ${isStudy ? 'theme-study' : 'theme-lab'}`}
      data-glass={isStudy ? glassTier : undefined}
    >
      <ChromosomeCanvas hostRef={canvasHostRef} />

      <AnnotationsOverlay
        visible={
          !gateOpen &&
          !isZenMode &&
          !isMobileViewport &&
          labelsVisible &&
          !clipPlane.enabled &&
          measureMode === 'off' &&
          comparePreset === 'off'
        }
        colorblindMode={colorblindMode}
        annotations={annotations}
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
          data={measureOverlay}
          measureMode={measureMode}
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
          morphology={morphology}
          mutation={mutation}
          visualMode={visualMode}
          selectedPart={selectedPart}
          isZenMode={isZenMode}
          onToggleZenMode={() => setIsZenMode((z) => !z)}
          onSheetHeightChange={setMobileSheetFraction}
          onClearSelectedPart={() => setSelectedPart(null)}
          onChangeGlassTier={handleGlassTier}
          onToggleColorblind={handleToggleColorblind}
          onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
          onApplyMission={handleApplyMission}
          onSelectMorphology={handleMorphology}
          onSelectMutation={handleMutation}
          onSelectVisualMode={handleVisualMode}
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
          perfStats={perfStats}
          clipPlane={clipPlane}
          measureMode={measureMode}
          measurementResult={measurementResult}
          isZenMode={isZenMode}
          onToggleZenMode={() => setIsZenMode((z) => !z)}
          onSheetHeightChange={setMobileSheetFraction}
          onSwitchToStudy={() => handleSwitchMode('learn')}
          onSelectVisualMode={handleVisualMode}
          onSelectMorphology={handleMorphology}
          onSelectMutation={handleMutation}
          onSelectFilter={handleFilter}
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
          onChangeClipPlane={handleClipPlane}
          onChangeMeasureMode={handleMeasureMode}
          onApplyMeasurePreset={handleApplyMeasurePreset}
          onClearMeasurements={handleClearMeasurements}
          onToggleBloom={() => setBloomEnabled((b) => !b)}
          onChangeBloomPreset={handleBloomPreset}
          onChangeBloomStrength={setBloomStrength}
          onChangeBloomThreshold={setBloomThreshold}
          onToggleDof={() => setDofEnabled((d) => !d)}
          onChangeDofAperture={setDofAperture}
          onChangeEnvReflection={setEnvReflectionIntensity}
          colorblindMode={colorblindMode}
          onToggleColorblind={handleToggleColorblind}
          onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
          onCapturePng={(scale) => sceneRef.current?.captureSnapshotPng(scale) ?? null}
          onExportGlb={(name) => sceneRef.current?.exportGlb(name) ?? Promise.resolve()}
          onExportStl={(name) => sceneRef.current?.exportStl(name)}
        />
      )}

      {/* Desktop Shells */}
      {!isMobileViewport && (
        <>
          <Header
            experienceMode={experienceMode}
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
            onCopyShareLink={handleCopyShareLink}
            onTogglePresentation={handleTogglePresentation}
            onSwitchMode={handleSwitchMode}
            onOpenTutorial={() => setTutorialOpen(true)}
            onToggleControls={() => {
              setControlsOpen((v) => !v);
              if (window.innerWidth < 1024) setInspectorOpen(false);
            }}
            onToggleInspector={() => {
              setInspectorOpen((v) => !v);
              if (window.innerWidth < 1024) setControlsOpen(false);
            }}
          />

          {!gateOpen && isStudy && comparePreset === 'off' && (
            <StudyOverlay
              open={controlsOpen}
              onClose={() => setControlsOpen(false)}
              glassTier={glassTier}
              colorblindMode={colorblindMode}
              onChangeGlassTier={handleGlassTier}
              onToggleColorblind={handleToggleColorblind}
              onOpenCompare={() => handleChangeCompare('meta_vs_acro')}
              visualMode={visualMode}
              morphology={morphology}
              mutation={mutation}
              assemblyState={assemblyState}
              selectedPart={selectedPart}
              initialMissionId={activeMissionId}
              isPresentationMode={isPresentationMode}
              onMissionChange={setActiveMissionId}
              onTogglePresentation={handleTogglePresentation}
              onClearSelectedPart={() => setSelectedPart(null)}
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
                perfStats={perfStats}
                clipPlane={clipPlane}
                measureMode={measureMode}
                measurementResult={measurementResult}
                colorblindMode={colorblindMode}
                onCapturePng={(scale) => sceneRef.current?.captureSnapshotPng(scale) ?? null}
                onExportGlb={(name) => sceneRef.current?.exportGlb(name) ?? Promise.resolve()}
                onExportStl={(name) => sceneRef.current?.exportStl(name)}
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
                onChangeClipPlane={handleClipPlane}
                onChangeMeasureMode={handleMeasureMode}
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
                onSelectPartAndFocus={handleSelectPartAndFocus}
                onCyclePartFocus={handleCyclePartFocus}
                onHighlightBand={handleHighlightBand}
                onClose={() => setInspectorOpen(false)}
              />
            </>
          )}

          <InteractionHint visible={!gateOpen && comparePreset === 'off'} />
        </>
      )}

      {gateOpen && (
        <ModeSelectModal
          selectedMode={experienceMode}
          onPreviewMode={handlePreviewMode}
          onEnterMode={handleEnterMode}
          onOpenTeacherMode={() => {
            setIsTeacherMode(true);
            handleEnterMode('learn');
            showToast('Mode Guru aktif (Salin Link Kelas & Presentasi)');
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
