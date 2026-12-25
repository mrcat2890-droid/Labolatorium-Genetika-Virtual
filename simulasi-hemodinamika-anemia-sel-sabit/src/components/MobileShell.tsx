import React, { useRef } from 'react';
import {
  Activity,
  BookOpen,
  Camera,
  Columns2,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Microscope,
  Palette,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SplitViewMode } from '../utils/splitView';
import { BloodRenderPipelineTier, LabDetailMode } from '../scene/renderTierConfig';
import { AcousticParameters } from '../audio/audioMapping';
import { CameraPresetId, SelectedCellInfo } from '../scene/BloodVesselScene';
import {
  CLINICAL_PRESETS,
  HemodynamicMetrics,
  SimulationParams,
  TelemetrySample,
} from '../simulation/hemodynamics';
import { MorphologyDistribution } from '../simulation/morphology';
import { ExperienceMode } from '../utils/learningMode';
import { QualityTier, ScenePerfStats } from '../utils/qualityTier';
import { RealtimeCharts } from './RealtimeCharts';
import {
  CAMERA_OPTIONS,
  DockTab,
  MobileSheetDetent,
} from './dock/dockTypes';
import { LabControlsTab } from './dock/LabControlsTab';
import { LabInspectorTab } from './dock/LabInspectorTab';
import { LabScienceTab } from './dock/LabScienceTab';

const SHORT_PRESET_LABEL: Record<string, string> = {
  normal: 'Normal',
  carrier: 'HbAS',
  crisis: 'Krisis',
  hypertension_sickle: 'Hipertensi',
};

