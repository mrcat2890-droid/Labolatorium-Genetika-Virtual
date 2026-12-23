import { MolecularConditionType } from '../types/dna';

export interface RestrictionEnzymeDef {
    id: string;
    name: string;
    recognition: string;       // 5'->3' palindromic recognition site
    displayCut: string;        // e.g. G^AATTC
    cutIndex: number;          // 0-based cleavage offset on sense (5'->3') strand
    overhangType: '5′ overhang' | '3′ overhang' | 'Blunt end';
    overhangSeq: string;       // single-stranded overhang sequence, or '—' for blunt
    optimalTempC: number;
    organism: string;
    cpgMethylationBlocked: boolean; // True if internal 5-mC in CpG context blocks cleavage
    cpgNote: string;
}

export interface RestrictionSiteHit {
    enzyme: RestrictionEnzymeDef;
    startIndex: number;        // 0-based inclusive
    endIndex: number;          // 0-based inclusive
    cutSenseAfter: number;     // 1-based nt index after which sense strand is cleaved
    cutAntisenseAfter: number; // 1-based sense-coordinate offset for opposite strand cut
    blockedBy5mC: boolean;
}

export interface EnzymeDigestSummary {
    enzyme: RestrictionEnzymeDef;
    hits: RestrictionSiteHit[];
    fragmentSizes: number[];   // Linear dsDNA fragments in bp (sum === sequence.length)
    activeCutCount: number;
}

export interface BioinformaticsReport {
    sequence: string;
    reverseComplement: string;
    length: number;
    counts: { A: number; T: number; G: number; C: number };
    percents: { A: number; T: number; G: number; C: number };
    gcPercent: number;
    gcSkew: number;            // (G - C) / (G + C)
    atSkew: number;            // (A - T) / (A + T)
    purinePct: number;         // % (A + G)
    pyrimidinePct: number;     // % (T + C)
    cpg: {
        count: number;
        expected: number;
        obsExpRatio: number;
        positions: Array<[number, number]>; // 0-based [start, end] inclusive
        meetsGc50: boolean;
        meetsObsExp06: boolean;
        meetsLength200: boolean;
        statusLabel: string;
    };
    enzymeDigests: EnzymeDigestSummary[];
    totalMatchedEnzymes: number;
}

const COMP: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };

/**
 * Demo 28-bp Multiple Cloning Site (MCS) sequence showcasing 6 classic REBASE sites:
 * EcoRI (GAATTC), BamHI (GGATCC), HindIII (AAGCTT), HpaII/MspI (CCGG), TaqI (TCGA).
 */
export const MCS_DEMO_SEQUENCE = 'CGAATTCAGGATCCAAGCTTCCGGTCGA';

/**
 * Authoritative REBASE Type II palindromic restriction enzymes.
 * Cleavage offsets verified against NEB / REBASE / Thermo Fisher tables.
 */
