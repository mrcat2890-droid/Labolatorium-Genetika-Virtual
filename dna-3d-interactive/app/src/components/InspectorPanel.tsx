import React, { useRef } from 'react';
import { BasePairSelectionInfo, ComponentDetails, ConformationType } from '../types/dna';
import { CONFORMATIONS, QUICK_INSPECTOR_COMPONENTS } from '../data/dnaData';

interface InspectorPanelProps {
    isOpen: boolean;
    isDesktopCollapsed: boolean;
    conformation: ConformationType;
    onClose: () => void;
    selectedComponent: ComponentDetails | null;
    selectedComponentKey: string | null;
    selectedPairInfo: BasePairSelectionInfo | null;
    onSelectComponentKey: (key: string | null) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
    isOpen,
    isDesktopCollapsed,
    conformation,
    onClose,
    selectedComponent,
    selectedComponentKey,
    selectedPairInfo,
    onSelectComponentKey
}) => {
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;
    const dragStartY = useRef<number | null>(null);

    const onTouchStart = (e: React.TouchEvent) => {
        dragStartY.current = e.touches[0].clientY;
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        if (dragStartY.current === null) return;
        const delta = e.changedTouches[0].clientY - dragStartY.current;
        dragStartY.current = null;
        if (delta > 64) onClose();
    };

    return (
        <aside
            id="inspector-panel"
            className={`glass-panel responsive-drawer ${isOpen ? 'drawer-open' : ''} ${isDesktopCollapsed ? 'desktop-collapsed' : ''}`}
            aria-label="Inspektor Molekuler"
        >
            <div className="mobile-drawer-handle-zone" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <div className="mobile-drawer-handle" />
            </div>

            <div className="panel-top-header">
                <div className="panel-header-inspector">
                    <div className="panel-title-wrap">
                        <span className="panel-kicker" id="inspector-badge">SPEKTROMETRI &amp; STRUKTUR</span>
                        <h2 className="panel-main-title">Inspektor Molekul</h2>
                    </div>
                    <button id="btn-close-inspector" type="button" className="btn-icon-close" title="Tutup Inspektor" onClick={onClose}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="inspector-quick-strip" aria-label="Pilih Komponen Cepat">
                    {QUICK_INSPECTOR_COMPONENTS.slice(0, 6).map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            className={`insp-quick-chip ${selectedComponentKey === item.key ? 'active' : ''}`}
                            onClick={() => onSelectComponentKey(item.key)}
                            title={`Fokus & Inspeksi ${item.label}`}
                        >
                            <span className="insp-chip-dot" style={{ backgroundColor: item.color }} />
                            <span>{item.code}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="panel-scroll-body">
                {!selectedComponent ? (
                    <div id="inspector-placeholder" className="inspector-empty">
                        <div className="inspector-vector-badge" aria-hidden="true">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="12 2 19 6 19 14 12 18 5 14 5 6 12 2" />
                                <circle cx="12" cy="10" r="3" />
                            </svg>
                        </div>
                        <h3>Indeks Komponen ({QUICK_INSPECTOR_COMPONENTS.length})</h3>
                        <p>
                            Ketuk objek di kanvas 3D atau pilih komponen di bawah untuk memusatkan kamera secara otomatis.
                        </p>

                        <div className="inspector-directory-grid">
                            {QUICK_INSPECTOR_COMPONENTS.map((item) => (
                                <button
                                    key={item.key}
                                    type="button"
                                    className="inspector-dir-btn"
                                    onClick={() => onSelectComponentKey(item.key)}
                                >
                                    <span className="dir-code" style={{ color: item.color, borderColor: `${item.color}55` }}>
                                        {item.code}
                                    </span>
                                    <span className="dir-label">{item.label}</span>
                                </button>
                            ))}
                        </div>

                        <div className="detail-card" style={{ marginTop: '14px', textAlign: 'left', marginBottom: 0 }}>
                            <div className="detail-card-kicker">KRISTALOGRAFI AKTIF ({conformation}-DNA)</div>
                            <div className="detail-row">
                                <span className="label">Diameter Heliks</span>
                                <span className="value code-font">{conf.metrics.dia}</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Sudut Puntir (Twist)</span>
                                <span className="value code-font">{conf.twistDeg.toFixed(2)}° / pb</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Jarak Aksial (Rise)</span>
                                <span className="value code-font">{conf.metrics.rise}</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Pitch (1 Putaran)</span>
                                <span className="value code-font">{conf.metrics.pitch}</span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div id="inspector-details">
                        <div className="inspector-focus-bar">
                            <span className="inspector-focus-status">AUTO-FOKUS 3D AKTIF</span>
                            {selectedComponentKey && (
                                <button
                                    type="button"
                                    className="inspector-refocus-chip"
                                    onClick={() => onSelectComponentKey(selectedComponentKey)}
                                >
                                    Residu Berikutnya
                                </button>
                            )}
                        </div>

                        <div className="component-header">
                            <div
                                className="component-color-indicator"
                                style={{
                                    backgroundColor: selectedComponent.colorHex,
                                    boxShadow: `0 0 14px ${selectedComponent.colorHex}80`
                                }}
                            />
                            <div className="component-title-block">
                                <h2 id="detail-title">{selectedComponent.name}</h2>
                                <span id="detail-class" className="meta-tag">{selectedComponent.class}</span>
                            </div>
                        </div>

                        {selectedPairInfo && (
                            <div className="detail-card pair-telemetry-card">
                                <div className="detail-card-kicker">
                                    KOORDINAT PASANGAN #{selectedPairInfo.pairIndex + 1} (UNTAI {selectedPairInfo.strand === 0 ? 'TENGAH' : selectedPairInfo.strand})
                                </div>
                                <div className="detail-row">
                                    <span className="label">Pasangan</span>
                                    <span className="value code-font">
                                        {selectedPairInfo.senseBase}{selectedPairInfo.hBonds === 3 ? '≡' : '='}{selectedPairInfo.antisenseBase} ({selectedPairInfo.hBonds} H)
                                    </span>
                                </div>
                                <div className="detail-row">
                                    <span className="label">Posisi Aksial (Z)</span>
                                    <span className="value code-font">{selectedPairInfo.zAngstrom} Å</span>
                                </div>
                                <div className="detail-row">
                                    <span className="label">Puntir Kumulatif</span>
                                    <span className="value code-font">{selectedPairInfo.twistDeg}°</span>
                                </div>
                                <div className="detail-row">
                                    <span className="label">Peluang Terbuka</span>
                                    <span className="value code-font">{Math.round(selectedPairInfo.meltProbability * 100)}%</span>
                                </div>
                            </div>
                        )}

                        <div className="detail-card">
                            <div className="detail-row">
                                <span className="label">Rumus Molekul</span>
                                <span className="value code-font">{selectedComponent.formula}</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Massa Molar</span>
                                <span className="value code-font">{selectedComponent.weight}</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Pasangan</span>
                                <span className="value highlight-text">{selectedComponent.partner}</span>
                            </div>
                            <div className="detail-row">
                                <span className="label">Ikatan</span>
                                <span className="value">{selectedComponent.bonds}</span>
                            </div>
                        </div>

                        <div className="detail-section">
                            <h4>Arsitektur &amp; Peran Struktural</h4>
                            <p>{selectedComponent.desc}</p>
                        </div>

                        <div className="detail-section">
                            <h4>Signifikansi Biokimia</h4>
                            <p>{selectedComponent.func}</p>
                        </div>

                        <div className="inspector-actions-row">
                            {selectedComponentKey && (
                                <button
                                    type="button"
                                    className="ctrl-btn inspector-action-focus"
                                    onClick={() => onSelectComponentKey(selectedComponentKey)}
                                >
                                    <span>Pusatkan Ulang</span>
                                </button>
                            )}
                            <button
                                type="button"
                                className="ctrl-btn"
                                style={{ justifyContent: 'center' }}
                                onClick={() => onSelectComponentKey(null)}
                            >
                                <span>Semua Indeks</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
};
