import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, FlaskConical } from 'lucide-react';
import type { ExperienceMode } from '../types/chromosome';

interface ModeSelectModalProps {
  selectedMode: ExperienceMode;
  isTeacherMode?: boolean;
  onPreviewMode: (mode: ExperienceMode) => void;
  onEnterMode: (mode: ExperienceMode) => void;
  onOpenTeacherMode?: () => void;
  onToggleTeacherMode?: () => void;
}

/**
 * Interactive welcome gate over the live 3D metaphase chromosome canvas.
 * Clicking either card previews its daylight / darkfield theme in real time.
 */
export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedMode,
  isTeacherMode = false,
  onPreviewMode,
  onEnterMode,
  onOpenTeacherMode,
  onToggleTeacherMode,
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
      aria-labelledby="kromo-mode-gate-title"
      data-testid="mode-select-modal"
    >
      <div className="mode-gate-card">
        <div className="mode-gate-head">
          <span className="mode-gate-kicker">KROMO-LAB 3D · ISCN 2020</span>
          <h2 id="kromo-mode-gate-title" className="mode-gate-title">
            Pilih Pengalaman Eksplorasi Kromosom
          </h2>
          <p className="mode-gate-sub">
            Klik salah satu kartu untuk melihat pratinjau pencahayaan 3D secara langsung.
          </p>
        </div>

        <div className="mode-gate-grid" role="radiogroup" aria-label="Pilih Mode Aplikasi">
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
              Tema siang sejuk kaca iOS 3 tingkat dengan bahasa ringkas ramah siswa SMA.
            </p>
            <ul className="mode-gate-list">
              <li>Kaca buram Bening / Sedang / Jelas</li>
              <li>Ringkasan lengan p/q, sentromer, telomer &amp; NOR</li>
              <li>Tanpa beban unduh aset HD tambahan (+0 KB)</li>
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
              Konsol sitogenetika darkfield kontras tinggi untuk analisis mikroskopis mendalam.
            </p>
            <ul className="mode-gate-list">
              <li>SEM relief kromatin, Fluorescent FISH &amp; Hierarki</li>
              <li>Indeks sentromer &amp; rasio lengan Levan (1964)</li>
              <li>Simulasi anafase fleksibel &amp; exploded view</li>
            </ul>
          </button>
        </div>

        <div className="mode-gate-actions flex-col gap-2">
          <button
            type="button"
            data-testid="gate-enter-btn"
            className={`mode-gate-enter ${selectedMode === 'learn' ? 'is-study' : 'is-lab'}`}
            onClick={() => onEnterMode(selectedMode)}
          >
            <span>Masuk {selectedMode === 'learn' ? 'Mode Belajar' : 'Mode Lab'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <div className="flex items-center justify-center gap-2 text-[11px] font-semibold">
            <a
              href="../index.html"
              className="opacity-70 hover:opacity-100 underline underline-offset-2"
              title="Kembali ke Beranda GEN-OS"
            >
              ← Beranda GEN-OS
            </a>
            {(onToggleTeacherMode || onOpenTeacherMode) && (
              <>
                <span className="opacity-40" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onToggleTeacherMode ?? onOpenTeacherMode}
                  className={`underline underline-offset-2 cursor-pointer ${
                    isTeacherMode ? 'text-amber-400 opacity-100 font-bold' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {isTeacherMode
                    ? 'Akses Guru Aktif (Nonaktifkan)'
                    : 'Akses Guru (Link & Presentasi)'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
