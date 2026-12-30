import React, { useEffect, useRef } from 'react';
import type { TransitionDomUpdater } from '../three/types';

interface TransitionProgressBarProps {
  updaterRef: React.MutableRefObject<TransitionDomUpdater | null>;
}

/**
 * Minimal scientific progress pill updated directly via DOM refs inside the
 * Three.js render loop (zero React re-renders during Anaphase / Explode / Reset!).
 */
export const TransitionProgressBar: React.FC<TransitionProgressBarProps> = ({ updaterRef }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLSpanElement | null>(null);
  const stageRef = useRef<HTMLSpanElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    updaterRef.current = (status) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      if (!status.active) {
        wrap.style.opacity = '0';
        wrap.style.transform = 'translate3d(-50%, 8px, 0)';
        return;
      }
      const pct = Math.max(0, Math.min(100, Math.round(status.progress * 100)));
      wrap.style.opacity = '1';
      wrap.style.transform = 'translate3d(-50%, 0, 0)';
      if (titleRef.current && titleRef.current.textContent !== status.title) {
        titleRef.current.textContent = status.title;
      }
      if (stageRef.current && stageRef.current.textContent !== status.stage) {
        stageRef.current.textContent = status.stage;
      }
      if (pctRef.current) pctRef.current.textContent = `${pct}%`;
      if (fillRef.current) fillRef.current.style.width = `${pct}%`;
    };
    return () => {
      updaterRef.current = null;
    };
  }, [updaterRef]);

  return (
    <div
      ref={wrapRef}
      role="status"
      aria-live="polite"
      style={{ opacity: 0, pointerEvents: 'none', transform: 'translate3d(-50%, 8px, 0)' }}
      className="fixed bottom-14 lg:bottom-11 left-1/2 z-30 w-[260px] max-w-[88vw] hud-surface-subtle rounded-2xl px-3.5 py-2 transition-all duration-200"
    >
      <div className="flex items-center justify-between text-[10.5px] font-bold mb-1">
        <span ref={titleRef} className="truncate" />
        <span ref={pctRef} className="font-mono-num text-indigo-400">
          0%
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-500/25 overflow-hidden">
        <div
          ref={fillRef}
          className="h-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-[width] duration-75"
          style={{ width: '0%' }}
        />
      </div>
      <span ref={stageRef} className="block text-[9.5px] hud-muted mt-1 truncate" />
    </div>
  );
};
