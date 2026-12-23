import { COMPLEMENT_MAP } from '../data/dnaData';
import { sanitizeSequence } from './thermodynamics';

export type DnaBase = 'A' | 'T' | 'G' | 'C';
export type RnaBase = 'A' | 'U' | 'G' | 'C';

export interface AminoAcidInfo {
    nameId: string;
    code3: string;
    code1: string;
    category: 'start' | 'stop' | 'nonpolar' | 'polar' | 'positive' | 'negative';
    categoryLabel: string;
    colorHex: string;
}

const AMINO: Record<string, AminoAcidInfo> = {
    Met: { nameId: 'Metionina', code3: 'Met', code1: 'M', category: 'start', categoryLabel: 'Start', colorHex: '#10b981' },
    STOP: { nameId: 'Sinyal Berhenti', code3: 'STOP', code1: '*', category: 'stop', categoryLabel: 'Stop', colorHex: '#ef4444' },
    Phe: { nameId: 'Fenilalanina', code3: 'Phe', code1: 'F', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Leu: { nameId: 'Leusina', code3: 'Leu', code1: 'L', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Ile: { nameId: 'Isoleusina', code3: 'Ile', code1: 'I', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Val: { nameId: 'Valina', code3: 'Val', code1: 'V', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Ala: { nameId: 'Alanina', code3: 'Ala', code1: 'A', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Pro: { nameId: 'Prolina', code3: 'Pro', code1: 'P', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#d97706' },
    Gly: { nameId: 'Glisina', code3: 'Gly', code1: 'G', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#f59e0b' },
    Trp: { nameId: 'Triptofan', code3: 'Trp', code1: 'W', category: 'nonpolar', categoryLabel: 'Nonpolar', colorHex: '#d97706' },
    Ser: { nameId: 'Serina', code3: 'Ser', code1: 'S', category: 'polar', categoryLabel: 'Polar', colorHex: '#0ea5e9' },
    Thr: { nameId: 'Treonina', code3: 'Thr', code1: 'T', category: 'polar', categoryLabel: 'Polar', colorHex: '#0ea5e9' },
    Tyr: { nameId: 'Tirosina', code3: 'Tyr', code1: 'Y', category: 'polar', categoryLabel: 'Polar', colorHex: '#0284c7' },
    Cys: { nameId: 'Sisteina', code3: 'Cys', code1: 'C', category: 'polar', categoryLabel: 'Polar', colorHex: '#06b6d4' },
    Asn: { nameId: 'Asparagina', code3: 'Asn', code1: 'N', category: 'polar', categoryLabel: 'Polar', colorHex: '#0ea5e9' },
    Gln: { nameId: 'Glutamina', code3: 'Gln', code1: 'Q', category: 'polar', categoryLabel: 'Polar', colorHex: '#0ea5e9' },
    His: { nameId: 'Histidina', code3: 'His', code1: 'H', category: 'positive', categoryLabel: 'Basa (+)', colorHex: '#6366f1' },
    Lys: { nameId: 'Lisina', code3: 'Lys', code1: 'K', category: 'positive', categoryLabel: 'Basa (+)', colorHex: '#6366f1' },
    Arg: { nameId: 'Arginina', code3: 'Arg', code1: 'R', category: 'positive', categoryLabel: 'Basa (+)', colorHex: '#4f46e5' },
    Asp: { nameId: 'Asam Aspartat', code3: 'Asp', code1: 'D', category: 'negative', categoryLabel: 'Asam (−)', colorHex: '#ec4899' },
    Glu: { nameId: 'Asam Glutamat', code3: 'Glu', code1: 'E', category: 'negative', categoryLabel: 'Asam (−)', colorHex: '#db2777' }
};

// Complete standard 64-codon genetic code table (5' -> 3' mRNA)
export const CODON_TABLE: Record<string, AminoAcidInfo> = {
    UUU: AMINO.Phe, UUC: AMINO.Phe, UUA: AMINO.Leu, UUG: AMINO.Leu,
    CUU: AMINO.Leu, CUC: AMINO.Leu, CUA: AMINO.Leu, CUG: AMINO.Leu,
    AUU: AMINO.Ile, AUC: AMINO.Ile, AUA: AMINO.Ile, AUG: AMINO.Met,
    GUU: AMINO.Val, GUC: AMINO.Val, GUA: AMINO.Val, GUG: AMINO.Val,

    UCU: AMINO.Ser, UCC: AMINO.Ser, UCA: AMINO.Ser, UCG: AMINO.Ser,
    CCU: AMINO.Pro, CCC: AMINO.Pro, CCA: AMINO.Pro, CCG: AMINO.Pro,
    ACU: AMINO.Thr, ACC: AMINO.Thr, ACA: AMINO.Thr, ACG: AMINO.Thr,
    GCU: AMINO.Ala, GCC: AMINO.Ala, GCA: AMINO.Ala, GCG: AMINO.Ala,

    UAU: AMINO.Tyr, UAC: AMINO.Tyr, UAA: AMINO.STOP, UAG: AMINO.STOP,
    CAU: AMINO.His, CAC: AMINO.His, CAA: AMINO.Gln, CAG: AMINO.Gln,
    AAU: AMINO.Asn, AAC: AMINO.Asn, AAA: AMINO.Lys, AAG: AMINO.Lys,
    GAU: AMINO.Asp, GAC: AMINO.Asp, GAA: AMINO.Glu, GAG: AMINO.Glu,

    UGU: AMINO.Cys, UGC: AMINO.Cys, UGA: AMINO.STOP, UGG: AMINO.Trp,
    CGU: AMINO.Arg, CGC: AMINO.Arg, CGA: AMINO.Arg, CGG: AMINO.Arg,
    AGU: AMINO.Ser, AGC: AMINO.Ser, AGA: AMINO.Arg, AGG: AMINO.Arg,
    GGU: AMINO.Gly, GGC: AMINO.Gly, GGA: AMINO.Gly, GGG: AMINO.Gly
};

export interface CodonTranslation {
    index: number;
    startBaseIndex: number;
    dnaCoding: string;
    dnaTemplate: string;
    codon: string;
    amino: AminoAcidInfo;
}

export interface CentralDogmaResult {
    coding: string;    // 5' -> 3'
    template: string;  // 3' -> 5' (complement of coding)
    mrna: string;      // 5' -> 3' (T replaced by U)
    codons: CodonTranslation[];
    leftoverBases: number;
}

export function getRnaPairForTemplate(templateBase: string): RnaBase {
    const b = templateBase.toUpperCase();
    if (b === 'A') return 'U';
    if (b === 'T') return 'A';
    if (b === 'G') return 'C';
    return 'G';
}

export function getRnaColorHex(base: string): string {
    switch (base.toUpperCase()) {
        case 'A': return '#2563eb';
        case 'U': return '#db2777';
        case 'G': return '#10b981';
        case 'C': return '#f43f5e';
        default: return '#64748b';
    }
}

export function transcribeDnaToMrna(inputSeq: string): CentralDogmaResult {
    const coding = sanitizeSequence(inputSeq);
    let template = '';
    let mrna = '';
    for (let i = 0; i < coding.length; i++) {
        const b = coding[i];
        const t = COMPLEMENT_MAP[b] || 'A';
        template += t;
        mrna += getRnaPairForTemplate(t);
    }

    const codons: CodonTranslation[] = [];
    const usableLen = Math.floor(mrna.length / 3) * 3;
    for (let i = 0; i < usableLen; i += 3) {
        const codon = mrna.slice(i, i + 3);
        const amino = CODON_TABLE[codon] || AMINO.Gly;
        codons.push({
            index: codons.length,
            startBaseIndex: i,
            dnaCoding: coding.slice(i, i + 3),
            dnaTemplate: template.slice(i, i + 3),
            codon,
            amino
        });
    }

    return {
        coding,
        template,
        mrna,
        codons,
        leftoverBases: mrna.length - usableLen
    };
}

export const DOGMA_PRESET_GENES: Array<{ id: string; label: string; sequence: string; note: string }> = [
    {
        id: 'mini-gene',
        label: 'Gen Mini (5 kodon)',
        sequence: 'ATGGCCTTCGATTAA',
        note: 'AUG (Start) → Ala → Phe → Asp → UAA (Stop)'
    },
    {
        id: 'sickle-demo',
        label: 'Contoh Sel Sabit',
        sequence: 'ATGGAGCTGACTCCT',
        note: 'Ubah huruf A di #5 (GAG→GTG) untuk melihat mutasi Glu → Val!'
    },
    {
        id: 'insulin-snip',
        label: 'Peptida Cepat',
        sequence: 'ATGGTTTGCAAATGA',
        note: 'AUG (Start) → Val → Cys → Lys → UGA (Stop)'
    },
    {
        id: 'polar-rich',
        label: 'Rantai Polar',
        sequence: 'ATGAGCACCTACTAG',
        note: 'AUG (Start) → Ser → Thr → Tyr → UAG (Stop)'
    }
];

export type MutationKind = 'same' | 'silent' | 'missense' | 'nonsense' | 'readthrough';

export interface PointMutationReport {
    kind: MutationKind;
    badge: string;
    title: string;
    summary: string;
    codonIndex: number;
    oldCodon: string;
    newCodon: string;
    oldAmino: AminoAcidInfo;
    newAmino: AminoAcidInfo;
    mutatedSeq: string;
    isSickleCellMatch: boolean;
}

/**
 * Classifies a single-base substitution on the 5'->3' coding strand.
 */
export function classifyPointMutation(
    originalSeq: string,
    mutIndex: number,
    newBase: DnaBase
): PointMutationReport {
    const clean = sanitizeSequence(originalSeq);
    const idx = Math.max(0, Math.min(clean.length - 1, mutIndex));
    const oldBase = clean[idx];
    const mutatedSeq = clean.slice(0, idx) + newBase + clean.slice(idx + 1);
    const codonIndex = Math.floor(idx / 3);
    const start = codonIndex * 3;

    const oldDna = clean.slice(start, start + 3);
    const newDna = mutatedSeq.slice(start, start + 3);
    const oldCodon = oldDna.replace(/T/g, 'U');
    const newCodon = newDna.replace(/T/g, 'U');
    const oldAmino = CODON_TABLE[oldCodon] || AMINO.Gly;
    const newAmino = CODON_TABLE[newCodon] || AMINO.Gly;
    const isSickleCellMatch = oldCodon === 'GAG' && newCodon === 'GUG';

    if (oldBase === newBase || oldCodon === newCodon) {
        return {
            kind: 'same',
            badge: 'Tidak Berubah',
            title: 'Basa Sama Persis',
            summary: `Posisi #${idx + 1} tetap "${oldBase}", sehingga kodon ${oldCodon} tidak berubah.`,
            codonIndex, oldCodon, newCodon, oldAmino, newAmino, mutatedSeq, isSickleCellMatch: false
        };
    }

    if (oldAmino.code3 === newAmino.code3) {
        return {
            kind: 'silent',
            badge: 'Mutasi Diam (Silent)',
            title: 'Asam Amino Tetap Sama!',
            summary: `Kodon berubah (${oldCodon} → ${newCodon}), tetapi keduanya tetap mengkode ${newAmino.nameId} (${newAmino.code3}) karena kode genetik bersifat degeneratif.`,
            codonIndex, oldCodon, newCodon, oldAmino, newAmino, mutatedSeq, isSickleCellMatch: false
        };
    }

    if (oldAmino.category !== 'stop' && newAmino.category === 'stop') {
        return {
            kind: 'nonsense',
            badge: 'Mutasi Nonsense',
            title: 'Muncul Sinyal STOP Dini!',
            summary: `Kodon ${oldCodon} (${oldAmino.nameId}) berubah menjadi ${newCodon} (STOP). Pembuatan protein berhenti terlalu cepat sehingga rantai menjadi pendek/rusak.`,
            codonIndex, oldCodon, newCodon, oldAmino, newAmino, mutatedSeq, isSickleCellMatch: false
        };
    }

    if (oldAmino.category === 'stop' && newAmino.category !== 'stop') {
        return {
            kind: 'readthrough',
            badge: 'Mutasi Readthrough',
            title: 'Sinyal STOP Hilang!',
            summary: `Kodon berhenti ${oldCodon} berubah menjadi ${newCodon} (${newAmino.nameId}), sehingga ribosom terus membaca melampaui batas gen normal.`,
            codonIndex, oldCodon, newCodon, oldAmino, newAmino, mutatedSeq, isSickleCellMatch: false
        };
    }

    return {
        kind: 'missense',
        badge: 'Mutasi Missense',
        title: isSickleCellMatch ? 'Contoh Klasik: Anemia Sel Sabit!' : 'Asam Amino Berubah!',
        summary: isSickleCellMatch
            ? `Persis seperti mutasi hemoglobin HbS! Kodon GAG (Asam Glutamat, bermuatan −) berubah menjadi GUG (Valina, nonpolar/hidrofobik) sehingga bentuk protein bisa berubah drastis.`
            : `Kodon ${oldCodon} berubah menjadi ${newCodon}, mengganti ${oldAmino.nameId} (${oldAmino.categoryLabel}) menjadi ${newAmino.nameId} (${newAmino.categoryLabel}).`,
        codonIndex, oldCodon, newCodon, oldAmino, newAmino, mutatedSeq, isSickleCellMatch
    };
}
