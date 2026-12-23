import React, { useEffect, useRef, useState } from 'react';
import {
    AssemblyModeType,
    ComparePresetType,
    ConformationType,
    FilterComponentType,
    MolecularConditionType,
    ParsedPdbStructure,
    RenderModeType,
    SequenceStats
} from '../../types/dna';
import { CONFORMATIONS, SEQUENCE_PRESETS } from '../../data/dnaData';
import { CURATED_RCSB_ENTRIES } from '../../science/pdbParser';
import { BioinformaticsSection } from './BioinformaticsSection';

interface StructureTabProps {
    conformation: ConformationType;
    onSelectConformation: (c: ConformationType) => void;
    renderMode: RenderModeType;
    onSelectRenderMode: (m: RenderModeType) => void;
    sequence: string;
    sequenceStats: SequenceStats;
    onApplySequence: (seq: string) => void;
    assemblyMode: AssemblyModeType;
    onChangeAssembly: (mode: AssemblyModeType) => void;
    filterComponent: FilterComponentType;
    onSelectFilter: (f: FilterComponentType) => void;
    customPdb: ParsedPdbStructure | null;
    pdbLoading: boolean;
    pdbError: string | null;
    onImportPdbFile: (file: File) => void;
    onFetchRcsb: (id: string) => void;
    onClearCustomPdb: () => void;
    comparePreset?: ComparePresetType;
    onChangeCompare?: (preset: ComparePresetType) => void;
    condition?: MolecularConditionType;
    highlightedPairRange?: [number, number] | null;
    onHighlightPairRange?: (range: [number, number] | null) => void;
}

