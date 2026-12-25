import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AssemblyModeType,
    BasePairSelectionInfo,
    CameraControlMode,
    CameraStepAction,
    CameraStepCommand,
    ClipPlaneState,
    ComparePresetType,
    ConformationType,
    EffectiveQualityTier,
    ExportFormatType,
    FilterComponentType,
    LabDetailMode,
    MeasureModeType,
    MeasurePresetType,
    MeasureUnitType,
    MeasurementResult,
    MolecularConditionType,
    ParsedPdbStructure,
    PerformanceStats,
    QualityTierSetting,
    RenderModeType,
    RenderPipelineTier,
    VrGameTelemetry,
    VrHeadsetTelemetry,
    VrLocomotionMode,
    VrPointerTelemetry,
    WebXrSupportStatus
} from './types/dna';
import { DNA_DATA } from './data/dnaData';
import { calculateSequenceStats } from './science/thermodynamics';
import { fetchRcsbPdb, parsePdbText } from './science/pdbParser';
import {
    generateFastaFileContent,
    generateMetricsCsvContent,
    generateMetricsJsonContent,
    generatePdbFileContent,
    triggerDataUrlDownload,
    triggerFileDownload
} from './utils/scienceExport';
import { detectAutoQualityTier, detectDeviceFormFactor } from './utils/deviceProfile';
import { useIsMobileViewport } from './hooks/useIsMobileViewport';
import { AnnotationDomUpdater, MeasurementOverlayUpdater, TransitionDomUpdater } from './three/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DnaCanvas } from './components/DnaCanvas';
import { Header } from './components/Header';
import { ControlsPanel } from './components/ControlsPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { AnnotationsOverlay } from './components/AnnotationsOverlay';
import { TutorialModal } from './components/TutorialModal';
import { InteractionHint } from './components/InteractionHint';
import { VrHudOverlay } from './components/VrHudOverlay';
import { TransitionProgressBar } from './components/TransitionProgressBar';
import { MobileShell } from './components/mobile/MobileShell';
import { StudyOverlay, GlassLevelType } from './components/study/StudyOverlay';
import { MobileStudyShell } from './components/study/MobileStudyShell';
import { CompareOverlay } from './components/CompareOverlay';
import { MeasurementOverlay } from './components/MeasurementOverlay';
import { StudyLessonStep } from './data/studyContent';
import { ModeSelectModal } from './components/ModeSelectModal';
import { buildShareableUrl, copyTextToClipboard, parseSharedUrlState } from './utils/shareState';

const APP_MODE_KEY = 'genos_app_mode';
type AppMode = 'study' | 'lab';

function isSinglePanelViewport(): boolean {
    return typeof window !== 'undefined' && (window.innerWidth <= 1180 || window.innerHeight <= 540);
}

