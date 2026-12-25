export interface QuizQuestion {
  id: string;
  category: 'Genetika HBB' | 'Fisika Aliran' | 'Punnett' | 'Transkripsi' | 'Klinis';
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  isDynamic?: boolean;
}

export interface StudyProgress {
  completedMissions: number[];
  bestScorePct: number | null;
  bestSessionCount: number | null;
  totalAttempts: number;
  lastUpdatedIso: string | null;
}

export const STUDY_PROGRESS_KEY = 'sickle_study_progress';

export function createEmptyProgress(): StudyProgress {
  return {
    completedMissions: [],
    bestScorePct: null,
    bestSessionCount: null,
    totalAttempts: 0,
    lastUpdatedIso: null,
  };
}

export function readStudyProgress(): StudyProgress {
  try {
    const raw = localStorage.getItem(STUDY_PROGRESS_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<StudyProgress>;
    return {
      completedMissions: Array.isArray(parsed.completedMissions)
        ? [...new Set(parsed.completedMissions.filter((n) => Number.isInteger(n) && n >= 1 && n <= 6))].sort((a, b) => a - b)
        : [],
      bestScorePct:
        typeof parsed.bestScorePct === 'number' && Number.isFinite(parsed.bestScorePct)
          ? Math.max(0, Math.min(100, Math.round(parsed.bestScorePct)))
          : null,
      bestSessionCount:
        typeof parsed.bestSessionCount === 'number' && Number.isFinite(parsed.bestSessionCount)
          ? parsed.bestSessionCount
          : null,
      totalAttempts:
        typeof parsed.totalAttempts === 'number' && Number.isFinite(parsed.totalAttempts)
          ? Math.max(0, Math.floor(parsed.totalAttempts))
          : 0,
      lastUpdatedIso: typeof parsed.lastUpdatedIso === 'string' ? parsed.lastUpdatedIso : null,
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveStudyProgress(progress: StudyProgress): void {
  try {
    localStorage.setItem(STUDY_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function markMissionCompleted(prev: StudyProgress, missionId: number): StudyProgress {
  if (missionId < 1 || missionId > 6 || prev.completedMissions.includes(missionId)) {
    return prev;
  }
  const next: StudyProgress = {
    ...prev,
    completedMissions: [...prev.completedMissions, missionId].sort((a, b) => a - b),
    lastUpdatedIso: new Date().toISOString(),
  };
  saveStudyProgress(next);
  return next;
}

export function recordQuizResult(
  prev: StudyProgress,
  correctCount: number,
  totalCount: number,
): StudyProgress {
  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const improved = prev.bestScorePct === null || pct >= prev.bestScorePct;
  const next: StudyProgress = {
    ...prev,
    bestScorePct: improved ? pct : prev.bestScorePct,
    bestSessionCount: improved ? totalCount : prev.bestSessionCount,
    totalAttempts: prev.totalAttempts + 1,
    lastUpdatedIso: new Date().toISOString(),
  };
  saveStudyProgress(next);
  return next;
}

export function getStudyPredicate(
  bestScorePct: number | null,
  completedMissionsCount: number,
): string {
  const score = bestScorePct ?? 0;
  if (score >= 80 && completedMissionsCount >= 5) {
    return 'Peneliti Muda Hematologi';
  }
  if (score >= 60 || completedMissionsCount >= 3) {
    return 'Penjelajah Sains Aktif';
  }
  return 'Pembelajar Awal Genetika';
}

/** Deterministic PRNG (Mulberry32) so tests can assert exact quiz generation */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 12 scientifically verified static conceptual questions (HGVS NM_000518.5 & rheology) */
export const STATIC_QUIZ_BANK: ReadonlyArray<QuizQuestion> = [
  {
    id: 'c-hbs-mutation',
    category: 'Genetika HBB',
    prompt: 'Perubahan basa tunggal pada kodon coding gen HBB penyebab Anemia Sel Sabit (HbS) adalah...',
    options: ['GAG → GTG (c.20A>T)', 'GAG → AAG (c.19G>A)', 'GAG → GAA (c.21G>A)', 'GAG → TAG (c.19G>T)'],
    correctIndex: 0,
    explanation: 'Substitusi adenin menjadi timin pada posisi c.20 mengubah kodon GAG (Glutamat) menjadi GTG (Valin), membentuk alel HbS.',
  },
  {
    id: 'c-hgvs-numbering',
    category: 'Genetika HBB',
    prompt: 'Mengapa notasi HGVS modern menulis p.Glu7Val, sedangkan buku klasik menulis Glu6Val?',
    options: [
      'Karena HGVS menghitung Metionin awal (Met1) sebelum dibelah saat pematangan protein',
      'Karena terdapat insersi 1 kodon baru di awal gen HBB',
      'Karena rantai α-globin lebih panjang 1 asam amino daripada β-globin',
      'Karena perhitungan HGVS dimulai dari kodon stop',
    ],
    correctIndex: 0,
    explanation: 'Transkrip NM_000518.5 menghitung Metionin inisiator sebagai residu #1; pada protein matang β-globin, Met1 dibelah sehingga Glutamat menjadi residu ke-6.',
  },
  {
    id: 'c-glu-val-prop',
    category: 'Genetika HBB',
    prompt: 'Mengapa penggantian Asam Glutamat (Glu) menjadi Valin (Val) membuat molekul HbS saling menempel?',
    options: [
      'Glu bermuatan negatif & suka air, sedangkan Val bersifat hidrofobik (takut air)',
      'Val bermuatan positif sehingga menarik inti sel darah merah',
      'Glu berbentuk serat kaku, sedangkan Val berbentuk cair',
      'Val merusak membran pembuluh darah secara langsung',
    ],
    correctIndex: 0,
    explanation: 'Residu Valin di permukaan membentuk bercak hidrofobik yang menempel pada kantong hidrofobik molekul tetangga saat hemoglobin melepaskan oksigen.',
  },
  {
    id: 'c-hypoxia-trigger',
    category: 'Klinis',
    prompt: 'Kondisi utama apa yang paling cepat memicu polimerisasi serat deoxy-HbS menjadi bentuk sabit kaku?',
    options: ['Penurunan kadar oksigen (hipoksia)', 'Peningkatan saturasi O₂ hingga 99%', 'Pengenceran darah ringan', 'Suhu tubuh normal 37 °C'],
    correctIndex: 0,
    explanation: 'Saat oksigen dilepas (keadaan T/deoksi), kantong akseptor hidrofobik pada β-globin terbuka sehingga molekul HbS mudah menyusun serat panjang kaku.',
  },
  {
    id: 'c-biconcave-benefit',
    category: 'Fisika Aliran',
    prompt: 'Apa keuntungan utama bentuk cakram bikonkaf pada sel darah merah sehat (HbAA)?',
    options: [
      'Lentur melewati kapiler sempit dan luas permukaan optimal untuk pertukaran O₂',
      'Sangat kaku agar tahan terhadap tekanan darah rendah',
      'Mencegah hemoglobin mengikat oksigen terlalu banyak',
      'Membuat darah menjadi lebih kental di pembuluh besar',
    ],
    correctIndex: 0,
    explanation: 'Eritrosit bikonkaf berdiameter ~7,5 µm mampu menekuk melewati kapiler <5 µm serta memperbesar rasio luas permukaan terhadap volume.',
  },
  {
    id: 'c-poiseuille-r4',
    category: 'Fisika Aliran',
    prompt: 'Menurut hukum Hagen-Poiseuille (Q ∝ R⁴), jika jari-jari efektif pembuluh menyempit separuhnya, laju aliran volumetrik menjadi...',
    options: ['1/16 kali semula', '1/2 kali semula', '1/4 kali semula', 'Tetap sama'],
    correctIndex: 0,
    explanation: 'Karena berbanding lurus dengan pangkat empat jari-jari, (1/2)⁴ = 1/16. Penyempitan kecil saja sangat berdampak pada sumbatan kapiler.',
  },
  {
    id: 'c-malaria-hetero',
    category: 'Klinis',
    prompt: 'Mengapa alel HbS tetap cukup tinggi frekuensinya di wilayah endemis malaria?',
    options: [
      'Individu karier HbAS lebih terlindung dari malaria berat (keunggulan heterozigot)',
      'Penderita HbSS kebal total terhadap semua penyakit menular',
      'Nyamuk Anopheles hanya menggigit individu HbAA',
      'Alel HbS bersifat dominan penuh sehingga selalu muncul',
    ],
    correctIndex: 0,
    explanation: 'Pembawa sifat HbAS memiliki risiko komplikasi malaria berat Plasmodium falciparum jauh lebih rendah dibanding HbAA, memberi keuntungan evolusioner.',
  },
  {
    id: 'c-vaso-occlusion',
    category: 'Klinis',
    prompt: 'Apa yang terjadi saat krisis vaso-oklusi pada penderita HbSS?',
    options: [
      'Sel sabit kaku menyangkut di pembuluh sempit sehingga aliran darah turun & timbul nyeri',
      'Sel darah putih memakan seluruh dinding arteri',
      'Kadar oksigen jaringan meningkat melebihi 100%',
      'Viskositas darah menurun mendekati nol',
    ],
    correctIndex: 0,
    explanation: 'Lonjakan viskositas dan adhesi sel sabit di endotel menghambat perfusi jaringan di hilir (iskemia) sehingga menimbulkan episode nyeri akut.',
  },
  {
    id: 'c-hydroxyurea',
    category: 'Klinis',
    prompt: 'Bagaimana terapi hidroksiurea membantu mengurangi frekuensi krisis sel sabit?',
    options: [
      'Meningkatkan produksi Hemoglobin janin (HbF) yang menghambat polimerisasi HbS',
      'Mengubah gen HbS langsung menjadi gen HbAA di seluruh otak',
      'Menurunkan kadar oksigen darah di paru-paru',
      'Mengentalkan darah dengan menambah hematokrit hingga 60%',
    ],
    correctIndex: 0,
    explanation: 'Rantai γ-globin pada HbF tidak ikut berpolimerisasi dengan deoxy-HbS sehingga memperpanjang waktu tunda pembentukan serat sabit.',
  },
  {
    id: 'c-reversible',
    category: 'Genetika HBB',
    prompt: 'Apakah perubahan eritrosit menjadi bulan sabit selalu bersifat permanen sejak awal?',
    options: [
      'Tidak; pada tahap awal serat HbS dapat terurai kembali saat sel mendapat oksigen di paru-paru',
      'Ya; begitu melengkung 1 kali sel langsung pecah total',
      'Ya; sel darah merah tidak bisa berubah bentuk lagi setelah lahir',
      'Tidak; sel hanya menyabit pada siang hari',
    ],
    correctIndex: 0,
    explanation: 'Pada siklus oksigenasi ulang awal, polimer HbS kembali larut. Namun siklus sabit-normal berulang dapat merusak membran menjadi sel sabit ireversibel.',
  },
  {
    id: 'c-silent-mutation',
    category: 'Genetika HBB',
    prompt: 'Mutasi GAG → GAA (NM_000518.5:c.21G>A) disebut mutasi sinonim (silent) karena...',
    options: [
      'Baik GAG maupun GAA sama-sama mengode Asam Glutamat (Glu)',
      'GAA menghentikan sintesis protein terlalu dini',
      'GAA mengubah Glutamat menjadi Lisin bermuatan positif',
      'Mutasi terjadi di luar kromosom 11',
    ],
    correctIndex: 0,
    explanation: 'Kode genetik bersifat degenerat (beberapa kodon bisa mengode asam amino yang sama), sehingga urutan protein β-globin tidak berubah.',
  },
  {
    id: 'c-hbc-variant',
    category: 'Genetika HBB',
    prompt: 'Apa perbedaan utama varian Hemoglobin C (HbC, c.19G>A, AAG) dibanding HbS (GTG)?',
    options: [
      'HbC mengubah Glu menjadi Lisin (polar +), bukan Valin hidrofobik',
      'HbC selalu lebih parah memicu krisis bulan sabit daripada HbSS',
      'HbC merupakan delesi seluruh gen HBB',
      'HbC menghasilkan kodon stop prematur',
    ],
    correctIndex: 0,
    explanation: 'Substitusi muatan positif (Lys) pada HbC tidak membentuk serat sabit klasik seperti Valin, meski homozigot HbCC dapat memicu kristal ringan.',
  },
];

// ===== 6 Dynamic Parametric Generators (Punnett, Transcription, Template, Flow, Poiseuille) =====

function makePunnettQuestion(rand: () => number, variantIdx: number): QuizQuestion {
  const crosses = [
    {
      parents: 'HbAS × HbAS',
      ask: 'HbSS (Anemia Sel Sabit)',
      correct: '25%',
      wrongs: ['0%', '50%', '75%'],
      exp: 'Persilangan HbAS × HbAS menghasilkan perbandingan genotipe 1 HbAA (25%) : 2 HbAS (50%) : 1 HbSS (25%).',
    },
    {
      parents: 'HbAS × HbAS',
      ask: 'HbAS (Pembawa Sifat / Karier)',
      correct: '50%',
      wrongs: ['25%', '75%', '100%'],
      exp: 'Dua dari empat kotak Punnett HbAS × HbAS menghasilkan heterozigot HbAS (2/4 = 50%).',
    },
    {
      parents: 'HbAA × HbAS',
      ask: 'HbSS (Anemia Sel Sabit)',
      correct: '0%',
      wrongs: ['25%', '50%', '75%'],
      exp: 'Orang tua HbAA tidak memiliki alel HbS, sehingga semua anak hanya bisa HbAA (50%) atau HbAS (50%).',
    },
    {
      parents: 'HbAS × HbSS',
      ask: 'HbSS (Anemia Sel Sabit)',
      correct: '50%',
      wrongs: ['0%', '25%', '100%'],
      exp: 'Persilangan HbAS × HbSS menghasilkan 50% HbAS dan 50% HbSS.',
    },
    {
      parents: 'HbAA × HbSS',
      ask: 'HbAS (Pembawa Sifat)',
      correct: '100%',
      wrongs: ['0%', '25%', '50%'],
      exp: 'Setiap anak mewarisi satu alel A dari HbAA dan satu alel S dari HbSS sehingga 100% bergenotipe HbAS.',
    },
  ];
  const pick = crosses[variantIdx % crosses.length];
  const opts = shuffle([pick.correct, ...pick.wrongs], rand) as [string, string, string, string];
  return {
    id: `d-punnett-${variantIdx}`,
    category: 'Punnett',
    prompt: `Pada persilangan orang tua ${pick.parents}, berapa peluang memiliki anak bergenotipe ${pick.ask}?`,
    options: opts,
    correctIndex: opts.indexOf(pick.correct) as 0 | 1 | 2 | 3,
    explanation: pick.exp,
    isDynamic: true,
  };
}

function makeMrnaQuestion(rand: () => number): QuizQuestion {
  const pool = [
    { coding: 'GAG', mrna: '5′-GAG-3′', aa: 'Glu (HbA)', wrongs: ['5′-GTG-3′', '5′-CUC-3′', '5′-GUG-3′'] },
    { coding: 'GTG', mrna: '5′-GUG-3′', aa: 'Val (HbS)', wrongs: ['5′-GTG-3′', '5′-CAC-3′', '5′-GAG-3′'] },
    { coding: 'AAG', mrna: '5′-AAG-3′', aa: 'Lys (HbC)', wrongs: ['5′-TTC-3′', '5′-UUC-3′', '5′-GUG-3′'] },
    { coding: 'GAA', mrna: '5′-GAA-3′', aa: 'Glu (Silent)', wrongs: ['5′-CUU-3′', '5′-GUA-3′', '5′-CTT-3′'] },
    { coding: 'TAG', mrna: '5′-UAG-3′', aa: 'STOP', wrongs: ['5′-TAG-3′', '5′-AUC-3′', '5′-GUG-3′'] },
  ];
  const pick = pool[Math.floor(rand() * pool.length)];
  const opts = shuffle([pick.mrna, ...pick.wrongs], rand) as [string, string, string, string];
  return {
    id: `d-mrna-${pick.coding}`,
    category: 'Transkripsi',
    prompt: `Jika untai DNA coding (5′→3′) gen HBB adalah ${pick.coding} (${pick.aa}), maka kodon mRNA yang terbentuk adalah...`,
    options: opts,
    correctIndex: opts.indexOf(pick.mrna) as 0 | 1 | 2 | 3,
    explanation: `Urutan mRNA sama dengan untai DNA coding (5′→3′) dengan basa Timin (T) diganti Urasil (U), sehingga ${pick.coding} → ${pick.mrna}.`,
    isDynamic: true,
  };
}

function makeTemplateQuestion(rand: () => number): QuizQuestion {
  const pool = [
    { coding: 'GAG', tpl: '3′-CTC-5′', wrongs: ['3′-GAG-5′', '3′-CAC-5′', '3′-CUC-5′'] },
    { coding: 'GTG', tpl: '3′-CAC-5′', wrongs: ['3′-GTG-5′', '3′-CTC-5′', '3′-GUG-5′'] },
    { coding: 'AAG', tpl: '3′-TTC-5′', wrongs: ['3′-AAG-5′', '3′-UUC-5′', '3′-CTC-5′'] },
    { coding: 'TAG', tpl: '3′-ATC-5′', wrongs: ['3′-UAG-5′', '3′-TAG-5′', '3′-CAC-5′'] },
  ];
  const pick = pool[Math.floor(rand() * pool.length)];
  const opts = shuffle([pick.tpl, ...pick.wrongs], rand) as [string, string, string, string];
  return {
    id: `d-tpl-${pick.coding}`,
    category: 'Transkripsi',
    prompt: `Untai DNA cetakan (template 3′→5′) yang berpasangan dengan untai coding 5′-${pick.coding}-3′ adalah...`,
    options: opts,
    correctIndex: opts.indexOf(pick.tpl) as 0 | 1 | 2 | 3,
    explanation: `Pasangan basa Watson-Crick pada DNA adalah A↔T dan G↔C, sehingga ${pick.coding} berpasangan dengan ${pick.tpl}.`,
    isDynamic: true,
  };
}

function makeFlowInterpretationQuestion(rand: () => number): QuizQuestion {
  const scenarios = [
    {
      text: 'HbS 86% (HbSS) dan SpO₂ 70%',
      correct: 'Risiko krisis sumbatan (vaso-oklusi) tinggi & darah sangat kental',
      wrongs: [
        'Aliran lancar sempurna tanpa sel sabit',
        'Semua eritrosit tetap lentur bikonkaf',
        'Viskositas turun di bawah air murni',
      ],
      exp: 'Kombinasi HbS tinggi dan hipoksia (<80%) memicu polimerisasi luas sehingga sel kaku menyumbat pembuluh sempit.',
    },
    {
      text: 'HbS 0% (HbAA) dan SpO₂ 98%',
      correct: 'Aliran lancar optimal dengan sel bikonkaf lentur',
      wrongs: [
        'Risiko vaso-oklusi kritis',
        'Pembentukan serat deoxy-HbS masif',
        'Aliran berhenti total di kapiler',
      ],
      exp: 'Tanpa alel mutan HbS dan dengan oksigen cukup, hemoglobin A tetap larut sehingga perfusi berjalan normal.',
    },
    {
      text: 'HbS 35% (HbAS) dan SpO₂ 96%',
      correct: 'Umumnya aliran tetap lancar karena mayoritas Hb masih HbA',
      wrongs: [
        'Terjadi krisis nyeri berat setiap menit',
        'Seluruh 100% sel darah berbentuk bulan sabit',
        'Darah tidak bisa mengikat oksigen sama sekali',
      ],
      exp: 'Pada karier HbAS dalam kondisi oksigen cukup, hanya sebagian kecil hemoglobin yang berupa HbS sehingga gejala umumnya tidak muncul.',
    },
  ];
  const pick = scenarios[Math.floor(rand() * scenarios.length)];
  const opts = shuffle([pick.correct, ...pick.wrongs], rand) as [string, string, string, string];
  return {
    id: `d-flow-${Math.floor(rand() * 1000)}`,
    category: 'Fisika Aliran',
    prompt: `Jika simulasi diatur ke ${pick.text}, dampak yang paling tepat pada aliran darah adalah...`,
    options: opts,
    correctIndex: opts.indexOf(pick.correct) as 0 | 1 | 2 | 3,
    explanation: pick.exp,
    isDynamic: true,
  };
}

function makePoiseuilleRatioQuestion(rand: () => number): QuizQuestion {
  const cases = [
    {
      desc: 'jari-jari pembuluh terbuka kembali 2× lebih besar',
      correct: '16× lebih besar',
      wrongs: ['2× lebih besar', '4× lebih besar', '8× lebih besar'],
      exp: 'Hukum Hagen-Poiseuille menyatakan Q ∝ R⁴, maka 2⁴ = 16× peningkatan laju aliran volumetrik.',
    },
    {
      desc: 'viskositas darah meningkat 2× lebih kental (jari-jari tetap)',
      correct: '1/2 kali semula',
      wrongs: ['2× lebih cepat', '1/16 kali semula', 'Tidak berubah'],
      exp: 'Laju aliran berbanding terbalik dengan viskositas (Q ∝ 1/η), sehingga viskositas 2× memperlambat aliran menjadi separuhnya.',
    },
  ];
  const pick = cases[Math.floor(rand() * cases.length)];
  const opts = shuffle([pick.correct, ...pick.wrongs], rand) as [string, string, string, string];
  return {
    id: `d-pois-${Math.floor(rand() * 1000)}`,
    category: 'Fisika Aliran',
    prompt: `Berdasarkan hukum Hagen-Poiseuille, jika ${pick.desc}, laju aliran darah menjadi...`,
    options: opts,
    correctIndex: opts.indexOf(pick.correct) as 0 | 1 | 2 | 3,
    explanation: pick.exp,
    isDynamic: true,
  };
}

export function buildDynamicQuizQuestions(seed = Date.now()): QuizQuestion[] {
  const rand = createRng(seed);
  const pIdx = Math.floor(rand() * 5);
  return [
    makePunnettQuestion(rand, pIdx),
    makePunnettQuestion(rand, pIdx + 2),
    makeMrnaQuestion(rand),
    makeTemplateQuestion(rand),
    makeFlowInterpretationQuestion(rand),
    makePoiseuilleRatioQuestion(rand),
  ];
}

/**
 * Generates a balanced 5- or 10-question session guaranteed to include
 * Punnett genetics, HBB transcription, and conceptual questions (18 total pool).
 */
export function buildQuizSession(
  count: 5 | 10,
  seed = Date.now(),
): QuizQuestion[] {
  const rand = createRng(seed);
  const dynamicPool = buildDynamicQuizQuestions(seed + 17);
  const staticShuffled = shuffle([...STATIC_QUIZ_BANK], rand);

  if (count === 5) {
    // 1 Punnett + 1 transcription + 1 flow + 2 conceptual
    const picked = [
      dynamicPool[0],
      dynamicPool[2],
      dynamicPool[4],
      staticShuffled[0],
      staticShuffled[1],
    ];
    return shuffle(picked, rand);
  }

  // 10-question session: 4 dynamic + 6 conceptual
  const picked = [
    dynamicPool[0],
    dynamicPool[1],
    dynamicPool[2],
    dynamicPool[4],
    ...staticShuffled.slice(0, 6),
  ];
  return shuffle(picked, rand);
}
