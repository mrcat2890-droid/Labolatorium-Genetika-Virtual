import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Expand,
  Microscope,
  RotateCcw,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { AnnotationsOverlay } from './components/AnnotationsOverlay';
import { ControlsPanel } from './components/ControlsPanel';
import { Header } from './components/Header';
import { InspectorPanel } from './components/InspectorPanel';
import { InteractionHint } from './components/InteractionHint';
import { ModeSelectModal } from './components/ModeSelectModal';
import { TutorialModal } from './components/TutorialModal';
import { StudyOverlay } from './components/study/StudyOverlay';
import { STRUCTURAL_MUTATIONS } from './science/iscnCytogenetics';
import type { StudyMissionStep } from './data/studyContent';
import { ChromosomeScene } from './three/ChromosomeScene';
import type {
  AssemblyState,
  ChromosomePartId,
  ExperienceMode,
  FilterId,
  GlassTier,
  MorphologyId,
  ScreenAnnotation,
  StructuralMutationId,
  VisualModeId,
} from './types/chromosome';
import {
  loadSavedGlassTier,
  resolveInitialExperienceMode,
  saveExperienceMode,
  saveGlassTier,
} from './utils/learningMode';

export function App() {
  const initialModeConfig = useMemo(
    () => resolveInitialExperienceMode(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChromosomeScene | null>(null);

  const [gateOpen, setGateOpen] = useState(!initialModeConfig.skipGate);
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(initialModeConfig.mode);
  const [glassTier, setGlassTier] = useState<GlassTier>(() => loadSavedGlassTier());

  const [visualMode, setVisualMode] = useState<VisualModeId>('sem');
  const [morphology, setMorphology] = useState<MorphologyId>('metacentric');
  const [mutation, setMutation] = useState<StructuralMutationId>('normal');
  const [assemblyState, setAssemblyState] = useState<AssemblyState>('assembled');
  const [filterId, setFilterId] = useState<FilterId>('all');
  const [selectedPart, setSelectedPart] = useState<ChromosomePartId | null>(null);
  const [annotations, setAnnotations] = useState<ScreenAnnotation[]>([]);
  const [fps, setFps] = useState(0);

  const [labelsVisible, setLabelsVisible] = useState(true);
  const [spindleVisible, setSpindleVisible] = useState(true);
  const [thermalActive, setThermalActive] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);

  const [controlsOpen, setControlsOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [tutorialOpen, setTutorialOpen] = useState(false);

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
        onFpsUpdate: setFps,
      },
      initialModeConfig.mode,
    );
    sceneRef.current = engine;
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePreviewMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
  }, []);

  const handleSwitchMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    saveExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
    if (typeof window !== 'undefined' && window.location.search.includes('mode=')) {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', mode);
      window.history.replaceState({}, '', url.toString());
    }
    if (mode === 'learn' && window.innerWidth < 1024) {
      setInspectorOpen(false);
      setSelectedPart(null);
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
    sceneRef.current?.setVisualMode(mode);
  }, []);

  const handleMorphology = useCallback((morph: MorphologyId) => {
    setMorphology(morph);
    setAssemblyState('assembled');
    sceneRef.current?.setMorphology(morph);
  }, []);

  const handleMutation = useCallback((mut: StructuralMutationId) => {
    const targetMorph = STRUCTURAL_MUTATIONS[mut].targetMorphology;
    setMutation(mut);
    setMorphology(targetMorph);
    setAssemblyState('assembled');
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
  }, []);

  const handleExplode = useCallback(() => {
    sceneRef.current?.runExplode();
    setAssemblyState('exploded');
  }, []);

  const handleResetAssembly = useCallback(() => {
    sceneRef.current?.resetAssembly();
    setAssemblyState('assembled');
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
      }, 120);
    } else {
      setAssemblyState('assembled');
    }
  }, []);

  const handleSelectPartAndFocus = useCallback((partId: ChromosomePartId) => {
    setSelectedPart(partId);
    sceneRef.current?.focusPart(partId);
  }, []);

  const isStudy = experienceMode === 'learn';

  return (
    <div
      className={`app-shell ${isStudy ? 'theme-study' : 'theme-lab'}`}
      data-glass={isStudy ? glassTier : undefined}
    >
      <div ref={canvasHostRef} className="fixed inset-0 z-0" />

      <AnnotationsOverlay
        visible={!gateOpen && labelsVisible}
        annotations={annotations}
        onSelectPart={(id) => {
          setSelectedPart(id);
          setInspectorOpen(true);
          if (window.innerWidth < 1024) setControlsOpen(false);
        }}
      />

      <Header
        experienceMode={experienceMode}
        fps={fps}
        gateOpen={gateOpen}
        controlsOpen={controlsOpen}
        inspectorOpen={inspectorOpen}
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

      {/* Mobile Drawer Backdrop */}
      {!gateOpen && (controlsOpen || (inspectorOpen && !isStudy)) && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/35 lg:hidden"
          onClick={() => {
            setControlsOpen(false);
            setInspectorOpen(false);
          }}
        />
      )}

      {/* Dual Experience Shells mirroring dna-3d-interactive */}
      {!gateOpen && isStudy && (
        <StudyOverlay
          open={controlsOpen}
          onClose={() => setControlsOpen(false)}
          glassTier={glassTier}
          onChangeGlassTier={handleGlassTier}
          visualMode={visualMode}
          morphology={morphology}
          mutation={mutation}
          assemblyState={assemblyState}
          selectedPart={selectedPart}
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

      {!gateOpen && !isStudy && (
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
            autoRotate={autoRotate}
            onClose={() => setControlsOpen(false)}
            onSelectVisualMode={handleVisualMode}
            onSelectMorphology={handleMorphology}
            onSelectMutation={handleMutation}
            onSelectFilter={handleFilter}
            onAnaphase={handleAnaphase}
            onExplode={handleExplode}
            onResetAssembly={handleResetAssembly}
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
            onToggleAutoRotate={() =>
              setAutoRotate((p) => {
                sceneRef.current?.setAutoRotate(!p);
                return !p;
              })
            }
            onResetCamera={() => sceneRef.current?.adjustCameraForViewport()}
          />

          <InspectorPanel
            open={inspectorOpen}
            morphology={morphology}
            mutation={mutation}
            selectedPart={selectedPart}
            onSelectPartAndFocus={handleSelectPartAndFocus}
            onClose={() => setInspectorOpen(false)}
          />
        </>
      )}

      {/* Mobile Floating Bottom Dock */}
      {!gateOpen && (
        <nav className="fixed bottom-2.5 left-2.5 right-2.5 z-30 lg:hidden flex items-center justify-center">
          <div className="hud-surface-subtle rounded-2xl p-1 flex items-center gap-1 w-full max-w-sm justify-between">
            {assemblyState === 'assembled' ? (
              <>
                <button
                  type="button"
                  onClick={handleAnaphase}
                  className="flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-sky-500" /> Anafase
                </button>
                <button
                  type="button"
                  onClick={handleExplode}
                  className="flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <Expand className="w-4 h-4 text-purple-500" /> Uraikan
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleResetAssembly}
                className="flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer text-emerald-500"
              >
                <RotateCcw className="w-4 h-4" /> Satukan
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setControlsOpen((v) => !v);
                setInspectorOpen(false);
                if (isStudy) setSelectedPart(null);
              }}
              className={`flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                controlsOpen ? 'bg-indigo-600 text-white' : 'hover:opacity-85'
              }`}
            >
              {isStudy ? (
                <BookOpen className="w-4 h-4" />
              ) : (
                <SlidersHorizontal className="w-4 h-4" />
              )}
              {isStudy ? 'Belajar' : 'Menu'}
            </button>
            {!isStudy && (
              <button
                type="button"
                onClick={() => {
                  setInspectorOpen((v) => !v);
                  setControlsOpen(false);
                }}
                className={`flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                  inspectorOpen ? 'bg-indigo-600 text-white' : 'hover:opacity-85'
                }`}
              >
                <Microscope className="w-4 h-4" /> Detail
              </button>
            )}
          </div>
        </nav>
      )}

      <InteractionHint visible={!gateOpen} />

      {gateOpen && (
        <ModeSelectModal
          selectedMode={experienceMode}
          onPreviewMode={handlePreviewMode}
          onEnterMode={handleEnterMode}
        />
      )}

      <TutorialModal open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
    </div>
  );
}

export default App;
