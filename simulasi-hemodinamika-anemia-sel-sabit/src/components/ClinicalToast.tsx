import React, { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, RotateCcw, X } from 'lucide-react';
import { HemodynamicMetrics } from '../simulation/hemodynamics';
import {
  OcclusionToastPayload,
  computeRemainingAutoDismissMs,
} from '../utils/clinicalToast';

interface ClinicalToastProps {
  toast: OcclusionToastPayload;
  metrics: HemodynamicMetrics;
  shiftLeftForMicroscope: boolean;
  autoDismissMs?: number;
  onDismiss: () => void;
  onOpenCharts: () => void;
  onResetFlow: () => void;
}

export const ClinicalToast: React.FC<ClinicalToastProps> = ({
  toast,
  metrics,
  shiftLeftForMicroscope,
  autoDismissMs = 9500,
  onDismiss,
  onOpenCharts,
  onResetFlow,
}) => {
  const [hoverPaused, setHoverPaused] = useState(false);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const remainingMsRef = useRef<number>(autoDismissMs);
  const startedAtRef = useRef<number | null>(null);

  // Reset countdown only when a genuinely new toast arrives or autoDismissMs changes
  useEffect(() => {
    remainingMsRef.current = autoDismissMs;
    startedAtRef.current = null;
    setHoverPaused(false);
  }, [toast.id, autoDismissMs]);

  useEffect(() => {
    if (autoDismissMs <= 0) return;

    if (hoverPaused) {
      if (startedAtRef.current !== null) {
        remainingMsRef.current = computeRemainingAutoDismissMs(
          remainingMsRef.current,
          startedAtRef.current,
          Date.now(),
        );
        startedAtRef.current = null;
      }
      return;
    }

    const delay = Math.max(0, remainingMsRef.current);
    if (delay === 0) {
      onDismissRef.current();
      return;
    }

    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      remainingMsRef.current = 0;
      startedAtRef.current = null;
      onDismissRef.current();
    }, delay);

    return () => {
      window.clearTimeout(timer);
      if (startedAtRef.current !== null) {
        remainingMsRef.current = computeRemainingAutoDismissMs(
          remainingMsRef.current,
          startedAtRef.current,
          Date.now(),
        );
        startedAtRef.current = null;
      }
    };
  }, [toast.id, hoverPaused, autoDismissMs]);

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="clinical-occlusion-toast"
      data-toast-id={toast.id}
      data-hover-paused={hoverPaused ? 'true' : 'false'}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      className={`panel-enter relative z-30 pointer-events-auto w-full sm:w-[340px] sm:max-w-full xl:w-[364px] xl:fixed xl:top-[calc(68px+env(safe-area-inset-top))] xl:z-30 transition-[right,transform,opacity] duration-200 ease-out ${
        shiftLeftForMicroscope ? 'xl:right-[332px]' : 'xl:right-6'
      }`}
    >
      <div className="glass-surface glass-surface-crimson overflow-hidden rounded-2xl">
        <div className="p-1.5 sm:p-2.5 xl:p-4">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2 sm:gap-2.5 xl:gap-3">
            <div className="flex items-start gap-2 sm:gap-2.5 xl:gap-3 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-rose-500/20 border border-rose-400/35 shadow-[inset_0_1px_0_rgba(255,228,230,0.22),0_0_18px_-4px_rgba(244,63,94,0.55)] flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[9.5px] sm:text-[10px] font-mono text-rose-300/90 tracking-wide">
                  Peringatan Klinis
                </div>
                <h2 className="text-xs sm:text-[13px] xl:text-[14px] font-semibold text-white leading-snug tracking-tight">
                  {toast.title.replace(/^Peringatan Klinis:\s*/i, '')}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup peringatan klinis"
              className="min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 inline-flex items-center justify-center p-1.5 -mr-1.5 -mt-1.5 text-slate-300/80 hover:text-white hover:bg-white/[0.10] rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Clinical Explanation & Guidance (Tablet/Desktop) */}
          <div className="hidden sm:block mt-2 xl:mt-3 space-y-1 xl:space-y-1.5">
            <p className="text-[11px] xl:text-xs leading-snug xl:leading-relaxed text-slate-100/95">
              {toast.message}
            </p>
            <p className="text-[10px] xl:text-[11px] leading-snug xl:leading-relaxed text-slate-300/80">
              {toast.suggestion}
            </p>
          </div>

          {/* Compact Single-Row Metric Strip (Mobile < 640px) */}
          <div className="sm:hidden glass-well mt-1 px-2 py-0.5 rounded-lg flex items-center justify-between gap-2 text-[10px] font-mono">
            <span className="text-white whitespace-nowrap">
              <span className="text-slate-300 font-sans mr-1">Aliran</span>
              {metrics.flowVelocity.toFixed(1)} mm/s
            </span>
            <span className="text-amber-300 whitespace-nowrap">
              <span className="text-slate-300 font-sans mr-1">Visk.</span>
              {metrics.effectiveViscosity.toFixed(1)} cP
            </span>
            <span className="text-rose-300 whitespace-nowrap">
              <span className="text-slate-300 font-sans mr-1">Oklusi</span>
              {metrics.occlusionPercent.toFixed(1)}%
            </span>
          </div>

          {/* Structured 3-Column Recessed Glass Telemetry Well (Tablet/Desktop) */}
          <div className="glass-well hidden sm:grid mt-2 xl:mt-3.5 grid-cols-3 divide-x divide-white/[0.14] rounded-xl py-1.5 xl:py-2.5">
            <div className="px-2 sm:px-2.5">
              <div className="text-[9px] sm:text-[10px] text-slate-300">Aliran</div>
              <div className="font-mono text-xs sm:text-[13px] font-semibold text-white mt-0.5 whitespace-nowrap">
                {metrics.flowVelocity.toFixed(1)}{' '}
                <span className="text-[9px] font-normal text-slate-300">mm/s</span>
              </div>
            </div>
            <div className="px-2 sm:px-2.5">
              <div className="text-[9px] sm:text-[10px] text-slate-300">Viskositas</div>
              <div className="font-mono text-xs sm:text-[13px] font-semibold text-amber-300 mt-0.5 whitespace-nowrap">
                {metrics.effectiveViscosity.toFixed(1)}{' '}
                <span className="text-[9px] font-normal text-amber-200/80">cP</span>
              </div>
            </div>
            <div className="px-2 sm:px-2.5">
              <div className="text-[9px] sm:text-[10px] text-slate-300">Oklusi</div>
              <div className="font-mono text-xs sm:text-[13px] font-semibold text-rose-300 mt-0.5 whitespace-nowrap">
                {metrics.occlusionPercent.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Quick Clinical Actions */}
          <div className="mt-1 sm:mt-2 xl:mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenCharts();
                onDismiss();
              }}
              className="flex-1 min-h-[44px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 xl:py-2 text-xs font-medium text-white bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_4px_16px_-2px_rgba(244,63,94,0.48)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lihat Grafik</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onResetFlow();
                onDismiss();
              }}
              className="flex-1 min-h-[44px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 xl:py-2 text-xs font-medium text-slate-100 bg-white/[0.11] hover:bg-white/[0.19] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.26)] rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Aliran</span>
            </button>
          </div>
        </div>

        {/* Subtle Auto-Dismiss Countdown Hairline */}
        {autoDismissMs > 0 && (
          <div className="h-[2px] w-full bg-white/[0.06]">
            <div
              key={`${toast.id}-${autoDismissMs}`}
              data-paused={hoverPaused ? 'true' : 'false'}
              style={{ animationDuration: `${autoDismissMs}ms` }}
              className="toast-progress-bar h-full w-full bg-gradient-to-r from-rose-400 via-rose-500 to-amber-400/80"
            />
          </div>
        )}
      </div>
    </div>
  );
};