export const RESTRICTION_ENZYMES: RestrictionEnzymeDef[] = [
    {
        id: 'EcoRI',
        name: 'EcoRI',
        recognition: 'GAATTC',
        displayCut: 'G^AATTC',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'AATT',
        optimalTempC: 37,
        organism: 'E. coli RY13',
        cpgMethylationBlocked: false,
        cpgNote: 'Tahan dam/dcm; terhambat hanya bila CpG tumpang tindih termetilasi.'
    },
    {
        id: 'BamHI',
        name: 'BamHI',
        recognition: 'GGATCC',
        displayCut: 'G^GATCC',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'GATC',
        optimalTempC: 37,
        organism: 'B. amyloliquefaciens H',
        cpgMethylationBlocked: false,
        cpgNote: 'Tidak peka terhadap metilasi dam, dcm, maupun CpG (5-mC).'
    },
    {
        id: 'HindIII',
        name: 'HindIII',
        recognition: 'AAGCTT',
        displayCut: 'A^AGCTT',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'AGCT',
        optimalTempC: 37,
        organism: 'H. influenzae Rd',
        cpgMethylationBlocked: false,
        cpgNote: 'Tidak peka terhadap metilasi dam, dcm, maupun CpG (5-mC).'
    },
    {
        id: 'PstI',
        name: 'PstI',
        recognition: 'CTGCAG',
        displayCut: 'CTGCA^G',
        cutIndex: 5,
        overhangType: '3′ overhang',
        overhangSeq: 'TGCA',
        optimalTempC: 37,
        organism: 'P. stuartii 164',
        cpgMethylationBlocked: false,
        cpgNote: 'Menghasilkan ujung lengket 3′; terhambat bila CpG tumpang tindih termetilasi.'
    },
    {
        id: 'EcoRV',
        name: 'EcoRV',
        recognition: 'GATATC',
        displayCut: 'GAT^ATC',
        cutIndex: 3,
        overhangType: 'Blunt end',
        overhangSeq: '—',
        optimalTempC: 37,
        organism: 'E. coli J62',
        cpgMethylationBlocked: false,
        cpgNote: 'Pemotongan tumpul (blunt) tepat di tengah; tahan dam/dcm.'
    },
    {
        id: 'TaqI',
        name: 'TaqI',
        recognition: 'TCGA',
        displayCut: 'T^CGA',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'CG',
        optimalTempC: 65,
        organism: 'T. aquaticus YT1',
        cpgMethylationBlocked: false,
        cpgNote: 'Termofilik (65°C); tahan 5-mC CpG (peka metilasi N6-A/dam overlap).'
    },
    {
        id: 'HpaII',
        name: 'HpaII',
        recognition: 'CCGG',
        displayCut: 'C^CGG',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'CG',
        optimalTempC: 37,
        organism: 'H. parainfluenzae',
        cpgMethylationBlocked: true,
        cpgNote: 'DIBLOKIR oleh 5-mC pada sitosin internal (CᵐCGG) maupun eksternal.'
    },
    {
        id: 'MspI',
        name: 'MspI',
        recognition: 'CCGG',
        displayCut: 'C^CGG',
        cutIndex: 1,
        overhangType: '5′ overhang',
        overhangSeq: 'CG',
        optimalTempC: 37,
        organism: 'Moraxella sp.',
        cpgMethylationBlocked: false,
        cpgNote: 'Isoskizomer HpaII: tetap memotong 5-mC CpG internal (CᵐCGG).'
    },
    {
        id: 'HaeIII',
        name: 'HaeIII',
        recognition: 'GGCC',
        displayCut: 'GG^CC',
        cutIndex: 2,
        overhangType: 'Blunt end',
        overhangSeq: '—',
        optimalTempC: 37,
        organism: 'H. aegyptius',
        cpgMethylationBlocked: false,
        cpgNote: 'Pemotongan tumpul (blunt); tahan metilasi CpG internal.'
    }
];

export function computeReverseComplement(seq: string): string {
    let out = '';
    for (let i = seq.length - 1; i >= 0; i--) {
        out += COMP[seq[i]] || 'N';
    }
    return out;
}

/**
 * Computes base composition, Chargaff/GC-AT skew, Gardiner-Garden & Frommer (1987)
 * CpG island Observed/Expected ratio, and linear dsDNA restriction enzyme digests.
 */
