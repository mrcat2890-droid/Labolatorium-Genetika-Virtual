import React from 'react';
import { ConformationType, EffectiveQualityTier, ExportFormatType, ParsedPdbStructure, RenderModeType, RenderPipelineTier } from '../types/dna';

interface HeaderProps {
    conformation: ConformationType;
    renderMode: RenderModeType;
    sequenceLength: number;
    tmValue: string;
    customPdb: ParsedPdbStructure | null;
    effectiveTier: EffectiveQualityTier;
    activePipeline?: RenderPipelineTier;
    fps: number;
    isVrModeActive: boolean;
    isControlsVisible: boolean;
    isInspectorVisible: boolean;
    onToggleVrMode: () => void;
    onOpenTutorial: () => void;
    onToggleControls: () => void;
    onToggleInspector: () => void;
    onExportFile: (format: ExportFormatType) => void;
    onSwitchToStudy?: () => void;
}

const RENDER_LABELS: Record<RenderModeType, string> = {
    bio: 'Bio-Illustrative',
    cpk: 'CPK',
    ballstick: 'Ball & Stick',
    electrostatic: 'ESP'
};

export const Header: React.FC<HeaderProps> = ({
    conformation,
    renderMode,
    sequenceLength,
    tmValue,
    customPdb,
    effectiveTier,
    activePipeline = 'three_procedural',
    fps,
    isVrModeActive,
    isControlsVisible,
    isInspectorVisible,
    onToggleVrMode,
    onOpenTutorial,
    onToggleControls,
    onToggleInspector,
    onExportFile,
    onSwitchToStudy
}) => {
    return (
        <header id="app-header">
            <div className="header-content">
                <div className="header-brand-zone">
                    <a
                        href="../index.html"
                        className="header-back-link"
                        title="Kembali ke Beranda GEN-OS"
                        aria-label="Kembali ke Beranda Laboratorium Genetika Virtual"
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="19" y1="12" x2="5" y2="12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>
                        <span>Beranda</span>
                    </a>
                    <div className="brand-emblem" aria-hidden="true">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 4c5.5 0 10.5 16 16 16" />
                            <path d="M20 4c-5.5 0-10.5 16-16 16" />
                            <line x1="6.5" y1="7" x2="17.5" y2="7" />
                            <line x1="8.5" y1="12" x2="15.5" y2="12" />
                            <line x1="6.5" y1="17" x2="17.5" y2="17" />
                        </svg>
                    </div>
                    <div className="header-title-group">
                        <h1>
                            {customPdb ? `PDB ${customPdb.id}` : 'Struktur Heliks Ganda DNA'}
                            <span className="tier-chip" title={`Tier kualitas aktif: ${effectiveTier.toUpperCase()}`}>
                                {fps > 0 ? `${fps} FPS` : effectiveTier.toUpperCase()}
                            </span>
                            <span
                                className="tier-chip header-desktop-only"
                                title={activePipeline === 'blender_hd' ? 'Jalur aset GLB Blender 5.2.3 LTS + HDR studio aktif' : 'Jalur geometri prosedural Three.js murni (ringan)'}
                                style={{
                                    borderColor: activePipeline === 'blender_hd' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.35)',
                                    color: activePipeline === 'blender_hd' ? '#7dd3fc' : '#cbd5e1',
                                    background: activePipeline === 'blender_hd' ? 'rgba(14, 165, 233, 0.14)' : 'rgba(100, 116, 139, 0.14)'
                                }}
                            >
                                {activePipeline === 'blender_hd' ? 'BLENDER HD' : 'THREE.JS'}
                            </span>
                        </h1>
                        <div className="header-meta-inline">
                            {customPdb ? (
                                <>
                                    <span>{customPdb.atoms.length} Atom</span>
                                    <span className="meta-sep">·</span>
                                    <span className="mono-metric">{customPdb.chains.length} Untai</span>
                                    <span className="meta-sep">·</span>
                                    <span>{RENDER_LABELS[renderMode]}</span>
                                </>
                            ) : (
                                <>
                                    <span className="mono-metric">{conformation}-DNA</span>
                                    <span className="meta-sep">·</span>
                                    <span>{RENDER_LABELS[renderMode]}</span>
                                    <span className="meta-sep">·</span>
                                    <span className="mono-metric">{sequenceLength} pb ({tmValue})</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <div className="header-actions">
                    {onSwitchToStudy && (
                        <button
                            type="button"
                            className="header-btn header-btn-study"
                            title="Kembali ke Mode Belajar Ramah Siswa SMA"
                            onClick={onSwitchToStudy}
                        >
                            <span>Mode Belajar</span>
                        </button>
                    )}
                    <button
                        id="btn-toggle-controls-panel"
                        type="button"
                        className={`header-btn ${isControlsVisible ? 'is-active' : ''}`}
                        title="Tampilkan / Sembunyikan Panel Kontrol"
                        onClick={onToggleControls}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="4" y1="6" x2="20" y2="6" />
                            <line x1="4" y1="12" x2="20" y2="12" />
                            <line x1="4" y1="18" x2="20" y2="18" />
                            <circle cx="9" cy="6" r="2" fill="currentColor" />
                            <circle cx="15" cy="12" r="2" fill="currentColor" />
                            <circle cx="10" cy="18" r="2" fill="currentColor" />
                        </svg>
                        <span className="header-btn-text">Kontrol</span>
                    </button>

                    <button
                        id="btn-toggle-inspector-panel"
                        type="button"
                        className={`header-btn ${isInspectorVisible ? 'is-active' : ''}`}
                        title="Tampilkan / Sembunyikan Inspektor"
                        onClick={onToggleInspector}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polygon points="12 2 20 7 20 17 12 22 4 17 4 7 12 2" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                        <span className="header-btn-text">Inspektor</span>
                    </button>

                    <button
                        id="btn-header-snapshot"
                        type="button"
                        className="header-btn header-btn-export header-desktop-only"
                        title="Tangkap Snapshot 3D PNG"
                        onClick={() => onExportFile('png')}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                            <circle cx="12" cy="13" r="4" />
                        </svg>
                        <span className="header-btn-text">PNG</span>
                    </button>

                    <button
                        id="btn-header-export-pdb"
                        type="button"
                        className="header-btn header-btn-export header-desktop-only"
                        title="Unduh .PDB (dengan CONECT & HETATM)"
                        onClick={() => onExportFile('pdb')}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        <span className="header-btn-text">.PDB</span>
                    </button>

                    <button
                        id="btn-toggle-vr"
                        type="button"
                        className={`header-btn ${isVrModeActive ? 'is-active' : ''}`}
                        title="Aktifkan / Keluar VR 360° (WebXR)"
                        onClick={onToggleVrMode}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="7" width="20" height="10" rx="3" />
                            <path d="M10 17l2-3 2 3" />
                            <circle cx="7.5" cy="12" r="1.5" />
                            <circle cx="16.5" cy="12" r="1.5" />
                        </svg>
                        <span className="header-btn-text">{isVrModeActive ? 'Keluar VR' : 'VR'}</span>
                    </button>

                    <button
                        id="btn-open-tutorial"
                        type="button"
                        className="header-btn header-btn-tutorial"
                        title="Buka Panduan Ilmiah"
                        onClick={onOpenTutorial}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                        </svg>
                        <span className="header-btn-text">Panduan</span>
                    </button>
                </div>
            </div>
        </header>
    );
};
