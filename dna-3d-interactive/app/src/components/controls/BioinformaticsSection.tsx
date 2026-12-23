import React, { useMemo, useState } from 'react';
import { MolecularConditionType } from '../../types/dna';
import { analyzeBioinformatics, MCS_DEMO_SEQUENCE } from '../../science/bioinformatics';

interface BioinformaticsSectionProps {
    sequence: string;
    condition: MolecularConditionType;
    hasCustomPdb: boolean;
    highlightedPairRange: [number, number] | null;
    onHighlightPairRange: (range: [number, number] | null) => void;
    onApplySequence: (seq: string) => void;
}

export const BioinformaticsSection: React.FC<BioinformaticsSectionProps> = ({
    sequence,
    condition,
    hasCustomPdb,
    highlightedPairRange,
    onHighlightPairRange,
    onApplySequence
}) => {
    const [showRevComp, setShowRevComp] = useState(false);

    const report = useMemo(() => analyzeBioinformatics(sequence, condition), [sequence, condition]);
    const matchedDigests = useMemo(() => report.enzymeDigests.filter(d => d.hits.length > 0), [report]);
    const nonMatchedCount = report.enzymeDigests.length - matchedDigests.length;

    const isRangeActive = (start: number, end: number) =>
        highlightedPairRange !== null &&
        highlightedPairRange[0] === start &&
        highlightedPairRange[1] === end;

    const toggleRange = (start: number, end: number) => {
        if (hasCustomPdb) return;
        onHighlightPairRange(isRangeActive(start, end) ? null : [start, end]);
    };

    const cpgIsRich = report.cpg.meetsGc50 && report.cpg.meetsObsExp06;

    return (
        <div className="bioinfo-card">
            {/* Base Composition Stacked Bar */}
            <div className="bioinfo-bar-wrap">
                <div className="bioinfo-stacked-bar" aria-label="Proporsi basa A, T, G, C">
                    <div className="bioinfo-seg seg-a" style={{ width: `${report.percents.A}%` }} title={`A: ${report.percents.A}%`} />
                    <div className="bioinfo-seg seg-t" style={{ width: `${report.percents.T}%` }} title={`T: ${report.percents.T}%`} />
                    <div className="bioinfo-seg seg-g" style={{ width: `${report.percents.G}%` }} title={`G: ${report.percents.G}%`} />
                    <div className="bioinfo-seg seg-c" style={{ width: `${report.percents.C}%` }} title={`C: ${report.percents.C}%`} />
                </div>
                <div className="bioinfo-comp-grid">
                    <span className="comp-a">A <b>{report.counts.A}</b> ({report.percents.A}%)</span>
                    <span className="comp-t">T <b>{report.counts.T}</b> ({report.percents.T}%)</span>
                    <span className="comp-g">G <b>{report.counts.G}</b> ({report.percents.G}%)</span>
                    <span className="comp-c">C <b>{report.counts.C}</b> ({report.percents.C}%)</span>
                </div>
            </div>

            {/* Skew & Purine/Pyrimidine KPI */}
            <div className="bioinfo-kpi-row">
                <div className="bioinfo-kpi">
                    <span>GC Skew</span>
                    <b>{report.gcSkew > 0 ? `+${report.gcSkew.toFixed(2)}` : report.gcSkew.toFixed(2)}</b>
                </div>
                <div className="bioinfo-kpi">
                    <span>AT Skew</span>
                    <b>{report.atSkew > 0 ? `+${report.atSkew.toFixed(2)}` : report.atSkew.toFixed(2)}</b>
                </div>
                <div className="bioinfo-kpi">
                    <span>Pu / Py</span>
                    <b>{Math.round(report.purinePct)}/{Math.round(report.pyrimidinePct)}%</b>
                </div>
            </div>

            {/* Gardiner-Garden & Frommer (1987) CpG Island Panel */}
            <div className={`bioinfo-cpg-box ${cpgIsRich ? 'rich' : ''}`}>
                <div className="bioinfo-cpg-head">
                    <span>Analisis Pulau CpG (1987)</span>
                    <span className={`bioinfo-cpg-badge ${cpgIsRich ? 'rich' : ''}`}>{report.cpg.statusLabel}</span>
                </div>
                <div className="bioinfo-cpg-stats">
                    <span>5&prime;-CG-3&prime;: <b>{report.cpg.count}</b></span>
                    <span>Exp: <b>{report.cpg.expected.toFixed(2)}</b></span>
                    <span>O/E: <b>{report.cpg.obsExpRatio.toFixed(2)}</b></span>
                    <span>GC: <b>{report.gcPercent}%</b></span>
                </div>
                {report.cpg.positions.length > 0 && !hasCustomPdb && (
                    <div className="bioinfo-cpg-chips">
                        {report.cpg.positions.slice(0, 8).map(([s, e], idx) => (
                            <button
                                key={`${s}-${e}`}
                                type="button"
                                className={`bioinfo-mini-chip ${isRangeActive(s, e) ? 'active' : ''}`}
                                onClick={() => toggleRange(s, e)}
                                title={`Sorot CpG #${idx + 1} pada posisi ${s + 1}–${e + 1} di 3D`}
                            >
                                CG {s + 1}–{e + 1}
                            </button>
                        ))}
                        {report.cpg.positions.length > 8 && (
                            <span className="bioinfo-more">+{report.cpg.positions.length - 8} lainnya</span>
                        )}
                    </div>
                )}
                <div className="bioinfo-cpg-note">
                    Kriteria formal CGI: panjang ≥&nbsp;200&nbsp;pb, GC &gt;&nbsp;50%, dan O/E &gt;&nbsp;0.60. Oligo ini {report.length}&nbsp;pb.
                </div>
            </div>

            {/* Restriction Enzymes (REBASE) */}
            <div className="bioinfo-enzymes-wrap">
                <div className="bioinfo-subhead">
                    <span>Enzim Restriksi REBASE ({matchedDigests.length}/{report.enzymeDigests.length})</span>
                    {!hasCustomPdb && sequence !== MCS_DEMO_SEQUENCE && (
                        <button
                            type="button"
                            className="bioinfo-demo-btn"
                            onClick={() => onApplySequence(MCS_DEMO_SEQUENCE)}
                            title="Muat sekuens MCS 28 pb berisi situs EcoRI, BamHI, HindIII, HpaII, MspI, dan TaqI"
                        >
                            Demo MCS
                        </button>
                    )}
                </div>

                {condition === 'methylation' && (
                    <div className="bioinfo-meth-banner">
                        Status 5-mC aktif: <b>HpaII</b> diblokir metilasi CpG internal, sedangkan isoskizomer <b>MspI</b> tetap memotong.
                    </div>
                )}

                {matchedDigests.length === 0 ? (
                    <div className="bioinfo-empty">
                        Tidak ada situs palindromik dari {report.enzymeDigests.length} enzim klasik pada sekuens ini.
                        {!hasCustomPdb && ' Tekan Demo MCS atau muat 1BNA untuk mencoba pemotongan.'}
                    </div>
                ) : (
                    <div className="bioinfo-enzyme-list">
                        {matchedDigests.map(d => {
                            const blockedAll = d.hits.every(h => h.blockedBy5mC);
                            return (
                                <div key={d.enzyme.id} className={`bioinfo-enzyme-item ${blockedAll ? 'blocked' : ''}`}>
                                    <div className="bioinfo-enz-top">
                                        <span className="bioinfo-enz-name">
                                            {d.enzyme.name}{' '}
                                            <code className="bioinfo-enz-site">5&prime;-{d.enzyme.displayCut}-3&prime;</code>
                                        </span>
                                        <span className={`bioinfo-enz-tag ${blockedAll ? 'blocked' : ''}`}>
                                            {blockedAll ? 'DIBLOKIR 5-mC' : `${d.enzyme.overhangType}`}
                                        </span>
                                    </div>
                                    <div className="bioinfo-enz-meta">
                                        {d.enzyme.optimalTempC}°C · Fragmen: <b>{d.fragmentSizes.join(' + ')} pb</b>
                                        {d.enzyme.overhangSeq !== '—' && <> · Ujung: <code>{d.enzyme.overhangSeq}</code></>}
                                    </div>
                                    <div className="bioinfo-enz-hits">
                                        {d.hits.map(h => (
                                            <button
                                                key={`${d.enzyme.id}-${h.startIndex}`}
                                                type="button"
                                                disabled={hasCustomPdb}
                                                className={`bioinfo-hit-btn ${isRangeActive(h.startIndex, h.endIndex) ? 'active' : ''}`}
                                                onClick={() => toggleRange(h.startIndex, h.endIndex)}
                                                title={d.enzyme.cpgNote}
                                            >
                                                {h.blockedBy5mC ? '⊘ ' : '✂ '}Posisi {h.startIndex + 1}–{h.endIndex + 1}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {highlightedPairRange && !hasCustomPdb && (
                    <button
                        type="button"
                        className="bioinfo-clear-hl"
                        onClick={() => onHighlightPairRange(null)}
                    >
                        Hapus Sorotan 3D ({highlightedPairRange[0] + 1}–{highlightedPairRange[1] + 1} pb)
                    </button>
                )}

                <div className="bioinfo-revcomp-wrap">
                    <button
                        type="button"
                        className="bioinfo-revcomp-toggle"
                        onClick={() => setShowRevComp(p => !p)}
                    >
                        {showRevComp ? '▾ Sembunyikan' : '▸ Tampilkan'} Komplemen Balik (5&prime;→3&prime;)
                        {nonMatchedCount > 0 && <span className="bioinfo-nonmatch"> · {nonMatchedCount} enzim 0 situs</span>}
                    </button>
                    {showRevComp && (
                        <code className="bioinfo-revcomp-seq">{report.reverseComplement}</code>
                    )}
                </div>
            </div>

            <div className="thermo-citation">
                REBASE / NEB · Gardiner-Garden &amp; Frommer (1987) J. Mol. Biol. 196:261
            </div>
        </div>
    );
};
