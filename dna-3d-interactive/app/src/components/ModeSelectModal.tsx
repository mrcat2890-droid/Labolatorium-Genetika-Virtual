import React, { useEffect } from 'react';

export type SelectableAppMode = 'study' | 'lab';

interface ModeSelectModalProps {
    selectedMode: SelectableAppMode;
    isTeacherMode: boolean;
    onPreviewMode: (mode: SelectableAppMode) => void;
    onEnterMode: (mode: SelectableAppMode) => void;
    onToggleTeacherMode: () => void;
}

/**
 * Interactive welcome gate rendered over the live rotating 3D DNA helix.
 * Selecting either card switches the 3D environment AND the modal glass theme
 * immediately so users preview Belajar (bright iOS glass) vs Lab (dark bio-core)
 * before entering.
 */
export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
    selectedMode,
    isTeacherMode,
    onPreviewMode,
    onEnterMode,
    onToggleTeacherMode
}) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                onPreviewMode('study');
            } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                onPreviewMode('lab');
            } else if (e.key === 'Enter') {
                e.preventDefault();
                onEnterMode(selectedMode);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedMode, onPreviewMode, onEnterMode]);

    const handleCardClick = (mode: SelectableAppMode) => {
        if (selectedMode === mode) {
            onEnterMode(mode);
        } else {
            onPreviewMode(mode);
        }
    };

    return (
        <div className="mode-gate-overlay" role="dialog" aria-modal="true" aria-labelledby="mode-gate-title">
            <div className="mode-gate-card">
                <div className="mode-gate-head">
                    <span className="mode-gate-kicker">GEN-OS 3D BIO-CORE</span>
                    <h2 id="mode-gate-title" className="mode-gate-title">
                        Pilih Pengalaman DNA 3D
                    </h2>
                    <p className="mode-gate-sub">
                        Klik salah satu kotak untuk melihat pratinjau temanya secara langsung.
                    </p>
                </div>

                <div className="mode-gate-grid" role="radiogroup" aria-label="Pilih Mode Aplikasi">
                    {/* STUDY BOX */}
                    <button
                        type="button"
                        role="radio"
                        aria-checked={selectedMode === 'study'}
                        className={`mode-gate-box is-study ${selectedMode === 'study' ? 'is-selected' : ''}`}
                        onClick={() => handleCardClick('study')}
                    >
                        <div className="mode-gate-box-top">
                            <span className="mode-gate-icon is-study" aria-hidden="true">
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                                </svg>
                            </span>
                            <span className="mode-gate-badge is-study">
                                {selectedMode === 'study' ? 'Tema Aktif' : 'Pratinjau'}
                            </span>
                        </div>

                        <strong className="mode-gate-box-title">Mode Belajar</strong>
                        <p className="mode-gate-box-desc">
                            Tampilan cerah sejuk &amp; bahasa mudah dipahami untuk siswa SMA.
                        </p>

                        <ul className="mode-gate-list">
                            <li>6 misi terpandu langkah demi langkah</li>
                            <li>Analogi singkat, Dogma &amp; Rakit DNA</li>
                            <li>Kuis dinamis (5/10 soal) &amp; bukti PNG</li>
                        </ul>
                    </button>

                    {/* LAB BOX */}
                    <button
                        type="button"
                        role="radio"
                        aria-checked={selectedMode === 'lab'}
                        className={`mode-gate-box is-lab ${selectedMode === 'lab' ? 'is-selected' : ''}`}
                        onClick={() => handleCardClick('lab')}
                    >
                        <div className="mode-gate-box-top">
                            <span className="mode-gate-icon is-lab" aria-hidden="true">
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M9 3h6" />
                                    <path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3" />
                                    <path d="M7.5 15h9" />
                                </svg>
                            </span>
                            <span className="mode-gate-badge is-lab">
                                {selectedMode === 'lab' ? 'Tema Aktif' : 'Pratinjau'}
                            </span>
                        </div>

                        <strong className="mode-gate-box-title">Mode Lab</strong>
                        <p className="mode-gate-box-desc">
                            Konsol ilmiah lengkap bernuansa gelap untuk riset &amp; eksplorasi dalam.
                        </p>

                        <ul className="mode-gate-list">
                            <li>Termodinamika SantaLucia &amp; garam</li>
                            <li>Impor/ekspor .PDB, FASTA, CSV &amp; PNG</li>
                            <li>Optik PBR, Bokeh, WebXR &amp; CRISPR</li>
                        </ul>
                    </button>
                </div>

                <div className="mode-gate-footer">
                    <button
                        type="button"
                        className={`mode-gate-enter-btn ${selectedMode === 'study' ? 'is-study' : 'is-lab'}`}
                        onClick={() => onEnterMode(selectedMode)}
                    >
                        <span>
                            {selectedMode === 'study' ? 'Masuk ke Mode Belajar' : 'Masuk ke Mode Lab'}
                        </span>
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg>
                    </button>
                    <span className="mode-gate-hint">
                        Anda tetap bisa berpindah mode kapan saja dari tombol di dalam aplikasi.
                    </span>
                    <div className="mode-gate-meta-links">
                        <a href="../index.html" className="mode-gate-back-link" title="Kembali ke Beranda GEN-OS">
                            ← Beranda GEN-OS
                        </a>
                        <span className="mode-gate-link-sep" aria-hidden="true">·</span>
                        <button
                            type="button"
                            className={`mode-gate-teacher-link ${isTeacherMode ? 'active' : ''}`}
                            onClick={onToggleTeacherMode}
                            title="Tampilkan tombol Salin Link Kelas & Mode Presentasi (juga via ?guru=1 atau Shift+G)"
                        >
                            {isTeacherMode ? 'Akses Guru Aktif (Klik untuk Nonaktifkan)' : 'Akses Guru'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
