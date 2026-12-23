import React, { useEffect, useMemo, useState } from 'react';
import { AssemblyModeType } from '../../types/dna';
import {
    classifyPointMutation,
    DnaBase,
    DOGMA_PRESET_GENES,
    getRnaColorHex,
    getRnaPairForTemplate,
    RnaBase,
    transcribeDnaToMrna
} from '../../science/geneticCode';

interface CentralDogmaPanelProps {
    sequence: string;
    assemblyMode: AssemblyModeType;
    compact?: boolean;
    onApplySequence: (seq: string) => void;
    onChangeAssembly: (mode: AssemblyModeType) => void;
    onSelectComponent?: (key: string | null) => void;
    highlightedCodonIndex?: number | null;
    onHighlightCodon?: (codonIdx: number | null) => void;
}

const BASE_COLOR: Record<string, string> = {
    A: '#2563eb',
    T: '#d97706',
    G: '#059669',
    C: '#e11d48',
    U: '#db2777'
};

/**
 * Student-friendly 3-step Central Dogma lab inside Mode Belajar:
 * 1) DNA Coding/Template -> 2) Interactive mRNA Transcription (T->U!) -> 3) Codon Translation to Amino Acids.
 */
export const CentralDogmaPanel: React.FC<CentralDogmaPanelProps> = ({
    sequence,
    assemblyMode,
    compact = false,
    onApplySequence,
    onChangeAssembly,
    onSelectComponent,
    highlightedCodonIndex = null,
    onHighlightCodon
}) => {
    const [step, setStep] = useState<'transcribe' | 'translate' | 'mutate'>('transcribe');
    const [typedMrna, setTypedMrna] = useState<string>('');
    const [wrongMsg, setWrongMsg] = useState<string | null>(null);
    const [mutIndex, setMutIndex] = useState<number>(4);
    const [mutNewBase, setMutNewBase] = useState<DnaBase>('T');

    const dogma = useMemo(() => transcribeDnaToMrna(sequence), [sequence]);
    const displayLen = Math.min(dogma.coding.length, 15);
    const activeTemplate = dogma.template.slice(0, displayLen);
    const activeCoding = dogma.coding.slice(0, displayLen);
    const isComplete = typedMrna.length >= displayLen;
    const clampedMutIdx = Math.max(0, Math.min(displayLen - 1, mutIndex));
    const mutReport = useMemo(
        () => classifyPointMutation(dogma.coding, clampedMutIdx, mutNewBase),
        [dogma.coding, clampedMutIdx, mutNewBase]
    );

    // Clear 3D codon spotlight cleanly when leaving Dogma tab
    useEffect(() => {
        return () => onHighlightCodon?.(null);
    }, []);

    // Reset practice buffer whenever sequence changes
    useEffect(() => {
        setTypedMrna('');
        setWrongMsg(null);
    }, [sequence]);

    useEffect(() => {
        if (step === 'mutate') {
            onHighlightCodon?.(mutReport.codonIndex);
        }
    }, [step, mutReport.codonIndex]);

    const handlePickRnaBase = (choice: RnaBase) => {
        if (isComplete) return;
        const idx = typedMrna.length;
        const tmplBase = activeTemplate[idx];
        const expected = getRnaPairForTemplate(tmplBase);
        if (choice === expected) {
            const next = typedMrna + choice;
            setTypedMrna(next);
            setWrongMsg(null);
            if (assemblyMode !== 'transcription') {
                onChangeAssembly('transcription');
            }
            if (next.length >= displayLen) {
                setStep('translate');
            }
        } else {
            const tip =
                tmplBase === 'A'
                    ? 'Di mRNA tidak ada T — huruf A berpasangan dengan U (Urasil)!'
                    : tmplBase === 'T'
                        ? 'Huruf T pada DNA selalu berpasangan dengan A.'
                        : tmplBase === 'G'
                            ? 'Huruf G selalu berpasangan dengan C.'
                            : 'Huruf C selalu berpasangan dengan G.';
            setWrongMsg(`Kurang tepat untuk cetakan "${tmplBase}". ${tip}`);
        }
    };

    const handleAutoFill = () => {
        setTypedMrna(dogma.mrna.slice(0, displayLen));
        setWrongMsg(null);
        onChangeAssembly('transcription');
        setStep('translate');
    };

    const isTranscribing3D = assemblyMode === 'transcription';

    return (
        <div className={`dogma-panel ${compact ? 'is-compact' : ''}`}>
            <div className="dogma-header-row">
                <span className="study-mission-badge">DNA → mRNA → Protein</span>
                <button
                    type="button"
                    className={`dogma-anim-btn ${isTranscribing3D ? 'active' : ''}`}
                    onClick={() => onChangeAssembly(isTranscribing3D ? 'assembled' : 'transcription')}
                >
                    {isTranscribing3D ? 'Hentikan 3D' : 'Putar Transkripsi 3D'}
                </button>
            </div>

            {/* Preset mini genes with AUG start & STOP codon */}
            <div className="dogma-presets">
                {DOGMA_PRESET_GENES.map(g => (
                    <button
                        key={g.id}
                        type="button"
                        className={`dogma-preset-chip ${sequence === g.sequence ? 'active' : ''}`}
                        onClick={() => {
                            onApplySequence(g.sequence);
                            onChangeAssembly('transcription');
                            setStep('transcribe');
                        }}
                        title={g.note}
                    >
                        {g.label}
                    </button>
                ))}
            </div>

            {/* Internal 3-stage switch */}
            <div className="dogma-subtabs is-3col" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={step === 'transcribe'}
                    className={`dogma-subtab ${step === 'transcribe' ? 'active' : ''}`}
                    onClick={() => setStep('transcribe')}
                >
                    1. mRNA
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={step === 'translate'}
                    className={`dogma-subtab ${step === 'translate' ? 'active' : ''}`}
                    onClick={() => setStep('translate')}
                >
                    2. Kodon
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={step === 'mutate'}
                    className={`dogma-subtab ${step === 'mutate' ? 'active' : ''}`}
                    onClick={() => setStep('mutate')}
                >
                    3. Mutasi
                </button>
            </div>

            {step === 'transcribe' ? (
                <div className="dogma-stage-body">
                    <p className="dogma-helper">
                        Baca untai cetakan <strong>(3′→5′)</strong> lalu susun mRNA <strong>(5′→3′)</strong>. Ingat: <strong>A</strong> berpasangan dengan <strong>U (Urasil)</strong>!
                    </p>

                    <div className="dogma-strand-scroll">
                        <div className="dogma-strand-row">
                            <span className="dogma-strand-label">DNA 5′→3′</span>
                            <div className="dogma-bases">
                                {activeCoding.split('').map((b, i) => (
                                    <span key={`c-${i}`} className="dogma-base-cell is-muted" style={{ color: BASE_COLOR[b] }}>
                                        {b}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="dogma-strand-row">
                            <span className="dogma-strand-label">Cetakan</span>
                            <div className="dogma-bases">
                                {activeTemplate.split('').map((b, i) => (
                                    <span
                                        key={`t-${i}`}
                                        className={`dogma-base-cell ${i === typedMrna.length && !isComplete ? 'is-target' : ''}`}
                                        style={{ color: BASE_COLOR[b] }}
                                    >
                                        {b}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="dogma-strand-row">
                            <span className="dogma-strand-label is-rna">mRNA 5′→3′</span>
                            <div className="dogma-bases">
                                {activeTemplate.split('').map((_, i) => {
                                    const ch = typedMrna[i];
                                    return (
                                        <span
                                            key={`r-${i}`}
                                            className={`dogma-base-cell ${ch ? 'is-filled' : 'is-slot'} ${i === typedMrna.length && !isComplete ? 'is-target' : ''}`}
                                            style={ch ? { backgroundColor: getRnaColorHex(ch), color: '#fff' } : undefined}
                                        >
                                            {ch || '?'}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {wrongMsg && <div className="dogma-warn">{wrongMsg}</div>}

                    <div className="dogma-picker-row">
                        {(['A', 'U', 'G', 'C'] as RnaBase[]).map(b => (
                            <button
                                key={b}
                                type="button"
                                className="dogma-pick-btn"
                                disabled={isComplete}
                                style={{ borderColor: getRnaColorHex(b), color: getRnaColorHex(b) }}
                                onClick={() => handlePickRnaBase(b)}
                            >
                                <strong>{b}</strong>
                                <span>{b === 'U' ? 'Urasil' : b === 'A' ? 'Adenin' : b === 'G' ? 'Guanin' : 'Sitosin'}</span>
                            </button>
                        ))}
                    </div>

                    <div className="study-lesson-nav">
                        <button
                            type="button"
                            className="study-btn-secondary"
                            onClick={() => {
                                setTypedMrna('');
                                setWrongMsg(null);
                            }}
                        >
                            Reset
                        </button>
                        <button type="button" className="study-btn-primary" onClick={handleAutoFill}>
                            Isi Otomatis &amp; Lihat Protein →
                        </button>
                    </div>
                </div>
            ) : step === 'translate' ? (
                <div className="dogma-stage-body">
                    <p className="dogma-helper">
                        Klik salah satu kartu <strong>kodon (3 huruf)</strong> untuk <strong>menyorot tripletnya langsung di DNA 3D</strong>!
                    </p>

                    <div className="dogma-codon-list">
                        {dogma.codons.map(c => {
                            const isActive = highlightedCodonIndex === c.index;
                            return (
                                <button
                                    key={c.index}
                                    type="button"
                                    className={`dogma-codon-card is-interactive ${isActive ? 'is-highlighted' : ''}`}
                                    onClick={() => onHighlightCodon?.(isActive ? null : c.index)}
                                >
                                    <div className="dogma-codon-left">
                                        <span className="dogma-codon-idx">#{c.index + 1}</span>
                                        <span className="dogma-codon-triplet">
                                            {c.codon.split('').map((ch, idx) => (
                                                <b key={idx} style={{ color: getRnaColorHex(ch) }}>{ch}</b>
                                            ))}
                                        </span>
                                    </div>
                                    <span className="dogma-arrow" aria-hidden="true">→</span>
                                    <div className="dogma-amino-info">
                                        <strong>
                                            {c.amino.nameId}
                                            {isActive ? ' · 3D' : ''}
                                        </strong>
                                        <span className="dogma-amino-meta">
                                            <i style={{ backgroundColor: c.amino.colorHex }} />
                                            {c.amino.code3} · {c.amino.categoryLabel}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {dogma.leftoverBases > 0 && (
                        <div className="dogma-note">
                            +{dogma.leftoverBases} basa sisa di ujung belum membentuk kodon 3-huruf lengkap.
                        </div>
                    )}

                    <div className="study-grid-2">
                        <button type="button" className="study-btn-secondary" onClick={() => onSelectComponent?.('U')}>
                            Apa itu Urasil (U)?
                        </button>
                        <button type="button" className="study-btn-secondary" onClick={() => onSelectComponent?.('mrna')}>
                            Apa itu mRNA?
                        </button>
                    </div>
                </div>
            ) : (
                <div className="dogma-stage-body">
                    <p className="dogma-helper">
                        Pilih <strong>1 posisi huruf</strong> di untai DNA lalu ganti basanya untuk melihat apakah mutasinya <strong>Silent</strong>, <strong>Missense</strong>, atau <strong>STOP dini</strong>!
                    </p>

                    <div className="dogma-strand-scroll">
                        <div className="dogma-bases">
                            {activeCoding.split('').map((b, i) => (
                                <button
                                    key={`mut-${i}`}
                                    type="button"
                                    className={`dogma-base-cell is-clickable ${i === clampedMutIdx ? 'is-target' : ''}`}
                                    style={{ color: BASE_COLOR[b] }}
                                    onClick={() => {
                                        setMutIndex(i);
                                        setMutNewBase(b as DnaBase);
                                    }}
                                    title={`Posisi #${i + 1} (${b})`}
                                >
                                    {b}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="dogma-picker-row">
                        {(['A', 'T', 'G', 'C'] as DnaBase[]).map(b => (
                            <button
                                key={b}
                                type="button"
                                className={`dogma-pick-btn ${mutNewBase === b ? 'is-active-base' : ''}`}
                                style={{ borderColor: BASE_COLOR[b], color: BASE_COLOR[b] }}
                                onClick={() => setMutNewBase(b)}
                            >
                                <strong>{b}</strong>
                                <span>{b === dogma.coding[clampedMutIdx] ? 'Asli' : 'Ganti'}</span>
                            </button>
                        ))}
                    </div>

                    <div className={`mutation-result-card kind-${mutReport.kind}`}>
                        <div className="mutation-result-top">
                            <span className="mutation-badge">{mutReport.badge}</span>
                            <span className="mutation-codon-diff">
                                {mutReport.oldCodon} → <b>{mutReport.newCodon}</b>
                            </span>
                        </div>
                        <strong>{mutReport.title}</strong>
                        <p>{mutReport.summary}</p>
                        <div className="mutation-amino-diff">
                            <span>{mutReport.oldAmino.code3}</span>
                            <span aria-hidden="true">→</span>
                            <b>{mutReport.newAmino.code3}</b>
                        </div>
                    </div>

                    <div className="study-grid-2">
                        <button
                            type="button"
                            className="study-btn-secondary"
                            onClick={() => {
                                onApplySequence('ATGGAGCTGACTCCT');
                                setMutIndex(4);
                                setMutNewBase('T');
                            }}
                        >
                            Demo Sel Sabit
                        </button>
                        <button
                            type="button"
                            className="study-btn-primary"
                            disabled={mutReport.kind === 'same'}
                            onClick={() => onApplySequence(mutReport.mutatedSeq)}
                        >
                            Terapkan ke DNA 3D
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
