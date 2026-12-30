import type { ParsedPdbStructure, PdbAtomRecord } from '../types/chromosome.ts';

export interface CuratedPdbEntry {
  id: string;
  label: string;
  subtitle: string;
  reference: string;
}

/**
 * Verified human cytogenetic PDB structures only (Luger 1997; Tachiwana 2011).
 */
export const CURATED_RCSB_ENTRIES: CuratedPdbEntry[] = [
  {
    id: '1AOI',
    label: '1AOI · Nukleosom',
    subtitle: 'Partikel inti 11 nm (H2A/H2B/H3/H4 + DNA)',
    reference: 'Luger et al. (1997)',
  },
  {
    id: '3AN2',
    label: '3AN2 · CENP-A',
    subtitle: 'Nukleosom varian sentromer manusia',
    reference: 'Tachiwana et al. (2011)',
  },
];

export const CPK_ELEMENT_COLORS: Record<string, number> = {
  C: 0x64748b,
  N: 0x3b82f6,
  O: 0xef4444,
  P: 0xf59e0b,
  S: 0xeab308,
  H: 0xe2e8f0,
  MG: 0x10b981,
  ZN: 0xa78bfa,
};

function inferElement(atomName: string, explicitEl: string): string {
  const clean = explicitEl.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (clean) return clean;
  const stripped = atomName.trim().toUpperCase().replace(/[0-9'"]/g, '');
  if (stripped.startsWith('MG')) return 'MG';
  if (stripped.startsWith('ZN')) return 'ZN';
  return stripped.slice(0, 1) || 'C';
}

const MAX_RENDERED_ATOMS = 4200;

/**
 * Parses a Protein Data Bank (.pdb) file into normalized centered atoms ready for
 * a single high-performance Three.js InstancedMesh (smooth on mobile & desktop).
 */
export function parsePdbText(
  rawText: string,
  fallbackId = 'CUSTOM',
  source: 'file' | 'rcsb' = 'file',
): ParsedPdbStructure {
  const lines = rawText.split(/\r?\n/);
  const rawAtoms: PdbAtomRecord[] = [];
  const chainSet = new Set<string>();
  let id = fallbackId;
  let title = '';

  for (const line of lines) {
    if (line.startsWith('HEADER')) {
      const h = line.slice(62, 66).trim();
      if (h) id = h;
    } else if (line.startsWith('TITLE ')) {
      title += (title ? ' ' : '') + line.slice(10).trim();
    } else if (line.startsWith('ATOM  ') || line.startsWith('HETATM')) {
      const altLoc = line.slice(16, 17).trim();
      if (altLoc && altLoc !== 'A' && altLoc !== '1') continue;
      const x = parseFloat(line.slice(30, 38).trim());
      const y = parseFloat(line.slice(38, 46).trim());
      const z = parseFloat(line.slice(46, 54).trim());
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      const serial = parseInt(line.slice(6, 11).trim(), 10) || rawAtoms.length + 1;
      const name = line.slice(12, 16).trim();
      const resName = line.slice(17, 20).trim().toUpperCase();
      const chainId = (line.slice(21, 22).trim() || 'A').toUpperCase();
      const resSeq = parseInt(line.slice(22, 26).trim(), 10) || 1;
      const element = inferElement(name, line.slice(76, 78));
      if (element === 'H') continue; // omit hydrogens for clean macro clarity
      chainSet.add(chainId);
      rawAtoms.push({
        serial,
        name,
        resName,
        chainId,
        resSeq,
        x,
        y,
        z,
        element,
        isHetatm: line.startsWith('HETATM'),
      });
    }
  }

  if (rawAtoms.length === 0) {
    throw new Error('File .PDB tidak memuat koordinat ATOM/HETATM yang valid.');
  }

  // Prioritize backbone (CA, P, O3', C1') or evenly stride large macromolecular crystals
  let atoms = rawAtoms;
  if (rawAtoms.length > MAX_RENDERED_ATOMS) {
    const stride = Math.ceil(rawAtoms.length / MAX_RENDERED_ATOMS);
    atoms = rawAtoms.filter((a, i) => a.name === 'CA' || a.name === 'P' || i % stride === 0);
  }

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const a of atoms) {
    cx += a.x;
    cy += a.y;
    cz += a.z;
  }
  cx /= atoms.length;
  cy /= atoms.length;
  cz /= atoms.length;

  let maxR = 1;
  for (const a of atoms) {
    a.x -= cx;
    a.y -= cy;
    a.z -= cz;
    const r = Math.hypot(a.x, a.y, a.z);
    if (r > maxR) maxR = r;
  }

  const targetRadius = 11.5;
  const scaleFactor = targetRadius / maxR;
  for (const a of atoms) {
    a.x *= scaleFactor;
    a.y *= scaleFactor;
    a.z *= scaleFactor;
  }

  return {
    id,
    title: title || `Struktur Kristal ${id}`,
    source,
    atoms,
    chains: Array.from(chainSet),
    rawAtomCount: rawAtoms.length,
    sampledAtomCount: atoms.length,
    scaleFactor,
    angstromPerUnit: 1 / scaleFactor,
  };
}

export async function fetchRcsbPdb(pdbId: string): Promise<ParsedPdbStructure> {
  const cleanId = pdbId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{4}$/.test(cleanId)) {
    throw new Error('ID RCSB PDB harus terdiri dari 4 karakter alfanumerik (contoh: 1AOI).');
  }
  const res = await fetch(`https://files.rcsb.org/download/${cleanId}.pdb`);
  if (!res.ok) {
    throw new Error(`Struktur ${cleanId} tidak ditemukan di RCSB PDB (HTTP ${res.status}).`);
  }
  const text = await res.text();
  return parsePdbText(text, cleanId, 'rcsb');
}
