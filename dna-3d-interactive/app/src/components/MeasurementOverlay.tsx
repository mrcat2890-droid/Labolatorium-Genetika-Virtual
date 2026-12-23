import React, { useEffect, useRef } from 'react';
import { MeasureModeType, MeasureUnitType, MeasurementResult } from '../types/dna';
import { MeasurementOverlayUpdater } from '../three/types';

interface MeasurementOverlayProps {
    overlayUpdaterRef: React.MutableRefObject<MeasurementOverlayUpdater | null>;
    measureMode: MeasureModeType;
    measureUnit: MeasureUnitType;
    measurementResult: MeasurementResult | null;
    onClear: () => void;
    onExit: () => void;
    hidden?: boolean;
}

export const MeasurementOverlay: React.FC<MeasurementOverlayProps> = ({
    overlayUpdaterRef,
    measureMode,
    measureUnit,
    measurementResult,
    onClear,
    onExit,
    hidden = false
}) => {
    const pinARef = useRef<HTMLDivElement>(null);
    const pinBRef = useRef<HTMLDivElement>(null);
    const pinCRef = useRef<HTMLDivElement>(null);
    const badgeRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        overlayUpdaterRef.current = (data) => {
            const refs = { A: pinARef.current, B: pinBRef.current, C: pinCRef.current };
            (['A', 'B', 'C'] as const).forEach(slot => {
                const el = refs[slot];
                if (!el) return;
                const p = data.pins.find(item => item.slot === slot);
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
                    bEl.textContent = data.badge.text;
                    bEl.style.opacity = '1';
                    bEl.style.transform = `translate3d(${data.badge.x.toFixed(1)}px, ${data.badge.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
                }
            }
        };
        return () => {
            overlayUpdaterRef.current = null;
        };
    }, [overlayUpdaterRef]);

    if (hidden) return null;

    const ptCount = measurementResult?.points.length ?? 0;
    const isAngle = measureMode === 'angle';
    const showHud = measureMode !== 'off' || ptCount > 0;

    let hudText = '';
    if (measureMode === 'distance') {
        if (ptCount === 0) hudText = 'Ukur Jarak: klik titik A pada DNA 3D';
        else if (ptCount === 1) hudText = 'Titik A terkunci · klik titik B';
        else if (measurementResult?.distanceAngstrom !== null && measurementResult?.distanceAngstrom !== undefined) {
            const a = measurementResult.distanceAngstrom;
            hudText = measurementResult.presetLabel
                ? `${measurementResult.presetLabel}: ${measureUnit === 'nm' ? `${(a / 10).toFixed(2)} nm` : `${a.toFixed(1)} Å`}`
                : `Jarak A–B: ${measureUnit === 'nm' ? `${(a / 10).toFixed(2)} nm` : `${a.toFixed(1)} Å`}`;
        }
    } else if (isAngle) {
        if (ptCount === 0) hudText = 'Ukur Sudut: klik titik A';
        else if (ptCount === 1) hudText = 'Titik A terkunci · klik titik sudut B';
        else if (ptCount === 2) hudText = 'Titik B (vertex) terkunci · klik titik C';
        else if (measurementResult?.angleDeg !== null && measurementResult?.angleDeg !== undefined) {
            hudText = `Sudut ∠ABC: ${measurementResult.angleDeg.toFixed(1)}°`;
        }
    }

    return (
        <>
            <div className="measure-pin-layer" aria-hidden="true">
                <div ref={pinARef} className="measure-pin pin-a">A</div>
                <div ref={pinBRef} className="measure-pin pin-b">B</div>
                <div ref={pinCRef} className="measure-pin pin-c">C</div>
                <div ref={badgeRef} className="measure-value-pill" />
            </div>

            {showHud && measureMode !== 'off' && (
                <div className="measure-hud-pill" role="status" aria-live="polite">
                    <span className="measure-hud-dot" />
                    <span className="measure-hud-text">{hudText}</span>
                    {ptCount > 0 && (
                        <button type="button" className="measure-hud-btn" onClick={onClear}>
                            Ulang
                        </button>
                    )}
                    <button type="button" className="measure-hud-btn done" onClick={onExit}>
                        Selesai
                    </button>
                </div>
            )}
        </>
    );
};
