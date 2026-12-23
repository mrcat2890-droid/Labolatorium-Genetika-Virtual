import React from 'react';
import { ComparePresetType } from '../types/dna';

interface CompareOverlayProps {
    preset: ComparePresetType;
    onClose: () => void;
}

const COMPARE_LABELS: Record<Exclude<ComparePresetType, 'off'>, { left: string; leftSub: string; right: string; rightSub: string }> = {
    B_vs_Z: {
        left: 'B-DNA',
        leftSub: '+34.3° Kanan · 10.5 pb',
        right: 'Z-DNA',
        rightSub: '−30.0° Kidal · Zigzag'
    },
    B_vs_A: {
        left: 'B-DNA',
        leftSub: 'Fisiologis · 2.0 nm',
        right: 'A-DNA',
        rightSub: 'Dehidrasi · 2.3 nm · 19°'
    },
    normal_vs_uv: {
        left: 'DNA Normal',
        leftSub: 'Sumbu Lurus 0°',
        right: 'Sinar UV (CPD)',
        rightSub: 'Dimer Timin · Tekuk 30°'
    }
};

export const CompareOverlay: React.FC<CompareOverlayProps> = ({ preset, onClose }) => {
    if (preset === 'off') return null;
    const info = COMPARE_LABELS[preset];

    return (
        <div className="compare-overlay" aria-label="Perbandingan DNA Berdampingan">
            <div className="compare-divider" aria-hidden="true" />

            <div className="compare-badge is-left">
                <strong>{info.left}</strong>
                <span>{info.leftSub}</span>
            </div>

            <div className="compare-badge is-right">
                <strong>{info.right}</strong>
                <span>{info.rightSub}</span>
            </div>

            <button type="button" className="compare-close-btn" onClick={onClose}>
                Tutup Bandingkan
            </button>
        </div>
    );
};
