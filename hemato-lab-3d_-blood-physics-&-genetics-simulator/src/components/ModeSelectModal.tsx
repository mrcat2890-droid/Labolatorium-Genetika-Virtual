import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, FlaskConical } from 'lucide-react';
import { ExperienceMode } from '../utils/learningMode';

interface ModeSelectModalProps {
  selectedMode: ExperienceMode;
  onPreviewMode: (mode: ExperienceMode) => void;
  onEnterMode: (mode: ExperienceMode) => void;
  onOpenTeacherMode?: () => void;
}

/**
 * Interactive welcome gate over the live 3D blood vessel / erythrocyte canvas.
 * Clicking either card immediately previews its lighting & glass theme in real time.
 */
export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedMode,
  onPreviewMode,
  onEnterMode,
  onOpenTeacherMode,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        onPreviewMode('learn');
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

  const handleCardClick = (mode: ExperienceMode) => {
    if (selectedMode === mode) {
      onEnterMode(mode);
    } else {
      onPreviewMode(mode);
    }
  };

  return (
    <div
      className="mode-gate-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hemo-mode-gate-title"
      data-testid="mode-select-modal"
    >
      <div className="mode-gate-card">
        <div className="mode-gate-head">
          <span className="mode-gate-kicker">HEMATO-LAB 3D · ABO &amp; RHESUS</span>
          <h2 id="hemo-mode-gate-title" className="mode-gate-title">
            Pilih Pengalaman Laboratorium Darah
          </h2>
          <p className="mode-gate-sub">
            Klik salah satu kotak untuk melihat pratinjau temanya secara langsung.
          </p>
        </div>

        <div
          className="mode-gate-grid"
          role="radiogroup"
          aria-label="Pilih Mode Aplikasi"
        >
          <button
            type="button"
            role="radio"
            aria-checked={selectedMode === 'learn'}
            data-testid="gate-card-learn"
            className={`mode-gate-box is-study ${selectedMode === 'learn' ? 'is-selected' : ''}`}
            onClick={() => handleCardClick('learn')}
          >
            <div className="mode-gate-box-top">
              <span className="mode-gate-icon is-study" aria-hidden="true">
                <BookOpen className="w-5 h-5" />
              </span>
              <span className="mode-gate-badge is-study">
                {selectedMode === 'learn' ? 'Tema Aktif' : 'Pratinjau'}
              </span>
            </div>

            <strong className="mode-gate-box-title">Mode Belajar</strong>
            <p className="mode-gate-box-desc">
              Suasana klinis cerah sejuk &amp; bahasa mudah dipahami untuk siswa SMA.
            </p>

            <ul className="mode-gate-list">
              <li>Tema kaca bening iOS (Bening / Sedang / Jelas)</li>
              <li>Uji golongan darah 3-sumur &amp; narasi awam langsung</li>
              <li>Ramah untuk memahami Antigen A, B, RhD &amp; transfusi</li>
            </ul>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={selectedMode === 'lab'}
            data-testid="gate-card-lab"
            className={`mode-gate-box is-lab ${selectedMode === 'lab' ? 'is-selected' : ''}`}
            onClick={() => handleCardClick('lab')}
          >
            <div className="mode-gate-box-top">
              <span className="mode-gate-icon is-lab" aria-hidden="true">
                <FlaskConical className="w-5 h-5" />
              </span>
              <span className="mode-gate-badge is-lab">
                {selectedMode === 'lab' ? 'Tema Aktif' : 'Pratinjau'}
              </span>
            </div>

            <strong className="mode-gate-box-title">Mode Lab</strong>
            <p className="mode-gate-box-desc">
              Konsol biofisika gelap kontras tinggi untuk analisis hematologi mendalam.
            </p>

            <ul className="mode-gate-list">
              <li>Fisika Cannon.js, bilangan Reynolds, WSS &amp; viskositas</li>
              <li>Lensa optik 100x–10.000x, C5b-9 &amp; triage klinis</li>
              <li>Matriks transfusi 8×8, Punnett &amp; anotasi PDB/UniProt</li>
            </ul>
          </button>
        </div>

        <div className="mode-gate-footer">
          <button
            type="button"
            data-testid="gate-enter-btn"
            className={`mode-gate-enter-btn ${selectedMode === 'learn' ? 'is-study' : 'is-lab'}`}
            onClick={() => onEnterMode(selectedMode)}
          >
            <span>
              {selectedMode === 'learn'
                ? 'Masuk ke Mode Belajar'
                : 'Masuk ke Mode Lab'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="mode-gate-hint">
            Kamu dapat berpindah antara Belajar dan Mode Lab kapan saja di dalam simulasi.
          </span>
          {onOpenTeacherMode && (
            <button
              type="button"
              data-testid="gate-teacher-link"
              onClick={() => {
                onOpenTeacherMode();
                onEnterMode(selectedMode);
              }}
              className="text-[11px] font-medium underline underline-offset-2 opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
            >
              Akses Guru
            </button>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 border-t border-white/10 w-full text-[11px] opacity-80">
            <a
              href="../../Simulasi%20Penggolongan%20Darah/Simulasi-Penggolongan-Darah.html?view=theory"
              className="hover:opacity-100 underline underline-offset-2 transition-opacity"
            >
              ← Mode Belajar Teori (ABO &amp; Rh)
            </a>
            <a
              href="../../index.html"
              className="hover:opacity-100 underline underline-offset-2 transition-opacity"
            >
              ← Beranda GEN-OS
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
