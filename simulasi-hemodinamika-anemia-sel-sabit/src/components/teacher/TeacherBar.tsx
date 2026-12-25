import React, { useState } from 'react';
import { Check, Link2, Presentation, X } from 'lucide-react';

interface TeacherBarProps {
  onCopyClassLink: () => Promise<boolean>;
  onStartPresentation: () => void;
  onHide: () => void;
}

/**
 * Hidden-by-default educator toolbar (unlocked via `?guru=1`, `Shift + G`, or subtle link in ModeSelectModal).
 */
export const TeacherBar: React.FC<TeacherBarProps> = ({
  onCopyClassLink,
  onStartPresentation,
  onHide,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await onCopyClassLink();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      role="region"
      aria-label="Alat Guru"
      data-testid="teacher-bar"
      className="glass-hud fixed top-[calc(104px+env(safe-area-inset-top))] sm:top-[calc(108px+env(safe-area-inset-top))] left-3 sm:left-6 z-40 inline-flex items-center gap-1 px-2 py-1 rounded-full max-w-[calc(100vw-24px)]"
    >
      <span className="hidden sm:inline font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 px-1.5 whitespace-nowrap">
        Guru
      </span>

      <button
        type="button"
        data-testid="teacher-copy-link-btn"
        onClick={() => void handleCopy()}
        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-slate-100 whitespace-nowrap"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span>Tersalin!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>Salin Link Kelas</span>
          </>
        )}
      </button>

      <button
        type="button"
        data-testid="teacher-present-btn"
        onClick={onStartPresentation}
        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white bg-gradient-to-b from-sky-500 to-teal-600 hover:opacity-95 whitespace-nowrap"
      >
        <Presentation className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Mode Presentasi</span>
      </button>

      <button
        type="button"
        data-testid="teacher-close-btn"
        onClick={onHide}
        aria-label="Tutup Mode Guru"
        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/10"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
