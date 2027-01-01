import React, { useRef, useState } from 'react';
import { Layers, X } from 'lucide-react';
import type { LabDetailMode, RenderPipelineTier } from '../three/renderTierConfig';
import type {
  CameraControlMode,
  CameraStepAction,
  CameraViewPreset,
} from '../three/types';
import type {
  AssemblyState,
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
} from '../types/chromosome';
import type { ComparePresetId } from '../utils/splitView';
import { BiophysicsTab } from './controls/BiophysicsTab';
import { ExportTab } from './controls/ExportTab';
import { OpticsTab } from './controls/OpticsTab';
import { StructureTab } from './controls/StructureTab';

export type LabPanelTab = 'structure' | 'biophysics' | 'optics' | 'export';

interface ControlsPanelProps {
  open: boolean;
  visualMode: VisualModeId;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  assemblyState: AssemblyState;
  filterId: FilterId;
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
  colorblindMode: boolean;
  comparePreset: ComparePresetId;
  customPdb: ParsedPdbStructure | null;
  pdbLoading: boolean;
  pdbError: string | null;
  isTeacherMode?: boolean;
  onToggleColorblind: () => void;
  onChangeCompare: (preset: ComparePresetId) => void;
  onImportLocalFile: (file: File) => void;
  onFetchRcsb: (pdbId: string) => void;
  onClearCustomPdb: () => void;
  onCopyShareLink?: () => void;
  onCapturePng: (scale: 1 | 2) => string | null;
  onExportGlb: (filename: string) => Promise<void>;
  onExportStl: (filename: string) => void;
  onNotify?: (msg: string) => void;
  onClose: () => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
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
  onToggleBloom: () => void;
  onChangeBloomPreset: (preset: 'subtle' | 'cinematic' | 'extreme') => void;
  onChangeBloomStrength: (v: number) => void;
  onChangeBloomThreshold: (v: number) => void;
  onToggleDof: () => void;
  onChangeDofAperture: (v: number) => void;
  onChangeEnvReflection: (v: number) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = (props) => {
  const [activeTab, setActiveTab] = useState<LabPanelTab>('structure');
  const dragStartY = useRef<number | null>(null);

  if (!props.open) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    const delta = e.changedTouches[0].clientY - dragStartY.current;
    dragStartY.current = null;
    if (delta > 64) props.onClose();
  };

  return (
    <aside
      aria-label="Panel Kontrol Sitogenetika"
      className="hud-surface fixed z-30 left-2.5 right-2.5 bottom-[74px] max-h-[60vh] lg:right-auto lg:top-[76px] lg:bottom-4 lg:w-[320px] lg:max-h-none flex flex-col overflow-hidden rounded-2xl"
    >
      <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 border-b border-indigo-400/15">
        <div
          className="flex justify-center pb-2 lg:hidden cursor-grab"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-slate-400/50" />
        </div>

        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 text-indigo-400">
            <Layers className="w-3.5 h-3.5" /> Kontrol Sitogenetika
          </span>
          <button
            type="button"
            onClick={props.onClose}
            className="w-7 h-7 rounded-lg hud-card flex items-center justify-center lg:hidden cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-xl hud-card"
          role="tablist"
          aria-label="Tab Kontrol Mode Lab"
        >
          {(
            [
              { id: 'structure', label: 'Struktur' },
              { id: 'biophysics', label: 'Biofisika' },
              { id: 'optics', label: 'Optik' },
              { id: 'export', label: 'Ekspor' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                activeTab === tab.id ? 'bg-indigo-600 text-white shadow-sm' : 'hover:opacity-85'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-3.5 pr-1.5 mr-1 my-1 pt-2 pb-3">

      {activeTab === 'structure' && (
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
          onChangeCompare={props.onChangeCompare}
          onImportLocalFile={props.onImportLocalFile}
          onFetchRcsb={props.onFetchRcsb}
          onClearCustomPdb={props.onClearCustomPdb}
        />
      )}

      {activeTab === 'biophysics' && (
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

      {activeTab === 'optics' && (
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

      {activeTab === 'export' && (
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
      </div>
    </aside>
  );
};