export function analyzeBioinformatics(
    rawSeq: string,
    condition: MolecularConditionType = 'normal'
): BioinformaticsReport {
    const sequence = (rawSeq || '').toUpperCase().replace(/[^ATGC]/g, '');
    const length = sequence.length;
    const counts = { A: 0, T: 0, G: 0, C: 0 };

    for (let i = 0; i < length; i++) {
        const b = sequence[i];
        if (b === 'A' || b === 'T' || b === 'G' || b === 'C') counts[b]++;
    }

    const safeLen = Math.max(1, length);
    const percents = {
        A: Number(((counts.A / safeLen) * 100).toFixed(1)),
        T: Number(((counts.T / safeLen) * 100).toFixed(1)),
        G: Number(((counts.G / safeLen) * 100).toFixed(1)),
        C: Number(((counts.C / safeLen) * 100).toFixed(1))
    };

    const gcSum = counts.G + counts.C;
    const atSum = counts.A + counts.T;
    const gcPercent = Number(((gcSum / safeLen) * 100).toFixed(1));
    const gcSkew = gcSum > 0 ? Number(((counts.G - counts.C) / gcSum).toFixed(2)) : 0;
    const atSkew = atSum > 0 ? Number(((counts.A - counts.T) / atSum).toFixed(2)) : 0;
    const purinePct = Number((((counts.A + counts.G) / safeLen) * 100).toFixed(1));
    const pyrimidinePct = Number((((counts.T + counts.C) / safeLen) * 100).toFixed(1));

    // Gardiner-Garden & Frommer (1987) CpG island criteria:
    //   length >= 200 bp, GC% > 50%, Obs/Exp = (N_CG * N) / (N_C * N_G) > 0.60
    const cpgPositions: Array<[number, number]> = [];
    for (let i = 0; i < length - 1; i++) {
        if (sequence[i] === 'C' && sequence[i + 1] === 'G') {
            cpgPositions.push([i, i + 1]);
        }
    }
    const cpgCount = cpgPositions.length;
    const cpgExpected = length > 0 ? (counts.C * counts.G) / length : 0;
    const obsExpRatio = cpgExpected > 0 ? cpgCount / cpgExpected : 0;
    const meetsGc50 = gcPercent > 50;
    const meetsObsExp06 = obsExpRatio > 0.6;
    const meetsLength200 = length >= 200;

    let statusLabel = 'Bukan Pulau CpG';
    if (meetsGc50 && meetsObsExp06 && meetsLength200) {
        statusLabel = 'Pulau CpG (Kriteria Penuh)';
    } else if (meetsGc50 && meetsObsExp06) {
        statusLabel = 'Kaya CpG (Pola CGI < 200 pb)';
    } else if (cpgCount > 0 && meetsObsExp06) {
        statusLabel = 'CpG Tinggi, GC ≤ 50%';
    }

    const isMethylated = condition === 'methylation';
    const enzymeDigests: EnzymeDigestSummary[] = RESTRICTION_ENZYMES.map(enzyme => {
        const motif = enzyme.recognition;
        const hits: RestrictionSiteHit[] = [];
        let pos = sequence.indexOf(motif, 0);
        while (pos !== -1) {
            const endIndex = pos + motif.length - 1;
            const cutSenseAfter = pos + enzyme.cutIndex;
            const cutAntisenseAfter = pos + (motif.length - enzyme.cutIndex);
            // 5-mC methylation blocks HpaII inside CCGG (internal CpG site)
            const hasInternalCpG = motif.includes('CG');
            const blockedBy5mC = isMethylated && enzyme.cpgMethylationBlocked && hasInternalCpG;

            hits.push({
                enzyme,
                startIndex: pos,
                endIndex,
                cutSenseAfter,
                cutAntisenseAfter,
                blockedBy5mC
            });
            pos = sequence.indexOf(motif, pos + 1);
        }

        const activeCuts = hits
            .filter(h => !h.blockedBy5mC)
            .map(h => h.cutSenseAfter)
            .filter(c => c > 0 && c < length)
            .sort((a, b) => a - b);

        const uniqueCuts = Array.from(new Set(activeCuts));
        const fragmentSizes: number[] = [];
        if (uniqueCuts.length === 0) {
            if (length > 0) fragmentSizes.push(length);
        } else {
            let prev = 0;
            for (const c of uniqueCuts) {
                fragmentSizes.push(c - prev);
                prev = c;
            }
            fragmentSizes.push(length - prev);
        }

        return {
            enzyme,
            hits,
            fragmentSizes,
            activeCutCount: uniqueCuts.length
        };
    });

    const totalMatchedEnzymes = enzymeDigests.filter(d => d.hits.length > 0).length;

    return {
        sequence,
        reverseComplement: computeReverseComplement(sequence),
        length,
        counts,
        percents,
        gcPercent,
        gcSkew,
        atSkew,
        purinePct,
        pyrimidinePct,
        cpg: {
            count: cpgCount,
            expected: Number(cpgExpected.toFixed(2)),
            obsExpRatio: Number(obsExpRatio.toFixed(2)),
            positions: cpgPositions,
            meetsGc50,
            meetsObsExp06,
            meetsLength200,
            statusLabel
        },
        enzymeDigests,
        totalMatchedEnzymes
    };
}
