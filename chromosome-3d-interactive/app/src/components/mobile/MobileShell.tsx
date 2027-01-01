import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Eye, Layers, SlidersHorizontal, Sparkles, X, Zap } from 'lucide-react';
import { QUICK_INSPECTOR_COMPONENTS } from '../../data/chromosomeData';
import type { LabDetailMode, RenderPipelineTier } from '../../three/renderTierConfig';
import type {
  CameraControlMode,
  CameraStepAction,
  CameraViewPreset,
} from '../../three/types';
import type {
  AssemblyState,
  ChromosomePartId,
  ClipPlaneState,
  FilterId,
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
} from '../../types/chromosome';
import type { ComparePresetId } from '../../utils/splitView';
import { BiophysicsTab } from '../controls/BiophysicsTab';
import { ExportTab } from '../controls/ExportTab';
import { OpticsTab } from '../controls/OpticsTab';
import { StructureTab } from '../controls/StructureTab';
import { MobileHeader } from './MobileHeader';
import { MobileInspectorCard } from './MobileInspectorCard';

type SheetDetent = 'closed' | 'half' | 'full';
type SheetTab = 'structure' | 'biophysics' | 'optics' | 'export' | 'detail';
type DockCategory = 'shape' | 'mode' | 'process' | 'inspect';

interface MobileShellProps {
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  assemblyState: AssemblyState;
  filterId: FilterId;
  selectedPart: ChromosomePartId | null;
  spindleVisible: boolean;
  thermalActive: boolean;
  labelsVisible: boolean;
  metricScaleVisible: boolean;
  anaphaseProgress: number;
  autoRotate: boolean;
  cameraControlMode: CameraControlMode;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  dofEnabled: boolean;
  dofAperture: number;
  envReflectionIntensity: number;
  qualitySetting: QualityTierSetting;
  labDetailMode: LabDetailMode;
  activePipeline: RenderPipelineTier;
  perfStats: PerformanceStats;
  clipPlane: ClipPlaneState;
  measureMode: MeasureMode;
  measureUnit: MeasureUnit;
  measurementResult: MeasurementResult | null;
  customPdb: ParsedPdbStructure | null;
  pdbLoading: boolean;
  pdbError: string | null;
  isTeacherMode?: boolean;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  onSheetHeightChange: (fraction: number) => void;
  onOpenTutorial: () => void;
  onSwitchToStudy: () => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
  onSelectPartAndFocus: (partId: ChromosomePartId) => void;
  onClearSelectedPart: () => void;
  onCyclePartFocus: (partId: ChromosomePartId) => void;
  onAnaphase: () => void;
  onExplode: () => void;
  onResetAssembly: () => void;
  onScrubAnaphase: (t: number) => void;
  onToggleSpindle: () => void;
  onToggleThermal: () => void;
  onToggleLabels: () => void;
  onToggleMetricScale: () => void;
  onToggleAutoRotate: () => void;
  onSelectCameraMode: (mode: CameraControlMode) => void;
  onCameraPreset: (preset: CameraViewPreset) => void;
  onCameraStep: (action: CameraStepAction) => void;
  onResetCamera: () => void;
  onChangeQualitySetting: (setting: QualityTierSetting) => void;
  onChangeLabDetailMode: (mode: LabDetailMode) => void;
  onChangeClipPlane: (next: ClipPlaneState) => void;
  onChangeMeasureMode: (mode: MeasureMode) => void;
  onChangeMeasureUnit: (unit: MeasureUnit) => void;
  onApplyMeasurePreset: (preset: MeasurePresetId) => void;
  onClearMeasurements: () => void;
  onImportLocalFile: (file: File) => void;
  onFetchRcsb: (pdbId: string) => void;
  onClearCustomPdb: () => void;
  onCopyShareLink?: () => void;
  onToggleBloom: () => void;
  onChangeBloomPreset: (preset: 'subtle' | 'cinematic' | 'extreme') => void;
  onChangeBloomStrength: (v: number) => void;
  onChangeBloomThreshold: (v: number) => void;
  onToggleDof: () => void;
  onChangeDofAperture: (v: number) => void;
  onChangeEnvReflection: (v: number) => void;
  colorblindMode: boolean;
  comparePreset: ComparePresetId;
  onChangeCompare: (preset: ComparePresetId) => void;
  onToggleColorblind: () => void;
  onOpenCompare: () => void;
  onCapturePng: (scale: 1 | 2) => string | null;
  onExportGlb: (filename: string) => Promise<void>;
  onExportStl: (filename: string) => void;
  onNotify?: (msg: string) => void;
}

