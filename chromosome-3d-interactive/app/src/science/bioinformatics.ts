export interface ChromatinProteinRef {
  id: string;
  symbol: string;
  fullName: string;
  role: string;
  uniprotId: string;
  pdbId?: string;
  reference: string;
  uniprotUrl: string;
  pdbUrl?: string;
}

/**
 * Scientifically verified human chromatin & chromosome-architecture references.
 * External UniProt/PDB metadata is fetched ON DEMAND only (never on initial page load)
 * and cached locally with a 24-hour TTL for offline resilience.
 */
export const CHROMATIN_PROTEINS: ChromatinProteinRef[] = [
  {
    id: 'cenpa',
    symbol: 'CENP-A',
    fullName: 'Centromere protein A (varian histon H3)',
    role: 'Penanda epigenetik sentromer & landasan perakitan kinetokor',
    uniprotId: 'P49450',
    pdbId: '3AN2',
    reference: 'Tachiwana et al., Nature (2011)',
    uniprotUrl: 'https://www.uniprot.org/uniprotkb/P49450',
    pdbUrl: 'https://www.rcsb.org/structure/3AN2',
  },
  {
    id: 'terf2',
    symbol: 'TRF2 (TERF2)',
    fullName: 'Telomeric repeat-binding factor 2',
    role: 'Inti shelterin pelindung telomer T-loop dari fusi ujung kromosom',
    uniprotId: 'Q15554',
    reference: 'UniProtKB TERF2_HUMAN',
    uniprotUrl: 'https://www.uniprot.org/uniprotkb/Q15554',
  },
  {
    id: 'smc2',
    symbol: 'SMC2',
    fullName: 'Structural maintenance of chromosomes 2',
    role: 'Subunit inti kondensin I/II pembentuk lup bersarang metafase',
    uniprotId: 'O95347',
    reference: 'Gibcus et al., Science (2018); UniProtKB',
    uniprotUrl: 'https://www.uniprot.org/uniprotkb/O95347',
  },
  {
    id: 'ncp',
    symbol: 'Nukleosom (H2A–H4)',
    fullName: 'Nucleosome core particle (~146 bp DNA)',
    role: 'Unit dasar pengemasan kromatin ~10–11 nm (oktamer histon)',
    uniprotId: 'P68431',
    pdbId: '1AOI',
    reference: 'Luger et al., Nature (1997) · 2,8 Å',
    uniprotUrl: 'https://www.uniprot.org/uniprotkb/P68431',
    pdbUrl: 'https://www.rcsb.org/structure/1AOI',
  },
];

export interface LiveProteinAnnotation {
  uniprotId: string;
  proteinName: string;
  sequenceLength: number | null;
  source: 'live' | 'cache';
  fetchedAt: number;
}

const CACHE_PREFIX = 'kromo_lab_uniprot_ttl_';
export const UNIPROT_TTL_MS = 24 * 60 * 60 * 1000;

export function readCachedAnnotation(
  uniprotId: string,
  now = Date.now(),
): LiveProteinAnnotation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + uniprotId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveProteinAnnotation;
    if (now - parsed.fetchedAt > UNIPROT_TTL_MS) return null;
    return { ...parsed, source: 'cache' };
  } catch {
    return null;
  }
}

export async function fetchUniProtSummary(uniprotId: string): Promise<LiveProteinAnnotation> {
  const cached = readCachedAnnotation(uniprotId);
  if (cached) return cached;

  const res = await fetch(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(uniprotId)}.json`);
  if (!res.ok) {
    throw new Error(`UniProt HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    proteinDescription?: { recommendedName?: { fullName?: { value?: string } } };
    sequence?: { length?: number };
  };
  const entry: LiveProteinAnnotation = {
    uniprotId,
    proteinName:
      json.proteinDescription?.recommendedName?.fullName?.value || `UniProt ${uniprotId}`,
    sequenceLength: typeof json.sequence?.length === 'number' ? json.sequence.length : null,
    source: 'live',
    fetchedAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CACHE_PREFIX + uniprotId, JSON.stringify(entry));
    } catch {
      // ignore storage quota errors
    }
  }
  return entry;
}
