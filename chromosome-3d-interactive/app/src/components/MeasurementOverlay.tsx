import React from 'react';
import type { MeasureMode, MeasureOverlayData, MeasurementResult } from '../types/chromosome';

interface MeasurementOverlayProps {
  data: MeasureOverlayData;
  measureMode: MeasureMode;
  result: MeasurementResult | null;
  onClear: () => void;
  onExit: () => void;
}

export const MeasurementOverlay: React.FC<MeasurementOverlayProps> = ({
  data,
  measureMode,
  result,
  onClear,
  onExit,
}) => {
  const showHud = measureMode !== 'off';
  const ptCount = result?.pointCount ?? 0;

  let hudText = '';
  if (measureMode === 'distance') {
    if (ptCount === 0) hudText = 'Ukur Jarak: ketuk titik A pada kromosom 3D';
    else if (ptCount === 1) hudText = 'Titik A terkunci · ketuk titik B';
    else if (result?.distanceUm !== null && result?.distanceUm !== undefined) {
      hudText = result.presetLabel
        ? `${result.presetLabel}: ${result.distanceUm.toFixed(2)} µm`
        : `Jarak A–B: ${result.distanceUm.toFixed(2)} µm`;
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
      {data.active && (
        <div className="fixed inset-0 z-20 pointer-events-none" aria-hidden="true">
          {data.pins
            .filter((p) => p.visible)
            .map((p) => (
              <div
                key={p.slot}
                className={`measure-pin pin-${p.slot.toLowerCase()}`}
                style={{
                  left: `${p.x.toFixed(1)}px`,
                  top: `${p.y.toFixed(1)}px`,
                }}
              >
                {p.slot}
              </div>
            ))}
          {data.badge?.visible && (
            <div
              className="measure-value-pill"
              style={{
                left: `${data.badge.x.toFixed(1)}px`,
                top: `${data.badge.y.toFixed(1)}px`,
              }}
            >
              {data.badge.text}
            </div>
          )}
        </div>
      )}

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
