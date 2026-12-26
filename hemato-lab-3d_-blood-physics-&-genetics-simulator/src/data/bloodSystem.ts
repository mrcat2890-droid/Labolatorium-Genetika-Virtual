export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type AboGenotype = 'IAIA' | 'IAi' | 'IBIB' | 'IBi' | 'IAIB' | 'ii';
export type RhGenotype = 'DD' | 'Dd' | 'dd';

export interface BloodTypeSpec {
  type: BloodType;
  aboPheno: 'A' | 'B' | 'AB' | 'O';
  rh: '+' | '-';
  antigens: ('A' | 'B' | 'D')[];
  antibodies: ('Anti-A' | 'Anti-B')[];
  canFormAntiD: boolean;
  sugarTerminal: string;
  populationIdPct: number;
  clinicalNote: string;
}

export const BT_ORDER: BloodType[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

export const BLOOD_DATA: Record<BloodType, BloodTypeSpec> = {
  'A+': {
    type: 'A+',
    aboPheno: 'A',
    rh: '+',
    antigens: ['A', 'D'],
    antibodies: ['Anti-B'],
    canFormAntiD: false,
    sugarTerminal: 'N-Acetylgalactosamine (GalNAc) + Polipeptida RhD',
    populationIdPct: 25.4,
    clinicalNote: 'Memiliki glikoprotein Antigen A (GalNAc) dan kanal transmembran RhD. Plasma mengandung pentamer IgM Anti-B.'
  },
  'A-': {
    type: 'A-',
    aboPheno: 'A',
    rh: '-',
    antigens: ['A'],
    antibodies: ['Anti-B'],
    canFormAntiD: true,
    sugarTerminal: 'N-Acetylgalactosamine (GalNAc)',
    populationIdPct: 0.5,
    clinicalNote: 'Memiliki Antigen A tanpa protein RhD. Dapat terimunisasi membentuk IgG Anti-D bila terpapar eritrosit Rh+.'
  },
  'B+': {
    type: 'B+',
    aboPheno: 'B',
    rh: '+',
    antigens: ['B', 'D'],
    antibodies: ['Anti-A'],
    canFormAntiD: false,
    sugarTerminal: 'D-Galactose (Gal) + Polipeptida RhD',
    populationIdPct: 26.8,
    clinicalNote: 'Memiliki residu gula terminal D-Galaktosa (Antigen B) dan protein RhD. Plasma mengandung pentamer IgM Anti-A.'
  },
  'B-': {
    type: 'B-',
    aboPheno: 'B',
    rh: '-',
    antigens: ['B'],
    antibodies: ['Anti-A'],
    canFormAntiD: true,
    sugarTerminal: 'D-Galactose (Gal)',
    populationIdPct: 0.4,
    clinicalNote: 'Memiliki Antigen B tanpa faktor Rhesus D. Sangat langka di populasi Asia Tenggara (<1%).'
  },
  'AB+': {
    type: 'AB+',
    aboPheno: 'AB',
    rh: '+',
    antigens: ['A', 'B', 'D'],
    antibodies: [],
    canFormAntiD: false,
    sugarTerminal: 'GalNAc + D-Galactose + Polipeptida RhD (Kodominan)',
    populationIdPct: 7.9,
    clinicalNote: 'Resipien Universal Eritrosit: mengekspresikan Antigen A, B, dan D secara kodominan tanpa antibodi isoaglutinin plasma.'
  },
  'AB-': {
    type: 'AB-',
    aboPheno: 'AB',
    rh: '-',
    antigens: ['A', 'B'],
    antibodies: [],
    canFormAntiD: true,
    sugarTerminal: 'GalNAc + D-Galactose (Kodominan)',
    populationIdPct: 0.1,
    clinicalNote: 'Golongan darah paling langka. Bebas dari Anti-A dan Anti-B alami, namun sensitif terhadap imunisasi antigen RhD.'
  },
  'O+': {
    type: 'O+',
    aboPheno: 'O',
    rh: '+',
    antigens: ['D'],
    antibodies: ['Anti-A', 'Anti-B'],
    canFormAntiD: false,
    sugarTerminal: 'Prekursor H-Antigen (Fucose) tak termodifikasi + RhD',
    populationIdPct: 38.1,
    clinicalNote: 'Golongan darah terbanyak. Prekursor H-antigen tidak dimodifikasi karena delesi frameshift gen ABO (alel i), tetapi memiliki RhD.'
  },
  'O-': {
    type: 'O-',
    aboPheno: 'O',
    rh: '-',
    antigens: [],
    antibodies: ['Anti-A', 'Anti-B'],
    canFormAntiD: true,
    sugarTerminal: 'H-Antigen dasar saja (Tanpa A, B, maupun RhD)',
    populationIdPct: 0.8,
    clinicalNote: 'Donor Universal Eritrosit Darurat: membran eritrosit bebas dari antigen A, B, dan RhD sehingga aman dari serangan antibodi resipien.'
  }
};

export function isTransfusionCompatible(donor: BloodType, recipient: BloodType): boolean {
  const d = BLOOD_DATA[donor];
  const r = BLOOD_DATA[recipient];
  for (const ag of d.antigens) {
    if (ag === 'A' && r.antibodies.includes('Anti-A')) return false;
    if (ag === 'B' && r.antibodies.includes('Anti-B')) return false;
    if (ag === 'D' && r.rh === '-') return false;
  }
  return true;
}

export function getTransfusionConflicts(donor: BloodType, recipient: BloodType): string[] {
  const d = BLOOD_DATA[donor];
  const r = BLOOD_DATA[recipient];
  const conflicts: string[] = [];
  if (d.antigens.includes('A') && r.antibodies.includes('Anti-A')) {
    conflicts.push('Antigen A (GalNAc) pada eritrosit donor diikat oleh pentamer IgM Anti-A plasma resipien → Aglutinasi & Hemolisis Komplemen C5b-9.');
  }
  if (d.antigens.includes('B') && r.antibodies.includes('Anti-B')) {
    conflicts.push('Antigen B (D-Galaktosa) pada eritrosit donor diikat oleh pentamer IgM Anti-B plasma resipien → Aglutinasi & Hemolisis Intravaskular Akut.');
  }
  if (d.antigens.includes('D') && r.rh === '-') {
    conflicts.push('Antigen Rh(D) pada eritrosit donor memicu aloimunisasi limfosit B resipien Rh− untuk memproduksi IgG Anti-D → Hemolisis Ekstravaskular/Intravaskular.');
  }
  return conflicts;
}

export function aboAlleles(geno: AboGenotype): [string, string] {
  const map: Record<AboGenotype, [string, string]> = {
    IAIA: ['IA', 'IA'],
    IAi: ['IA', 'i'],
    IBIB: ['IB', 'IB'],
    IBi: ['IB', 'i'],
    IAIB: ['IA', 'IB'],
    ii: ['i', 'i']
  };
  return map[geno];
}

export function rhAlleles(geno: RhGenotype): [string, string] {
  return [geno[0], geno[1]];
}

export function aboPhenoFromGeno(g: string): 'A' | 'B' | 'AB' | 'O' {
  const hasA = g.includes('IA');
  const hasB = g.includes('IB');
  if (hasA && hasB) return 'AB';
  if (hasA) return 'A';
  if (hasB) return 'B';
  return 'O';
}

export function rhPhenoFromGeno(g: string): '+' | '-' {
  return g.includes('D') ? '+' : '-';
}

export function sortAboGeno(a1: string, a2: string): AboGenotype {
  const order = ['IA', 'IB', 'i'];
  const arr = [a1, a2].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  return arr.join('') as AboGenotype;
}

export function sortRhGeno(a1: string, a2: string): RhGenotype {
  return [a1, a2].sort().reverse().join('') as RhGenotype;
}

export function formatAlleleMarkup(g: string): string {
  return g.replace(/IA/g, 'Iᴬ').replace(/IB/g, 'Iᴮ');
}

export interface PunnettCell {
  gameteFather: string;
  gameteMother: string;
  genotype: string;
  phenotype: string;
}

export interface InheritanceAnalysis {
  fatherPheno: BloodType;
  motherPheno: BloodType;
  aboCross: PunnettCell[];
  rhCross: PunnettCell[];
  combinedCounts: Record<BloodType, number>;
  sortedProbabilities: { bloodType: BloodType; count: number; percentage: number }[];
  erythroblastosisRisk: {
    hasRisk: boolean;
    fetusRhPosChancePct: number;
    severity: 'NONE' | 'MODERATE' | 'HIGH';
    explanation: string;
  };
}

export function calculateInheritance(
  fatherAbo: AboGenotype,
  fatherRh: RhGenotype,
  motherAbo: AboGenotype,
  motherRh: RhGenotype
): InheritanceAnalysis {
  const fABO = aboAlleles(fatherAbo);
  const mABO = aboAlleles(motherAbo);
  const fRh = rhAlleles(fatherRh);
  const mRh = rhAlleles(motherRh);

  const aboCross: PunnettCell[] = [];
  for (const fa of fABO) {
    for (const ma of mABO) {
      const geno = sortAboGeno(fa, ma);
      aboCross.push({
        gameteFather: fa,
        gameteMother: ma,
        genotype: geno,
        phenotype: aboPhenoFromGeno(geno)
      });
    }
  }

  const rhCross: PunnettCell[] = [];
  for (const fr of fRh) {
    for (const mr of mRh) {
      const geno = sortRhGeno(fr, mr);
      rhCross.push({
        gameteFather: fr,
        gameteMother: mr,
        genotype: geno,
        phenotype: rhPhenoFromGeno(geno)
      });
    }
  }

  const combinedCounts: Record<string, number> = {};
  for (const a of aboCross) {
    for (const r of rhCross) {
      const bt = `${a.phenotype}${r.phenotype}` as BloodType;
      combinedCounts[bt] = (combinedCounts[bt] || 0) + 1;
    }
  }

  const sortedProbabilities = Object.entries(combinedCounts)
    .map(([bt, count]) => ({
      bloodType: bt as BloodType,
      count,
      percentage: (count / 16) * 100
    }))
    .sort((a, b) => b.count - a.count);

  const motherRhPheno = rhPhenoFromGeno(motherRh);
  const fatherHasD = fatherRh.includes('D');
  const rhPosCells = rhCross.filter((c) => c.phenotype === '+').length;
  const fetusRhPosChancePct = (rhPosCells / 4) * 100;

  const hasRisk = motherRhPheno === '-' && fatherHasD;
  let severity: 'NONE' | 'MODERATE' | 'HIGH' = 'NONE';
  if (hasRisk) {
    severity = fatherRh === 'DD' ? 'HIGH' : 'MODERATE';
  }

  return {
    fatherPheno: `${aboPhenoFromGeno(fatherAbo)}${rhPhenoFromGeno(fatherRh)}` as BloodType,
    motherPheno: `${aboPhenoFromGeno(motherAbo)}${rhPhenoFromGeno(motherRh)}` as BloodType,
    aboCross,
    rhCross,
    combinedCounts: combinedCounts as Record<BloodType, number>,
    sortedProbabilities,
    erythroblastosisRisk: {
      hasRisk,
      fetusRhPosChancePct,
      severity,
      explanation: hasRisk
        ? `Ibu memiliki genotipe Rhesus resesif homozigot (dd / Rh−) sedangkan Ayah membawa alel dominan D (${fatherRh}). Terdapat peluang ${fetusRhPosChancePct}% janin bergolongan Rh+. Sensitisasi maternal saat persalinan memicu pembentukan antibodi IgG Anti-D yang mampu menembus barier plasenta FcRn dan melisiskan eritrosit janin (Eritroblastosis Fetalis / HDN). Profilaksis injeksi RhoGAM (Anti-D IgG pasif) wajib diberikan pada minggu ke-28 kehamilan dan ≤72 jam pascapersalinan.`
        : 'Tidak ada risiko inkompatibilitas Rhesus maternal-fetal karena Ibu memiliki ekspresi antigen RhD positif atau Ayah tidak membawa alel D.'
    }
  };
}

// Curated Bioscience Targets for Live UniProt / PDB / AlphaFold Querying
export interface BioscienceMoleculeTarget {
  id: string;
  symbol: string;
  name: string;
  uniprotAccession: string;
  pdbId: string;
  chromosomeLocus: string;
  roleInBloodTyping: string;
  keyVariants: {
    rsId: string;
    hgvs: string;
    effect: string;
    clinicalSignificance: 'Benign' | 'Pathogenic' | 'Polymorphism';
  }[];
}

export const BIOSCIENCE_TARGETS: BioscienceMoleculeTarget[] = [
  {
    id: 'abo-transferase',
    symbol: 'ABO',
    name: 'Histo-blood group ABO system transferase',
    uniprotAccession: 'P16442',
    pdbId: '1LZ0',
    chromosomeLocus: '9q34.2 (GRCh38: 9:133,255,176-133,279,871)',
    roleInBloodTyping:
      'Enzim glikosiltransferase di aparatus Golgi eritroblas. Alel Iᴬ mengkode α-1,3-N-asetilgalaktosaminiltransferase (menambahkan GalNAc ke antigen H), alel Iᴮ mengkode α-1,3-galaktosiltransferase (menambahkan D-galaktosa), sedangkan alel i mengalami delesi nukleotida tunggal (c.261delG) yang menghasilkan enzim trunkasi inaktif (Golongan O).',
    keyVariants: [
      {
        rsId: 'rs8176719',
        hgvs: 'NM_020469.3:c.261delG (p.Thr88Profs*31)',
        effect: 'Frameshift pada ekson 6 yang menginaktivasi aktivitas katalitik transferase → Fenotipe Golongan O (ii).',
        clinicalSignificance: 'Polymorphism'
      },
      {
        rsId: 'rs8176746',
        hgvs: 'NM_020469.3:c.796C>A (p.Leu266Met)',
        effect: 'Substitusi residu kantong aktif (Leu266Met & Gly268Ala) yang mengubah spesifisitas substrat donor dari UDP-GalNAc (Antigen A) menjadi UDP-Galaktosa (Antigen B).',
        clinicalSignificance: 'Polymorphism'
      }
    ]
  },
  {
    id: 'rhd-polypeptide',
    symbol: 'RHD',
    name: 'Blood group Rh(D) polypeptide',
    uniprotAccession: 'Q02161',
    pdbId: '3HD6',
    chromosomeLocus: '1p36.11 (GRCh38: 1:25,272,393-25,330,445)',
    roleInBloodTyping:
      'Protein integral membran multipas (12 heliks transmembran, 417 asam amino) yang membentuk kompleks makromolekul Rhesus pada membran eritrosit. Belum ada struktur kristal eksperimental langsung untuk RHD manusia; templat homolog kanoniknya di RCSB PDB adalah 3HD6 (Human RhCG, 2,1 Å) serta model prediksi AlphaFold Q02161. Kehadiran epitop ekstraseluler D menentukan status Rh Positif (+).',
    keyVariants: [
      {
        rsId: 'rs676785',
        hgvs: 'NC_000001.11:g.25272393_25330445del',
        effect: 'Delesi homozigot lokus RHD di antara Rhesus box menghasilkan fenotipe Rh− (dd) klasik.',
        clinicalSignificance: 'Polymorphism'
      },
      {
        rsId: 'rs121912763',
        hgvs: 'NM_016124.6:c.809T>G (p.Val270Gly)',
        effect: 'Varian Weak D tipe 1 (ekspresi kerapatan antigen D di permukaan eritrosit menurun drastis; umumnya tetap dikelola sebagai RhD+).',
        clinicalSignificance: 'Benign'
      }
    ]
  },
  {
    id: 'igm-constant',
    symbol: 'IGHM',
    name: 'Immunoglobulin heavy constant mu (Anti-A / Anti-B Isoagglutinin)',
    uniprotAccession: 'P01871',
    pdbId: '2RCJ',
    chromosomeLocus: '14q32.33 (GRCh38: 14:105,856,462-105,862,167)',
    roleInBloodTyping:
      'Rantai berat mu (μ) penyusun antibodi pentamerik IgM Anti-A dan Anti-B alami di dalam serum darah. Karena struktur pentameriknya memiliki 10 situs pengikatan antigen (valensi 10), IgM sangat efisien menjembatani eritrosit berdekatan (aglutinasi langsung pada suhu ruang 20–25°C) dan mengaktifkan kaskade komplemen C1q → C5b-9.',
    keyVariants: [
      {
        rsId: 'rs1131126',
        hgvs: 'NC_000014.9:g.105858911G>A',
        effect: 'Polimorfisme domain konstan CH3 rantai berat IgM manusia.',
        clinicalSignificance: 'Benign'
      }
    ]
  },
  {
    id: 'band3-slc4a1',
    symbol: 'SLC4A1',
    name: 'Band 3 anion transport protein (Diego Blood Group / Glycocalyx Anchor)',
    uniprotAccession: 'P02730',
    pdbId: '4YZF',
    chromosomeLocus: '17q21.31 (GRCh38: 17:44,248,386-44,268,141)',
    roleInBloodTyping:
      'Glikoprotein transmembran paling melimpah pada eritrosit (~1 juta kopi/sel). Selain menukar bikarbonat/klorida (Efek Bohr) dan menambatkan sitoskeleton spektrin-aktin untuk menjaga bentuk bikonkaf, rantai polilaktosamin pada Band 3 membawa sebagian besar epitop karbohidrat Antigen A dan B!',
    keyVariants: [
      {
        rsId: 'rs28590992',
        hgvs: 'NM_000342.4:c.1199_1225del (p.Ala400_Ala408del)',
        effect: 'Delesi 9 asam amino di batas sitoplasma-membran menyebabkan Southeast Asian Ovalocytosis (SAO) yang meningkatkan rigiditas membran eritrosit.',
        clinicalSignificance: 'Pathogenic'
      }
    ]
  }
];
