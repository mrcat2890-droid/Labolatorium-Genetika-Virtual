import React, { useId, useRef, useState } from 'react';
import {
  Award,
  Activity,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Columns2,
  Dna,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Microscope,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { CLINICAL_PRESETS } from '../simulation/hemodynamics';
import {
  GLASS_LEVEL_OPTIONS,
  LEARN_SCENARIOS,
  buildPlainLanguageNarration,
} from '../utils/learningMode';
import { InteractiveTooltip } from './InteractiveTooltip';
import { RealtimeCharts } from './RealtimeCharts';
import {
  ControlDockProps,
  DOCK_TABS,
  DockTab,
  LearnDockTab,
  PRESET_DESCRIPTIONS,
  TIME_SCALE_OPTIONS,
  formatPresetHint,
} from './dock/dockTypes';
import { LearnDockContent } from './dock/LearnDockContent';
import { LabControlsTab } from './dock/LabControlsTab';
import { LabInspectorTab } from './dock/LabInspectorTab';
import { LabScienceTab } from './dock/LabScienceTab';

export type { DockTab, LearnDockTab };
export { PRESET_DESCRIPTIONS, TIME_SCALE_OPTIONS, formatPresetHint };

export const ControlDock: React.FC<ControlDockProps> = ({
  experienceMode = 'lab',
  params,
  metrics,
  history,
  selectedCell,
  morphology,
  activeTab,
  collapsed,
  activePresetId,
  activeCamera,
  cutawayOpen,
  volumetricEnabled,
  microscopeEnabled,
  audioEnabled,
  audioVolume,
  acousticParams,
  qualityTier = 'auto',
  labDetailMode = 'auto',
  activePipeline = 'three_procedural',
  perfStats,
  onQualityTierChange,
  onLabDetailModeChange,
  onToggleZen,
  onTabChange,
  onToggleCollapsed,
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
  onExperienceModeChange,
  glassLevel = 'medium',
  onGlassLevelChange,
  onApplyMission,
  onApplyHbbMutation,
  onOpenGenetics,
  studyProgress,
  onRecordQuiz,
  initialLearnTab = 'coba',
  initialMissionIdx = 0,
  okabeIto = false,
  onToggleOkabeIto,
  splitViewMode = 'off',
  onSplitViewChange,
  onApplyClinicalPreset,
  onExportPng,
  onHbsCanvasReady,
}) => {
  const dockUid = useId();
  const [learnTab, setLearnTab] = useState<LearnDockTab>(initialLearnTab);
  const [missionIdx, setMissionIdx] = useState<number>(initialMissionIdx);
  const tabRefs = useRef<Record<DockTab, HTMLButtonElement | null>>({
    controls: null,
    charts: null,
    inspector: null,
    science: null,
  });

  const getTabId = (tab: DockTab) => `${dockUid}-tab-${tab}`;
  const getPanelId = (tab: DockTab) => `${dockUid}-panel-${tab}`;

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentTab: DockTab,
  ) => {
    const idx = DOCK_TABS.indexOf(currentTab);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % DOCK_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + DOCK_TABS.length) % DOCK_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = DOCK_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = DOCK_TABS[nextIdx];
      onTabChange(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const isLearnMode = experienceMode === 'learn';
  const narration = isLearnMode
    ? buildPlainLanguageNarration(params, metrics)
    : null;

  const modeSwitch = onExperienceModeChange ? (
    <div
      role="group"
      aria-label="Mode tampilan simulasi"
      className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
    >
      <button
        type="button"
        data-testid="mode-btn-learn"
        aria-pressed={isLearnMode}
        onClick={() => onExperienceModeChange('learn')}
        className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
          isLearnMode
            ? 'bg-emerald-500/24 text-emerald-100 shadow-[inset_0_1px_0_rgba(167,243,208,0.28),inset_0_0_0_1px_rgba(52,211,153,0.48)]'
            : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
        }`}
      >
        <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Belajar</span>
      </button>
      <button
        type="button"
        data-testid="mode-btn-lab"
        aria-pressed={!isLearnMode}
        onClick={() => onExperienceModeChange('lab')}
        className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
          !isLearnMode
            ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_1px_0_rgba(186,230,253,0.28),inset_0_0_0_1px_rgba(56,189,248,0.48)]'
            : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
        }`}
      >
        <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Mode Lab</span>
      </button>
    </div>
  ) : null;

  return (
    <section
      aria-label="Panel Kontrol dan Statistik Hemodinamika"
      className={`fixed bottom-[calc(0.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(0.875rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-16px)] sm:w-[calc(100vw-24px)] ${
        isLearnMode ? 'max-w-[920px]' : 'max-w-[1220px]'
      } flex flex-col ${
        isLearnMode
          ? 'max-h-[min(48dvh,365px)] sm:max-h-[340px] md:max-h-[330px]'
          : 'max-h-[min(36dvh,244px)] sm:max-h-[318px] md:max-h-[440px]'
      } lg:max-h-[278px] xl:max-h-none pointer-events-none`}
    >
      {/* Sculpted Frosted Glass Collapse Handle + Optional Zen Trigger */}
      <div className="flex justify-center items-end gap-1.5 pointer-events-auto shrink-0">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          className={`glass-hud group min-h-[40px] lg:min-h-0 inline-flex items-center gap-2 px-4 py-1.5 text-[11px] font-medium tracking-wide text-slate-200 hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
            collapsed
              ? 'rounded-full hover:bg-white/[0.08]'
              : 'glass-pulltab-docked rounded-t-xl -mb-px hover:bg-white/[0.06]'
          }`}
        >
          {collapsed ? (
            <>
              <ChevronUp
                className="w-3.5 h-3.5 text-rose-400 transition-transform group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
              <span>Tampilkan Panel Kontrol</span>
            </>
          ) : (
            <>
              <ChevronDown
                className="w-3.5 h-3.5 text-rose-400 transition-transform group-hover:translate-y-0.5"
                aria-hidden="true"
              />
              <span>Sembunyikan Panel</span>
            </>
          )}
        </button>

        {onToggleZen && (
          <button
            type="button"
            data-testid="zen-mode-btn"
            onClick={onToggleZen}
            title="Sembunyikan semua panel (Mode Zen)"
            aria-label="Aktifkan Mode Zen"
            className={`glass-hud min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap ${
              collapsed ? 'rounded-full' : 'glass-pulltab-docked rounded-t-xl -mb-px'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span className="hidden sm:inline">Zen</span>
          </button>
        )}
      </div>

      {/* Mode Belajar Panel */}
      {!collapsed && isLearnMode && narration && (
        <div
          data-testid="learn-dock"
          className="panel-enter glass-surface pointer-events-auto rounded-2xl min-h-0 flex-1 overflow-y-auto xl:overflow-visible touch-pan-y"
        >
          {/* Tier 1 — Compact Mode Switch + Glass Tier + Tabs + 3 Friendly Scenarios */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 border-b border-white/[0.15] bg-gradient-to-b from-white/[0.11] via-white/[0.03] to-transparent rounded-t-2xl">
            <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 w-full sm:w-auto">
              {modeSwitch}
              {onGlassLevelChange && (
                <div
                  role="group"
                  aria-label="Tingkat transparansi kaca"
                  data-testid="glass-tier-toggle"
                  className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl shrink-0"
                >
                  {GLASS_LEVEL_OPTIONS.map((opt) => {
                    const active = glassLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-glass-btn={opt.id}
                        aria-pressed={active}
                        onClick={() => onGlassLevelChange(opt.id)}
                        className={`min-h-[34px] sm:min-h-[36px] lg:min-h-0 px-2 py-1 text-[10.5px] font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                          active
                            ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                            : 'text-slate-200/80 hover:text-white hover:bg-white/[0.09]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {onToggleOkabeIto && (
                <button
                  type="button"
                  data-testid="okabe-ito-toggle"
                  aria-pressed={okabeIto}
                  onClick={onToggleOkabeIto}
                  title="Aktifkan palet ramah buta warna Okabe-Ito (Biru ↔ Oranye-Vermilion)"
                  className={`min-h-[34px] lg:min-h-0 inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    okabeIto
                      ? 'bg-[#0072B2]/25 border-[#56B4E9]/60 text-sky-100'
                      : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Palette className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden md:inline">Okabe-Ito</span>
                </button>
              )}

              {onSplitViewChange && (
                <button
                  type="button"
                  data-testid="split-view-toggle"
                  aria-pressed={splitViewMode !== 'off'}
                  onClick={() => onSplitViewChange(splitViewMode === 'off' ? 'genotype' : 'off')}
                  title="Bandingkan dua pembuluh berdampingan (HbAA vs HbSS)"
                  className={`min-h-[34px] lg:min-h-0 inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    splitViewMode !== 'off'
                      ? 'bg-sky-500/24 border-sky-400/60 text-sky-100'
                      : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Columns2 className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden md:inline">Bandingkan</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto max-w-full">
              <div
                role="tablist"
                aria-label="Bagian Mode Belajar"
                className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-xl w-full sm:w-auto shrink-0"
              >
                {([
                  { id: 'coba', label: 'Coba' },
                  { id: 'misi', label: 'Misi' },
                  { id: 'mutasi', label: 'Mutasi' },
                  { id: 'kuis', label: 'Kuis' },
                ] as const).map((t) => {
                  const active = learnTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-learn-tab={t.id}
                      onClick={() => setLearnTab(t.id)}
                      className={`flex-1 sm:flex-none min-h-[34px] lg:min-h-0 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                          : 'text-slate-200/80 hover:text-white hover:bg-white/[0.09]'
                      }`}
                    >
                      {t.id === 'mutasi' && (
                        <Dna className="w-3 h-3 inline mr-1 -mt-0.5" aria-hidden="true" />
                      )}
                      {t.id === 'kuis' && (
                        <Award className="w-3 h-3 inline mr-1 -mt-0.5" aria-hidden="true" />
                      )}
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {learnTab === 'coba' && (
                <div
                  role="group"
                  aria-label="Pilih kondisi darah"
                  className="glass-rail inline-flex items-center gap-0.5 p-1 rounded-xl w-full sm:w-auto shrink-0"
                >
                  {LEARN_SCENARIOS.map((item) => {
                    const isActive = activePresetId === item.id;
                    const activeTone =
                      item.id === 'crisis'
                        ? 'bg-rose-500/24 text-rose-100 shadow-[inset_0_1px_0_rgba(253,164,175,0.28),inset_0_0_0_1px_rgba(244,63,94,0.48)]'
                        : item.id === 'carrier'
                          ? 'bg-amber-500/22 text-amber-100 shadow-[inset_0_1px_0_rgba(253,230,138,0.24),inset_0_0_0_1px_rgba(245,158,11,0.45)]'
                          : 'bg-emerald-500/22 text-emerald-100 shadow-[inset_0_1px_0_rgba(167,243,208,0.26),inset_0_0_0_1px_rgba(52,211,153,0.45)]';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-learn-preset={item.id}
                        aria-pressed={isActive}
                        onClick={() => onApplyPreset(item.id)}
                        className={`flex-1 sm:flex-none justify-center min-h-[38px] sm:min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                          isActive
                            ? activeTone
                            : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="hidden sm:inline font-mono text-[10px] opacity-75">
                          {item.genotype}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <LearnDockContent
            learnTab={learnTab}
            onLearnTabChange={setLearnTab}
            missionIdx={missionIdx}
            onMissionIdxChange={setMissionIdx}
            params={params}
            metrics={metrics}
            narration={narration}
            studyProgress={studyProgress}
            onRecordQuiz={onRecordQuiz}
            onParamChange={onParamChange}
            onApplyMission={onApplyMission}
            onApplyHbbMutation={onApplyHbbMutation}
            onOpenGenetics={onOpenGenetics}
          />
        </div>
      )}

      {/* Mode Lab Panel */}
      {!collapsed && !isLearnMode && (
        <div className="panel-enter glass-surface pointer-events-auto rounded-2xl min-h-0 flex-1 overflow-y-auto xl:overflow-visible touch-pan-y">
          {/* Tier 1 — Dock Header Shelf */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 sm:py-2 border-b border-white/[0.15] bg-gradient-to-b from-white/[0.11] via-white/[0.03] to-transparent rounded-t-2xl">
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              {modeSwitch}
              <div
                role="tablist"
                aria-label="Mode panel bawah"
                className="glass-rail inline-flex items-center gap-0.5 p-1 rounded-xl max-w-full overflow-x-auto"
              >
                <InteractiveTooltip
                  title="Kontrol Parameter Hemodinamika"
                  description="Atur tekanan darah, tingkat deformasi HbS, saturasi oksigen, viskositas hematokrit, kecepatan simulasi, kualitas render, kamera 3D, dan audio jantung."
                  accent="rose"
                >
                  <button
                    ref={(el) => {
                      tabRefs.current.controls = el;
                    }}
                    id={getTabId('controls')}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'controls'}
                    aria-controls={getPanelId('controls')}
                    tabIndex={activeTab === 'controls' ? 0 : -1}
                    onClick={() => onTabChange('controls')}
                    onKeyDown={(e) => handleTabKeyDown(e, 'controls')}
                    className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                      activeTab === 'controls'
                        ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_14px_rgba(244,63,94,0.42)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">Kontrol</span>
                    <span className="hidden sm:inline">Parameter</span>
                  </button>
                </InteractiveTooltip>

                <InteractiveTooltip
                  title="Grafik Statistik Real-Time"
                  description="Pantau kurva kecepatan aliran, gelombang tekanan pulsatil, lonjakan viskositas efektif, serta persentase oklusi kapiler."
                  accent="amber"
                >
                  <button
                    ref={(el) => {
                      tabRefs.current.charts = el;
                    }}
                    id={getTabId('charts')}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'charts'}
                    aria-controls={getPanelId('charts')}
                    tabIndex={activeTab === 'charts' ? 0 : -1}
                    onClick={() => onTabChange('charts')}
                    onKeyDown={(e) => handleTabKeyDown(e, 'charts')}
                    className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                      activeTab === 'charts'
                        ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_14px_rgba(244,63,94,0.42)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Grafik</span>
                  </button>
                </InteractiveTooltip>

                <InteractiveTooltip
                  title="Inspeksi Sel Mikroskopis"
                  description="Lihat data deformasi, oksigenasi lokal, kecepatan, dan posisi radial laminar dari eritrosit yang Anda klik di viewport 3D."
                  accent="sky"
                >
                  <button
                    ref={(el) => {
                      tabRefs.current.inspector = el;
                    }}
                    id={getTabId('inspector')}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'inspector'}
                    aria-controls={getPanelId('inspector')}
                    tabIndex={activeTab === 'inspector' ? 0 : -1}
                    onClick={() => onTabChange('inspector')}
                    onKeyDown={(e) => handleTabKeyDown(e, 'inspector')}
                    className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                      activeTab === 'inspector'
                        ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_14px_rgba(244,63,94,0.42)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    <Microscope className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Sel</span>
                  </button>
                </InteractiveTooltip>

                <InteractiveTooltip
                  title="Biofisika, Intervensi & Ekspor"
                  description="Kurva disosiasi Hb–O₂ interaktif (Hill + Bohr), waktu tunda polimerisasi Eaton-Hofrichter, preset terapi klinis, dan ekspor PNG/CSV/JSON."
                  accent="emerald"
                >
                  <button
                    ref={(el) => {
                      tabRefs.current.science = el;
                    }}
                    id={getTabId('science')}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'science'}
                    aria-controls={getPanelId('science')}
                    tabIndex={activeTab === 'science' ? 0 : -1}
                    data-testid="lab-tab-science"
                    onClick={() => onTabChange('science')}
                    onKeyDown={(e) => handleTabKeyDown(e, 'science')}
                    className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                      activeTab === 'science'
                        ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_14px_rgba(244,63,94,0.42)]'
                        : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                    }`}
                  >
                    <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Sains</span>
                  </button>
                </InteractiveTooltip>
              </div>
            </div>

            {/* Unified Clinical Scenario Segmented Selector + A11y / Split View */}
            <div className="flex items-center gap-2 w-full sm:w-auto max-w-full overflow-x-auto pb-0.5 sm:pb-0">
              {onToggleOkabeIto && (
                <button
                  type="button"
                  data-testid="okabe-ito-toggle"
                  aria-pressed={okabeIto}
                  onClick={onToggleOkabeIto}
                  title="Palet ramah buta warna Okabe-Ito (Biru ↔ Vermilion)"
                  className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    okabeIto
                      ? 'bg-[#0072B2]/25 border-[#56B4E9]/60 text-sky-100'
                      : 'bg-white/[0.08] border-white/15 text-slate-200 hover:bg-white/[0.14]'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Okabe-Ito</span>
                </button>
              )}
              {onSplitViewChange && (
                <button
                  type="button"
                  data-testid="split-view-toggle"
                  aria-pressed={splitViewMode !== 'off'}
                  onClick={() => onSplitViewChange(splitViewMode === 'off' ? 'genotype' : 'off')}
                  title="Bandingkan 2 pembuluh darah sekaligus (HbAA vs HbSS)"
                  className={`min-h-[40px] lg:min-h-0 inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    splitViewMode !== 'off'
                      ? 'bg-sky-500/24 border-sky-400/60 text-sky-100'
                      : 'bg-white/[0.08] border-white/15 text-slate-200 hover:bg-white/[0.14]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Split</span>
                </button>
              )}
              <div
                role="group"
                aria-label="Skenario klinis preset"
                className="glass-rail inline-flex items-center gap-0.5 p-1 rounded-xl shrink-0"
              >
                {CLINICAL_PRESETS.map((preset) => {
                  const description =
                    PRESET_DESCRIPTIONS[preset.id] ??
                    preset.description ??
                    'Profil klinis preset untuk mengamati dinamika aliran dan deformasi eritrosit.';
                  const hint = formatPresetHint(preset.params);
                  const isActive = activePresetId === preset.id;
                  const activeTone =
                    preset.id === 'crisis'
                      ? 'bg-rose-500/24 text-rose-100 shadow-[inset_0_1px_0_rgba(253,164,175,0.28),inset_0_0_0_1px_rgba(244,63,94,0.48),0_0_14px_-4px_rgba(244,63,94,0.45)]'
                      : preset.id === 'hypertension_sickle'
                        ? 'bg-amber-500/22 text-amber-100 shadow-[inset_0_1px_0_rgba(253,230,138,0.24),inset_0_0_0_1px_rgba(245,158,11,0.45),0_0_14px_-4px_rgba(245,158,11,0.38)]'
                        : 'bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24),inset_0_0_0_1px_rgba(255,255,255,0.20)]';

                  return (
                    <InteractiveTooltip
                      key={preset.id}
                      title={`Skenario: ${preset.label}`}
                      description={description}
                      hint={hint}
                      accent={
                        preset.id === 'crisis'
                          ? 'rose'
                          : preset.id === 'hypertension_sickle'
                            ? 'amber'
                            : 'slate'
                      }
                      className="inline-flex shrink-0"
                    >
                      <button
                        type="button"
                        data-preset-id={preset.id}
                        aria-pressed={isActive}
                        onClick={() => onApplyPreset(preset.id)}
                        className={`min-h-[40px] lg:min-h-0 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                          isActive
                            ? activeTone
                            : 'text-slate-200/85 hover:text-white hover:bg-white/[0.09]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    </InteractiveTooltip>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Dock Body */}
          <div>
            {activeTab === 'controls' && (
              <div
                id={getPanelId('controls')}
                role="tabpanel"
                aria-labelledby={getTabId('controls')}
                tabIndex={0}
                className="focus-visible:outline-none"
              >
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
              </div>
            )}

            {activeTab === 'charts' && (
              <div
                id={getPanelId('charts')}
                role="tabpanel"
                aria-labelledby={getTabId('charts')}
                tabIndex={0}
                className="px-3.5 sm:px-5 py-3.5 focus-visible:outline-none"
              >
                <RealtimeCharts history={history} metrics={metrics} okabeIto={okabeIto} />
              </div>
            )}

            {activeTab === 'inspector' && (
              <div
                id={getPanelId('inspector')}
                role="tabpanel"
                aria-labelledby={getTabId('inspector')}
                tabIndex={0}
                className="focus-visible:outline-none"
              >
                <LabInspectorTab
                  selectedCell={selectedCell}
                  morphology={morphology}
                  okabeIto={okabeIto}
                  activePipeline={activePipeline}
                  onHbsCanvasReady={onHbsCanvasReady}
                  onClearSelectedCell={onClearSelectedCell}
                />
              </div>
            )}

            {activeTab === 'science' && (
              <div
                id={getPanelId('science')}
                role="tabpanel"
                aria-labelledby={getTabId('science')}
                tabIndex={0}
                className="focus-visible:outline-none"
              >
                <LabScienceTab
                  params={params}
                  metrics={metrics}
                  history={history}
                  okabeIto={okabeIto}
                  onParamChange={onParamChange}
                  onApplyClinicalPreset={onApplyClinicalPreset}
                  onExportPng={onExportPng}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
