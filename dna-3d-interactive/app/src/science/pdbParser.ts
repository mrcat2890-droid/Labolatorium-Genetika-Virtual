import { ParsedPdbStructure, PdbAtomRecord } from '../types/dna';

const THREE_TO_ONE_NA: Record<string, string> = {
    DA: 'A', A: 'A', ADE: 'A',
    DT: 'T', T: 'T', THY: 'T',
    DG: 'G', G: 'G', GUA: 'G',
    DC: 'C', C: 'C', CYT: 'C',
    DU: 'U', U: 'U', URA: 'U'
};

const COVALENT_RADII: Record<string, number> = {
    H: 0.35,
    C: 0.77,
    N: 0.74,
    O: 0.73,
    P: 1.07,
    S: 1.02,
    MG: 1.3
};

const DEFAULT_PARTIAL_CHARGE: Record<string, number> = {
    P: 0.5,
    O: -0.55,
    N: -0.25,
    C: 0.05,
    H: 0.22,
    MG: 2.0
};

function inferElement(atomName: string, explicitEl: string): string {
    const cleanEl = explicitEl.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (cleanEl) return cleanEl;
    const stripped = atomName.trim().toUpperCase().replace(/[0-9'"]/g, '');
    if (stripped.startsWith('MG')) return 'MG';
    if (stripped.startsWith('NA')) return 'NA';
    if (stripped.startsWith('CL')) return 'CL';
    return stripped.slice(0, 1) || 'C';
}

/**
 * Parses a real Protein Data Bank (.pdb) text file into normalized atomic records,
 * covalent bonds (via CONECT records or distance-based bonding fallback), chains,
 * sequence, and bounding sphere centered at (0, 0, 0).
 */
export function parsePdbText(
    rawText: string,
    fallbackId = 'CUSTOM',
    source: 'file' | 'rcsb' = 'file'
): ParsedPdbStructure {
    const lines = rawText.split(/\r?\n/);
    const atoms: PdbAtomRecord[] = [];
    const serialToIdx = new Map<number, number>();
    const bonds: Array<[number, number]> = [];
    const seenBonds = new Set<string>();
    const chainSet = new Set<string>();
    const residueSeen = new Set<string>();
    const chainASeq: string[] = [];

    let id = fallbackId;
    let title = '';
    let hetatmCount = 0;

    for (const line of lines) {
        if (line.startsWith('HEADER')) {
            const headerId = line.slice(62, 66).trim();
            if (headerId) id = headerId;
        } else if (line.startsWith('TITLE ')) {
            title += (title ? ' ' : '') + line.slice(10).trim();
        } else if (line.startsWith('ATOM  ') || line.startsWith('HETATM')) {
            const isHetatm = line.startsWith('HETATM');
            const serial = parseInt(line.slice(6, 11).trim(), 10);
            const name = line.slice(12, 16).trim();
            const altLoc = line.slice(16, 17).trim();
            if (altLoc && altLoc !== 'A' && altLoc !== '1') continue; // avoid duplicate alt conformations

            const resName = line.slice(17, 20).trim().toUpperCase();
            const chainId = (line.slice(21, 22).trim() || 'A').toUpperCase();
            const resSeq = parseInt(line.slice(22, 26).trim(), 10) || 1;
            const x = parseFloat(line.slice(30, 38).trim());
            const y = parseFloat(line.slice(38, 46).trim());
            const z = parseFloat(line.slice(46, 54).trim());
            if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

            const bFactor = parseFloat(line.slice(60, 66).trim()) || 0;
            const element = inferElement(name, line.slice(76, 78));

            // Estimate partial charge for electrostatic coloring
            let charge = DEFAULT_PARTIAL_CHARGE[element] ?? 0;
            if (element === 'O' && (name === 'OP1' || name === 'OP2' || name === 'O1P' || name === 'O2P')) {
                charge = -0.85;
            } else if (element === 'P') {
                charge = 0.65;
            } else if (element === 'N' && (name === 'N6' || name === 'N4' || name === 'N2')) {
                charge = 0.15;
            }

            if (isHetatm) hetatmCount++;
            chainSet.add(chainId);

            const resKey = `${chainId}:${resSeq}:${resName}`;
            if (!residueSeen.has(resKey)) {
                residueSeen.add(resKey);
                if (chainId === (Array.from(chainSet)[0] || 'A') && THREE_TO_ONE_NA[resName]) {
                    chainASeq.push(THREE_TO_ONE_NA[resName]);
                }
            }

            const idx = atoms.length;
            if (Number.isFinite(serial)) serialToIdx.set(serial, idx);

            atoms.push({
                serial: Number.isFinite(serial) ? serial : idx + 1,
                name,
                resName,
                chainId,
                resSeq,
                x,
                y,
                z,
                element,
                isHetatm,
                bFactor,
                charge
            });
        } else if (line.startsWith('CONECT')) {
            const originSerial = parseInt(line.slice(6, 11).trim(), 10);
            const originIdx = serialToIdx.get(originSerial);
            if (originIdx === undefined) continue;
            for (let col = 11; col + 5 <= Math.min(line.length, 31); col += 5) {
                const targetSerial = parseInt(line.slice(col, col + 5).trim(), 10);
                const targetIdx = serialToIdx.get(targetSerial);
                if (targetIdx === undefined || targetIdx === originIdx) continue;
                const key = originIdx < targetIdx ? `${originIdx}-${targetIdx}` : `${targetIdx}-${originIdx}`;
                if (!seenBonds.has(key)) {
                    seenBonds.add(key);
                    bonds.push([originIdx, targetIdx]);
                }
            }
        }
    }

    if (atoms.length === 0) {
        throw new Error('Tidak ditemukan data koordinat atom (ATOM/HETATM) yang valid pada berkas PDB.');
    }

    // Limit extreme solvent crystal clouds to keep mobile GPUs responsive
    const cappedAtoms = atoms.length > 5000 ? atoms.filter(a => !a.isHetatm || a.resName !== 'HOH').slice(0, 5000) : atoms;
    const isCapped = cappedAtoms !== atoms;
    const activeBonds = isCapped ? [] : bonds;

    // Infer covalent bonds from inter-atomic distances if CONECT records are missing/sparse
    if (activeBonds.length < Math.floor(cappedAtoms.length * 0.4) && cappedAtoms.length <= 3200) {
        // Spatial hash grid for O(N) bond inference instead of O(N^2)
        const cellSize = 2.15;
        const grid = new Map<string, number[]>();
        const keyOf = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;

        for (let i = 0; i < cappedAtoms.length; i++) {
            const a = cappedAtoms[i];
            if (a.resName === 'HOH') continue;
            const k = keyOf(Math.floor(a.x / cellSize), Math.floor(a.y / cellSize), Math.floor(a.z / cellSize));
            let bucket = grid.get(k);
            if (!bucket) {
                bucket = [];
                grid.set(k, bucket);
            }
            bucket.push(i);
        }

        const bondSet = new Set<string>();
        for (let i = 0; i < cappedAtoms.length; i++) {
            const a = cappedAtoms[i];
            if (a.resName === 'HOH') continue;
            const cx = Math.floor(a.x / cellSize);
            const cy = Math.floor(a.y / cellSize);
            const cz = Math.floor(a.z / cellSize);
            const rA = COVALENT_RADII[a.element] ?? 0.77;

            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dz = -1; dz <= 1; dz++) {
                        const bucket = grid.get(keyOf(cx + dx, cy + dy, cz + dz));
                        if (!bucket) continue;
                        for (const j of bucket) {
                            if (j <= i) continue;
                            const b = cappedAtoms[j];
                            if (b.chainId !== a.chainId && Math.abs(b.resSeq - a.resSeq) > 1) continue;
                            const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
                            const maxLen = (rA + (COVALENT_RADII[b.element] ?? 0.77)) * 1.24;
                            if (d >= 0.45 && d <= maxLen) {
                                const bk = `${i}-${j}`;
                                if (!bondSet.has(bk)) {
                                    bondSet.add(bk);
                                    activeBonds.push([i, j]);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Compute centroid & bounding radius (to normalize into the 3D scene viewport cleanly)
    let sx = 0, sy = 0, sz = 0;
    for (const a of cappedAtoms) {
        sx += a.x;
        sy += a.y;
        sz += a.z;
    }
    const cx = sx / cappedAtoms.length;
    const cy = sy / cappedAtoms.length;
    const cz = sz / cappedAtoms.length;

    let maxR = 1;
    for (const a of cappedAtoms) {
        const d = Math.hypot(a.x - cx, a.y - cy, a.z - cz);
        if (d > maxR) maxR = d;
    }

    return {
        id,
        title: title.trim() || `Struktur PDB ${id}`,
        atoms: cappedAtoms,
        bonds: activeBonds,
        chains: Array.from(chainSet),
        sequence: chainASeq.join('') || 'ATGC',
        residueCount: residueSeen.size,
        hetatmCount,
        center: [cx, cy, cz],
        radius: maxR,
        source
    };
}

/**
 * Fetches an experimental PDB entry directly from RCSB PDB on user action.
 */
export async function fetchRcsbPdb(pdbId: string): Promise<ParsedPdbStructure> {
    const cleanId = pdbId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanId.length !== 4) {
        throw new Error('ID RCSB PDB harus terdiri dari 4 karakter (contoh: 1BNA, 1ZEW, 4OCB).');
    }
    const res = await fetch(`https://files.rcsb.org/download/${cleanId}.pdb`);
    if (!res.ok) {
        throw new Error(`Gagal mengunduh PDB ${cleanId} dari RCSB (HTTP ${res.status}).`);
    }
    const text = await res.text();
    return parsePdbText(text, cleanId, 'rcsb');
}

export const CURATED_RCSB_ENTRIES = [
    { id: '1BNA', label: '1BNA · B-DNA Dodekamer' },
    { id: '1D66', label: '1D66 · Kompleks DNA-GAL4' },
    { id: '1ZF1', label: '1ZF1 · A-DNA / Dupleks' },
    { id: '1DCG', label: '1DCG · Z-DNA Heksamer' }
];
