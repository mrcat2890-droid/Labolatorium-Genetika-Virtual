import {
    ConformationType,
    MolecularConditionType,
    SequenceStats
} from '../types/dna';
import { COMPLEMENT_MAP, CONFORMATIONS } from '../data/dnaData';
import { sanitizeSequence } from '../science/thermodynamics';

const CONDITION_LABELS: Record<MolecularConditionType, string> = {
    normal: 'Wild-Type Canonical Double Helix',
    methylation: '5-Methylcytosine (5-mC) Epigenetic Modification',
    thymine_dimer: 'UV Cyclobutane Pyrimidine Dimer (CPD Lesion)',
    intercalation: 'Chemotherapeutic Aromatic Intercalation Complex'
};

const PDB_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function formatPdbDate(date = new Date()): string {
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const mmm = PDB_MONTHS[date.getUTCMonth()];
    const yy = String(date.getUTCFullYear()).slice(-2);
    return `${dd}-${mmm}-${yy}`; // Exact 9-char PDB standard DD-MMM-YY
}

export function triggerFileDownload(content: string | Blob, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

export function generateFastaFileContent(
    sequence: string,
    conformation: ConformationType,
    condition: MolecularConditionType,
    stats: SequenceStats
): string {
    const cleanSeq = sanitizeSequence(sequence);
    const complement3to5 = cleanSeq
        .split('')
        .map(b => COMPLEMENT_MAP[b] || 'N')
        .join('');
    const reverseComplement5to3 = complement3to5.split('').reverse().join('');
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;
    const dateIso = new Date().toISOString().split('T')[0];

    const wrapFasta = (seq: string, width = 60) => {
        const lines: string[] = [];
        for (let i = 0; i < seq.length; i += width) {
            lines.push(seq.slice(i, i + width));
        }
        return lines.join('\n');
    };

    return [
        `>GENOS_3D_BIOCORE|Chain_A_Sense_5to3|conf=${conformation}-DNA|len=${stats.length}bp|GC=${stats.gcPercent}|Tm=${stats.tm}|dG37=${stats.deltaG37Kcal}kcal|Na=${stats.saltNaMm}mM|Mg=${stats.mgMm}mM|HBonds=${stats.hBonds}|cond=${condition}|date=${dateIso}`,
        wrapFasta(cleanSeq),
        `>GENOS_3D_BIOCORE|Chain_B_Antisense_5to3_RevComp|conf=${conformation}-DNA|twist=${conf.twistDeg}deg|pitch=${conf.metrics.pitch}|rise=${conf.metrics.rise}|diameter=${conf.metrics.dia}`,
        wrapFasta(reverseComplement5to3),
        `>GENOS_3D_BIOCORE|Chain_B_Antisense_Aligned_3to5|complement_of=Chain_A_Sense_5to3`,
        wrapFasta(complement3to5),
        ''
    ].join('\n');
}

function formatPdbRecord(
    recordType: 'ATOM  ' | 'HETATM',
    serial: number,
    atomName: string,
    resName: string,
    chainId: string,
    resSeq: number,
    x: number,
    y: number,
    z: number,
    element: string,
    bFactor = 18.5
): string {
    const serialStr = String(serial).padStart(5, ' ');
    const namePadded = atomName.length < 4 ? ` ${atomName.padEnd(3, ' ')}` : atomName.slice(0, 4);
    const resStr = resName.padStart(3, ' ').slice(-3);
    const chain = chainId.slice(0, 1);
    const resSeqStr = String(resSeq).padStart(4, ' ');
    const xStr = x.toFixed(3).padStart(8, ' ');
    const yStr = y.toFixed(3).padStart(8, ' ');
    const zStr = z.toFixed(3).padStart(8, ' ');
    const occupancy = '  1.00';
    const tempFactor = bFactor.toFixed(2).padStart(6, ' ');
    const elemRight = element.toUpperCase().padStart(2, ' ').slice(-2);
    return `${recordType}${serialStr} ${namePadded} ${resStr} ${chain}${resSeqStr}    ${xStr}${yStr}${zStr}${occupancy}${tempFactor}          ${elemRight}  `;
}

function formatConectLines(adj: Map<number, number[]>): string[] {
    const out: string[] = [];
    const sortedKeys = Array.from(adj.keys()).sort((a, b) => a - b);
    for (const src of sortedKeys) {
        const neighbors = Array.from(new Set(adj.get(src) || [])).sort((a, b) => a - b);
        for (let i = 0; i < neighbors.length; i += 4) {
            const chunk = neighbors.slice(i, i + 4);
            out.push(
                'CONECT' +
                    String(src).padStart(5, ' ') +
                    chunk.map(n => String(n).padStart(5, ' ')).join('')
            );
        }
    }
    return out;
}

/**
 * Generates a specification-compliant Protein Data Bank (.pdb) coordinate file:
 * - Fixed-width 80-column ATOM / HETATM / TER / CONECT / END records
 * - True crystallographic twist angles (B: 34.29°, A: 32.73°, Z: -30.0°)
 * - Exact DD-MMM-YY header date
 * - Includes HETATM records for 5-mC methyl groups, intercalator ligand, and optional Mg2+/HOH
 * - Includes real phosphodiester & covalent ring CONECT connectivity records
 */
export function generatePdbFileContent(
    sequence: string,
    conformation: ConformationType,
    condition: MolecularConditionType,
    stats: SequenceStats,
    showIons = false
): string {
    const cleanSeq = sanitizeSequence(sequence);
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;
    const pdbDate = formatPdbDate();
    const idCode = conformation === 'A' ? 'GDNA' : conformation === 'Z' ? 'ZDNA' : '1BNA';

    const riseAngstrom = conf.riseAngstrom;
    const radiusAngstrom = conf.radiusAngstrom;

    const lines: string[] = [];
    lines.push(
        `HEADER    DNA DOUBLE HELIX                        ${pdbDate}   ${idCode}           `
    );
    lines.push(`TITLE     GEN-OS 3D BIO-CORE v2.0 CRYSTALLOGRAPHIC MODEL (${conformation}-DNA)`);
    lines.push('COMPND    MOL_ID: 1;');
    lines.push(`COMPND   2 MOLECULE: DNA DUPLEX (${cleanSeq.length} BASE PAIRS);`);
    lines.push('COMPND   3 CHAIN: A, B;');
    lines.push('COMPND   4 ENGINEERED: YES');
    lines.push(`REMARK 200 CONFORMATION : ${conf.name} (${conf.twistDeg.toFixed(2)} deg/bp)`);
    lines.push(`REMARK 200 CONDITION    : ${CONDITION_LABELS[condition]}`);
    lines.push(`REMARK 200 SEQUENCE 5-3 : ${cleanSeq}`);
    lines.push(`REMARK 200 GC CONTENT   : ${stats.gcPercent}`);
    lines.push(`REMARK 200 TM (${stats.tmMethod}): ${stats.tm} [Na+=${stats.saltNaMm}mM, Mg2+=${stats.mgMm}mM]`);
    lines.push(`REMARK 200 DELTA-G 37C  : ${stats.deltaG37Kcal} kcal/mol (dH=${stats.deltaHKcal}, dS=${stats.deltaSEu})`);
    lines.push(`REMARK 200 TOTAL H-BOND : ${stats.hBonds}`);

    let atomSerial = 1;
    const chainALines: string[] = [];
    const chainBLines: string[] = [];
    const hetLines: string[] = [];
    const conectMap = new Map<number, number[]>();

    const addBond = (a: number, b: number) => {
        if (!conectMap.has(a)) conectMap.set(a, []);
        if (!conectMap.has(b)) conectMap.set(b, []);
        conectMap.get(a)!.push(b);
        conectMap.get(b)!.push(a);
    };

    const nPairs = cleanSeq.length;
    const midIdx = Math.floor(nPairs / 2);

    let accumZ = -(nPairs / 2) * riseAngstrom;
    let accumAngle = 0;

    // 30° kink rotation frame for thymine dimer CPD lesion above midIdx
    const kinkAngle = Math.PI / 6; // 30 degrees
    const cosKink = Math.cos(kinkAngle);
    const sinKink = Math.sin(kinkAngle);
    let kinkOriginZ = 0;

    const applyKink = (x: number, y: number, z: number, shouldBend: boolean): [number, number, number] => {
        if (!shouldBend) return [x, y, z];
        const dz = z - kinkOriginZ;
        const bx = x * cosKink + dz * sinKink;
        const bz = -x * sinKink + dz * cosKink + kinkOriginZ;
        return [bx, y, bz];
    };

    const transformLocalAtom = (
        localX: number,
        localY: number,
        localZ: number,
        originX: number,
        originY: number,
        originZ: number,
        dirX: number,
        dirY: number,
        strandSign: number
    ): [number, number, number] => {
        // Proper right-handed dyad basis (rotation, NOT mirror reflection!)
        const rightX = -dirY * strandSign;
        const rightY = dirX * strandSign;
        const zOff = strandSign > 0 ? localY : -localY;
        return [
            originX + rightX * localX + dirX * localZ,
            originY + rightY * localX + dirY * localZ,
            originZ + zOff
        ];
    };

    const getNucleotideTemplate = (base: string, isMethylatedC: boolean) => {
        const isPurine = base === 'A' || base === 'G';
        const atoms: Array<{ name: string; el: string; x: number; y: number; z: number }> = [
            { name: 'P', el: 'P', x: 0.0, y: 0.85, z: -0.75 },      // 0
            { name: 'OP1', el: 'O', x: -0.95, y: 1.35, z: -1.35 },  // 1
            { name: 'OP2', el: 'O', x: 0.95, y: 1.35, z: -1.35 },   // 2
            { name: "O5'", el: 'O', x: 0.32, y: 0.24, z: -0.12 },   // 3
            { name: "C5'", el: 'C', x: 0.52, y: 0.10, z: 0.34 },    // 4
            { name: "C4'", el: 'C', x: 0.56, y: -0.10, z: 0.86 },   // 5
            { name: "O4'", el: 'O', x: -0.52, y: 0.0, z: 1.46 },    // 6
            { name: "C3'", el: 'C', x: 1.32, y: -0.20, z: 1.24 },   // 7
            { name: "O3'", el: 'O', x: 1.85, y: -0.82, z: 0.95 },   // 8
            { name: "C2'", el: 'C', x: 0.98, y: 0.32, z: 2.16 },    // 9
            { name: "C1'", el: 'C', x: -0.28, y: 0.0, z: 2.48 }     // 10
        ];
        const bonds: Array<[number, number]> = [
            [0, 1], [0, 2], [0, 3], [3, 4], [4, 5], [5, 6], [6, 10],
            [5, 7], [7, 8], [7, 9], [9, 10]
        ];

        if (isPurine) {
            const o = atoms.length;
            atoms.push(
                { name: 'N9', el: 'N', x: 0.0, y: 0.0, z: 3.48 },    // o+0
                { name: 'C8', el: 'C', x: -1.22, y: 0.0, z: 4.25 },  // o+1
                { name: 'N7', el: 'N', x: -0.78, y: 0.0, z: 5.56 },  // o+2
                { name: 'C5', el: 'C', x: 0.72, y: 0.0, z: 5.56 },   // o+3
                { name: 'C6', el: 'C', x: -0.12, y: 0.0, z: 6.92 },  // o+4
                { name: 'N1', el: 'N', x: 0.88, y: 0.0, z: 7.98 },   // o+5
                { name: 'C2', el: 'C', x: 2.40, y: 0.0, z: 7.64 },   // o+6
                { name: 'N3', el: 'N', x: 2.58, y: 0.0, z: 6.20 },   // o+7
                { name: 'C4', el: 'C', x: 1.14, y: 0.0, z: 4.25 }    // o+8
            );
            bonds.push(
                [10, o], [o, o + 1], [o + 1, o + 2], [o + 2, o + 3], [o + 3, o + 8], [o + 8, o],
                [o + 3, o + 4], [o + 4, o + 5], [o + 5, o + 6], [o + 6, o + 7], [o + 7, o + 8]
            );
            if (base === 'A') {
                atoms.push({ name: 'N6', el: 'N', x: -0.98, y: 0.0, z: 7.88 });
                bonds.push([o + 4, o + 9]);
            } else {
                atoms.push({ name: 'O6', el: 'O', x: -0.98, y: 0.0, z: 7.88 });
                atoms.push({ name: 'N2', el: 'N', x: 3.22, y: 0.0, z: 8.52 });
                bonds.push([o + 4, o + 9], [o + 6, o + 10]);
            }
        } else {
            const o = atoms.length;
            atoms.push(
                { name: 'N1', el: 'N', x: 0.0, y: 0.0, z: 3.48 },    // o+0
                { name: 'C6', el: 'C', x: -1.26, y: 0.0, z: 4.25 },  // o+1
                { name: 'C5', el: 'C', x: -1.26, y: 0.0, z: 5.76 },  // o+2
                { name: 'C4', el: 'C', x: 0.0, y: 0.0, z: 6.56 },    // o+3
                { name: 'N3', el: 'N', x: 1.26, y: 0.0, z: 5.76 },   // o+4
                { name: 'C2', el: 'C', x: 1.26, y: 0.0, z: 4.25 },   // o+5
                { name: 'O2', el: 'O', x: 2.28, y: 0.0, z: 3.78 }    // o+6
            );
            bonds.push(
                [10, o], [o, o + 1], [o + 1, o + 2], [o + 2, o + 3], [o + 3, o + 4], [o + 4, o + 5], [o + 5, o],
                [o + 5, o + 6]
            );
            if (base === 'T') {
                atoms.push({ name: 'O4', el: 'O', x: -0.18, y: 0.0, z: 7.68 });
                atoms.push({ name: 'C7', el: 'C', x: -2.42, y: 0.0, z: 6.40 });
                bonds.push([o + 3, o + 7], [o + 2, o + 8]);
            } else {
                atoms.push({ name: 'N4', el: 'N', x: -0.18, y: 0.0, z: 7.68 });
                bonds.push([o + 3, o + 7]);
                if (isMethylatedC) {
                    atoms.push({ name: 'CM5', el: 'C', x: -2.48, y: 0.0, z: 6.42 });
                    bonds.push([o + 2, o + 8]);
                }
            }
        }

        return { atoms, bonds };
    };

    let prevAO3Serial: number | null = null;
    let prevBPSerial: number | null = null;
    let hetResSeq = nPairs + 1;
    let cpdPrevC5: number | null = null;
    let cpdPrevC6: number | null = null;

    for (let i = 0; i < nPairs; i++) {
        let b1 = cleanSeq[i];
        let b2 = COMPLEMENT_MAP[b1] || 'T';
        if (condition === 'thymine_dimer' && (i === midIdx || i === midIdx - 1)) {
            b1 = 'T';
            b2 = 'A';
        }

        let stepZ = riseAngstrom;
        let stepAngle = conf.angleStep;
        let localR = radiusAngstrom;

        if (conf.zigzag) {
            localR += i % 2 === 0 ? 0.75 : -0.75;
        }
        if (condition === 'intercalation' && i === midIdx) {
            const interZ = accumZ + stepZ * 0.9;
            // Aromatic intercalator HETATM ligand (simplified phenanthridinium core)
            const ligandOffsets: Array<[string, number, number, string]> = [
                ['C1', -2.4, 0.0, 'C'], ['C2', -1.2, 1.2, 'C'], ['C3', 0.0, 1.2, 'C'],
                ['C4', 1.2, 1.2, 'C'], ['C5', 2.4, 0.0, 'C'], ['C6', 1.2, -1.2, 'C'],
                ['N7', 0.0, -1.2, 'N'], ['C8', -1.2, -1.2, 'C']
            ];
            const ligBase = atomSerial;
            ligandOffsets.forEach(([nm, lx, ly, el]) => {
                hetLines.push(formatPdbRecord('HETATM', atomSerial++, nm, 'ETH', 'C', hetResSeq, lx, ly, interZ, el, 24.0));
            });
            for (let k = 0; k < ligandOffsets.length; k++) {
                addBond(ligBase + k, ligBase + ((k + 1) % ligandOffsets.length));
            }
            hetResSeq++;
            stepZ *= 2.0;
            stepAngle -= 0.45;
        }

        accumZ += stepZ;
        accumAngle += stepAngle;

        if (condition === 'thymine_dimer' && i === midIdx) {
            kinkOriginZ = accumZ;
        }
        const shouldBend = condition === 'thymine_dimer' && i >= midIdx;

        const theta1 = accumAngle;
        const theta2 = theta1 + conf.majorMinorOffset;
        const x1 = Math.cos(theta1) * localR;
        const y1 = Math.sin(theta1) * localR;
        const x2 = Math.cos(theta2) * localR;
        const y2 = Math.sin(theta2) * localR;

        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;
        const l1 = Math.hypot(cx - x1, cy - y1) || 1;
        const l2 = Math.hypot(cx - x2, cy - y2) || 1;

        // Chain A (5' -> 3')
        const isMeth1 = condition === 'methylation' && b1 === 'C';
        const resName1 = isMeth1 ? '5CM' : `D${b1}`;
        const tpl1 = getNucleotideTemplate(b1, isMeth1);
        const startA = atomSerial;
        let currAO3Serial = startA + 8;
        let currAPSerial = startA;
        for (const a of tpl1.atoms) {
            const [rx, ry, rz] = transformLocalAtom(a.x, a.y, a.z, x1, y1, accumZ, (cx - x1) / l1, (cy - y1) / l1, 1);
            const [wx, wy, wz] = applyKink(rx, ry, rz, shouldBend);
            chainALines.push(
                formatPdbRecord(isMeth1 ? 'HETATM' : 'ATOM  ', atomSerial++, a.name, resName1, 'A', i + 1, wx, wy, wz, a.el)
            );
        }
        for (const [u, v] of tpl1.bonds) addBond(startA + u, startA + v);
        if (prevAO3Serial !== null) addBond(prevAO3Serial, currAPSerial);
        prevAO3Serial = currAO3Serial;

        if (condition === 'thymine_dimer' && i === midIdx - 1) {
            cpdPrevC6 = startA + 12;
            cpdPrevC5 = startA + 13;
        } else if (condition === 'thymine_dimer' && i === midIdx && cpdPrevC5 && cpdPrevC6) {
            addBond(cpdPrevC6, startA + 12);
            addBond(cpdPrevC5, startA + 13);
        }

        // Chain B (3' -> 5' antiparallel)
        const isMeth2 = condition === 'methylation' && b2 === 'C';
        const resName2 = isMeth2 ? '5CM' : `D${b2}`;
        const tpl2 = getNucleotideTemplate(b2, isMeth2);
        const startB = atomSerial;
        let currBPSerial = startB;
        let currBO3Serial = startB + 8;
        for (const a of tpl2.atoms) {
            const [rx, ry, rz] = transformLocalAtom(a.x, a.y, a.z, x2, y2, accumZ, (cx - x2) / l2, (cy - y2) / l2, -1);
            const [wx, wy, wz] = applyKink(rx, ry, rz, shouldBend);
            chainBLines.push(
                formatPdbRecord(isMeth2 ? 'HETATM' : 'ATOM  ', atomSerial++, a.name, resName2, 'B', nPairs - i, wx, wy, wz, a.el)
            );
        }
        for (const [u, v] of tpl2.bonds) addBond(startB + u, startB + v);
        if (prevBPSerial !== null) addBond(currBO3Serial, prevBPSerial);
        prevBPSerial = currBPSerial;

        // Optional Mg2+ counterions and spine of hydration water records
        if (showIons && i % 2 === 0) {
            const [mx, my, mz] = applyKink(x1 * 1.24, y1 * 1.24, accumZ, shouldBend);
            hetLines.push(formatPdbRecord('HETATM', atomSerial++, 'MG', 'MG', 'W', hetResSeq++, mx, my, mz, 'MG', 32.0));
            const [wx, wy, wz] = applyKink(cx * 0.42, cy * 0.42, accumZ, shouldBend);
            hetLines.push(formatPdbRecord('HETATM', atomSerial++, 'O', 'HOH', 'W', hetResSeq++, wx, wy, wz, 'O', 28.0));
        }
    }

    lines.push(...chainALines);
    lines.push(`TER   ${String(atomSerial++).padStart(5, ' ')}      D${cleanSeq[nPairs - 1]} A${String(nPairs).padStart(4, ' ')}`);
    lines.push(...chainBLines);
    lines.push(`TER   ${String(atomSerial++).padStart(5, ' ')}      D${COMPLEMENT_MAP[cleanSeq[nPairs - 1]] || 'T'} B   1`);
    lines.push(...hetLines);
    lines.push(...formatConectLines(conectMap));
    lines.push('END                                                                             ');

    return lines.join('\n') + '\n';
}

export function generateMetricsCsvContent(
    sequence: string,
    conformation: ConformationType,
    condition: MolecularConditionType,
    stats: SequenceStats
): string {
    const cleanSeq = sanitizeSequence(sequence);
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;

    const rows: string[] = [];
    rows.push(
        [
            'Pair_Index',
            'Strand_1_5to3',
            'Strand_2_3to5',
            'Base_Pair_Type',
            'Purine_Pyrimidine_Class',
            'Hydrogen_Bonds',
            'Local_Melt_Prob',
            'Conformation',
            'Condition',
            'Axial_Rise_Angstrom',
            'Cumulative_Z_Angstrom',
            'Helical_Twist_Deg',
            'Global_GC_Percent',
            'Global_Tm_C',
            'DeltaG_37C_kcal_mol',
            'Na_mM',
            'Mg_mM'
        ].join(',')
    );

    for (let i = 0; i < cleanSeq.length; i++) {
        const b1 = cleanSeq[i];
        const b2 = COMPLEMENT_MAP[b1] || 'T';
        const isGC = b1 === 'G' || b1 === 'C';
        const ringClass = b1 === 'A' || b1 === 'G' ? 'Purine-Pyrimidine' : 'Pyrimidine-Purine';
        const zAngstrom = ((i + 1) * conf.riseAngstrom).toFixed(2);
        const meltP = (stats.pairMeltProbabilities[i] ?? 0).toFixed(3);

        rows.push(
            [
                i + 1,
                b1,
                b2,
                `${b1}-${b2}`,
                ringClass,
                isGC ? 3 : 2,
                meltP,
                `${conformation}-DNA`,
                condition,
                conf.riseAngstrom.toFixed(2),
                zAngstrom,
                conf.twistDeg.toFixed(2),
                stats.gcPercent,
                stats.tmCelsius,
                stats.deltaG37Kcal,
                stats.saltNaMm,
                stats.mgMm
            ].join(',')
        );
    }

    return rows.join('\n') + '\n';
}

export function generateMetricsJsonContent(
    sequence: string,
    conformation: ConformationType,
    condition: MolecularConditionType,
    stats: SequenceStats
): string {
    const cleanSeq = sanitizeSequence(sequence);
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;
    const complement3to5 = cleanSeq
        .split('')
        .map(b => COMPLEMENT_MAP[b] || 'T')
        .join('');

    const payload = {
        metadata: {
            generator: 'GEN-OS 3D BIO-CORE v2.0 Crystallographic Suite',
            exportedAt: new Date().toISOString()
        },
        structure: {
            conformation: `${conformation}-DNA`,
            conformationName: conf.name,
            twistDegPerBp: conf.twistDeg,
            bpPerTurn: conf.bpPerTurn,
            condition,
            conditionDescription: CONDITION_LABELS[condition],
            crystallographicMetrics: conf.metrics
        },
        thermodynamics: {
            method: stats.tmMethod,
            lengthBp: stats.length,
            gcContent: stats.gcPercent,
            meltingTemperatureTmC: stats.tmCelsius,
            deltaH_kcal_mol: stats.deltaHKcal,
            deltaS_cal_molK: stats.deltaSEu,
            deltaG37_kcal_mol: stats.deltaG37Kcal,
            molecularWeightKda: stats.molecularWeightKda,
            totalHydrogenBonds: stats.hBonds,
            saltNaMm: stats.saltNaMm,
            mgMm: stats.mgMm,
            fractionDenaturedAtTemp: stats.fractionDenaturedAtTemp,
            senseStrand5to3: cleanSeq,
            antisenseStrand3to5: complement3to5
        },
        basePairs: cleanSeq.split('').map((b1, idx) => {
            const b2 = COMPLEMENT_MAP[b1] || 'T';
            const isGC = b1 === 'G' || b1 === 'C';
            return {
                index: idx + 1,
                senseBase: b1,
                antisenseBase: b2,
                pairNotation: isGC ? `${b1}≡${b2}` : `${b1}=${b2}`,
                hydrogenBonds: isGC ? 3 : 2,
                localMeltProbability: stats.pairMeltProbabilities[idx] ?? 0,
                zCoordinateAngstrom: Number(((idx + 1) * conf.riseAngstrom).toFixed(2)),
                helicalTwistDeg: Number(((idx + 1) * conf.twistDeg).toFixed(2))
            };
        })
    };

    return JSON.stringify(payload, null, 2);
}
