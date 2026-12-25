import React, { useEffect, useRef } from 'react';
import { ConformationType } from '../types/dna';
import { CONFORMATIONS } from '../data/dnaData';
import { AnnotationDomUpdater } from '../three/types';

interface AnnotationsOverlayProps {
    visible: boolean;
    metricScaleVisible: boolean;
    conformation: ConformationType;
    updaterRef: React.MutableRefObject<AnnotationDomUpdater | null>;
}

/**
 * Direct-DOM 3D annotation overlay: DnaEngine writes element transforms directly
 * via refs inside the WebGL animation loop, eliminating 60Hz+ React re-renders!
 */
export const AnnotationsOverlay: React.FC<AnnotationsOverlayProps> = ({
    visible,
    metricScaleVisible,
    conformation,
    updaterRef
}) => {
    const elRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;

    useEffect(() => {
        updaterRef.current = (positions) => {
            const refs = elRefs.current;
            for (const key in refs) {
                const el = refs[key];
                if (!el) continue;
                const pos = positions[key];
                if (!pos || !pos.visible) {
                    el.style.opacity = '0';
                } else {
                    el.style.opacity = '1';
                    el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
                }
            }
        };
        return () => {
            updaterRef.current = null;
        };
    }, [updaterRef]);

    if (!visible) return null;

    const bind = (key: string) => (el: HTMLDivElement | null) => {
        elRefs.current[key] = el;
    };

    const hiddenInit: React.CSSProperties = {
        opacity: 0,
        pointerEvents: 'none',
        willChange: 'transform, opacity'
    };

    const grooveLabels: Record<ConformationType, { major: string; minor: string }> = {
        B: { major: '(Lebar · ~2.2 nm P–P)', minor: '(Sempit · ~1.2 nm P–P)' },
        A: { major: '(Sempit & Sangat Dalam)', minor: '(Lebar & Dangkal)' },
        Z: { major: '(Datar / Cembung)', minor: '(Sangat Sempit & Dalam)' }
    };
    const grooves = grooveLabels[conformation] ?? grooveLabels.B;

    return (
        <div id="annotations-overlay">
            <div ref={bind('majorGroove')} className="annotation-callout callout-major-1" style={hiddenInit}>
                <div className="bracket-bracket" />
                <div className="callout-text">Major Groove<br /><b>{grooves.major}</b></div>
            </div>

            <div ref={bind('minorGroove')} className="annotation-callout callout-minor-1" style={hiddenInit}>
                <div className="bracket-bracket" />
                <div className="callout-text">Minor Groove<br /><b>{grooves.minor}</b></div>
            </div>

            <div ref={bind('backbone')} className="annotation-callout callout-backbone" style={hiddenInit}>
                <div className="callout-pointer" />
                <div className="callout-text">Sugar-Phosphate<br />Backbone</div>
            </div>

            <div ref={bind('atPair')} className="annotation-callout callout-at" style={hiddenInit}>
                <div className="callout-pointer" />
                <div className="callout-text">Hydrogen Bonds<br /><b>A=T Base Pair</b> (2 Ikatan)</div>
            </div>

            <div ref={bind('cgPair')} className="annotation-callout callout-cg" style={hiddenInit}>
                <div className="callout-pointer" />
                <div className="callout-text">Hydrogen Bonds<br /><b>C≡G Base Pair</b> (3 Ikatan)</div>
            </div>

            {metricScaleVisible && (
                <>
                    <div ref={bind('metricDiameter2')} className="annotation-callout callout-metric" style={hiddenInit}>
                        <div className="metric-ruler-line horizontal" />
                        <div className="callout-text metric-badge">⌀ Diameter: <b>{conf.metrics.dia}</b></div>
                    </div>
                    <div ref={bind('metricRise2')} className="annotation-callout callout-metric" style={hiddenInit}>
                        <div className="metric-ruler-line vertical" />
                        <div className="callout-text metric-badge">↕ Rise: <b>{conf.metrics.rise}</b></div>
                    </div>
                    <div ref={bind('metricPitch2')} className="annotation-callout callout-metric" style={hiddenInit}>
                        <div className="bracket-bracket metric-bracket" />
                        <div className="callout-text metric-badge">↻ Pitch: <b>{conf.metrics.pitch}</b></div>
                    </div>
                </>
            )}

            <div ref={bind('strand1Top')} className="annotation-callout callout-polarity" style={hiddenInit}>
                <span className="polarity-badge badge-5p">5'</span>
                <div className="callout-text">Untai 1 (Fosfat)</div>
            </div>
            <div ref={bind('strand1Bottom')} className="annotation-callout callout-polarity" style={hiddenInit}>
                <span className="polarity-badge badge-3p">3'</span>
                <div className="callout-text">Untai 1 (-OH)</div>
            </div>
            <div ref={bind('strand2Top')} className="annotation-callout callout-polarity" style={hiddenInit}>
                <span className="polarity-badge badge-3p">3'</span>
                <div className="callout-text">Untai 2 (-OH)</div>
            </div>
            <div ref={bind('strand2Bottom')} className="annotation-callout callout-polarity" style={hiddenInit}>
                <span className="polarity-badge badge-5p">5'</span>
                <div className="callout-text">Untai 2 (Fosfat)</div>
            </div>
        </div>
    );
};
