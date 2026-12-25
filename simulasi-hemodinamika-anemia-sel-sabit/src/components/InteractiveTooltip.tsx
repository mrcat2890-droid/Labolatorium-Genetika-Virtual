import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { computeTooltipPosition, TooltipLayout } from '../utils/tooltipPosition';

export type TooltipAccent = 'rose' | 'sky' | 'emerald' | 'amber' | 'slate';

interface InteractiveTooltipProps {
  title: string;
  description: string;
  hint?: string;
  accent?: TooltipAccent;
  delayMs?: number;
  className?: string;
  children: React.ReactNode;
}

const ACCENT_STYLES: Record<
  TooltipAccent,
  { glowA: string; glowB: string; halo: string; bar: string; title: string }
> = {
  rose: {
    glowA: 'rgba(251, 113, 133, 0.56)',
    glowB: 'rgba(251, 191, 36, 0.28)',
    halo: 'rgba(244, 63, 94, 0.26)',
    bar: 'from-rose-400/90 via-rose-500/70 to-amber-400/40',
    title: 'text-rose-200',
  },
  sky: {
    glowA: 'rgba(56, 189, 248, 0.56)',
    glowB: 'rgba(129, 140, 248, 0.30)',
    halo: 'rgba(56, 189, 248, 0.24)',
    bar: 'from-sky-300/90 via-sky-400/70 to-indigo-400/40',
    title: 'text-sky-200',
  },
  emerald: {
    glowA: 'rgba(52, 211, 153, 0.54)',
    glowB: 'rgba(56, 189, 248, 0.28)',
    halo: 'rgba(16, 185, 129, 0.22)',
    bar: 'from-emerald-300/90 via-emerald-400/70 to-sky-400/40',
    title: 'text-emerald-200',
  },
  amber: {
    glowA: 'rgba(251, 191, 36, 0.56)',
    glowB: 'rgba(251, 113, 133, 0.30)',
    halo: 'rgba(245, 158, 11, 0.24)',
    bar: 'from-amber-300/90 via-amber-400/70 to-rose-400/40',
    title: 'text-amber-200',
  },
  slate: {
    glowA: 'rgba(203, 213, 225, 0.38)',
    glowB: 'rgba(148, 163, 184, 0.22)',
    halo: 'rgba(148, 163, 184, 0.16)',
    bar: 'from-slate-200/70 via-slate-400/50 to-slate-500/20',
    title: 'text-slate-100',
  },
};

export const InteractiveTooltip: React.FC<InteractiveTooltipProps> = ({
  title,
  description,
  hint,
  accent = 'rose',
  delayMs = 90,
  className = 'inline-flex',
  children,
}) => {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const pointerTypeRef = useRef<string>('mouse');

  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<TooltipLayout | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const tooltipEl = tooltipRef.current;
    if (!triggerEl || !tooltipEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const tooltipRect = tooltipEl.getBoundingClientRect();
    const nextLayout = computeTooltipPosition(
      triggerRect,
      { width: tooltipRect.width, height: tooltipRect.height },
      { width: window.innerWidth, height: window.innerHeight },
      10,
      12,
    );
    setLayout(nextLayout);
  }, []);

  const handleOpen = useCallback(() => {
    clearTimer();
    if (delayMs <= 0) {
      setOpen(true);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);
  }, [clearTimer, delayMs]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      pointerTypeRef.current = e.pointerType || 'mouse';
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') {
        return;
      }

      const target = e.target as HTMLElement | null;
      // Never intercept range slider drags or button/tab activations
      if (
        target &&
        target.closest('input, select, textarea, button, a, [role="tab"], [role="slider"]')
      ) {
        return;
      }

      clearTimer();
      setOpen((prev) => !prev);
    },
    [clearTimer],
  );

  const handleMouseEnter = useCallback(() => {
    if (pointerTypeRef.current === 'touch' || pointerTypeRef.current === 'pen') {
      return;
    }
    handleOpen();
  }, [handleOpen]);

  const handleMouseLeave = useCallback(() => {
    if (pointerTypeRef.current === 'touch' || pointerTypeRef.current === 'pen') {
      return;
    }
    handleClose();
  }, [handleClose]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLSpanElement>) => {
    if (e.pointerType === 'mouse') {
      pointerTypeRef.current = 'mouse';
    }
  }, []);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, title, description, hint, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    const onOutsidePointerDown = (e: PointerEvent) => {
      const triggerEl = triggerRef.current;
      if (triggerEl && e.target instanceof Node && !triggerEl.contains(e.target)) {
        handleClose();
      }
    };

    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onOutsidePointerDown);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onOutsidePointerDown);
    };
  }, [open, updatePosition, handleClose]);

  const palette = ACCENT_STYLES[accent];

  return (
    <span
      ref={triggerRef}
      className={className}
      aria-describedby={open ? tooltipId : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleOpen}
      onBlur={handleClose}
    >
      {children}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            data-testid="interactive-tooltip"
            style={
              {
                left: layout ? `${layout.left}px` : '-9999px',
                top: layout ? `${layout.top}px` : '-9999px',
                opacity: layout ? 1 : 0,
                '--tooltip-glow-a': palette.glowA,
                '--tooltip-glow-b': palette.glowB,
                '--tooltip-halo': palette.halo,
              } as React.CSSProperties
            }
            className="glass-tooltip fixed z-50 pointer-events-none w-[286px] max-w-[calc(100vw-24px)] rounded-xl transition-opacity duration-100"
          >
            <div className="overflow-hidden rounded-xl">
              <div
                aria-hidden="true"
                className={`h-[2px] w-full bg-gradient-to-r ${palette.bar}`}
              />
              <div className="px-3.5 py-2.5">
                <div className={`text-xs font-semibold leading-snug mb-1 ${palette.title}`}>
                  {title}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200/90">
                  {description}
                </p>
                {hint && (
                  <div className="mt-2 pt-1.5 border-t border-white/[0.16] font-mono text-[10px] text-slate-200/85">
                    {hint}
                  </div>
                )}
              </div>
            </div>
            {layout && (
              <span
                aria-hidden="true"
                style={{ left: `${layout.arrowLeft - 5}px` }}
                className={`absolute w-2.5 h-2.5 rotate-45 bg-[#181f32]/90 border border-white/[0.32] ${
                  layout.placement === 'top'
                    ? '-bottom-[5px] border-t-0 border-l-0'
                    : '-top-[5px] border-b-0 border-r-0'
                }`}
              />
            )}
          </div>,
          document.body,
        )}
    </span>
  );
};
