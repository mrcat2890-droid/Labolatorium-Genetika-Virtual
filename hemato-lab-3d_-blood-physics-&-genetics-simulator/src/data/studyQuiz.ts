import {
  BLOOD_DATA,
  BT_ORDER,
  BloodType,
  calculateInheritance,
  isTransfusionCompatible,
} from './bloodSystem';
import { evaluateAboRhdGenotype } from './studyContent';

export interface QuizQuestion {
  id: string;
  category: 'ABO' | 'RHD' | 'Imunologi' | 'Transfusi' | 'Genetika' | 'Bioinformatika';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isDynamic?: boolean;
}

export interface StudyProgress {
  completedMissions: number[];
  bestScorePct: number;
  attempts: number;
  lastScorePct: number | null;
}

const PROGRESS_KEY = 'hemato_study_progress_v1';

export function createEmptyProgress(): StudyProgress {
  return {
    completedMissions: [],
    bestScorePct: 0,
    attempts: 0,
    lastScorePct: null,
  };
}

export function readStudyProgress(): StudyProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<StudyProgress>;
    return {
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions.filter((n): n is number => typeof n === 'number')
        : [],
      bestScorePct: typeof parsed.bestScorePct === 'number' ? parsed.bestScorePct : 0,
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lastScorePct: typeof parsed.lastScorePct === 'number' ? parsed.lastScorePct : null,
    };
  } catch {
    return createEmptyProgress();
  }
}