interface MobileShellProps {
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  history: TelemetrySample[];
  selectedCell: SelectedCellInfo | null;
  morphology: MorphologyDistribution;
  activeTab: DockTab;
  detent: MobileSheetDetent;
  activePresetId: string | null;
  activeCamera: CameraPresetId;
  cutawayOpen: boolean;
  volumetricEnabled: boolean;
  microscopeEnabled: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  acousticParams: AcousticParameters;
  qualityTier: QualityTier;
  labDetailMode?: LabDetailMode;
  activePipeline?: BloodRenderPipelineTier;
  perfStats: ScenePerfStats | null;
  onQualityTierChange: (tier: QualityTier) => void;
  onLabDetailModeChange?: (mode: LabDetailMode) => void;
  onDetentChange: (detent: MobileSheetDetent) => void;
  onTabChange: (tab: DockTab) => void;
  onExperienceModeChange: (mode: ExperienceMode) => void;
  onParamChange: <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K],
  ) => void;
  onApplyPreset: (presetId: string) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleCutaway: () => void;
  onToggleVolumetric: () => void;
  onToggleMicroscope: () => void;
  onToggleAudio: () => void;
  onAudioVolumeChange: (volume: number) => void;
  onResetFlow: () => void;
  onClearSelectedCell: () => void;
  onToggleZen: () => void;
  okabeIto?: boolean;
  onToggleOkabeIto?: () => void;
  onSplitViewChange?: (mode: SplitViewMode) => void;
  onApplyClinicalPreset?: (nextParams: SimulationParams) => void;
  onExportPng?: (scale: 1 | 2) => void;
  onHbsCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export const MobileShell: React.FC<MobileShellProps> = ({
  params,
  metrics,
  history,
  selectedCell,
  morphology,
  activeTab,
  detent,
  activePresetId,
  activeCamera,
  cutawayOpen,
  volumetricEnabled,
  microscopeEnabled,
  audioEnabled,
  audioVolume,
  acousticParams,
  qualityTier,
  labDetailMode = 'auto',
  activePipeline = 'three_procedural',
  perfStats,
  onQualityTierChange,
  onLabDetailModeChange,
  onDetentChange,
  onTabChange,
  onExperienceModeChange,
  onParamChange,
  onApplyPreset,
  onSelectCamera,
  onToggleCutaway,
  onToggleVolumetric,
  onToggleMicroscope,
  onToggleAudio,
  onAudioVolumeChange,
  onResetFlow,
  onClearSelectedCell,
  onToggleZen,
  okabeIto = false,
  onToggleOkabeIto,
  onSplitViewChange,
  onApplyClinicalPreset,
  onExportPng,
  onHbsCanvasReady,
}) => {
  const dragStartYRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const cycleCamera = () => {
    const idx = CAMERA_OPTIONS.findIndex((c) => c.id === activeCamera);
    const next = CAMERA_OPTIONS[(idx + 1) % CAMERA_OPTIONS.length];
    onSelectCamera(next.id);
  };

  const openTab = (tab: DockTab) => {
    onTabChange(tab);
    onDetentChange(tab === 'charts' ? 'full' : 'half');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    dragMovedRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    if (Math.abs(e.clientY - dragStartYRef.current) > 8) {
      dragMovedRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;

    if (dy > 42) {
      onDetentChange(detent === 'full' ? 'half' : 'closed');
    } else if (dy < -42) {
      onDetentChange('full');
    } else if (!dragMovedRef.current) {
      onDetentChange(detent === 'half' ? 'full' : 'half');
    }
  };

  return (
    <div
      data-testid="mobile-lab-shell"
      data-detent={detent}
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none"
    >
      {/* Non-blocking 2-detent Bottom Sheet (no dark backdrop!) */}
      {detent !== 'closed' && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Panel Mode Lab"
          data-testid="mobile-lab-sheet"
          data-detent={detent}
          className={`mobile-sheet glass-surface pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] rounded-2xl flex flex-col overflow-hidden ${
            detent === 'full' ? 'is-full' : 'is-half'
          }`}
        >
          {/* Swipe-down / Tap Drag Handle */}
          <div
            data-testid="mobile-sheet-handle"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="flex flex-col items-center pt-2 pb-1.5 px-3 cursor-grab active:cursor-grabbing touch-none shrink-0 select-none"
          >
            <span className="w-10 h-1 rounded-full bg-white/35" aria-hidden="true" />
            <div className="w-full flex items-center justify-between gap-2 mt-1.5">
              {/* Mode Switch */}
              <div
                role="group"
                aria-label="Mode tampilan simulasi"
                className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-testid="mode-btn-learn"
                  aria-pressed="false"
                  onClick={() => onExperienceModeChange('learn')}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg text-slate-200/85 whitespace-nowrap"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Belajar</span>
                </button>
                <button
                  type="button"
                  data-testid="mode-btn-lab"
                  aria-pressed="true"
                  onClick={() => onExperienceModeChange('lab')}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-sky-500/24 text-sky-100 whitespace-nowrap"
                >
                  <FlaskConical className="w-3 h-3" aria-hidden="true" />
                  <span>Lab</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onDetentChange('closed')}
                aria-label="Tutup panel bawah"
                onPointerDown={(e) => e.stopPropagation()}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Segmented Tabs + Preset Pills */}
          <div className="px-3 pb-2 space-y-1.5 border-b border-white/[0.15] shrink-0">
            <div
              role="tablist"
              aria-label="Mode panel bawah"
              className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl w-full"
            >
              {([
                { id: 'controls', label: 'Param', Icon: SlidersHorizontal },
                { id: 'charts', label: 'Grafik', Icon: Activity },
                { id: 'inspector', label: 'Sel', Icon: Microscope },
                { id: 'science', label: 'Sains', Icon: HeartPulse },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  data-testid={id === 'science' ? 'lab-tab-science' : undefined}
                  onClick={() => {
                    onTabChange(id);
                    if (id === 'science' && detent === 'half') {
                      onDetentChange('full');
                    }
                  }}
                  className={`flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === id
                      ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-sm'
                      : 'text-slate-200/85'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {onToggleOkabeIto && (
                <button
                  type="button"
                  data-testid="okabe-ito-toggle"
                  aria-pressed={okabeIto}
                  onClick={onToggleOkabeIto}
                  className={`min-h-[32px] inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                    okabeIto
                      ? 'bg-[#0072B2]/25 border-[#56B4E9]/60 text-sky-100'
                      : 'bg-white/[0.06] border-white/15 text-slate-200'
                  }`}
                >
                  <Palette className="w-3 h-3" aria-hidden="true" />
                  <span>Okabe-Ito</span>
                </button>
              )}
              {onSplitViewChange && (
                <button
                  type="button"
                  data-testid="split-view-toggle"
                  onClick={() => {
                    onSplitViewChange('genotype');
                    onDetentChange('closed');
                  }}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded-lg border bg-white/[0.06] border-white/15 text-slate-200 whitespace-nowrap shrink-0"
                >
                  <Columns2 className="w-3 h-3" aria-hidden="true" />
                  <span>Split View</span>
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Skenario klinis preset"
              className="flex items-center gap-1 overflow-x-auto pb-0.5"
            >
              {CLINICAL_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                const activeTone =
                  preset.id === 'crisis'
                    ? 'bg-rose-500/24 text-rose-100 border-rose-400/50'
                    : preset.id === 'hypertension_sickle'
                      ? 'bg-amber-500/22 text-amber-100 border-amber-400/50'
                      : 'bg-white/[0.16] text-white border-white/25';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-preset-id={preset.id}
                    aria-pressed={isActive}
                    onClick={() => onApplyPreset(preset.id)}
                    className={`flex-1 min-h-[32px] px-2 py-1 text-[10.5px] font-medium rounded-lg border whitespace-nowrap transition-colors ${
                      isActive
                        ? activeTone
                        : 'bg-white/[0.06] border-white/10 text-slate-200/85'
                    }`}
                  >
                    {SHORT_PRESET_LABEL[preset.id] ?? preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y pb-2">
            {activeTab === 'controls' && (
              <LabControlsTab
                params={params}
                metrics={metrics}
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
                onQualityTierChange={onQualityTierChange}
                onLabDetailModeChange={onLabDetailModeChange}
                onParamChange={onParamChange}
                onSelectCamera={onSelectCamera}
                onToggleCutaway={onToggleCutaway}
                onToggleVolumetric={onToggleVolumetric}
                onToggleMicroscope={onToggleMicroscope}
                onToggleAudio={onToggleAudio}
                onAudioVolumeChange={onAudioVolumeChange}
                onResetFlow={onResetFlow}
              />
            )}

            {activeTab === 'charts' && (
              <div className="px-3 py-3">
                <RealtimeCharts history={history} metrics={metrics} okabeIto={okabeIto} />
              </div>
            )}

            {activeTab === 'inspector' && (
              <LabInspectorTab
                selectedCell={selectedCell}
                morphology={morphology}
                okabeIto={okabeIto}
                activePipeline={activePipeline}
                onHbsCanvasReady={onHbsCanvasReady}
                onClearSelectedCell={onClearSelectedCell}
              />
            )}

            {activeTab === 'science' && (
              <LabScienceTab
                params={params}
                metrics={metrics}
                history={history}
                okabeIto={okabeIto}
                onParamChange={onParamChange}
                onApplyClinicalPreset={onApplyClinicalPreset}
                onExportPng={onExportPng}
              />
            )}
          </div>
        </section>
      )}

      {/* Compact 1-Tap Bottom Quick-Strip (visible when sheet is closed) */}
      {detent === 'closed' && (
        <nav
          aria-label="Aksi cepat Mode Lab"
          data-testid="mobile-lab-quick-strip"
          className="mobile-quick-strip glass-hud pointer-events-auto mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] px-1.5 py-1.5 rounded-2xl flex items-center justify-between gap-1"
        >
          <button
            type="button"
            data-testid="mobile-lab-open-controls"
            onClick={() => openTab('controls')}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-white bg-gradient-to-b from-rose-500 to-rose-600 rounded-xl whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Param</span>
          </button>

          <button
            type="button"
            data-testid="mobile-lab-open-charts"
            onClick={() => openTab('charts')}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-white/10 rounded-xl whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Grafik</span>
          </button>

          <button
            type="button"
            data-testid="mobile-lab-open-inspector"
            onClick={() => openTab('inspector')}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-white/10 rounded-xl whitespace-nowrap"
          >
            <Microscope className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>Sel</span>
          </button>

          <button
            type="button"
            onClick={cycleCamera}
            aria-label="Ganti sudut kamera"
            title={`Kamera: ${activeCamera}`}
            className="min-h-[42px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-sky-300 hover:bg-white/10 shrink-0"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="mobile-zen-btn"
            onClick={onToggleZen}
            aria-label="Aktifkan Mode Zen"
            className="min-h-[42px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 shrink-0"
          >
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
};
