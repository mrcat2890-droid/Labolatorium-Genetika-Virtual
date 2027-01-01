import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Columns2,
  FileJson,
  FlaskConical,
  HelpCircle,
  Microscope,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import {
  MORPHOLOGY_CONFIGS,
  calculateCentromereIndex,
} from '../data/chromosomeData';
import type { RenderPipelineTier } from '../three/renderTierConfig';
import type { ExperienceMode, MorphologyId, VisualModeId } from '../types/chromosome';

interface HeaderProps {
  experienceMode: ExperienceMode;
  morphology?: MorphologyId;
  visualMode?: VisualModeId;
  activePipeline?: RenderPipelineTier;
  fps: number;
  gateOpen: boolean;
  controlsOpen: boolean;
  inspectorOpen: boolean;
  colorblindMode: boolean;
  compareActive: boolean;
  isTeacherMode?: boolean;
  isPresentationMode?: boolean;
  onToggleColorblind: () => void;
  onToggleCompare: () => void;
  onQuickSnapshotPng?: () => void;
  onQuickExportJson?: () => void;
  onCopyShareLink?: () => void;
  onTogglePresentation?: () => void;
  onSwitchMode: (mode: ExperienceMode) => void;
  onOpenTutorial: () => void;
  onToggleControls: () => void;
  onToggleInspector: () => void;
}

const VIEW_SHORT_LABELS: Record<VisualModeId, string> = {
  sem: 'SEM',
  fluorescent: 'FISH',
  hierarchical: 'Hierarki',
};

export const Header: React.FC<HeaderProps> = ({
  experienceMode,
  morphology = 'metacentric',
  visualMode = 'sem',
  activePipeline = 'three_procedural',
  fps,
  gateOpen,
  controlsOpen,
  inspectorOpen,
  colorblindMode,
  compareActive,
  isTeacherMode = false,
  isPresentationMode = false,
  onToggleColorblind,
  onToggleCompare,
  onQuickSnapshotPng,
  onQuickExportJson,
  onCopyShareLink,
  onTogglePresentation,
  onSwitchMode,
  onOpenTutorial,
  onToggleControls,
  onToggleInspector,
}) => {
  const isStudy = experienceMode === 'learn';
  const morphCfg = MORPHOLOGY_CONFIGS[morphology];
  const ci = calculateCentromereIndex(morphCfg.pLength, morphCfg.qLength);

  return (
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
          <a
            href="../Simulasi Deteksi Kromosom/Simulasi-Deteksi-Kromosom.html?view=theory"
            className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg hud-card hover:opacity-85 shrink-0"
            title="Buka Mode Teori & Deteksi Kariotipe (GEN-K)"
          >
            <span>Deteksi Kariotipe</span>
          </a>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
              <h1 className="font-display text-[11px] sm:text-xs font-extrabold tracking-wider truncate">
                KROMO-LAB 3D
              </h1>
              {fps > 0 && !isStudy && (
                <span className="hidden md:inline-block font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/18 text-emerald-300 whitespace-nowrap shrink-0">
                  {fps} FPS
                </span>
              )}
              <span
                className={`hidden md:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                  isStudy
                    ? 'bg-indigo-500/20 text-indigo-700'
                    : activePipeline === 'blender_hd'
                      ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                      : 'bg-indigo-500/20 text-indigo-300'
                }`}
              >
                {isStudy ? 'BELAJAR' : activePipeline === 'blender_hd' ? 'BLENDER HD' : 'THREE.JS'}
              </span>
            </div>
            <p className="text-[10px] hud-muted truncate hidden sm:block">
              {isStudy
                ? 'Sitogenetika Metafase ISCN 2020 · Model Lup Kondensin II/I'
                : `${morphCfg.shortName} · ${VIEW_SHORT_LABELS[visualMode]} · CI ${ci.toFixed(1)}%`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          {!gateOpen && isTeacherMode && onCopyShareLink && (
            <button
              type="button"
              onClick={onCopyShareLink}
              className="rounded-xl px-2.5 py-1.5 text-[11px] font-bold bg-amber-500/90 hover:bg-amber-400 text-slate-950 cursor-pointer"
              title="Salin link tampilan ini untuk siswa (tanpa parameter guru=1)"
            >
              Salin Link Kelas
            </button>
          )}
          {!gateOpen && isTeacherMode && isStudy && onTogglePresentation && (
            <button
              type="button"
              onClick={onTogglePresentation}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                isPresentationMode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600/85 hover:bg-indigo-500 text-white'
              }`}
              title="Mode Presentasi proyektor (panah / clicker)"
            >
              {isPresentationMode ? 'Keluar Presentasi' : 'Presentasi'}
            </button>
          )}
          {!gateOpen && !isStudy && onQuickSnapshotPng && (
            <button
              type="button"
              onClick={onQuickSnapshotPng}
              className="hidden md:inline-flex hud-surface-subtle rounded-xl px-2 py-1.5 text-[11px] font-bold items-center gap-1 hover:ring-1 hover:ring-emerald-400 cursor-pointer"
              title="Tangkap Snapshot 3D PNG"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-400" />
              <span>PNG</span>
            </button>
          )}
          {!gateOpen && !isStudy && onQuickExportJson && (
            <button
              type="button"
              onClick={onQuickExportJson}
              className="hidden md:inline-flex hud-surface-subtle rounded-xl px-2 py-1.5 text-[11px] font-bold items-center gap-1 hover:ring-1 hover:ring-sky-400 cursor-pointer"
              title="Unduh Laporan Kariotipe .JSON"
            >
              <FileJson className="w-3.5 h-3.5 text-sky-400" />
              <span>.JSON</span>
            </button>
          )}
          {!gateOpen && (
            <>
              <button
                type="button"
                aria-pressed={colorblindMode}
                onClick={onToggleColorblind}
                className={`hud-surface-subtle rounded-xl px-2 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  colorblindMode ? 'hud-pill-active-amber' : ''
                }`}
                title="Palet Ramah Buta Warna Okabe-Ito"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Okabe-Ito</span>
              </button>
              <button
                type="button"
                aria-pressed={compareActive}
                onClick={onToggleCompare}
                className={`hud-surface-subtle rounded-xl px-2 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  compareActive ? 'hud-pill-active-indigo' : ''
                }`}
                title="Bandingkan 2 Kromosom Berdampingan (Split View)"
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Bandingkan</span>
              </button>
            </>
          )}
          {!gateOpen && (
            <div className="hud-surface-subtle rounded-xl p-0.5 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onSwitchMode('learn')}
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
                onClick={() => onSwitchMode('lab')}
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
            onClick={onOpenTutorial}
            className="hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-90"
            title="Panduan Tutorial"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Tutorial</span>
          </button>

          <button
            type="button"
            onClick={onToggleControls}
            className={`hidden lg:flex hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold items-center gap-1 cursor-pointer ${
              controlsOpen ? 'ring-1 ring-indigo-500' : ''
            }`}
            title={isStudy ? 'Tampilkan/Sembunyikan Panel Belajar' : 'Tampilkan/Sembunyikan Menu'}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isStudy ? (controlsOpen ? 'Tutup Panel' : 'Buka Panel') : 'Menu'}</span>
          </button>
          {!isStudy && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`hidden lg:flex hud-surface-subtle rounded-xl px-2.5 py-1.5 text-[11px] font-semibold items-center gap-1 cursor-pointer ${
                inspectorOpen ? 'ring-1 ring-indigo-500' : ''
              }`}
              title="Tampilkan/Sembunyikan Detail"
            >
              <Microscope className="w-3.5 h-3.5" />
              <span>Detail</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
