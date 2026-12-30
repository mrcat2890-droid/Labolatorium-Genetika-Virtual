import React, { useEffect, useRef } from 'react';
import { formatMeasureLength } from '../three/measurementTool';
import type { MeasurementOverlayUpdater } from '../three/types';
import type { MeasureMode, MeasureUnit, MeasurementResult } from '../types/chromosome';

interface MeasurementOverlayProps {
  overlayUpdaterRef: React.MutableRefObject<MeasurementOverlayUpdater | null>;
  measureMode: MeasureMode;
  measureUnit: MeasureUnit;
  result: MeasurementResult | null;
  onClear: () => void;
  onExit: () => void;
}

/**
 * Direct-DOM 3D measurement pin/badge overlay (1:1 with DNA 3D MeasurementOverlay.tsx):
 * Updates pin transforms directly without React re-renders per frame.
 */
export const MeasurementOverlay: React.FC<MeasurementOverlayProps> = ({
  overlayUpdaterRef,
  measureMode,
  measureUnit,
  result,
  onClear,
  onExit,
}) => {
  const pinARef = useRef<HTMLDivElement>(null);
  const pinBRef = useRef<HTMLDivElement>(null);
  const pinCRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const unitRef = useRef<MeasureUnit>(measureUnit);
  unitRef.current = measureUnit;

  useEffect(() => {
    overlayUpdaterRef.current = (data) => {
      const refs = { A: pinARef.current, B: pinBRef.current, C: pinCRef.current };
      (['A', 'B', 'C'] as const).forEach((slot) => {
        const el = refs[slot];
        if (!el) return;
        const p = data.pins.find((item) => item.slot === slot);
        if (!p || !p.visible || !data.active) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -140%)`;
      });

      const bEl = badgeRef.current;
      if (bEl) {
        if (!data.badge || !data.badge.visible || !data.active) {
          bEl.style.opacity = '0';
        } else {
          let txt = data.badge.text;
          if (unitRef.current === 'nm' && txt.endsWith('µm')) {
            const um = parseFloat(txt);
            if (Number.isFinite(um)) txt = formatMeasureLength(um, 'nm');
          }
          if (bEl.textContent !== txt) bEl.textContent = txt;
          bEl.style.opacity = '1';
          bEl.style.transform = `translate3d(${data.badge.x.toFixed(1)}px, ${data.badge.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }
    };
    return () => {
      overlayUpdaterRef.current = null;
    };
  }, [overlayUpdaterRef]);

  const showHud = measureMode !== 'off';
  const ptCount = result?.pointCount ?? 0;

  let hudText = '';
  if (measureMode === 'distance') {
    if (ptCount === 0) hudText = 'Ukur Jarak: ketuk titik A pada kromosom 3D';
    else if (ptCount === 1) hudText = 'Titik A terkunci · ketuk titik B';
    else if (result?.distanceUm !== null && result?.distanceUm !== undefined) {
      const formatted = formatMeasureLength(result.distanceUm, measureUnit);
      hudText = result.presetLabel
        ? `${result.presetLabel}: ${formatted}`
        : `Jarak A–B: ${formatted}`;
    }
  } else if (measureMode === 'angle') {
    if (ptCount === 0) hudText = 'Ukur Sudut: ketuk titik A';
    else if (ptCount === 1) hudText = 'Titik A terkunci · ketuk titik sudut B';
    else if (ptCount === 2) hudText = 'Titik B terkunci · ketuk titik C';
    else if (result?.angleDeg !== null && result?.angleDeg !== undefined) {
      hudText = `Sudut ∠ABC: ${result.angleDeg.toFixed(1)}°`;
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-20 pointer-events-none" aria-hidden="true">
        <div
          ref={pinARef}
          className="measure-pin pin-a"
          style={{ left: 0, top: 0, opacity: 0, willChange: 'transform, opacity' }}
        >
          A
        </div>
        <div
          ref={pinBRef}
          className="measure-pin pin-b"
          style={{ left: 0, top: 0, opacity: 0, willChange: 'transform, opacity' }}
        >
          B
        </div>
        <div
          ref={pinCRef}
          className="measure-pin pin-c"
          style={{ left: 0, top: 0, opacity: 0, willChange: 'transform, opacity' }}
        >
          C
        </div>
        <div
          ref={badgeRef}
          className="measure-value-pill"
          style={{ left: 0, top: 0, opacity: 0, willChange: 'transform, opacity' }}
        />
      </div>

      {showHud && (
        <div
          className="fixed top-[72px] left-1/2 -translate-x-1/2 z-30 hud-surface-subtle rounded-full px-3.5 py-1.5 flex items-center gap-2 text-[11px] font-semibold max-w-[92vw]"
          role="status"
          aria-live="polite"
        >
          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
          <span className="truncate">{hudText}</span>
          {ptCount > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="px-2 py-0.5 rounded-full hud-card text-[10px] font-bold cursor-pointer shrink-0"
            >
              Ulang
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold cursor-pointer shrink-0"
          >
            Selesai
          </button>
        </div>
      )}
    </>
  );
};