/**
 * Dedicated phone/tablet Mode Lab shell (1:1 parity with DNA 3D MobileShell.tsx):
 * 1-Tap horizontal Quick-Strip + zero-backdrop floating mini-inspector + auto-collapse bottom sheet.
 */
export const MobileShell: React.FC<MobileShellProps> = (props) => {
  const [dockCat, setDockCat] = useState<DockCategory>('shape');
  const [detent, setDetent] = useState<SheetDetent>('closed');
  const [sheetTab, setSheetTab] = useState<SheetTab>('structure');
  const dragStartY = useRef<number | null>(null);

  useEffect(() => {
    const frac = detent === 'full' ? 0.68 : detent === 'half' ? 0.42 : 0.10;
    props.onSheetHeightChange(props.isZenMode ? 0 : frac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detent, props.isZenMode]);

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

  const runWithAutoClear = (fn: () => void) => {
    fn();
    if (detent !== 'closed') setDetent('closed');
  };

  const openMenu = (tab: SheetTab = 'structure') => {
    if (detent !== 'closed' && sheetTab === tab) {
      setDetent('closed');
    } else {
      setSheetTab(tab);
      setDetent('half');
    }
  };

  const selectDock = (cat: DockCategory) => {
    setDockCat(cat);
    setDetent('closed');
  };

  const onTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    const dy = e.changedTouches[0].clientY - dragStartY.current;
    dragStartY.current = null;
    if (dy > 55) setDetent((d) => (d === 'full' ? 'half' : 'closed'));
    else if (dy < -55) setDetent('full');
  };

  return (
    <>
      <MobileHeader
        morphology={props.morphology}
        fps={props.perfStats.fps}
        colorblindMode={props.colorblindMode}
        onToggleColorblind={props.onToggleColorblind}
        onOpenCompare={props.onOpenCompare}
        onOpenTutorial={props.onOpenTutorial}
        onSwitchToStudy={props.onSwitchToStudy}
        onToggleZenMode={props.onToggleZenMode}
      />

      {/* Zero-Backdrop Floating Mini Inspector Card (never forces 44vh sheet on tap!) */}
      {detent === 'closed' && props.selectedPart && (
        <MobileInspectorCard
          mode="floating"
          morphology={props.morphology}
          selectedPart={props.selectedPart}
          onCycleNextPart={props.onCyclePartFocus}
          onExpandDetail={() => {
            setSheetTab('detail');
            setDetent('half');
          }}
          onClose={props.onClearSelectedPart}
        />
      )}

      {/* 1-Tap Horizontal Quick-Strip directly above the bottom dock */}
      {detent === 'closed' && (
        <div
          role="toolbar"
          aria-label="Aksi Cepat Kromosom"
          className="fixed bottom-[64px] left-2 right-2 z-30 flex justify-center pointer-events-none"
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-sm w-full px-1.5 py-1 rounded-xl hud-surface-subtle pointer-events-auto whitespace-nowrap">
            {dockCat === 'shape' && (
              <>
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
              </>
            )}

            {dockCat === 'mode' && (
              <>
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
                <button
                  type="button"
                  onClick={props.onToggleSpindle}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                    props.spindleVisible ? 'bg-sky-600 text-white' : 'hud-card'
                  }`}
                >
                  Spindel
                </button>
                <button
                  type="button"
                  onClick={props.onToggleLabels}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                    props.labelsVisible ? 'bg-sky-600 text-white' : 'hud-card'
                  }`}
                >
                  Label
                </button>
                <button
                  type="button"
                  onClick={props.onToggleMetricScale}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                    props.metricScaleVisible ? 'bg-sky-600 text-white' : 'hud-card'
                  }`}
                >
                  Skala µm
                </button>
              </>
            )}

            {dockCat === 'inspect' && (
              <>
                {QUICK_INSPECTOR_COMPONENTS.filter(
                  (item) =>
                    item.key !== 'satellite' ||
                    (props.morphology === 'acrocentric' && props.mutation !== 'rob_14_21'),
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => props.onSelectPartAndFocus(item.key)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                      props.selectedPart === item.key ? 'bg-indigo-600 text-white' : 'hud-card'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.code}
                  </button>
                ))}
              </>
            )}

            {dockCat === 'process' && (
              <>
                {props.assemblyState === 'assembled' ? (
                  <>
                    <button
                      type="button"
                      onClick={props.onAnaphase}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-sky-600 text-white shrink-0 cursor-pointer"
                    >
                      Anafase
                    </button>
                    <button
                      type="button"
                      onClick={props.onExplode}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-purple-600 text-white shrink-0 cursor-pointer"
                    >
                      Uraikan
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={props.onResetAssembly}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white shrink-0 cursor-pointer"
                  >
                    Satukan
                  </button>
                )}
                <button
                  type="button"
                  onClick={props.onToggleAutoRotate}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                    props.autoRotate ? 'bg-indigo-600 text-white' : 'hud-card'
                  }`}
                >
                  {props.autoRotate ? 'Pause' : 'Putar'}
                </button>
                <button
                  type="button"
                  onClick={props.onResetCamera}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold hud-card shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {detent !== 'closed' && (
        <section
          className="hud-surface fixed z-30 left-2 right-2 bottom-[66px] rounded-2xl flex flex-col overflow-hidden transition-all duration-200"
          style={{ height: detent === 'full' ? '72vh' : '44vh' }}
          aria-label="Panel Mobile Lab"
        >
          <div
            className="flex items-center justify-between px-3 pt-2 pb-1.5 border-b border-indigo-400/20 shrink-0"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <button
              type="button"
              onClick={() => setDetent((d) => (d === 'full' ? 'half' : 'full'))}
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400 cursor-pointer"
            >
              <span className="w-8 h-1 rounded-full bg-slate-400/50 inline-block" />
              {detent === 'full' ? 'Perkecil' : 'Perbesar'}
            </button>
            <button
              type="button"
              onClick={() => setDetent('closed')}
              aria-label="Tutup panel"
              className="w-6 h-6 rounded-lg hud-card flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1 p-2 pb-1 shrink-0">
            {(
              [
                { id: 'structure', label: 'Struktur' },
                { id: 'biophysics', label: 'Fisika' },
                { id: 'optics', label: 'Optik' },
                { id: 'detail', label: 'Detail' },
                { id: 'export', label: 'Ekspor' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSheetTab(t.id)}
                className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  sheetTab === t.id ? 'bg-indigo-600 text-white' : 'hud-card'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="thin-scroll overflow-y-auto pl-3 pr-1.5 mr-1 my-1 pb-3 pt-1 flex-1 min-h-0">
            {sheetTab === 'structure' && (
              <StructureTab
                visualMode={props.visualMode}
                morphology={props.morphology}
                mutation={props.mutation}
                filterId={props.filterId}
                comparePreset={props.comparePreset}
                customPdb={props.customPdb}
                pdbLoading={props.pdbLoading}
                pdbError={props.pdbError}
                onSelectVisualMode={props.onSelectVisualMode}
                onSelectMorphology={props.onSelectMorphology}
                onSelectMutation={props.onSelectMutation}
                onSelectFilter={props.onSelectFilter}
                onChangeCompare={(p) => runWithAutoClear(() => props.onChangeCompare(p))}
                onImportLocalFile={props.onImportLocalFile}
                onFetchRcsb={props.onFetchRcsb}
                onClearCustomPdb={props.onClearCustomPdb}
              />
            )}
            {sheetTab === 'biophysics' && (
              <BiophysicsTab
                morphology={props.morphology}
                assemblyState={props.assemblyState}
                spindleVisible={props.spindleVisible}
                thermalActive={props.thermalActive}
                labelsVisible={props.labelsVisible}
                metricScaleVisible={props.metricScaleVisible}
                anaphaseProgress={props.anaphaseProgress}
                measureMode={props.measureMode}
                measureUnit={props.measureUnit}
                measurementResult={props.measurementResult}
                onAnaphase={() => runWithAutoClear(props.onAnaphase)}
                onExplode={() => runWithAutoClear(props.onExplode)}
                onResetAssembly={props.onResetAssembly}
                onScrubAnaphase={props.onScrubAnaphase}
                onToggleSpindle={props.onToggleSpindle}
                onToggleThermal={props.onToggleThermal}
                onToggleLabels={props.onToggleLabels}
                onToggleMetricScale={props.onToggleMetricScale}
                onChangeMeasureMode={props.onChangeMeasureMode}
                onChangeMeasureUnit={props.onChangeMeasureUnit}
                onApplyMeasurePreset={props.onApplyMeasurePreset}
                onClearMeasurements={props.onClearMeasurements}
                onSelectMorphology={props.onSelectMorphology}
              />
            )}
            {sheetTab === 'optics' && (
              <OpticsTab
                qualitySetting={props.qualitySetting}
                labDetailMode={props.labDetailMode}
                activePipeline={props.activePipeline}
                perfStats={props.perfStats}
                clipPlane={props.clipPlane}
                autoRotate={props.autoRotate}
                cameraControlMode={props.cameraControlMode}
                bloomEnabled={props.bloomEnabled}
                bloomStrength={props.bloomStrength}
                bloomThreshold={props.bloomThreshold}
                dofEnabled={props.dofEnabled}
                dofAperture={props.dofAperture}
                envReflectionIntensity={props.envReflectionIntensity}
                colorblindMode={props.colorblindMode}
                onToggleColorblind={props.onToggleColorblind}
                onChangeQualitySetting={props.onChangeQualitySetting}
                onChangeLabDetailMode={props.onChangeLabDetailMode}
                onChangeClipPlane={props.onChangeClipPlane}
                onToggleAutoRotate={props.onToggleAutoRotate}
                onSelectCameraMode={props.onSelectCameraMode}
                onCameraPreset={props.onCameraPreset}
                onCameraStep={props.onCameraStep}
                onResetCamera={props.onResetCamera}
                onToggleBloom={props.onToggleBloom}
                onChangeBloomPreset={props.onChangeBloomPreset}
                onChangeBloomStrength={props.onChangeBloomStrength}
                onChangeBloomThreshold={props.onChangeBloomThreshold}
                onToggleDof={props.onToggleDof}
                onChangeDofAperture={props.onChangeDofAperture}
                onChangeEnvReflection={props.onChangeEnvReflection}
              />
            )}
            {sheetTab === 'export' && (
              <ExportTab
                morphology={props.morphology}
                mutation={props.mutation}
                visualMode={props.visualMode}
                colorblindMode={props.colorblindMode}
                measurementResult={props.measurementResult}
                onCapturePng={props.onCapturePng}
                onExportGlb={props.onExportGlb}
                onExportStl={props.onExportStl}
                onCopyShareLink={props.isTeacherMode ? props.onCopyShareLink : undefined}
                onNotify={props.onNotify}
              />
            )}
            {sheetTab === 'detail' && (
              <MobileInspectorCard
                mode="sheet"
                morphology={props.morphology}
                selectedPart={props.selectedPart}
                onCycleNextPart={props.onCyclePartFocus}
              />
            )}
          </div>
        </section>
      )}

      {/* 4-Category Thumb-Zone Bottom Dock */}
      <nav aria-label="Navigasi Utama HP" className="fixed bottom-2 left-2 right-2 z-30 flex justify-center">
        <div className="hud-surface-subtle rounded-2xl p-1 flex items-center gap-1 w-full max-w-sm">
          <button
            type="button"
            onClick={() => selectDock('shape')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent === 'closed' && dockCat === 'shape' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <Layers className="w-4 h-4" /> Bentuk
          </button>
          <button
            type="button"
            onClick={() => selectDock('mode')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent === 'closed' && dockCat === 'mode' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <Sparkles className="w-4 h-4" /> Mode
          </button>
          <button
            type="button"
            onClick={() => selectDock('process')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent === 'closed' && dockCat === 'process' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <Zap className="w-4 h-4" /> Proses
          </button>
          <button
            type="button"
            onClick={() => selectDock('inspect')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent === 'closed' && dockCat === 'inspect' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <Crosshair className="w-4 h-4" /> Inspek
          </button>
          <button
            type="button"
            onClick={() => openMenu(sheetTab === 'detail' ? 'structure' : sheetTab)}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent !== 'closed' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" /> Menu
          </button>
        </div>
      </nav>
    </>
  );
};
