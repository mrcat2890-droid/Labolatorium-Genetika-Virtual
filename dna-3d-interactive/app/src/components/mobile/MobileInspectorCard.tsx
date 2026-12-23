import React from 'react';
import { BasePairSelectionInfo, ComponentDetails } from '../../types/dna';

interface MobileInspectorCardProps {
    component: ComponentDetails;
    pairInfo: BasePairSelectionInfo | null;
    onExpandDetail: () => void;
    onClose: () => void;
}

export const MobileInspectorCard: React.FC<MobileInspectorCardProps> = ({
    component,
    pairInfo,
    onExpandDetail,
    onClose
}) => {
    return (
        <div className="mob-inspector-mini" role="region" aria-label={`Info ${component.name}`}>
            <span
                className="mob-insp-accent"
                style={{ backgroundColor: component.colorHex }}
                aria-hidden="true"
            />
            <div className="mob-insp-meta">
                <strong className="mob-insp-name">{component.name}</strong>
                <span className="mob-insp-sub">
                    {component.formula}
                    {pairInfo ? ` · #${pairInfo.pairIndex + 1} (${pairInfo.senseBase}${pairInfo.hBonds === 3 ? '≡' : '='}${pairInfo.antisenseBase}) · ${pairInfo.zAngstrom} Å` : ` · ${component.weight}`}
                </span>
            </div>
            <button type="button" className="mob-insp-detail-btn" onClick={onExpandDetail}>
                Detail
            </button>
            <button type="button" className="mob-insp-close-btn" onClick={onClose} aria-label="Tutup Kartu">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
            </button>
        </div>
    );
};
