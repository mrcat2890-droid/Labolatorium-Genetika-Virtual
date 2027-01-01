import React, { useEffect, useRef } from 'react';
import type { AnnotationDomUpdater } from '../three/types';
import type { ChromosomePartId } from '../types/chromosome';
import { getPartColorHex } from '../utils/palette';

interface AnnotationsOverlayProps {
  visible: boolean;
  colorblindMode?: boolean;
  updaterRef: React.MutableRefObject<AnnotationDomUpdater | null>;
  onSelectPart: (partId: ChromosomePartId) => void;
}

const CALLOUT_IDS: ChromosomePartId[] = [
  'parm',
  'centromere',
  'kinetochore',
  'qarm',
  'telomere',
  'satellite',
];

const CALLOUT_A11Y_LABELS: Record<ChromosomePartId, string> = {
  parm: 'Lengan pendek p',
  qarm: 'Lengan panjang q',
  centromere: 'Sentromer',
  kinetochore: 'Kinetokor',
  telomere: 'Telomer',
  bands: 'Pita G',
  satellite: 'Satelit NOR',
  spindle: 'K-Fiber',
};

/**
 * Direct-DOM 3D annotation overlay (1:1 with DNA 3D AnnotationsOverlay.tsx):
 * ChromosomeScene writes transform/opacity directly via refs inside requestAnimationFrame
 * so React performs ZERO re-renders per animation frame!
 */
export const AnnotationsOverlay: React.FC<AnnotationsOverlayProps> = ({
  visible,
  colorblindMode = false,
  updaterRef,
  onSelectPart,
}) => {
  const btnRefs = useRef<Partial<Record<ChromosomePartId, HTMLButtonElement | null>>>({});
  const titleRefs = useRef<Partial<Record<ChromosomePartId, HTMLSpanElement | null>>>({});
  const subRefs = useRef<Partial<Record<ChromosomePartId, HTMLSpanElement | null>>>({});

  useEffect(() => {
    updaterRef.current = (items) => {
      const seen = new Set<ChromosomePartId>();
      for (const item of items) {
        const btn = btnRefs.current[item.id];
        if (!btn) continue;
        seen.add(item.id);
        if (!item.visible) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('aria-hidden', 'true');
          btn.tabIndex = -1;
        } else {
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
          btn.removeAttribute('aria-hidden');
          btn.tabIndex = 0;
          btn.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
          const tEl = titleRefs.current[item.id];
          const sEl = subRefs.current[item.id];
          if (tEl && tEl.textContent !== item.title) tEl.textContent = item.title;
          if (sEl && sEl.textContent !== item.subtitle) sEl.textContent = item.subtitle;
        }
      }
      for (const id of CALLOUT_IDS) {
        if (!seen.has(id)) {
          const btn = btnRefs.current[id];
          if (btn) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            btn.setAttribute('aria-hidden', 'true');
            btn.tabIndex = -1;
          }
        }
      }
    };
    return () => {
      updaterRef.current = null;
    };
  }, [updaterRef]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none hidden sm:block">
      {CALLOUT_IDS.map((id) => (
        <button
          key={id}
          ref={(el) => {
            btnRefs.current[id] = el;
          }}
          type="button"
          aria-hidden="true"
          aria-label={CALLOUT_A11Y_LABELS[id]}
          tabIndex={-1}
          className="callout-pill hud-surface-subtle"
          style={{
            left: 0,
            top: 0,
            opacity: 0,
            pointerEvents: 'none',
            willChange: 'transform, opacity',
            borderLeft: `3px solid ${getPartColorHex(id, colorblindMode)}`,
          }}
          onClick={() => onSelectPart(id)}
        >
          <span
            ref={(el) => {
              titleRefs.current[id] = el;
            }}
            className="block font-bold"
          />
          <span
            ref={(el) => {
              subRefs.current[id] = el;
            }}
            className="block text-[10px] hud-muted"
          />
        </button>
      ))}
    </div>
  );
};
