import React, { useEffect, useRef, useState } from 'react';
import { Expand, Eye, Microscope, RotateCcw, SlidersHorizontal, X, Zap } from 'lucide-react';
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
import { BiophysicsTab } from '../controls/BiophysicsTab';
import { ExportTab } from '../controls/ExportTab';
import { OpticsTab } from '../controls/OpticsTab';
import { StructureTab } from '../controls/StructureTab';
import { MobileHeader } from './MobileHeader';
import { MobileInspectorCard } from './MobileInspectorCard';

type SheetDetent = 'closed' | 'half' | 'full';
type SheetTab = 'structure' | 'biophysics' | 'optics' | 'export' | 'detail';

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
  onSwitchToStudy: () => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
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
  onToggleColorblind: () => void;
  onOpenCompare: () => void;
  onCapturePng: (scale: 1 | 2) => string | null;
  onExportGlb: (filename: string) => Promise<void>;
  onExportStl: (filename: string) => void;
}

/**
 * Compact Mode Lab mobile & tablet shell decomposed with MobileHeader & MobileInspectorCard
 * (1:1 structural parity with dna-3d-interactive/app/src/components/mobile/).
 */
export const MobileShell: React.FC<MobileShellProps> = (props) => {
  const [detent, setDetent] = useState<SheetDetent>('closed');
  const [sheetTab, setSheetTab] = useState<SheetTab>('structure');
  const dragStartY = useRef<number | null>(null);

  useEffect(() => {
    const frac = detent === 'full' ? 0.72 : detent === 'half' ? 0.44 : 0;
    props.onSheetHeightChange(frac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detent]);

  useEffect(() => {
    if (props.selectedPart) {
      setSheetTab('detail');
      setDetent((d) => (d === 'closed' ? 'half' : d));
    }
  }, [props.selectedPart]);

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

  const openTab = (tab: SheetTab) => {
    if (detent !== 'closed' && sheetTab === tab) {
      setDetent('closed');
    } else {
      setSheetTab(tab);
      setDetent('half');
    }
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
        fps={props.perfStats.fps}
        colorblindMode={props.colorblindMode}
        onToggleColorblind={props.onToggleColorblind}
        onOpenCompare={props.onOpenCompare}
        onSwitchToStudy={props.onSwitchToStudy}
        onToggleZenMode={props.onToggleZenMode}
      />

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

          <div className="thin-scroll overflow-y-auto px-3 pb-3 pt-1 flex-1">
            {sheetTab === 'structure' && (
              <StructureTab
                visualMode={props.visualMode}
                morphology={props.morphology}
                mutation={props.mutation}
                filterId={props.filterId}
                customPdb={props.customPdb}
                pdbLoading={props.pdbLoading}
                pdbError={props.pdbError}
                onSelectVisualMode={props.onSelectVisualMode}
                onSelectMorphology={props.onSelectMorphology}
                onSelectMutation={props.onSelectMutation}
                onSelectFilter={props.onSelectFilter}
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
                onAnaphase={props.onAnaphase}
                onExplode={props.onExplode}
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
              />
            )}
            {sheetTab === 'detail' && (
              <MobileInspectorCard
                morphology={props.morphology}
                selectedPart={props.selectedPart}
                onCycleNextPart={props.onCyclePartFocus}
              />
            )}
          </div>
        </section>
      )}

      <nav className="fixed bottom-2 left-2 right-2 z-30 flex justify-center">
        <div className="hud-surface-subtle rounded-2xl p-1 flex items-center gap-1 w-full max-w-sm">
          {props.assemblyState === 'assembled' ? (
            <>
              <button
                type="button"
                onClick={props.onAnaphase}
                className="flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-sky-400" /> Anafase
              </button>
              <button
                type="button"
                onClick={props.onExplode}
                className="flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Expand className="w-4 h-4 text-purple-400" /> Uraikan
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={props.onResetAssembly}
              className="flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer text-emerald-400"
            >
              <RotateCcw className="w-4 h-4" /> Satukan
            </button>
          )}
          <button
            type="button"
            onClick={() => openTab('structure')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent !== 'closed' && sheetTab !== 'detail' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" /> Menu
          </button>
          <button
            type="button"
            onClick={() => openTab('detail')}
            className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
              detent !== 'closed' && sheetTab === 'detail' ? 'bg-indigo-600 text-white' : ''
            }`}
          >
            <Microscope className="w-4 h-4" /> Detail
          </button>
        </div>
      </nav>
    </>
  );
};