export function writeStudyProgress(progress: StudyProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function markMissionCompleted(prev: StudyProgress, missionId: number): StudyProgress {
  if (prev.completedMissions.includes(missionId)) return prev;
  const next: StudyProgress = {
    ...prev,
    completedMissions: [...prev.completedMissions, missionId].sort((a, b) => a - b),
  };
  writeStudyProgress(next);
  return next;
}

export function recordQuizResult(
  prev: StudyProgress,
  correctCount: number,
  totalCount: number,
): StudyProgress {
  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const next: StudyProgress = {
    ...prev,
    attempts: prev.attempts + 1,
    lastScorePct: pct,
    bestScorePct: Math.max(prev.bestScorePct, pct),
  };
  writeStudyProgress(next);
  return next;
}

export function getStudyPredicate(bestScorePct: number): string {
  if (bestScorePct >= 90) return 'Istimewa';
  if (bestScorePct >= 75) return 'Sangat Baik';
  if (bestScorePct >= 60) return 'Baik';
  return 'Terus Berlatih';
}

export const STATIC_QUIZ_BANK: ReadonlyArray<QuizQuestion> = [
  {
    id: 'abo-locus',
    category: 'ABO',
    question: 'Di kromosom manakah gen penggolongan darah ABO (pengkode glikosiltransferase) berada?',
    options: ['Kromosom 9q34.2', 'Kromosom 1p36.11', 'Kromosom 11p15.4', 'Kromosom 17q21.31'],
    correctIndex: 0,
    explanation: 'Gen ABO terletak di kromosom 9q34.2, sedangkan RHD di 1p36.11, HBB di 11p15.4, dan SLC4A1 (Band 3) di 17q21.31.',
  },
  {
    id: 'abo-fut1',
    category: 'ABO',
    question: 'Prekursor karbohidrat dasar yang dibentuk oleh gen FUT1 sebelum dimodifikasi oleh enzim A atau B adalah…',
    options: ['Antigen H (berujung fukosa)', 'Antigen RhD', 'Residu N-asetilneuraminat', 'Protein Band 3'],
    correctIndex: 0,
    explanation: 'Gen FUT1 menambahkan gula fukosa membentuk Antigen H; enzim Iᴬ menambahkan GalNAc dan enzim Iᴮ menambahkan D-Galaktosa.',
  },
  {
    id: 'abo-sugar-a',
    category: 'ABO',
    question: 'Gula terminal apa yang membedakan Antigen A dari Antigen B pada permukaan eritrosit?',
    options: ['A: GalNAc · B: D-Galaktosa', 'A: Glukosa · B: Fruktosa', 'A: Fukosa · B: Ribosa', 'A: Manosa · B: GalNAc'],
    correctIndex: 0,
    explanation: 'Alel Iᴬ menambahkan N-asetilgalaktosamin (GalNAc), sedangkan alel Iᴮ menambahkan D-Galaktosa.',
  },
  {
    id: 'abo-codominance',
    category: 'Genetika',
    question: 'Mengapa individu bergenotipe IᴬIᴮ memiliki golongan darah AB (ekspresi kedua antigen)?',
    options: ['Kodominansi — kedua alel diekspresikan bersama', 'Dominansi tidak sempurna (campuran)', 'Delesi frameshift pada ekson 6', 'Mutasi pada gen FUT1'],
    correctIndex: 0,
    explanation: 'Alel Iᴬ dan Iᴮ bersifat kodominan sehingga kedua transferase aktif bersamaan menghasilkan Antigen A dan B.',
  },
  {
    id: 'rhd-locus',
    category: 'RHD',
    question: 'Sistem golongan darah Rhesus (RhD) dikode oleh gen RHD yang terletak pada…',
    options: ['Kromosom 1p36.11', 'Kromosom 9q34.2', 'Kromosom Xq28', 'Kromosom 14q32.33'],
    correctIndex: 0,
    explanation: 'Gen RHD berada pada kromosom 1p36.11 dan mengkode polipeptida integral membran 12-heliks (417 asam amino).',
  },
  {
    id: 'rhd-weak-d',
    category: 'Bioinformatika',
    question: 'Varian Weak D tipe 1 pada gen RHD (NM_016124.6:c.809T>G, p.Val270Gly) tercatat di dbSNP dengan ID…',
    options: ['rs121912763', 'rs1053355', 'rs8176719', 'rs334'],
    correctIndex: 0,
    explanation: 'rs121912763 adalah varian Weak D tipe 1 (c.809T>G), sedangkan rs1053355 adalah c.602C>G (p.Thr201Arg).',
  },
  {
    id: 'rhd-pdb-3hd6',
    category: 'Bioinformatika',
    question: 'Templat homolog RCSB PDB yang akurat untuk memodelkan struktur protein RHD manusia (bersama AlphaFold Q02161) adalah…',
    options: ['3HD6 (Human RhCG)', '4C9G (ADP/ATP carrier ragi)', '1LZ0 (ABO transferase)', '2RCJ (IgM)'],
    correctIndex: 0,
    explanation: 'Belum ada struktur kristal eksperimental langsung untuk RHD manusia; homolog terdekat di PDB adalah 3HD6 (Human RhCG, 2,1 Å).',
  },
  {
    id: 'igm-vs-igg',
    category: 'Imunologi',
    question: 'Mengapa antibodi alami Anti-A dan Anti-B (pentamer IgM) sangat cepat memicu aglutinasi pada suhu ruang?',
    options: ['Memiliki 10 situs pengikatan antigen (valensi 10)', 'Berukuran sangat kecil dan monomerik', 'Hanya aktif pada suhu 4°C', 'Tidak dapat mengikat eritrosit donor'],
    correctIndex: 0,
    explanation: 'Struktur pentamer IgM bervalensi 10 mudah menjembatani beberapa eritrosit sekaligus dalam satu gumpalan.',
  },
  {
    id: 'complement-c5b9',
    category: 'Imunologi',
    question: 'Kompleks protein komplemen yang melubangi membran eritrosit saat reaksi transfusi hemolitik akut adalah…',
    options: ['C5b-9 (Membrane Attack Complex)', 'Hemoglobin S', 'Fibrin FXIIIa', 'Alpha-1-antitripsin'],
    correctIndex: 0,
    explanation: 'Ikatan IgM mengaktifkan jalur komplemen klasik (C1q → C5b-9) yang membentuk pori lisis di membran sel.',
  },
  {
    id: 'hdn-rhogam',
    category: 'RHD',
    question: 'Kapan risiko Eritroblastosis Fetalis (HDN) muncul dan bagaimana profilaksisnya?',
    options: ['Ibu Rh− dengan janin Rh+ · dicegah RhoGAM (IgG Anti-D)', 'Ibu Rh+ dengan janin Rh− · dicegah vitamin K', 'Kedua orang tua Rh− · dicegah insulin', 'Ibu AB+ dengan ayah O− · dicegah transfusi AB+'],
    correctIndex: 0,
    explanation: 'Ibu Rh− (dd) dapat tersensitisasi membentuk IgG Anti-D yang menembus plasenta FcRn; RhoGAM mencegah sensitisasi tersebut.',
  },
  {
    id: 'band3-role',
    category: 'Bioinformatika',
    question: 'Protein transmembran eritrosit paling melimpah (~1 juta kopi/sel) yang turut membawa rantai epitop A/B adalah…',
    options: ['Band 3 (SLC4A1)', 'RhCG', 'Aktin-β', 'Tropomiosin'],
    correctIndex: 0,
    explanation: 'Band 3 (SLC4A1, PDB 4YZF) menukar bikarbonat/klorida dan membawa rantai polilaktosamin ber-epitop A/B.',
  },
  {
    id: 'landsteiner-law',
    category: 'Transfusi',
    question: 'Menurut Hukum Landsteiner, antibodi plasma alami yang dimiliki seseorang golongan B+ adalah…',
    options: ['Anti-A saja', 'Anti-B saja', 'Anti-A dan Anti-B', 'Tidak memiliki antibodi'],
    correctIndex: 0,
    explanation: 'Individu B+ memiliki Antigen B dan D, sehingga plasma alaminya hanya mengandung Anti-A (tidak ada Anti-D alami).',
  },
];

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDynamicQuestions(seed = 202612): QuizQuestion[] {
  const rng = seededRandom(seed);

  // 1. Read 3-well forward typing result
  const targetWellBt = BT_ORDER[Math.floor(rng() * BT_ORDER.length)];
  const spec = BLOOD_DATA[targetWellBt];
  const wellRes = `Anti-A: ${spec.antigens.includes('A') ? '(+)' : '(−)'}, Anti-B: ${spec.antigens.includes('B') ? '(+)' : '(−)'}, Anti-D: ${spec.antigens.includes('D') ? '(+)' : '(−)'}`;
  const wellOpts = shuffleWithRng(
    [targetWellBt, ...shuffleWithRng(BT_ORDER.filter((b) => b !== targetWellBt), rng).slice(0, 3)],
    rng,
  );

  // 2. Transfusion compatibility check
  const recipBt = BT_ORDER[Math.floor(rng() * BT_ORDER.length)];
  const safeDonors = BT_ORDER.filter((d) => isTransfusionCompatible(d, recipBt));
  const unsafeDonors = BT_ORDER.filter((d) => !isTransfusionCompatible(d, recipBt));
  const askDonor = safeDonors[Math.floor(rng() * safeDonors.length)];
  const transOpts = unsafeDonors.length >= 3
    ? shuffleWithRng([askDonor, ...shuffleWithRng(unsafeDonors, rng).slice(0, 3)], rng)
    : shuffleWithRng(['O-', 'A+', 'B+', 'AB+'], rng);
  const transAnswer = unsafeDonors.length >= 3 ? askDonor : 'O-';

  // 3. Punnett ABO probability
  const pun = calculateInheritance('IAi', 'Dd', 'IBi', 'dd');
  const abPct = pun.sortedProbabilities
    .filter((p) => p.bloodType.startsWith('AB'))
    .reduce((acc, p) => acc + p.percentage, 0);

  // 4. Erythroblastosis Fetalis risk scenario
  const fatherRhOpts: ('DD' | 'Dd' | 'dd')[] = ['DD', 'Dd', 'dd'];
  const fRh = fatherRhOpts[Math.floor(rng() * fatherRhOpts.length)];
  const hdnRisk = calculateInheritance('IAi', fRh, 'ii', 'dd').erythroblastosisRisk;

  // 5. Genotype -> Phenotype mutation evaluator (c.261delG / c.796C>A)
  const mutSample = rng() > 0.5 ? evaluateAboRhdGenotype('ii', 'dd') : evaluateAboRhdGenotype('IBi', 'DD');
  const mutOpts = shuffleWithRng(
    [mutSample.bloodType, ...shuffleWithRng(BT_ORDER.filter((b) => b !== mutSample.bloodType), rng).slice(0, 3)],
    rng,
  );

  // 6. Plasma antibody identification
  const abBt: BloodType = ['A+', 'B+', 'AB+', 'O-'][Math.floor(rng() * 4)] as BloodType;
  const abList = BLOOD_DATA[abBt].antibodies;
  const abExpected = abList.length === 0 ? 'Tidak ada Anti-A/Anti-B' : abList.join(' & ');
  const abChoices = shuffleWithRng(
    Array.from(new Set([abExpected, 'Anti-A', 'Anti-B', 'Anti-A & Anti-B', 'Tidak ada Anti-A/Anti-B'])).slice(0, 4),
    rng,
  );

  return [
    {
      id: 'dyn-well',
      category: 'Transfusi',
      isDynamic: true,
      question: `Hasil uji 3-sumur menunjukkan ${wellRes}. Golongan darah sampel tersebut adalah…`,
      options: wellOpts,
      correctIndex: wellOpts.indexOf(targetWellBt),
      explanation: `Antigen permukaan pada sampel ${targetWellBt} adalah ${spec.antigens.length ? spec.antigens.join(', ') : 'tidak ada (H-antigen polos)'}.`,
    },
    {
      id: 'dyn-transfusion',
      category: 'Transfusi',
      isDynamic: true,
      question: `Manakah donor sel darah merah (PRC) yang AMAN untuk pasien golongan ${recipBt}?`,
      options: transOpts,
      correctIndex: transOpts.indexOf(transAnswer),
      explanation: `Pasien ${recipBt} aman menerima ${transAnswer} karena tidak ada benturan antigen donor dengan antibodi plasma pasien.`,
    },
    {
      id: 'dyn-punnett',
      category: 'Genetika',
      isDynamic: true,
      question: 'Persilangan Ayah Iᴬi dengan Ibu Iᴮi menghasilkan peluang keturunan golongan AB sebesar…',
      options: ['25%', '50%', '75%', '0%'],
      correctIndex: ['25%', '50%', '75%', '0%'].indexOf(`${Math.round(abPct)}%`),
      explanation: 'Gamet Iᴬ/i × Iᴮ/i menghasilkan 4 kombinasi seimbang: IᴬIᴮ (AB), Iᴬi (A), Iᴮi (B), dan ii (O) masing-masing 25%.',
    },
    {
      id: 'dyn-hdn',
      category: 'RHD',
      isDynamic: true,
      question: `Ibu Rh− (dd) menikah dengan Ayah bergenotipe ${fRh}. Berapa peluang janin Rh+?`,
      options: ['0%', '50%', '100%', '25%'],
      correctIndex: ['0%', '50%', '100%', '25%'].indexOf(`${Math.round(hdnRisk.fetusRhPosChancePct)}%`),
      explanation: hdnRisk.explanation,
    },
    {
      id: 'dyn-genotype',
      category: 'ABO',
      isDynamic: true,
      question: `Seseorang memiliki genotipe ABO ${mutSample.aboDisplay} dan RHD ${mutSample.rhGeno}. Fenotipe golongan darahnya adalah…`,
      options: mutOpts,
      correctIndex: mutOpts.indexOf(mutSample.bloodType),
      explanation: mutSample.molecularNote,
    },
    {
      id: 'dyn-antibody',
      category: 'Imunologi',
      isDynamic: true,
      question: `Antibodi isoaglutinin alami apa yang ada di dalam plasma darah golongan ${abBt}?`,
      options: abChoices,
      correctIndex: abChoices.indexOf(abExpected),
      explanation: `Menurut Hukum Landsteiner, golongan ${abBt} memiliki antibodi: ${abExpected}.`,
    },
  ];
}

export function buildQuizSession(count: 5 | 10, seed = Date.now()): QuizQuestion[] {
  const rng = seededRandom(seed);
  const fullPool = [...STATIC_QUIZ_BANK, ...buildDynamicQuestions(seed)];
  return shuffleWithRng(fullPool, rng).slice(0, count);
}

export const TOTAL_QUIZ_POOL_SIZE = STATIC_QUIZ_BANK.length + 6;
