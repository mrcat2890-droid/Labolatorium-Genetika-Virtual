import React from 'react';
import { ConformationType, ParsedPdbStructure } from '../../types/dna';

interface MobileHeaderProps {
    conformation: ConformationType;
    sequenceLength: number;
    customPdb: ParsedPdbStructure | null;
    fps: number;
    isZenMode: boolean;
    onToggleZen: () => void;
    onToggleVr: () => void;
    onOpenTutorial: () => void;
    onSwitchToStudy?: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
    conformation,
    sequenceLength,
    customPdb,
    fps,
    isZenMode,
    onToggleZen,
    onToggleVr,
    onOpenTutorial,
    onSwitchToStudy
}) => {
    if (isZenMode) {
        return (
            <button
                type="button"
                className="mob-zen-exit-fab"
                onClick={onToggleZen}
                aria-label="Keluar dari Mode Layar Penuh"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
                <span>Tampilkan UI</span>
            </button>
        );
    }

    return (
        <header className="mob-header">
            <div className="mob-status-pill">
                <a
                    href="../index.html"
                    className="mob-back-link"
                    title="Kembali ke Beranda GEN-OS"
                    aria-label="Kembali ke Beranda"
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="19" y1="12" x2="5" y2="12" />
                        <polyline points="12 19 5 12 12 5" />
                    </svg>
                </a>
                <span className="mob-status-dot" aria-hidden="true" />
                <span className="mob-status-main">
                    {customPdb ? `PDB ${customPdb.id}` : `${conformation}-DNA`}
                </span>
                <span className="mob-status-sep">·</span>
                <span className="mob-status-sub">
                    {customPdb ? `${customPdb.atoms.length}A` : `${sequenceLength} pb`}
                </span>
                {fps > 0 && <span className="mob-fps-badge">{fps}</span>}
            </div>

            <div className="mob-header-actions">
                {onSwitchToStudy && (
                    <button
                        type="button"
                        className="mob-chip-switch"
                        onClick={onSwitchToStudy}
                        title="Mode Belajar"
                    >
                        Belajar
                    </button>
                )}
                <button
                    type="button"
                    className="mob-icon-btn"
                    onClick={onToggleZen}
                    aria-label="Sembunyikan UI (Mode Zen)"
                    title="Mode Zen (Layar Penuh 3D)"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </button>
                <button
                    type="button"
                    className="mob-icon-btn"
                    onClick={onToggleVr}
                    aria-label="Mode VR 360"
                    title="VR 360°"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="7" width="20" height="10" rx="3" />
                        <circle cx="7.5" cy="12" r="1.4" />
                        <circle cx="16.5" cy="12" r="1.4" />
                    </svg>
                </button>
                <button
                    type="button"
                    className="mob-icon-btn"
                    onClick={onOpenTutorial}
                    aria-label="Panduan Ilmiah"
                    title="Panduan"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                </button>
            </div>
        </header>
    );
};
