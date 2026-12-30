import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Columns2,
  Expand,
  Eye,
  EyeOff,
  Microscope,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import {
  CHROMOSOME_PARTS,
  MORPHOLOGY_CONFIGS,
  calculateArmRatio,
  calculateCentromereIndex,
} from '../../data/chromosomeData';
import type {
  AssemblyState,
  ChromosomePartId,
  ClipPlaneState,
  FilterId,
  MeasureMode,
  MeasurePresetId,
  MeasurementResult,
  MorphologyId,
  PerformanceStats,
  QualityTierSetting,
  StructuralMutationId,
  VisualModeId,
} from '../../types/chromosome';
import { BiophysicsTab } from '../controls/BiophysicsTab';
import { ExportTab } from '../controls/ExportTab';
import { OpticsTab } from '../controls/OpticsTab';
import { StructureTab } from '../controls/StructureTab';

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
  autoRotate: boolean;
  qualitySetting: QualityTierSetting;
  perfStats: PerformanceStats;
  clipPlane: ClipPlaneState;
  measureMode: MeasureMode;
  measurementResult: MeasurementResult | null;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  onSheetHeightChange: (fraction: number) => void;
  onSwitchToStudy: () => void;
  onSelectVisualMode: (mode: VisualModeId) => void;
  onSelectMorphology: (morph: MorphologyId) => void;
  onSelectMutation: (mut: StructuralMutationId) => void;
  onSelectFilter: (filter: FilterId) => void;
  onSelectPartAndFocus: (partId: ChromosomePartId) => void;
  onAnaphase: () => void;
  onExplode: () => void;
  onResetAssembly: () => void;
  onToggleSpindle: () => void;
  onToggleThermal: () => void;
  onToggleLabels: () => void;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  onChangeQualitySetting: (setting: QualityTierSetting) => void;
  onChangeClipPlane: (next: ClipPlaneState) => void;
  onChangeMeasureMode: (mode: MeasureMode) => void;
  onApplyMeasurePreset: (preset: MeasurePresetId) => void;
  onClearMeasurements: () => void;
  colorblindMode: boolean;
  onToggleColorblind: () => void;
  onOpenCompare: () => void;
  onCapturePng: (scale: 1 | 2) => string | null;
}

/**
 * Compact Mode Lab mobile & short-landscape shell (mirrors DNA 3D MobileShell.tsx).
 * Features 1-tap quick strip, 2-detent bottom sheet (half/full) with swipe-down dismiss, and Mode Zen.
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

  const activeMorph = MORPHOLOGY_CONFIGS[props.morphology];
  const ci = calculateCentromereIndex(activeMorph.pLength, activeMorph.qLength);
  const ratio = calculateArmRatio(activeMorph.pLength, activeMorph.qLength);
  const partInfo = props.selectedPart ? CHROMOSOME_PARTS[props.selectedPart] : null;

  return (
    <>
      {/* Compact Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 p-2 pointer-events-none">
        <div className="flex items-center justify-between gap-1.5">
          <div className="hud-surface-subtle rounded-xl px-2 py-1.5 flex items-center gap-1.5 pointer-events-auto min-w-0">
            <a
              href="../index.html"
              className="p-1 rounded-lg hud-card shrink-0"
              aria-label="Kembali ke Beranda"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </a>
            <span className="font-display text-[10.5px] font-extrabold tracking-wide truncate">
              KROMO-LAB
            </span>
            {props.perfStats.fps > 0 && (
              <span className="font-mono-num text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                {props.perfStats.fps}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 pointer-events-auto shrink-0">
            <button
              type="button"
              aria-pressed={props.colorblindMode}
              onClick={props.onToggleColorblind}
              className={`hud-surface-subtle rounded-xl p-1.5 cursor-pointer ${
                props.colorblindMode ? 'hud-pill-active-amber' : ''
              }`}
              aria-label="Palet Okabe-Ito"
              title="Okabe-Ito"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={props.onOpenCompare}
              className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
              aria-label="Bandingkan 2 Kromosom"
              title="Split View"
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={props.onSwitchToStudy}
              className="hud-surface-subtle rounded-xl px-2 py-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" /> Belajar
            </button>
            <button
              type="button"
              onClick={props.onToggleZenMode}
              className="hud-surface-subtle rounded-xl p-1.5 cursor-pointer"
              aria-label="Mode Zen"
              title="Sembunyikan UI"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2-Detent Bottom Sheet */}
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
                onSelectVisualMode={props.onSelectVisualMode}
                onSelectMorphology={props.onSelectMorphology}
                onSelectMutation={props.onSelectMutation}
                onSelectFilter={props.onSelectFilter}
              />
            )}
            {sheetTab === 'biophysics' && (
              <BiophysicsTab
                assemblyState={props.assemblyState}
                spindleVisible={props.spindleVisible}
                thermalActive={props.thermalActive}
                labelsVisible={props.labelsVisible}
                measureMode={props.measureMode}
                measurementResult={props.measurementResult}
                onAnaphase={props.onAnaphase}
                onExplode={props.onExplode}
                onResetAssembly={props.onResetAssembly}
                onToggleSpindle={props.onToggleSpindle}
                onToggleThermal={props.onToggleThermal}
                onToggleLabels={props.onToggleLabels}
                onChangeMeasureMode={props.onChangeMeasureMode}
                onApplyMeasurePreset={props.onApplyMeasurePreset}
                onClearMeasurements={props.onClearMeasurements}
                onSelectMorphology={props.onSelectMorphology}
              />
            )}
            {sheetTab === 'optics' && (
              <OpticsTab
                qualitySetting={props.qualitySetting}
                perfStats={props.perfStats}
                clipPlane={props.clipPlane}
                autoRotate={props.autoRotate}
                onChangeQualitySetting={props.onChangeQualitySetting}
                onChangeClipPlane={props.onChangeClipPlane}
                onToggleAutoRotate={props.onToggleAutoRotate}
                onResetCamera={props.onResetCamera}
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
              />
            )}
            {sheetTab === 'detail' && (
              <div className="space-y-2.5 text-[11px]">
                <div className="hud-card rounded-xl p-2.5 flex items-center justify-between font-mono-num">
                  <span>CI: {ci.toFixed(1)}%</span>
                  <span>q/p: {ratio.toFixed(2)}</span>
                </div>
                {partInfo ? (
                  <div className="space-y-1.5">
                    <strong className="block text-xs">{partInfo.name}</strong>
                    <p className="hud-muted leading-relaxed">{partInfo.description}</p>
                    <p className="hud-muted leading-relaxed">
                      <strong>Klinis: </strong>
                      {partInfo.clinical}
                    </p>
                  </div>
                ) : (
                  <p className="hud-muted text-center py-3">
                    Ketuk bagian kromosom 3D untuk melihat detail sitogenetikanya.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Bottom Quick-Strip Dock */}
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
