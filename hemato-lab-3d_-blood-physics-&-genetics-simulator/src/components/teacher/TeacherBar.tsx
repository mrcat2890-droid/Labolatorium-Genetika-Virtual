import React, { useState } from 'react';
import { Check, Link2, Presentation, X } from 'lucide-react';

interface TeacherBarProps {
  onCopyClassLink: () => Promise<boolean> | boolean;
  onStartPresentation: () => void;
  onClose: () => void;
}

/**
 * Hidden Teacher Mode toolbar (activated via ?guru=1, Shift+G, or subtle Akses Guru link).
 * Strictly omitted from default student flows and stripped from shared class links.
 */
export const TeacherBar: React.FC<TeacherBarProps> = ({
  onCopyClassLink,
  onStartPresentation,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await onCopyClassLink();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <aside
      aria-label="Alat Mode Guru"
      data-testid="teacher-bar"
      className="fixed top-[54px] right-3 md:right-5 z-30 hud-surface rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 pointer-events-auto border border-amber-400/40"
    >
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 border border-amber-400/35 text-amber-300 whitespace-nowrap">
        Mode Guru
      </span>

      <button
        type="button"
        data-testid="teacher-copy-link-btn"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Link Disalin!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salin Link Kelas</span>
          </>
        )}
      </button>

      <button
        type="button"
        data-testid="teacher-present-btn"
        onClick={onStartPresentation}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
      >
        <Presentation className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Mode Presentasi</span>
      </button>

      <button
        type="button"
        data-testid="teacher-close-btn"
        aria-label="Sembunyikan Mode Guru"
        onClick={onClose}
        className="inline-flex items-center justify-center p-1 rounded-lg bg-slate-900/70 border border-slate-700/70 text-slate-300 hover:text-white cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
};