import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Expand,
  Eye,
  EyeOff,
  FlaskConical,
  HelpCircle,
  Layers,
  Microscope,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { ModeSelectModal } from './components/ModeSelectModal';
import { TutorialModal } from './components/TutorialModal';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  PART_ORDER,
  VISUAL_MODES,
  calculateArmRatio,
  calculateCentromereIndex,
  classifyLevanMorphology,
} from './data/chromosomeData';
import { ChromosomeScene } from './three/ChromosomeScene';
import type {
  AssemblyState,
  ChromosomePartId,
  ExperienceMode,
  FilterId,
  GlassTier,
  MorphologyId,
  ScreenAnnotation,
  VisualModeId,
} from './types/chromosome';
import {
  GLASS_TIER_OPTIONS,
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
  const [assemblyState, setAssemblyState] = useState<AssemblyState>('assembled');
  const [filterId, setFilterId] = useState<FilterId>('all');
  const [selectedPart, setSelectedPart] = useState<ChromosomePartId | null>(null);
  const [annotations, setAnnotations] = useState<ScreenAnnotation[]>([]);

  const [labelsVisible, setLabelsVisible] = useState(true);
  const [spindleVisible, setSpindleVisible] = useState(true);
  const [thermalActive, setThermalActive] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);

  const [controlsOpen, setControlsOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // Sync panel default open state with viewport width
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

  // Mount Three.js scene once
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
        onAnnotationsUpdate: (items) => {
          setAnnotations(items);
        },
      },
      initialModeConfig.mode,
    );
    sceneRef.current = engine;
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
    // Mount only once with initial mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePreviewMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
  }, []);

  const handleEnterMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    saveExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
    setGateOpen(false);
  }, []);

  const handleSwitchMode = useCallback((mode: ExperienceMode) => {
    setExperienceMode(mode);
    saveExperienceMode(mode);
    sceneRef.current?.setExperienceMode(mode);
  }, []);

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

  const toggleLabels = useCallback(() => {
    setLabelsVisible((prev) => {
      const next = !prev;
      sceneRef.current?.setLabelsVisible(next);
      return next;
    });
  }, []);

  const toggleSpindle = useCallback(() => {
    setSpindleVisible((prev) => {
      const next = !prev;
      sceneRef.current?.setSpindleVisible(next);
      return next;
    });
  }, []);

  const toggleThermal = useCallback(() => {
    setThermalActive((prev) => {
      const next = !prev;
      sceneRef.current?.setThermalActive(next);
      return next;
    });
  }, []);

  const toggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const activeMorph = MORPHOLOGY_CONFIGS[morphology];
  const ciValue = calculateCentromereIndex(activeMorph.pLength, activeMorph.qLength);
  const ratioValue = calculateArmRatio(activeMorph.pLength, activeMorph.qLength);
  const levanClass = classifyLevanMorphology(activeMorph.pLength, activeMorph.qLength);
  const partInfo = selectedPart ? CHROMOSOME_PARTS[selectedPart] : null;
  const isStudy = experienceMode === 'learn';

  return (
    <div
      className={`app-shell ${isStudy ? 'theme-study' : 'theme-lab'}`}
      data-glass={isStudy ? glassTier : undefined}
    >
      {/* Live 3D WebGL Host */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0" />

      {/* 3D Projected Callouts */}
      {!gateOpen && labelsVisible && (
        <div className="fixed inset-0 z-10 pointer-events-none hidden sm:block">
          {annotations
            .filter((a) => a.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                className="callout-pill hud-surface-subtle"
                style={{
                  left: `${item.x}px`,
                  top: `${item.y}px`,
                  borderLeft: `3px solid ${item.colorHex}`,
                }}
                onClick={() => {
                  setSelectedPart(item.id);
                  setInspectorOpen(true);
                }}
              >
                <span className="block font-bold">{item.title}</span>
                <span className="block text-[10px] hud-muted">{item.subtitle}</span>
              </button>
            ))}
        </div>
      )}

      {/* Top Responsive Header */}
      <header className="fixed top-0 left-0 right-0 z-30 p-2.5 sm:p-3.5 pointer-events-none">
        <div className="flex items-center justify-between gap-2 max-w-[1600px] mx-auto">
          <div className="hud-surface-subtle rounded-2xl px-3 py-2 flex items-center gap-2.5 pointer-events-auto min-w-0">
            <a
              href="../index.html"
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg hud-card hover:opacity-85 shrink-0"
              title="Kembali ke Beranda GEN-OS"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Beranda</span>
            </a>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                <h1 className="font-display text-[11px] sm:text-xs font-extrabold tracking-wider truncate">
                  KROMO-LAB 3D
                </h1>
                <span className="hidden md:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400">
                  {isStudy ? 'BELAJAR' : 'LAB · THREE.JS'}
                </span>
              </div>
              <p className="text-[10px] hud-muted truncate hidden sm:block">
                Sitogenetika Metafase ISCN 2020 · Model Lup Kondensin II/I
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
            {/* Quick Mode Toggle */}
            {!gateOpen && (
              <div className="hud-surface-subtle rounded-xl p-0.5 flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('learn')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    isStudy ? 'bg-indigo-600 text-white' : 'hud-muted hover:opacity-100'
                  }`}
                  title="Mode Belajar SMA"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Belajar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('lab')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    !isStudy ? 'bg-violet-600 text-white' : 'hud-muted hover:opacity-100'
                  }`}
                  title="Mode Lab Sitogenetika"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Lab</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              className="hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-90"
              title="Panduan Tutorial"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Tutorial</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setControlsOpen((v) => !v);
                if (window.innerWidth < 1024) setInspectorOpen(false);
              }}
              className={`hidden lg:flex hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold items-center gap-1 cursor-pointer ${
                controlsOpen ? 'ring-1 ring-indigo-500' : ''
              }`}
              title="Tampilkan/Sembunyikan Menu"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Menu</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setInspectorOpen((v) => !v);
                if (window.innerWidth < 1024) setControlsOpen(false);
              }}
              className={`hidden lg:flex hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold items-center gap-1 cursor-pointer ${
                inspectorOpen ? 'ring-1 ring-indigo-500' : ''
              }`}
              title="Tampilkan/Sembunyikan Detail"
            >
              <Microscope className="w-3.5 h-3.5" />
              <span>Detail</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {!gateOpen && (controlsOpen || inspectorOpen) && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/35 lg:hidden"
          onClick={() => {
            setControlsOpen(false);
            setInspectorOpen(false);
          }}
        />
      )}

      {/* Left Controls Panel */}
      {!gateOpen && controlsOpen && (
        <aside className="hud-surface thin-scroll fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[58vh] lg:right-auto lg:top-[76px] lg:bottom-4 lg:w-[300px] lg:max-h-none overflow-y-auto rounded-2xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 text-indigo-500">
              <Layers className="w-3.5 h-3.5" /> Kontrol Sitogenetika
            </span>
            <button
              type="button"
              onClick={() => setControlsOpen(false)}
              className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Glass Tier Selector (Mode Belajar only) */}
          {isStudy && (
            <>
              <div className="mb-2.5">
                <p className="text-[10.5px] font-semibold hud-muted mb-1.5">
                  Tingkat Kaca iOS (Mode Belajar)
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {GLASS_TIER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleGlassTier(opt.id)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        glassTier === opt.id
                          ? 'bg-indigo-600 text-white'
                          : 'hud-card hover:opacity-85'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="hud-divider" />
            </>
          )}

          {/* Visual Representation Modes */}
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
            Mode Representasi
          </p>
          <div className="grid gap-1.5">
            {VISUAL_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleVisualMode(m.id)}
                className={`w-full text-left rounded-xl px-3 py-2 cursor-pointer transition-all ${
                  visualMode === m.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'hud-card hover:opacity-90'
                }`}
              >
                <span className="block text-xs font-bold">{m.name}</span>
                <span
                  className={`block text-[10.5px] mt-0.5 ${
                    visualMode === m.id ? 'text-indigo-100' : 'hud-muted'
                  }`}
                >
                  {m.subtitle}
                </span>
              </button>
            ))}
          </div>

          <div className="hud-divider" />

          {/* Morphology ISCN / Levan (1964) */}
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
            Morfologi ISCN 2020 (Levan 1964)
          </p>
          <div className="grid gap-1.5">
            {(['metacentric', 'submetacentric', 'acrocentric'] as MorphologyId[]).map((mId) => {
              const cfg = MORPHOLOGY_CONFIGS[mId];
              return (
                <button
                  key={mId}
                  type="button"
                  onClick={() => handleMorphology(mId)}
                  className={`w-full text-left rounded-xl px-3 py-2 cursor-pointer transition-all ${
                    morphology === mId
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'hud-card hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{cfg.shortName}</span>
                    <span
                      className={`font-mono-num text-[10px] ${
                        morphology === mId ? 'text-violet-100' : 'hud-muted'
                      }`}
                    >
                      {cfg.iscnGroup}
                    </span>
                  </div>
                  <span
                    className={`block text-[10px] mt-0.5 ${
                      morphology === mId ? 'text-violet-100' : 'hud-muted'
                    }`}
                  >
                    {cfg.ratioHint} · {cfg.exampleChromosomes}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hud-divider" />

          {/* Mitosis Actions */}
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
            Pemisahan &amp; Mitosis
          </p>
          <div className="grid gap-1.5">
            {assemblyState === 'assembled' ? (
              <>
                <button
                  type="button"
                  onClick={handleAnaphase}
                  className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> Pisahkan Kromatid (Anafase)
                </button>
                <button
                  type="button"
                  onClick={handleExplode}
                  className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Expand className="w-3.5 h-3.5" /> Uraikan Bagian (Exploded View)
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleResetAssembly}
                className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Gabungkan Kembali Kromosom
              </button>
            )}
          </div>

          <div className="hud-divider" />

          {/* Toggles */}
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
            Biofisika &amp; Tampilan
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={toggleSpindle}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                spindleVisible ? 'bg-indigo-600/90 text-white' : 'hud-card'
              }`}
            >
              <Sparkles className="w-3 h-3" /> Spindel
            </button>
            <button
              type="button"
              onClick={toggleThermal}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                thermalActive ? 'bg-indigo-600/90 text-white' : 'hud-card'
              }`}
            >
              <Compass className="w-3 h-3" /> Termal
            </button>
            <button
              type="button"
              onClick={toggleLabels}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                labelsVisible ? 'bg-indigo-600/90 text-white' : 'hud-card'
              }`}
            >
              {labelsVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Label
            </button>
            <button
              type="button"
              onClick={toggleAutoRotate}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                autoRotate ? 'bg-indigo-600/90 text-white' : 'hud-card'
              }`}
            >
              <RotateCw className="w-3 h-3" /> Putar
            </button>
          </div>
          <button
            type="button"
            onClick={() => sceneRef.current?.adjustCameraForViewport()}
            className="w-full mt-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold hud-card hover:opacity-85 cursor-pointer"
          >
            Reset Sudut Pandang Kamera
          </button>

          <div className="hud-divider" />

          {/* Isolation Filter Chips */}
          <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
            Isolasi Komponen
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleFilter('all')}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer ${
                filterId === 'all' ? 'bg-indigo-600 text-white' : 'hud-card'
              }`}
            >
              Semua
            </button>
            {PART_ORDER.filter((id) => id !== 'satellite' || activeMorph.hasSatellite).map(
              (id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleFilter(id)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer flex items-center gap-1 ${
                    filterId === id ? 'bg-indigo-600 text-white' : 'hud-card'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: CHROMOSOME_PARTS[id].colorHex }}
                  />
                  {CHROMOSOME_PARTS[id].shortLabel}
                </button>
              ),
            )}
          </div>
        </aside>
      )}

      {/* Right Inspector Panel */}
      {!gateOpen && inspectorOpen && (
        <aside className="hud-surface thin-scroll fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[58vh] lg:left-auto lg:top-[76px] lg:bottom-4 lg:w-[300px] lg:max-h-none overflow-y-auto rounded-2xl p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-indigo-500">
              Inspektor Sitogenetika
            </span>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
              aria-label="Tutup inspektor"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live Quantitative ISCN / Levan Readout */}
          <div className="hud-card rounded-xl p-3 mb-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-bold">Indeks Sentromer (CI)</span>
              <span className="font-mono-num font-bold text-indigo-500">
                {ciValue.toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="hud-muted">Rasio Lengan (q / p)</span>
              <span className="font-mono-num font-semibold">{ratioValue.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="hud-muted">Klasifikasi Levan</span>
              <span className="font-semibold capitalize">{levanClass}</span>
            </div>
            <p className="text-[10px] hud-muted mt-1.5 leading-snug">
              {activeMorph.referenceNote}
            </p>
          </div>

          {!partInfo ? (
            <div className="hud-card rounded-xl p-4 text-center">
              <Microscope className="w-7 h-7 mx-auto text-indigo-500 mb-2" />
              <h3 className="text-xs font-bold">Ketuk Bagian Kromosom 3D</h3>
              <p className="text-[11px] hud-muted mt-1 leading-relaxed">
                Pilih sentromer, kinetokor, telomer, lengan p/q, pita G-bands, atau K-fibers untuk
                membaca struktur dan peran biologisnya.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-full mt-1 shrink-0"
                  style={{
                    backgroundColor: partInfo.colorHex,
                    boxShadow: `0 0 12px ${partInfo.colorHex}`,
                  }}
                />
                <div>
                  <h2 className="text-sm font-bold leading-snug">{partInfo.name}</h2>
                  <p className="text-[10.5px] hud-muted">{partInfo.classification}</p>
                </div>
              </div>

              {isStudy && (
                <div className="rounded-xl p-3 bg-indigo-500/12 border border-indigo-500/25">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                    Ringkasan Cepat SMA
                  </span>
                  <p className="text-xs mt-1 leading-relaxed">{partInfo.studySummary}</p>
                </div>
              )}

              <div className="hud-card rounded-xl p-3 space-y-2 text-[11px]">
                <div>
                  <span className="block text-[10px] hud-muted">Komposisi Molekuler</span>
                  <span className="font-semibold">{partInfo.composition}</span>
                </div>
                <div>
                  <span className="block text-[10px] hud-muted">Lokasi Sitologis</span>
                  <span className="font-semibold">{partInfo.location}</span>
                </div>
                <div>
                  <span className="block text-[10px] hud-muted">Signifikansi Klinis</span>
                  <span className="font-semibold">{partInfo.clinical}</span>
                </div>
              </div>

              <div className="hud-card rounded-xl p-3 text-[11px] leading-relaxed">
                <h4 className="font-bold text-indigo-500 text-[10px] uppercase tracking-wider mb-1">
                  Morfologi Modern
                </h4>
                <p className="hud-muted">{partInfo.description}</p>
                <h4 className="font-bold text-indigo-500 text-[10px] uppercase tracking-wider mt-2.5 mb-1">
                  Peran Mitosis
                </h4>
                <p className="hud-muted">{partInfo.functionText}</p>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Mobile Floating Quick Dock */}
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
              }}
              className={`flex-1 py-1.5 rounded-xl text-[10.5px] font-bold flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                controlsOpen ? 'bg-indigo-600 text-white' : 'hover:opacity-85'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" /> Menu
            </button>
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
          </div>
        </nav>
      )}

      {/* Desktop Subtle Hint */}
      {!gateOpen && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden lg:block pointer-events-none">
          <div className="hud-surface-subtle rounded-full px-3.5 py-1 text-[10.5px] hud-muted flex items-center gap-2 whitespace-nowrap">
            <span>Geser: Rotasi 360°</span>
            <span>·</span>
            <span>Scroll: Zoom</span>
            <span>·</span>
            <span>Ketuk Kromosom: Inspeksi Anatomi</span>
          </div>
        </div>
      )}

      {/* Welcome Mode Gate */}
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
