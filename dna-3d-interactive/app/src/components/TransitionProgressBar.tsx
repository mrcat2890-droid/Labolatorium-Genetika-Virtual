import React, { useEffect, useRef } from 'react';
import { TransitionDomUpdater } from '../three/types';

interface TransitionProgressBarProps {
    updaterRef: React.MutableRefObject<TransitionDomUpdater | null>;
}

/**
 * Minimal scientific progress pill updated directly via DOM refs inside the
 * render loop (zero React re-renders during transitions!).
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
            className="transition-progress-pill"
            role="status"
            aria-live="polite"
            style={{ opacity: 0, pointerEvents: 'none', transform: 'translate3d(-50%, 8px, 0)' }}
        >
            <div className="transition-progress-head">
                <span ref={titleRef} className="transition-progress-title" />
                <span ref={pctRef} className="transition-progress-pct">0%</span>
            </div>
            <div className="transition-progress-track">
                <div ref={fillRef} className="transition-progress-fill" style={{ width: '0%' }} />
            </div>
            <span ref={stageRef} className="transition-progress-stage" />
        </div>
    );
};