export const StructureTab: React.FC<StructureTabProps> = ({
    conformation,
    onSelectConformation,
    renderMode,
    onSelectRenderMode,
    sequence,
    sequenceStats,
    onApplySequence,
    assemblyMode,
    onChangeAssembly,
    filterComponent,
    onSelectFilter,
    customPdb,
    pdbLoading,
    pdbError,
    onImportPdbFile,
    onFetchRcsb,
    onClearCustomPdb,
    comparePreset = 'off',
    onChangeCompare,
    condition = 'normal',
    highlightedPairRange = null,
    onHighlightPairRange
}) => {
    const [inputSeq, setInputSeq] = useState(sequence);
    const [pdbIdInput, setPdbIdInput] = useState('1BNA');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Fix bug: keep inputSeq synced when sequence changes externally
    useEffect(() => {
        setInputSeq(sequence);
    }, [sequence]);

    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;

    return (
        <div className="panel-module">
            {/* 01. Conformation */}
            <div className="panel-section-header">
                <span className="panel-section-title">01. Konformasi Alotropik</span>
                <span className="panel-section-meta">{conf.twistDeg.toFixed(1)}°/pb</span>
            </div>
            <div className="conformation-segmented">
                {(['B', 'A', 'Z'] as const).map(c => (
                    <button
                        key={c}
                        type="button"
                        className={`conf-seg-btn ${conformation === c ? 'active' : ''}`}
                        onClick={() => onSelectConformation(c)}
                    >
                        <span className="conf-code">{c}-DNA</span>
                        <span className="conf-label">{c === 'B' ? 'Fisiologis' : c === 'A' ? 'Kompak 19°' : 'Heliks Kidal'}</span>
                    </button>
                ))}
            </div>
            <div className="conformation-readout">
                <div className="conf-readout-title">{conf.name}</div>
                <div className="conf-readout-sub">{conf.shortDesc}</div>
            </div>

            <div className="divider" />

            {/* 02. Render Modes */}
            <div className="panel-section-header">
                <span className="panel-section-title">02. Representasi Molekuler</span>
                <span className="panel-section-meta">Lazy GPU</span>
            </div>
            <div className="mode-selector-grid">
                {[
                    { key: 'bio', tag: 'BIO', name: 'Bio-Illustrative', sub: 'Cincin Aromatik & Pita' },
                    { key: 'cpk', tag: 'CPK', name: 'Space-Filling', sub: 'Van der Waals Instanced' },
                    { key: 'ballstick', tag: 'B&S', name: 'Ball & Stick', sub: 'Ikatan Kovalen 3D' },
                    { key: 'electrostatic', tag: 'ESP', name: 'Coulombic ESP', sub: 'Gradien Muatan -1e / +1e' }
                ].map(item => (
                    <button
                        key={item.key}
                        type="button"
                        className={`mode-btn ${renderMode === item.key ? 'active' : ''}`}
                        onClick={() => onSelectRenderMode(item.key as RenderModeType)}
                    >
                        <div className="mode-top-row">
                            <span className="mode-code-tag">{item.tag}</span>
                            <span className="mode-name">{item.name}</span>
                        </div>
                        <span className="mode-sub">{item.sub}</span>
                    </button>
                ))}
            </div>

            <div className="divider" />

            {/* 03. Sequence Synthesis */}
            <div className="panel-section-header">
                <span className="panel-section-title">03. Sintesis Sekuens (4–48 pb)</span>
                <span className="panel-section-meta">{sequenceStats.tmMethod}</span>
            </div>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    onApplySequence(inputSeq);
                }}
                className="seq-input-group"
            >
                <input
                    type="text"
                    id="dna-seq-input"
                    className="seq-input"
                    value={inputSeq}
                    onChange={(e) => setInputSeq(e.target.value.toUpperCase().replace(/[^ATGC]/g, ''))}
                    maxLength={48}
                    placeholder="ATGC..."
                    spellCheck={false}
                    autoComplete="off"
                />
                <button type="submit" id="btn-apply-seq" className="seq-apply-btn">
                    Sintesis
                </button>
            </form>
            <div className="seq-preset-chips">
                {SEQUENCE_PRESETS.map(p => (
                    <button
                        key={p.id}
                        type="button"
                        className={`seq-chip ${sequence === p.sequence && !customPdb ? 'active' : ''}`}
                        onClick={() => {
                            setInputSeq(p.sequence);
                            onApplySequence(p.sequence);
                        }}
                        title={p.description}
                    >
                        {p.label}
                    </button>
                ))}
            </div>
            <div className="seq-stats-badge" id="seq-stats-badge">
                <div className="seq-stat-item"><span>Panjang</span><b>{sequenceStats.length} pb</b></div>
                <div className="seq-stat-item"><span>Kadar GC</span><b>{sequenceStats.gcPercent}</b></div>
                <div className="seq-stat-item"><span>Tₘ ({sequenceStats.saltNaMm} mM)</span><b>{sequenceStats.tm}</b></div>
                <div className="seq-stat-item"><span>Ikatan H</span><b>{sequenceStats.hBonds}</b></div>
                <div className="seq-stat-item"><span>ΔG°₃₇</span><b>{sequenceStats.deltaG37Kcal} kkal</b></div>
                <div className="seq-stat-item"><span>Massa</span><b>{sequenceStats.molecularWeightKda} kDa</b></div>
            </div>

            <div className="divider" />

            {/* 04. Real PDB Import */}
            <div className="panel-section-header">
                <span className="panel-section-title">04. Muat Struktur PDB Asli</span>
                <span className="panel-section-meta">RCSB / Drag-Drop</span>
            </div>
            {customPdb ? (
                <div className="conformation-readout pdb-active-card">
                    <div className="conf-readout-title">PDB Aktif: {customPdb.id} ({customPdb.source === 'rcsb' ? 'RCSB' : 'Lokal'})</div>
                    <div className="conf-readout-sub">
                        {customPdb.atoms.length} atom · {customPdb.bonds.length} ikatan · {customPdb.chains.length} untai
                    </div>
                    <button type="button" className="ctrl-btn" style={{ marginTop: '6px', justifyContent: 'center' }} onClick={onClearCustomPdb}>
                        Kembali ke Simulator Prosedural
                    </button>
                </div>
            ) : (
                <div className="pdb-loader-box">
                    <div className="seq-input-group" style={{ marginBottom: 0 }}>
                        <input
                            id="pdb-rcsb-input"
                            name="pdbId"
                            type="text"
                            className="seq-input"
                            value={pdbIdInput}
                            onChange={(e) => setPdbIdInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
                            maxLength={4}
                            placeholder="1BNA"
                            aria-label="ID RCSB PDB"
                        />
                        <button
                            type="button"
                            className="seq-apply-btn"
                            disabled={pdbLoading}
                            onClick={() => onFetchRcsb(pdbIdInput)}
                        >
                            {pdbLoading ? 'Memuat...' : 'Ambil'}
                        </button>
                    </div>
                    <div className="seq-preset-chips" style={{ marginBottom: '2px' }}>
                        {CURATED_RCSB_ENTRIES.map(e => (
                            <button
                                key={e.id}
                                type="button"
                                className="seq-chip"
                                disabled={pdbLoading}
                                onClick={() => {
                                    setPdbIdInput(e.id);
                                    onFetchRcsb(e.id);
                                }}
                            >
                                {e.id}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="seq-chip"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            + File .PDB
                        </button>
                    </div>
                    <input
                        id="pdb-file-input"
                        name="pdbFile"
                        ref={fileInputRef}
                        type="file"
                        accept=".pdb,.ent"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onImportPdbFile(f);
                            e.target.value = '';
                        }}
                    />
                    {pdbError && <div className="pdb-error-msg">{pdbError}</div>}
                </div>
            )}

            <div className="divider" />

            {/* 05. Biological Process & Assembly */}
            <div className="panel-section-header">
                <span className="panel-section-title">05. Proses Biologis &amp; Topologi</span>
                <span className="panel-section-meta">Animasi 3D</span>
            </div>
            <div className="process-chips-grid">
                {[
                    { key: 'assembled', label: 'Utuh' },
                    { key: 'melting', label: 'Denaturasi' },
                    { key: 'replication', label: 'Replikasi' },
                    { key: 'transcription', label: 'Transkripsi' },
                    { key: 'unzipped', label: 'Unzip' },
                    { key: 'exploded', label: 'Exploded' }
                ].map(p => (
                    <button
                        key={p.key}
                        type="button"
                        className={`chip ${assemblyMode === p.key ? 'active' : ''}`}
                        onClick={() => onChangeAssembly(p.key as AssemblyModeType)}
                    >
                        {p.label}
                    </button>
                ))}
            </div>

            {onChangeCompare && (
                <>
                    <div className="panel-section-header" style={{ marginTop: '10px' }}>
                        <span className="panel-section-title">Perbandingan Split View</span>
                        <span className="panel-section-meta">Dual Helix</span>
                    </div>
                    <div className="process-chips-grid">
                        {([
                            { key: 'off', label: 'Tunggal' },
                            { key: 'B_vs_Z', label: 'B vs Z' },
                            { key: 'B_vs_A', label: 'B vs A' },
                            { key: 'normal_vs_uv', label: 'Normal vs UV' }
                        ] as const).map(c => (
                            <button
                                key={c.key}
                                type="button"
                                className={`chip ${comparePreset === c.key ? 'active' : ''}`}
                                onClick={() => onChangeCompare(c.key)}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>
                </>
            )}

            <div className="filter-chips-scroll" style={{ marginTop: '10px' }}>
                <div className="filter-chips">
                    {[
                        { key: 'all', label: 'Semua', cls: '' },
                        { key: 'backbone', label: 'Pita Gula-Fosfat', cls: 'chip-backbone' },
                        { key: 'A', label: 'Adenin (A)', cls: 'chip-adenine' },
                        { key: 'T', label: 'Timin (T)', cls: 'chip-thymine' },
                        { key: 'G', label: 'Guanin (G)', cls: 'chip-guanine' },
                        { key: 'C', label: 'Sitosin (C)', cls: 'chip-cytosine' },
                        { key: 'hbond', label: 'Ikatan H', cls: 'chip-hbond' }
                    ].map(f => (
                        <button
                            key={f.key}
                            type="button"
                            className={`chip ${f.cls} ${filterComponent === f.key ? 'active' : ''}`}
                            onClick={() => onSelectFilter(f.key as FilterComponentType)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {onHighlightPairRange && (
                <>
                    <div className="divider" />
                    <div className="panel-section-header">
                        <span className="panel-section-title">06. Bioinformatika &amp; Enzim Restriksi</span>
                        <span className="panel-section-meta">REBASE / CpG</span>
                    </div>
                    <BioinformaticsSection
                        sequence={sequence}
                        condition={condition}
                        hasCustomPdb={Boolean(customPdb)}
                        highlightedPairRange={highlightedPairRange}
                        onHighlightPairRange={onHighlightPairRange}
                        onApplySequence={onApplySequence}
                    />
                </>
            )}
        </div>
    );
};
