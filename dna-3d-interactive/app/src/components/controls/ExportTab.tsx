import React from 'react';
import { ExportFormatType, RenderModeType } from '../../types/dna';

interface ExportTabProps {
    renderMode: RenderModeType;
    onExportFile: (format: ExportFormatType) => void;
    onCopyShareLink?: () => void;
}

export const ExportTab: React.FC<ExportTabProps> = ({ renderMode, onExportFile, onCopyShareLink }) => {
    return (
        <div className="panel-module">
            <div className="panel-section-header">
                <span className="panel-section-title">01. Tangkapan Layar 3D Murni</span>
                <span className="panel-section-meta">Tanpa UI</span>
            </div>
            <div className="export-studio-card">
                <button type="button" id="btn-export-png" className="export-snapshot-btn" onClick={() => onExportFile('png')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                    </svg>
                    <div className="export-snapshot-text">
                        <span className="export-snapshot-title">Snapshot PNG (1× Standar)</span>
                        <span className="export-snapshot-sub">Cepat &amp; siap dibagikan</span>
                    </div>
                </button>
                <button type="button" className="export-snapshot-btn" onClick={() => onExportFile('png2x')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="m21 15-5-5L5 21" />
                    </svg>
                    <div className="export-snapshot-text">
                        <span className="export-snapshot-title">Snapshot PNG Ultra (2× Hi-Res)</span>
                        <span className="export-snapshot-sub">Resolusi cetak untuk presentasi &amp; laporan</span>
                    </div>
                </button>
            </div>

            <div className="divider" />

            <div className="panel-section-header">
                <span className="panel-section-title">02. Ekspor Data Bioinformatika</span>
                <span className="panel-section-meta">Standar Riset</span>
            </div>
            <div className="export-format-grid">
                <button type="button" id="btn-export-pdb" className="export-format-btn" onClick={() => onExportFile('pdb')}>
                    <span className="export-ext-tag">.PDB</span>
                    <span className="export-format-name">Atom + CONECT</span>
                </button>
                <button type="button" id="btn-export-fasta" className="export-format-btn" onClick={() => onExportFile('fasta')}>
                    <span className="export-ext-tag">.FASTA</span>
                    <span className="export-format-name">Untai Ganda</span>
                </button>
                <button type="button" id="btn-export-csv" className="export-format-btn" onClick={() => onExportFile('csv')}>
                    <span className="export-ext-tag">.CSV</span>
                    <span className="export-format-name">Termodinamika</span>
                </button>
                <button type="button" id="btn-export-json" className="export-format-btn" onClick={() => onExportFile('json')}>
                    <span className="export-ext-tag">.JSON</span>
                    <span className="export-format-name">Kristalografi</span>
                </button>
                <button type="button" id="btn-export-glb" className="export-format-btn" onClick={() => onExportFile('glb')}>
                    <span className="export-ext-tag export-ext-3d">.GLB</span>
                    <span className="export-format-name">Model 3D / AR</span>
                </button>
                <button type="button" id="btn-export-stl" className="export-format-btn" onClick={() => onExportFile('stl')}>
                    <span className="export-ext-tag export-ext-3d">.STL</span>
                    <span className="export-format-name">Cetak Printer 3D</span>
                </button>
            </div>

            {onCopyShareLink && (
                <button type="button" className="export-snapshot-btn" style={{ marginTop: '8px' }} onClick={onCopyShareLink}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <div className="export-snapshot-text">
                        <span className="export-snapshot-title">Salin Link Kelas (Mode Guru)</span>
                        <span className="export-snapshot-sub">Siswa membuka tampilan DNA ini tanpa tombol guru</span>
                    </div>
                </button>
            )}

            <div className="legend-box">
                <div className="legend-title">LEGENDA &amp; KLASIFIKASI BIOKIMIA</div>
                <div className="legend-grid">
                    <div className="legend-item"><span className="color-dot dot-a" /> <b>A</b> Adenin</div>
                    <div className="legend-item"><span className="color-dot dot-t" /> <b>T</b> Timin</div>
                    <div className="legend-item"><span className="color-dot dot-g" /> <b>G</b> Guanin</div>
                    <div className="legend-item"><span className="color-dot dot-c" /> <b>C</b> Sitosin</div>
                    <div className="legend-item"><span className="color-dot dot-backbone" /> <b>P-S</b> Fosfat-Gula</div>
                    <div className="legend-item"><span className="color-dot dot-hbond" /> <b>H</b> Ikatan Hidrogen</div>
                    <div className="legend-item"><span className="color-dot dot-methyl" /> <b>5mC</b> Metilasi</div>
                    <div className="legend-item"><span className="color-dot dot-dimer" /> <b>CPD</b> Dimer UV</div>
                    <div className="legend-item"><span className="color-dot dot-intercalator" /> <b>INT</b> Interkalator</div>
                    <div className="legend-item"><span className="color-dot dot-ion" /> <b>Mg²⁺</b> Kation/Air</div>
                </div>
                {renderMode === 'electrostatic' ? (
                    <div className="legend-electro-row">
                        <span className="electro-label">Potensial Coulomb:</span>
                        <span className="electro-bar" />
                        <span className="electro-tags"><span>-1e (Anionik)</span><span>0</span><span>+1e (Kationik)</span></span>
                    </div>
                ) : (
                    <div className="legend-cpk-row">
                        <span className="cpk-label">CPK:</span>
                        <span className="cpk-item"><i style={{ background: '#475569' }} />C</span>
                        <span className="cpk-item"><i style={{ background: '#2563eb' }} />N</span>
                        <span className="cpk-item"><i style={{ background: '#ef4444' }} />O</span>
                        <span className="cpk-item"><i style={{ background: '#f59e0b' }} />P</span>
                        <span className="cpk-item"><i style={{ background: '#e2e8f0' }} />H</span>
                    </div>
                )}
            </div>
        </div>
    );
};