export const App: React.FC = () => {
    const initialDevice = useMemo(() => detectAutoQualityTier(), []);
    const sharedUrl = useMemo(() => parseSharedUrlState(), []);
    const isMobileViewport = useIsMobileViewport();
    const [appMode, setAppMode] = useState<AppMode>(() => {
        if (sharedUrl.mode) return sharedUrl.mode;
        try {
            return localStorage.getItem(APP_MODE_KEY) === 'lab' ? 'lab' : 'study';
        } catch {
            return 'study';
        }
    });
    // Skip ModeSelectModal when a student opens a teacher-prepared share link!
    const [showModeGate, setShowModeGate] = useState<boolean>(() => !sharedUrl.hasExplicitScene);
    const [previewMode, setPreviewMode] = useState<AppMode>(appMode);
    // Hidden Teacher Mode: ONLY active via ?guru=1, Shift+G, or subtle "Akses Guru" toggle
    const [isTeacherMode, setIsTeacherMode] = useState<boolean>(() => Boolean(sharedUrl.guru));
    const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);
    const [activeMissionId, setActiveMissionId] = useState<number>(sharedUrl.mission ?? 1);
    const [mobileBottomFraction, setMobileBottomFraction] = useState<number>(0);
    const [isMobileZenMode, setIsMobileZenMode] = useState<boolean>(false);
    const [studyLeftPanelOpen, setStudyLeftPanelOpen] = useState<boolean>(true);
    const [builderFilledCount, setBuilderFilledCount] = useState<number | null>(null);
    const [builderWrongTrigger, setBuilderWrongTrigger] = useState<number>(0);
    const [comparePreset, setComparePreset] = useState<ComparePresetType>('off');
    const [highlightedCodonIndex, setHighlightedCodonIndex] = useState<number | null>(null);
    const [focusCodonTrigger, setFocusCodonTrigger] = useState<number>(0);
    const [highlightedPairRange, setHighlightedPairRange] = useState<[number, number] | null>(null);
    const [focusPairRangeTrigger, setFocusPairRangeTrigger] = useState<number>(0);
    const [exportModelRequest, setExportModelRequest] = useState<{ id: number; format: 'glb' | 'stl'; filename: string } | null>(null);

    const handleHighlightCodon = useCallback((codonIdx: number | null) => {
        setHighlightedCodonIndex(codonIdx);
        if (codonIdx !== null) {
            setHighlightedPairRange(null);
            setFocusCodonTrigger(p => p + 1);
        }
    }, []);

    const handleHighlightPairRange = useCallback((range: [number, number] | null) => {
        setHighlightedPairRange(range);
        if (range !== null) {
            setHighlightedCodonIndex(null);
            setMeasureMode('off');
            setFocusPairRangeTrigger(p => p + 1);
        }
    }, []);

    const handleChangeCompare = useCallback((preset: ComparePresetType) => {
        setComparePreset(preset);
        if (preset !== 'off') {
            setCustomPdb(null);
            setBuilderFilledCount(null);
            setHighlightedCodonIndex(null);
            setHighlightedPairRange(null);
            setConformation('B');
            setCondition('normal');
            setAssemblyMode('assembled');
            setIsDesktopControlsCollapsed(true);
            setIsDesktopInspectorCollapsed(true);
            setResetCameraTrigger(p => p + 1);
        }
    }, []);
    const [colorblindMode, setColorblindMode] = useState<boolean>(() => {
        try { return localStorage.getItem('genos_colorblind_mode') === '1'; } catch { return false; }
    });
    const [glassLevel, setGlassLevel] = useState<GlassLevelType>(() => {
        try {
            const v = localStorage.getItem('genos_glass_level');
            return v === 'medium' || v === 'solid' ? v : 'clear';
        } catch {
            return 'clear';
        }
    });

    const handleToggleColorblind = useCallback(() => {
        setColorblindMode(prev => {
            const next = !prev;
            try { localStorage.setItem('genos_colorblind_mode', next ? '1' : '0'); } catch { /* ignore */ }
            return next;
        });
    }, []);

    const handleChangeGlassLevel = useCallback((lvl: GlassLevelType) => {
        setGlassLevel(lvl);
        try { localStorage.setItem('genos_glass_level', lvl); } catch { /* ignore */ }
    }, []);

    const switchAppMode = useCallback((mode: AppMode) => {
        setAppMode(mode);
        setPreviewMode(mode);
        setIsMobileZenMode(false);
        setMobileBottomFraction(0);
        setBuilderFilledCount(null);
        setComparePreset('off');
        setHighlightedCodonIndex(null);
        if (mode === 'lab') setIsPresentationMode(false);
        try {
            localStorage.setItem(APP_MODE_KEY, mode);
        } catch {
            // ignore
        }
    }, []);

    const handleEnterMode = useCallback((mode: AppMode) => {
        switchAppMode(mode);
        setShowModeGate(false);
    }, [switchAppMode]);

    const handleApplyLesson = useCallback((step: StudyLessonStep) => {
        const s = step.applyState;
        if (s.conformation) setConformation(s.conformation);
        if (s.renderMode) setRenderMode(s.renderMode);
        if (s.condition) setCondition(s.condition);
        if (s.assemblyMode) setAssemblyMode(s.assemblyMode);
        if (s.filterComponent) setFilterComponent(s.filterComponent);
        if (typeof s.autoRotate === 'boolean') setAutoRotate(s.autoRotate);
        if (typeof s.showIons === 'boolean') setShowIons(s.showIons);
        if (typeof s.temperatureC === 'number') setTemperatureC(s.temperatureC);
        if (typeof s.labelsVisible === 'boolean') setLabelsVisible(s.labelsVisible);
        if (s.sequence) setSequence(s.sequence);
        setCustomPdb(null);
        setSelectedComponentKey(null);
        setSelectedPairInfo(null);
        setResetCameraTrigger(p => p + 1);
    }, []);

    const [conformation, setConformation] = useState<ConformationType>(sharedUrl.conformation ?? 'B');
    const [renderMode, setRenderMode] = useState<RenderModeType>(sharedUrl.renderMode ?? 'bio');
    const [condition, setCondition] = useState<MolecularConditionType>(sharedUrl.condition ?? 'normal');
    const [assemblyMode, setAssemblyMode] = useState<AssemblyModeType>(sharedUrl.assemblyMode ?? 'assembled');
    const [sequence, setSequence] = useState<string>(sharedUrl.sequence ?? 'ATGCGTACCTACGATC');
    const [filterComponent, setFilterComponent] = useState<FilterComponentType>('all');
    const [autoRotate, setAutoRotate] = useState<boolean>(true);
    const [thermalDynamics, setThermalDynamics] = useState<boolean>(true);
    const [showIons, setShowIons] = useState<boolean>(false);
    const [metricScaleVisible, setMetricScaleVisible] = useState<boolean>(false);
    const [measureMode, setMeasureMode] = useState<MeasureModeType>('off');
    const [measureUnit, setMeasureUnit] = useState<MeasureUnitType>('A');
    const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(null);
    const [measureClearTrigger, setMeasureClearTrigger] = useState<number>(0);
    const [measurePresetRequest, setMeasurePresetRequest] = useState<{ id: number; preset: MeasurePresetType } | null>(null);
    const [clipPlane, setClipPlane] = useState<ClipPlaneState>({
        enabled: false,
        axis: 'y',
        position: 50,
        flipped: false
    });
    const measurementUpdaterRef = useRef<MeasurementOverlayUpdater | null>(null);
    const [labelsVisible, setLabelsVisible] = useState<boolean>(() =>
        sharedUrl.labels !== undefined ? sharedUrl.labels : initialDevice.formFactor === 'desktop'
    );

    // SantaLucia thermodynamics state
    const [temperatureC, setTemperatureC] = useState<number>(37);
    const [saltNaMm, setSaltNaMm] = useState<number>(100);
    const [mgMm, setMgMm] = useState<number>(2.0);

    // Performance & optics
    const [qualitySetting, setQualitySetting] = useState<QualityTierSetting>('auto');
    const [labDetailMode, setLabDetailMode] = useState<LabDetailMode>(() => {
        try {
            const saved = localStorage.getItem('genos_lab_detail_mode');
            if (saved === 'auto' || saved === 'standard' || saved === 'blender') return saved;
        } catch {
            // ignore storage errors
        }
        return 'auto';
    });
    const handleChangeLabDetailMode = useCallback((m: LabDetailMode) => {
        setLabDetailMode(m);
        try { localStorage.setItem('genos_lab_detail_mode', m); } catch { /* ignore */ }
    }, []);
    const [showEnzymes, setShowEnzymes] = useState<boolean>(() => {
        try {
            const saved = localStorage.getItem('genos_show_enzymes');
            if (saved === '0') return false;
        } catch { /* ignore */ }
        return true;
    });
    const handleToggleEnzymes = useCallback(() => {
        setShowEnzymes(prev => {
            const next = !prev;
            try { localStorage.setItem('genos_show_enzymes', next ? '1' : '0'); } catch { /* ignore */ }
            return next;
        });
    }, []);
    const [effectiveTier, setEffectiveTier] = useState<EffectiveQualityTier>(initialDevice.tier);
    const [activePipeline, setActivePipeline] = useState<RenderPipelineTier>('three_procedural');
    const [bloomEnabled, setBloomEnabled] = useState<boolean>(() => initialDevice.tier !== 'low');
    const [bloomStrength, setBloomStrength] = useState<number>(0.36);
    const [bloomThreshold, setBloomThreshold] = useState<number>(0.82);
    const [dofEnabled, setDofEnabled] = useState<boolean>(() => initialDevice.tier === 'high');
    const [dofAperture, setDofAperture] = useState<number>(0.00018);
    const [envReflectionIntensity, setEnvReflectionIntensity] = useState<number>(1.30);
    const [perfStats, setPerfStats] = useState<PerformanceStats>({
        fps: 60,
        frameMs: 4.0,
        dpr: 1.0,
        drawCalls: 0,
        triangles: 0,
        effectiveTier: initialDevice.tier,
        deviceFormFactor: initialDevice.formFactor,
        renderModeObjects: 0
    });

    // Camera
    const [cameraControlMode, setCameraControlMode] = useState<CameraControlMode>('rotate');
    const [cameraStepCommand, setCameraStepCommand] = useState<CameraStepCommand | null>(null);
    const [resetCameraTrigger, setResetCameraTrigger] = useState<number>(0);

    // Custom PDB import
    const [customPdb, setCustomPdb] = useState<ParsedPdbStructure | null>(null);
    const [pdbLoading, setPdbLoading] = useState<boolean>(false);
    const [pdbError, setPdbError] = useState<string | null>(null);

    // XR / VR
    const [isVrModeActive, setIsVrModeActive] = useState<boolean>(false);
    const [isStereoLensMode, setIsStereoLensMode] = useState<boolean>(false);
    const [vrLocomotionMode, setVrLocomotionMode] = useState<VrLocomotionMode>('snap');
    const [isVrGameActive, setIsVrGameActive] = useState<boolean>(false);
    const [isVrAudioMuted, setIsVrAudioMuted] = useState<boolean>(false);
    const [webXrStatus, setWebXrStatus] = useState<WebXrSupportStatus>('checking');
    const [vrTelemetry, setVrTelemetry] = useState<VrHeadsetTelemetry>({
        latencyMs: 11.2, fps: 72, batteryPercent: 94, isCharging: false
    });
    const [vrPointer, setVrPointer] = useState<VrPointerTelemetry>({
        hoveredKey: null, dwellProgress: 0, interactionMode: 'gaze_dwell', activeDeviceProfile: 'desktop_kb_mouse', controllerCount: 0
    });
    const [vrGameTelemetry, setVrGameTelemetry] = useState<VrGameTelemetry>({
        active: false, score: 0, highScore: 0, combo: 1, repairedCount: 0, missedCount: 0,
        timeRemainingSec: 60, targetPairIndex: 4, targetBaseType: 'A', complementBaseType: 'T',
        mismatchBaseType: 'C', lesionLabel: 'Mismatch Watson-Crick', lastEventLabel: null
    });

    // Selection & UI drawers (auto-collapsed on tablet & mobile for unobstructed 3D viewport!)
    const [selectedComponentKey, setSelectedComponentKey] = useState<string | null>(null);
    const [selectedPairInfo, setSelectedPairInfo] = useState<BasePairSelectionInfo | null>(null);
    const [focusComponentTrigger, setFocusComponentTrigger] = useState<number>(0);
    const [snapshotRequest, setSnapshotRequest] = useState<{ id: number; scale: number } | null>(null);
    const [exportToast, setExportToast] = useState<string | null>(null);
    const toastTimerRef = useRef<number | null>(null);
    const annotationUpdaterRef = useRef<AnnotationDomUpdater | null>(null);
    const transitionUpdaterRef = useRef<TransitionDomUpdater | null>(null);

    const [isControlsOpen, setIsControlsOpen] = useState<boolean>(false);
    const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
    const [isDesktopControlsCollapsed, setIsDesktopControlsCollapsed] = useState<boolean>(() =>
        initialDevice.formFactor !== 'desktop' || (typeof window !== 'undefined' && window.innerHeight <= 540)
    );
    const [isDesktopInspectorCollapsed, setIsDesktopInspectorCollapsed] = useState<boolean>(() =>
        initialDevice.formFactor !== 'desktop' || (typeof window !== 'undefined' && window.innerHeight <= 540)
    );
    const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

    const showToast = useCallback((msg: string) => {
        setExportToast(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setExportToast(null), 3400);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        };
    }, []);

    const handleApplyMeasurePreset = useCallback((preset: MeasurePresetType) => {
        setMeasureMode('distance');
        setMeasurePresetRequest({ id: Date.now(), preset });
        if (comparePreset !== 'off') setComparePreset('off');
    }, [comparePreset]);

    const handleClearMeasurements = useCallback(() => {
        setMeasureClearTrigger(p => p + 1);
    }, []);

    const handleToggleTeacherMode = useCallback(() => {
        setIsTeacherMode(prev => {
            const next = !prev;
            if (!next) setIsPresentationMode(false);
            showToast(next ? 'Akses Guru aktif: Salin Link & Presentasi tersedia.' : 'Akses Guru dinonaktifkan.');
            return next;
        });
    }, [showToast]);

    const handleCopyShareLink = useCallback(async () => {
        const url = buildShareableUrl({
            mode: appMode,
            conformation,
            assemblyMode,
            condition,
            renderMode,
            sequence,
            labelsVisible,
            mission: activeMissionId
        });
        const ok = await copyTextToClipboard(url);
        showToast(ok ? 'Link kelas disalin! Siswa akan membuka tampilan ini tanpa tombol guru.' : 'Gagal menyalin link otomatis.');
    }, [appMode, conformation, assemblyMode, condition, renderMode, sequence, labelsVisible, activeMissionId, showToast]);

    const handleTogglePresentation = useCallback(() => {
        setIsPresentationMode(prev => {
            const next = !prev;
            if (next) {
                setLabelsVisible(true);
                document.documentElement.requestFullscreen?.().catch(() => {});
            } else if (document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
            }
            return next;
        });
    }, []);

    useEffect(() => {
        const onFsChange = () => {
            if (!document.fullscreenElement) setIsPresentationMode(false);
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    // Global keyboard shortcuts (R reset, Space rotate, 1/2/3 B/A/Z, Shift+G Teacher Mode, Esc close modals/selection)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const tag = document.activeElement?.tagName.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
            if (e.shiftKey && (e.key === 'G' || e.key === 'g')) {
                e.preventDefault();
                handleToggleTeacherMode();
                return;
            }
            if (showModeGate) return;
            if (e.key === 'r' || e.key === 'R') setResetCameraTrigger(p => p + 1);
            else if (e.key === '1') setConformation('B');
            else if (e.key === '2') setConformation('A');
            else if (e.key === '3') setConformation('Z');
            else if (e.key === 'Escape') {
                if (isTutorialOpen) setIsTutorialOpen(false);
                else if (isControlsOpen || isInspectorOpen) {
                    setIsControlsOpen(false);
                    setIsInspectorOpen(false);
                } else if (selectedComponentKey) {
                    setSelectedComponentKey(null);
                    setSelectedPairInfo(null);
                }
            } else if (e.code === 'Space' && !isVrGameActive) {
                e.preventDefault();
                setAutoRotate(p => !p);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [showModeGate, isTutorialOpen, isControlsOpen, isInspectorOpen, selectedComponentKey, isVrGameActive, handleToggleTeacherMode]);

    // Web Battery API monitoring
    useEffect(() => {
        let batteryMgr: any = null;
        let mounted = true;
        const sync = () => {
            if (!mounted || !batteryMgr) return;
            setVrTelemetry(prev => ({
                ...prev,
                batteryPercent: Math.max(1, Math.min(100, Math.round((batteryMgr.level ?? 0.94) * 100))),
                isCharging: Boolean(batteryMgr.charging)
            }));
        };
        const nav = navigator as any;
        if (nav && typeof nav.getBattery === 'function') {
            nav.getBattery()
                .then((m: any) => {
                    if (!mounted) return;
                    batteryMgr = m;
                    sync();
                    m.addEventListener('levelchange', sync);
                    m.addEventListener('chargingchange', sync);
                })
                .catch(() => {});
        }
        return () => {
            mounted = false;
            batteryMgr?.removeEventListener('levelchange', sync);
            batteryMgr?.removeEventListener('chargingchange', sync);
        };
    }, []);

    const sequenceStats = useMemo(
        () => calculateSequenceStats(sequence, saltNaMm, mgMm, temperatureC).stats,
        [sequence, saltNaMm, mgMm, temperatureC]
    );

    const handleApplySequence = useCallback((newSeq: string) => {
        const { clean } = calculateSequenceStats(newSeq, saltNaMm, mgMm, temperatureC);
        setCustomPdb(null);
        setSequence(clean);
        setSelectedPairInfo(null);
        setHighlightedPairRange(null);
    }, [saltNaMm, mgMm, temperatureC]);

    const handleImportPdbFile = useCallback(async (file: File) => {
        setPdbLoading(true);
        setPdbError(null);
        try {
            const text = await file.text();
            const parsed = parsePdbText(text, file.name.replace(/\.(pdb|ent)$/i, '').toUpperCase(), 'file');
            setCustomPdb(parsed);
            setRenderMode('ballstick');
            setSelectedComponentKey(null);
            setSelectedPairInfo(null);
            showToast(`PDB ${parsed.id} dimuat (${parsed.atoms.length} atom, ${parsed.bonds.length} ikatan)`);
        } catch (err: any) {
            setPdbError(err?.message || 'Gagal membaca berkas PDB.');
        } finally {
            setPdbLoading(false);
        }
    }, [showToast]);

    const handleFetchRcsb = useCallback(async (id: string) => {
        setPdbLoading(true);
        setPdbError(null);
        try {
            const parsed = await fetchRcsbPdb(id);
            setCustomPdb(parsed);
            setRenderMode('ballstick');
            setSelectedComponentKey(null);
            setSelectedPairInfo(null);
            showToast(`Struktur RCSB ${parsed.id} berhasil dimuat (${parsed.atoms.length} atom)`);
        } catch (err: any) {
            setPdbError(err?.message || 'Gagal mengambil struktur dari RCSB (periksa koneksi internet).');
        } finally {
            setPdbLoading(false);
        }
    }, [showToast]);

    const handleClearCustomPdb = useCallback(() => {
        setCustomPdb(null);
        setPdbError(null);
        setRenderMode('bio');
    }, []);

    const handleSnapshotCaptured = useCallback((dataUrl: string, scale: number) => {
        const name = `genos-${conformation.toLowerCase()}-dna-${scale > 1 ? '2x-' : ''}${sequence.slice(0, 8).toLowerCase()}.png`;
        triggerDataUrlDownload(dataUrl, name);
        showToast(`Snapshot PNG ${scale > 1 ? '2× Hi-Res' : '1×'} diunduh (${name})`);
    }, [conformation, sequence, showToast]);

    const handleExportFile = useCallback((format: ExportFormatType) => {
        const prefix = `genos-${conformation.toLowerCase()}-dna-${sequence.slice(0, 8).toLowerCase()}`;
        if (format === 'png') {
            setSnapshotRequest(prev => ({ id: (prev?.id || 0) + 1, scale: 1 }));
        } else if (format === 'png2x') {
            setSnapshotRequest(prev => ({ id: (prev?.id || 0) + 1, scale: 2 }));
        } else if (format === 'pdb') {
            triggerFileDownload(
                generatePdbFileContent(sequence, conformation, condition, sequenceStats, showIons),
                `${prefix}.pdb`,
                'chemical/x-pdb;charset=utf-8'
            );
            showToast(`Berkas PDB (+CONECT & HETATM) diunduh (${prefix}.pdb)`);
        } else if (format === 'fasta') {
            triggerFileDownload(
                generateFastaFileContent(sequence, conformation, condition, sequenceStats),
                `${prefix}.fasta`,
                'text/fasta;charset=utf-8'
            );
            showToast(`Sekuens FASTA diunduh (${prefix}.fasta)`);
        } else if (format === 'csv') {
            triggerFileDownload(
                generateMetricsCsvContent(sequence, conformation, condition, sequenceStats),
                `${prefix}-metrics.csv`,
                'text/csv;charset=utf-8'
            );
            showToast(`Tabel termodinamika diunduh (${prefix}-metrics.csv)`);
        } else if (format === 'json') {
            triggerFileDownload(
                generateMetricsJsonContent(sequence, conformation, condition, sequenceStats),
                `${prefix}-data.json`,
                'application/json;charset=utf-8'
            );
            showToast(`Data kristalografi JSON diunduh (${prefix}-data.json)`);
        } else if (format === 'glb' || format === 'stl') {
            const filename = `${prefix}.${format}`;
            showToast(`Menyiapkan ekspor model 3D ${format.toUpperCase()}...`);
            setExportModelRequest(prev => ({ id: (prev?.id || 0) + 1, format, filename }));
        }
    }, [sequence, conformation, condition, sequenceStats, showIons, showToast]);

    // Reset mobile camera framing offset when switching back to desktop/tablet or entering VR
    useEffect(() => {
        if (!isMobileViewport || isVrModeActive) {
            setMobileBottomFraction(0);
            setIsMobileZenMode(false);
        }
    }, [isMobileViewport, isVrModeActive]);

    const handleSelectComponent = useCallback((type: string | null, pairInfo?: BasePairSelectionInfo | null) => {
        setSelectedComponentKey(type);
        if (pairInfo !== undefined) setSelectedPairInfo(pairInfo);
        else if (!type) setSelectedPairInfo(null);

        if (type) {
            setFocusComponentTrigger(p => p + 1);
            if (type === 'methylation') setCondition('methylation');
            else if (type === 'thymine_dimer') setCondition('thymine_dimer');
            else if (type === 'intercalator') setCondition('intercalation');
            else if (type === 'ion_mg' || type === 'water_hydration') setShowIons(true);

            setFilterComponent(prev => (prev !== 'all' && prev !== type ? 'all' : prev));
            const ff = detectDeviceFormFactor();
            if (ff === 'mobile') {
                setIsControlsOpen(false);
                setIsInspectorOpen(true);
            } else {
                setIsDesktopInspectorCollapsed(false);
                if (isSinglePanelViewport()) setIsDesktopControlsCollapsed(true);
            }
        }
    }, []);

    const handleUpdateVrPerformance = useCallback((m: { latencyMs: number; fps: number }) => {
        setVrTelemetry(prev => (prev.latencyMs === m.latencyMs && prev.fps === m.fps ? prev : { ...prev, ...m }));
    }, []);

    const handleUpdateVrPointer = useCallback((p: VrPointerTelemetry) => {
        setVrPointer(prev => {
            if (
                prev.hoveredKey === p.hoveredKey &&
                Math.abs(prev.dwellProgress - p.dwellProgress) < 0.03 &&
                prev.interactionMode === p.interactionMode &&
                prev.activeHand === p.activeHand &&
                prev.runtimeProfile === p.runtimeProfile &&
                prev.isHandTracking === p.isHandTracking &&
                prev.handGesture === p.handGesture &&
                prev.pinchDistanceMm === p.pinchDistanceMm
            ) {
                return prev;
            }
            return p;
        });
    }, []);

    const handleToggleControls = useCallback(() => {
        if (window.innerWidth <= 768) {
            setIsInspectorOpen(false);
            setIsControlsOpen(p => !p);
        } else {
            setIsDesktopControlsCollapsed(prev => {
                const next = !prev;
                if (!next && isSinglePanelViewport()) {
                    setIsDesktopInspectorCollapsed(true);
                }
                return next;
            });
        }
    }, []);

    const handleToggleInspector = useCallback(() => {
        if (window.innerWidth <= 768) {
            setIsControlsOpen(false);
            setIsInspectorOpen(p => !p);
        } else {
            setIsDesktopInspectorCollapsed(prev => {
                const next = !prev;
                if (!next && isSinglePanelViewport()) {
                    setIsDesktopControlsCollapsed(true);
                }
                return next;
            });
        }
    }, []);

    const handleCloseControls = useCallback(() => {
        if (window.innerWidth <= 768) setIsControlsOpen(false);
        else setIsDesktopControlsCollapsed(true);
    }, []);

    const handleCloseInspector = useCallback(() => {
        if (window.innerWidth <= 768) setIsInspectorOpen(false);
        else setIsDesktopInspectorCollapsed(true);
    }, []);

    const handleCameraStep = useCallback((action: CameraStepAction) => {
        setCameraStepCommand(prev => ({ id: (prev?.id || 0) + 1, action }));
    }, []);

    const handleToggleVrGame = useCallback(() => {
        setIsVrGameActive(prev => {
            const next = !prev;
            if (next) setIsVrModeActive(true);
            return next;
        });
    }, []);

    const handleResetCamera = useCallback(() => setResetCameraTrigger(p => p + 1), []);
    const selectedComponentData = selectedComponentKey ? DNA_DATA[selectedComponentKey] || null : null;
    const isStudyTheme = (showModeGate ? previewMode : appMode) === 'study' && !isVrModeActive;

    const glassCls = isStudyTheme && glassLevel !== 'clear' ? `glass-${glassLevel}` : '';
    const cbCls = colorblindMode ? 'is-colorblind' : '';

    return (
        <ErrorBoundary>
            <div className={`${isStudyTheme ? 'theme-study' : ''} ${glassCls} ${cbCls} ${isPresentationMode ? 'is-presentation' : ''}`} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
                <DnaCanvas
                    conformation={conformation}
                    renderMode={renderMode}
                    condition={condition}
                    assemblyMode={assemblyMode}
                    sequence={sequence}
                    filterComponent={filterComponent}
                    autoRotate={autoRotate}
                    thermalDynamics={thermalDynamics}
                    showIons={showIons}
                    metricScaleVisible={metricScaleVisible}
                    labelsVisible={labelsVisible}
                    temperatureC={temperatureC}
                    saltNaMm={saltNaMm}
                    mgMm={mgMm}
                    qualitySetting={qualitySetting}
                    labDetailMode={labDetailMode}
                    showEnzymes={showEnzymes}
                    bloomEnabled={bloomEnabled}
                    bloomStrength={bloomStrength}
                    bloomThreshold={bloomThreshold}
                    dofEnabled={dofEnabled}
                    dofAperture={dofAperture}
                    envReflectionIntensity={envReflectionIntensity}
                    cameraControlMode={cameraControlMode}
                    cameraStepCommand={cameraStepCommand}
                    isVrModeActive={isVrModeActive}
                    isStereoLensMode={isStereoLensMode}
                    vrLocomotionMode={vrLocomotionMode}
                    isVrGameActive={isVrGameActive}
                    isVrAudioMuted={isVrAudioMuted}
                    onVrModeChange={setIsVrModeActive}
                    onToggleVrGame={handleToggleVrGame}
                    onWebXrSupportDetected={setWebXrStatus}
                    onUpdateVrPerformance={handleUpdateVrPerformance}
                    onUpdateVrPointer={handleUpdateVrPointer}
                    onUpdateVrGameTelemetry={setVrGameTelemetry}
                    onUpdatePerfStats={setPerfStats}
                    onQualityTierChanged={setEffectiveTier}
                    onPipelineChanged={setActivePipeline}
                    selectedComponentKey={selectedComponentKey}
                    focusComponentTrigger={focusComponentTrigger}
                    onSelectComponent={handleSelectComponent}
                    annotationUpdaterRef={annotationUpdaterRef}
                    transitionUpdaterRef={transitionUpdaterRef}
                    bottomSheetFraction={isMobileViewport && !isVrModeActive ? mobileBottomFraction : 0}
                    sideOffsetActive={!isMobileViewport && !isVrModeActive && !showModeGate && appMode === 'study' && studyLeftPanelOpen && comparePreset === 'off'}
                    sideOffsetDir={
                        !isMobileViewport && !isVrModeActive && !showModeGate && appMode === 'lab' && comparePreset === 'off'
                            ? !isDesktopControlsCollapsed && isDesktopInspectorCollapsed
                                ? 1
                                : isDesktopControlsCollapsed && !isDesktopInspectorCollapsed
                                    ? -1
                                    : 0
                            : 0
                    }
                    annotationInsets={
                        !isMobileViewport && !isVrModeActive && !showModeGate && appMode === 'lab'
                            ? {
                                  left: isDesktopControlsCollapsed ? 16 : 372,
                                  right: isDesktopInspectorCollapsed ? 16 : 372
                              }
                            : !isMobileViewport && !isVrModeActive && !showModeGate && appMode === 'study'
                                ? {
                                      left: studyLeftPanelOpen ? 372 : 16,
                                      right: 16
                                  }
                                : null
                    }
                    resetCameraTrigger={resetCameraTrigger}
                    snapshotRequest={snapshotRequest}
                    onSnapshotCaptured={handleSnapshotCaptured}
                    customPdb={customPdb}
                    onDropPdbFile={handleImportPdbFile}
                    sceneTheme={isStudyTheme ? 'study' : 'lab'}
                    builderFilledCount={builderFilledCount}
                    builderWrongTrigger={builderWrongTrigger}
                    colorblindMode={colorblindMode}
                    comparePreset={comparePreset}
                    highlightedCodonIndex={highlightedCodonIndex}
                    focusCodonTrigger={focusCodonTrigger}
                    highlightedPairRange={appMode === 'lab' && !showModeGate ? highlightedPairRange : null}
                    focusPairRangeTrigger={focusPairRangeTrigger}
                    measureMode={appMode === 'lab' && !showModeGate ? measureMode : 'off'}
                    measureUnit={measureUnit}
                    measureClearTrigger={measureClearTrigger}
                    measurePresetRequest={measurePresetRequest}
                    measurementUpdaterRef={measurementUpdaterRef}
                    onMeasurementUpdate={setMeasurementResult}
                    clipPlane={appMode === 'lab' && !showModeGate ? clipPlane : undefined}
                    exportModelRequest={exportModelRequest}
                    onExportModelDone={(ok, fmt, fname) => {
                        showToast(ok ? `Model 3D ${fmt.toUpperCase()} diunduh (${fname})` : `Gagal mengekspor ${fmt.toUpperCase()}.`);
                    }}
                />

                {exportToast && (
                    <div id="export-toast-banner" className="export-toast-banner" role="status" aria-live="polite">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 6 9 17l-5-5" />
                        </svg>
                        <span>{exportToast}</span>
                    </div>
                )}

                {(isVrModeActive || isVrGameActive) && (
                    <VrHudOverlay
                        isVrModeActive={isVrModeActive}
                        isStereoLensMode={isStereoLensMode}
                        isVrGameActive={isVrGameActive}
                        isVrAudioMuted={isVrAudioMuted}
                        vrLocomotionMode={vrLocomotionMode}
                        vrTelemetry={vrTelemetry}
                        vrPointer={vrPointer}
                        vrGameTelemetry={vrGameTelemetry}
                        selectedComponentName={selectedComponentData?.name || null}
                        onToggleVrGame={handleToggleVrGame}
                        onToggleLocomotion={() => setVrLocomotionMode(p => (p === 'snap' ? 'smooth' : 'snap'))}
                        onToggleAudio={() => setIsVrAudioMuted(p => !p)}
                        onToggleStereo={() => setIsStereoLensMode(p => !p)}
                        onExitVr={() => {
                            setIsVrModeActive(false);
                            setIsVrGameActive(false);
                        }}
                    />
                )}

                {showModeGate ? (
                    <ModeSelectModal
                        selectedMode={previewMode}
                        isTeacherMode={isTeacherMode}
                        onPreviewMode={setPreviewMode}
                        onEnterMode={handleEnterMode}
                        onToggleTeacherMode={handleToggleTeacherMode}
                    />
                ) : !isVrModeActive && appMode === 'study' ? (
                    isMobileViewport ? (
                        <MobileStudyShell
                            conformation={conformation}
                            renderMode={renderMode}
                            condition={condition}
                            assemblyMode={assemblyMode}
                            sequence={sequence}
                            autoRotate={autoRotate}
                            selectedComponentKey={selectedComponentKey}
                            selectedPairInfo={selectedPairInfo}
                            isZenMode={isMobileZenMode}
                            onToggleZen={() => setIsMobileZenMode(p => !p)}
                            onApplyLesson={handleApplyLesson}
                            onApplySequence={handleApplySequence}
                            onSetBuilderCount={setBuilderFilledCount}
                            onTriggerBuilderWrong={() => setBuilderWrongTrigger(p => p + 1)}
                            onSelectConformation={setConformation}
                            onSelectRenderMode={setRenderMode}
                            onSelectCondition={setCondition}
                            onChangeAssembly={setAssemblyMode}
                            onToggleRotate={() => setAutoRotate(p => !p)}
                            onResetCamera={handleResetCamera}
                            onSelectComponent={handleSelectComponent}
                            onSwitchToLab={() => switchAppMode('lab')}
                            onBottomFractionChange={setMobileBottomFraction}
                            isTeacherMode={isTeacherMode}
                            initialMissionId={activeMissionId}
                            onMissionChange={setActiveMissionId}
                            onCopyShareLink={handleCopyShareLink}
                            colorblindMode={colorblindMode}
                            onToggleColorblind={handleToggleColorblind}
                            glassLevel={glassLevel}
                            onChangeGlassLevel={handleChangeGlassLevel}
                            comparePreset={comparePreset}
                            onChangeCompare={handleChangeCompare}
                            highlightedCodonIndex={highlightedCodonIndex}
                            onHighlightCodon={handleHighlightCodon}
                        />
                    ) : (
                        <StudyOverlay
                            conformation={conformation}
                            renderMode={renderMode}
                            condition={condition}
                            assemblyMode={assemblyMode}
                            sequence={sequence}
                            temperatureC={temperatureC}
                            autoRotate={autoRotate}
                            selectedComponentKey={selectedComponentKey}
                            selectedPairInfo={selectedPairInfo}
                            onApplyLesson={handleApplyLesson}
                            onApplySequence={handleApplySequence}
                            onSetBuilderCount={setBuilderFilledCount}
                            onTriggerBuilderWrong={() => setBuilderWrongTrigger(p => p + 1)}
                            onSelectConformation={setConformation}
                            onSelectRenderMode={setRenderMode}
                            onSelectCondition={setCondition}
                            onChangeAssembly={setAssemblyMode}
                            onChangeTemp={setTemperatureC}
                            onToggleRotate={() => setAutoRotate(p => !p)}
                            onResetCamera={handleResetCamera}
                            onSelectComponent={handleSelectComponent}
                            onSwitchToLab={() => switchAppMode('lab')}
                            onToggleVr={() => setIsVrModeActive(p => !p)}
                            isTeacherMode={isTeacherMode}
                            isPresentationMode={isPresentationMode}
                            initialMissionId={activeMissionId}
                            onMissionChange={setActiveMissionId}
                            onCopyShareLink={handleCopyShareLink}
                            onTogglePresentation={handleTogglePresentation}
                            colorblindMode={colorblindMode}
                            onToggleColorblind={handleToggleColorblind}
                            glassLevel={glassLevel}
                            onChangeGlassLevel={handleChangeGlassLevel}
                            comparePreset={comparePreset}
                            onChangeCompare={handleChangeCompare}
                            highlightedCodonIndex={highlightedCodonIndex}
                            onHighlightCodon={handleHighlightCodon}
                            onLeftPanelOpenChange={setStudyLeftPanelOpen}
                        />
                    )
                ) : isMobileViewport && !isVrModeActive ? (
                    <MobileShell
                        conformation={conformation}
                        onSelectConformation={setConformation}
                        renderMode={renderMode}
                        onSelectRenderMode={setRenderMode}
                        condition={condition}
                        onSelectCondition={setCondition}
                        assemblyMode={assemblyMode}
                        onChangeAssembly={setAssemblyMode}
                        filterComponent={filterComponent}
                        onSelectFilter={setFilterComponent}
                        sequence={sequence}
                        sequenceStats={sequenceStats}
                        onApplySequence={handleApplySequence}
                        temperatureC={temperatureC}
                        saltNaMm={saltNaMm}
                        mgMm={mgMm}
                        onChangeTemp={setTemperatureC}
                        onChangeSaltNa={setSaltNaMm}
                        onChangeMg={setMgMm}
                        thermalDynamics={thermalDynamics}
                        onToggleThermal={() => setThermalDynamics(p => !p)}
                        showIons={showIons}
                        onToggleIons={() => setShowIons(p => !p)}
                        metricScaleVisible={metricScaleVisible}
                        onToggleMetrics={() => setMetricScaleVisible(p => !p)}
                        labelsVisible={labelsVisible}
                        onToggleLabels={() => setLabelsVisible(p => !p)}
                        autoRotate={autoRotate}
                        onToggleRotate={() => setAutoRotate(p => !p)}
                        onResetCamera={handleResetCamera}
                        qualitySetting={qualitySetting}
                        labDetailMode={labDetailMode}
                        activePipeline={activePipeline}
                        showEnzymes={showEnzymes}
                        perfStats={perfStats}
                        onChangeQualitySetting={setQualitySetting}
                        onChangeLabDetailMode={handleChangeLabDetailMode}
                        onToggleEnzymes={handleToggleEnzymes}
                        bloomEnabled={bloomEnabled}
                        bloomStrength={bloomStrength}
                        bloomThreshold={bloomThreshold}
                        onToggleBloom={() => setBloomEnabled(p => !p)}
                        onChangeBloomStrength={setBloomStrength}
                        onChangeBloomThreshold={setBloomThreshold}
                        dofEnabled={dofEnabled}
                        dofAperture={dofAperture}
                        envReflectionIntensity={envReflectionIntensity}
                        onToggleDof={() => setDofEnabled(p => !p)}
                        onChangeDofAperture={setDofAperture}
                        onChangeEnvReflectionIntensity={setEnvReflectionIntensity}
                        cameraControlMode={cameraControlMode}
                        onSelectCameraMode={setCameraControlMode}
                        onCameraStep={handleCameraStep}
                        isVrModeActive={isVrModeActive}
                        isStereoLensMode={isStereoLensMode}
                        webXrStatus={webXrStatus}
                        vrLocomotionMode={vrLocomotionMode}
                        isVrGameActive={isVrGameActive}
                        isVrAudioMuted={isVrAudioMuted}
                        vrGameTelemetry={vrGameTelemetry}
                        onToggleVrMode={() => setIsVrModeActive(p => !p)}
                        onToggleStereoLensMode={() => setIsStereoLensMode(p => !p)}
                        onChangeVrLocomotionMode={setVrLocomotionMode}
                        onToggleVrGame={handleToggleVrGame}
                        onToggleVrAudioMute={() => setIsVrAudioMuted(p => !p)}
                        onExportFile={handleExportFile}
                        customPdb={customPdb}
                        pdbLoading={pdbLoading}
                        pdbError={pdbError}
                        onImportPdbFile={handleImportPdbFile}
                        onFetchRcsb={handleFetchRcsb}
                        onClearCustomPdb={handleClearCustomPdb}
                        selectedComponent={selectedComponentData}
                        selectedComponentKey={selectedComponentKey}
                        selectedPairInfo={selectedPairInfo}
                        onSelectComponentKey={handleSelectComponent}
                        onOpenTutorial={() => setIsTutorialOpen(true)}
                        isZenMode={isMobileZenMode}
                        onToggleZenMode={() => setIsMobileZenMode(p => !p)}
                        onBottomFractionChange={setMobileBottomFraction}
                        onSwitchToStudy={() => switchAppMode('study')}
                        measureMode={measureMode}
                        measureUnit={measureUnit}
                        measurementResult={measurementResult}
                        onChangeMeasureMode={setMeasureMode}
                        onChangeMeasureUnit={setMeasureUnit}
                        onApplyMeasurePreset={handleApplyMeasurePreset}
                        onClearMeasurements={handleClearMeasurements}
                        highlightedPairRange={highlightedPairRange}
                        onHighlightPairRange={handleHighlightPairRange}
                        colorblindMode={colorblindMode}
                        onToggleColorblind={handleToggleColorblind}
                        comparePreset={comparePreset}
                        onChangeCompare={handleChangeCompare}
                        clipPlane={clipPlane}
                        onChangeClipPlane={setClipPlane}
                    />
                ) : (
                    <>
                        <Header
                            conformation={conformation}
                            renderMode={renderMode}
                            sequenceLength={sequenceStats.length}
                            tmValue={sequenceStats.tm}
                            customPdb={customPdb}
                            effectiveTier={effectiveTier}
                            activePipeline={activePipeline}
                            fps={perfStats.fps}
                            isVrModeActive={isVrModeActive}
                            isControlsVisible={!isDesktopControlsCollapsed}
                            isInspectorVisible={!isDesktopInspectorCollapsed}
                            onToggleVrMode={() => setIsVrModeActive(p => !p)}
                            onOpenTutorial={() => setIsTutorialOpen(true)}
                            onToggleControls={handleToggleControls}
                            onToggleInspector={handleToggleInspector}
                            onExportFile={handleExportFile}
                            onSwitchToStudy={() => switchAppMode('study')}
                        />

                        <div
                            id="modal-backdrop"
                            className={`modal-backdrop ${isControlsOpen || isInspectorOpen ? '' : 'hidden'}`}
                            onClick={() => {
                                setIsControlsOpen(false);
                                setIsInspectorOpen(false);
                            }}
                        />

                        <ControlsPanel
                            isOpen={isControlsOpen}
                            isDesktopCollapsed={isDesktopControlsCollapsed}
                            onClose={handleCloseControls}
                            conformation={conformation}
                            onSelectConformation={setConformation}
                            renderMode={renderMode}
                            onSelectRenderMode={setRenderMode}
                            condition={condition}
                            onSelectCondition={setCondition}
                            sequence={sequence}
                            sequenceStats={sequenceStats}
                            onApplySequence={handleApplySequence}
                            temperatureC={temperatureC}
                            saltNaMm={saltNaMm}
                            mgMm={mgMm}
                            onChangeTemp={setTemperatureC}
                            onChangeSaltNa={setSaltNaMm}
                            onChangeMg={setMgMm}
                            thermalDynamics={thermalDynamics}
                            onToggleThermal={() => setThermalDynamics(p => !p)}
                            showIons={showIons}
                            onToggleIons={() => setShowIons(p => !p)}
                            metricScaleVisible={metricScaleVisible}
                            onToggleMetrics={() => setMetricScaleVisible(p => !p)}
                            qualitySetting={qualitySetting}
                            labDetailMode={labDetailMode}
                            activePipeline={activePipeline}
                            showEnzymes={showEnzymes}
                            perfStats={perfStats}
                            onChangeQualitySetting={setQualitySetting}
                            onChangeLabDetailMode={handleChangeLabDetailMode}
                            onToggleEnzymes={handleToggleEnzymes}
                            bloomEnabled={bloomEnabled}
                            bloomStrength={bloomStrength}
                            bloomThreshold={bloomThreshold}
                            onToggleBloom={() => setBloomEnabled(p => !p)}
                            onChangeBloomStrength={setBloomStrength}
                            onChangeBloomThreshold={setBloomThreshold}
                            dofEnabled={dofEnabled}
                            dofAperture={dofAperture}
                            envReflectionIntensity={envReflectionIntensity}
                            onToggleDof={() => setDofEnabled(p => !p)}
                            onChangeDofAperture={setDofAperture}
                            onChangeEnvReflectionIntensity={setEnvReflectionIntensity}
                            onExportFile={handleExportFile}
                            assemblyMode={assemblyMode}
                            onChangeAssembly={setAssemblyMode}
                            labelsVisible={labelsVisible}
                            onToggleLabels={() => setLabelsVisible(p => !p)}
                            filterComponent={filterComponent}
                            onSelectFilter={setFilterComponent}
                            autoRotate={autoRotate}
                            onToggleRotate={() => setAutoRotate(p => !p)}
                            cameraControlMode={cameraControlMode}
                            onSelectCameraMode={setCameraControlMode}
                            onCameraStep={handleCameraStep}
                            onResetCamera={handleResetCamera}
                            isVrModeActive={isVrModeActive}
                            isStereoLensMode={isStereoLensMode}
                            webXrStatus={webXrStatus}
                            vrLocomotionMode={vrLocomotionMode}
                            isVrGameActive={isVrGameActive}
                            isVrAudioMuted={isVrAudioMuted}
                            vrGameTelemetry={vrGameTelemetry}
                            onToggleVrMode={() => setIsVrModeActive(p => !p)}
                            onToggleStereoLensMode={() => setIsStereoLensMode(p => !p)}
                            onChangeVrLocomotionMode={setVrLocomotionMode}
                            onToggleVrGame={handleToggleVrGame}
                            onToggleVrAudioMute={() => setIsVrAudioMuted(p => !p)}
                            customPdb={customPdb}
                            pdbLoading={pdbLoading}
                            pdbError={pdbError}
                            onImportPdbFile={handleImportPdbFile}
                            onFetchRcsb={handleFetchRcsb}
                            onClearCustomPdb={handleClearCustomPdb}
                            onCopyShareLink={isTeacherMode ? handleCopyShareLink : undefined}
                            comparePreset={comparePreset}
                            onChangeCompare={handleChangeCompare}
                            measureMode={measureMode}
                            measureUnit={measureUnit}
                            measurementResult={measurementResult}
                            onChangeMeasureMode={setMeasureMode}
                            onChangeMeasureUnit={setMeasureUnit}
                            onApplyMeasurePreset={handleApplyMeasurePreset}
                            onClearMeasurements={handleClearMeasurements}
                            highlightedPairRange={highlightedPairRange}
                            onHighlightPairRange={handleHighlightPairRange}
                            colorblindMode={colorblindMode}
                            onToggleColorblind={handleToggleColorblind}
                            clipPlane={clipPlane}
                            onChangeClipPlane={setClipPlane}
                        />

                        <InspectorPanel
                            isOpen={isInspectorOpen}
                            isDesktopCollapsed={isDesktopInspectorCollapsed}
                            conformation={conformation}
                            onClose={handleCloseInspector}
                            selectedComponent={selectedComponentData}
                            selectedComponentKey={selectedComponentKey}
                            selectedPairInfo={selectedPairInfo}
                            onSelectComponentKey={handleSelectComponent}
                        />

                        <InteractionHint
                            cameraControlMode={cameraControlMode}
                            onSelectCameraMode={setCameraControlMode}
                            onResetCamera={handleResetCamera}
                        />
                    </>
                )}

                <AnnotationsOverlay
                    visible={
                        !showModeGate &&
                        labelsVisible &&
                        !isMobileZenMode &&
                        assemblyMode === 'assembled' &&
                        builderFilledCount === null &&
                        highlightedCodonIndex === null &&
                        highlightedPairRange === null &&
                        comparePreset === 'off' &&
                        measureMode === 'off' &&
                        !clipPlane.enabled &&
                        !customPdb &&
                        !(isVrModeActive && isStereoLensMode)
                    }
                    metricScaleVisible={metricScaleVisible}
                    conformation={conformation}
                    updaterRef={annotationUpdaterRef}
                />

                {!showModeGate && !isMobileZenMode && <TransitionProgressBar updaterRef={transitionUpdaterRef} />}

                {!showModeGate && !isVrModeActive && (
                    <CompareOverlay preset={comparePreset} onClose={() => handleChangeCompare('off')} />
                )}

                {!showModeGate && !isVrModeActive && appMode === 'lab' && comparePreset === 'off' && (
                    <MeasurementOverlay
                        overlayUpdaterRef={measurementUpdaterRef}
                        measureMode={measureMode}
                        measureUnit={measureUnit}
                        measurementResult={measurementResult}
                        onClear={handleClearMeasurements}
                        onExit={() => setMeasureMode('off')}
                    />
                )}

                <TutorialModal isOpen={isTutorialOpen} onClose={() => setIsTutorialOpen(false)} />
            </div>
        </ErrorBoundary>
    );
};
