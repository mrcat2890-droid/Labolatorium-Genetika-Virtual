import { calculateCentromereIndex, classifyLevanMorphology } from './chromosomeData.ts';

export interface StudyQuizQuestion {
  id: string;
  category: 'konsep' | 'dinamis';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const CONCEPTUAL_BANK: StudyQuizQuestion[] = [
  {
    id: 'c1',
    category: 'konsep',
    prompt: 'Menurut studi Maeshima et al. (2016) dan Gibcus et al. (2018), bagaimana DNA dipadatkan pada kromosom metafase manusia?',
    options: [
      'Menjadi serat kaku 30 nm seragam di seluruh lengan',
      'Massa nukleosom ~10–11 nm membentuk lup bersarang kondensin II (~400 kb) & I (~80 kb)',
      'Lembaran beta-sheet datar tanpa histon',
      'Rantai tunggal RNA tanpa protein perancah',
    ],
    correctIndex: 1,
    explanation: 'Kromosom metafase tersusun dari massa nukleosom ~10–11 nm yang terorganisasi sebagai lup bersarang kondensin II/I pada perancah heliks.',
  },
  {
    id: 'c2',
    category: 'konsep',
    prompt: 'Varian histon apakah yang menandai lokasi epigenetik perakitan kinetokor di sentromer?',
    options: ['CENP-A', 'TRF2', 'SMC1', 'RAD21'],
    correctIndex: 0,
    explanation: 'Sentromer menggantikan histon H3 standar dengan CENP-A di atas DNA satelit alfa sebagai landasan kinetokor.',
  },
  {
    id: 'c3',
    category: 'konsep',
    prompt: 'Struktur pelindung apakah yang melipat di ujung lengan kromosom untuk mencegah degradasi DNA dan fusi antar-kromosom?',
    options: ['Kinetokor trilaminar', 'Telomer T-loop & kompleks shelterin', 'Cincin kohesin', 'Daerah NOR'],
    correctIndex: 1,
    explanation: 'Ulangan tandem (TTAGGG)ₙ membentuk T-loop yang dikunci kompleks shelterin (TRF1/TRF2/POT1).',
  },
  {
    id: 'c4',
    category: 'konsep',
    prompt: 'Autosom manusia manakah yang seluruhnya bertipe akrosentris dan membawa satelit NOR (gen rRNA)?',
    options: [
      '1, 2, 3, 4, 5',
      '13, 14, 15, 21, 22',
      '14, 21, 22 saja',
      '13, 14, 15, 21, 22, dan Y',
    ],
    correctIndex: 1,
    explanation: 'Kelima autosom akrosentris 13, 14, 15, 21, dan 22 membawa satelit NOR; kromosom Y akrosentris namun TIDAK memiliki NOR.',
  },
  {
    id: 'c5',
    category: 'konsep',
    prompt: 'Di mana letak telomer pelindung yang benar pada kromosom akrosentris bersatelit NOR?',
    options: [
      'Di antara lengan p dan tangkai NOR',
      'Hanya di ujung lengan q saja',
      'Di ujung paling luar satelit NOR dan ujung lengan q',
      'Di dalam cincin kohesin sentromer',
    ],
    correctIndex: 2,
    explanation: 'Telomer selalu berada di ujung ekstremitas terminal kromosom — termasuk di puncak satelit NOR pada kromosom akrosentris.',
  },
  {
    id: 'c6',
    category: 'konsep',
    prompt: 'Apa arti pita gelap (G+) pada pewarnaan Giemsa (G-Bands) standar ISCN 2020?',
    options: [
      'Eukromatin longgar kaya G–C yang selalu aktif ditranskripsi',
      'Heterokromatin padat kaya A–T yang umumnya bereplikasi lebih lambat',
      'Daerah tanpa DNA yang hanya berisi lipid',
      'Fragmen telomer yang patah',
    ],
    correctIndex: 1,
    explanation: 'Pita gelap G+ mencerminkan heterokromatin padat kaya pasangan basa A–T, sedangkan pita terang G− lebih kaya G–C dan padat gen aktif.',
  },
  {
    id: 'c7',
    category: 'konsep',
    prompt: 'Protein cincin apa yang menyatukan kedua kromatid saudara di sentromer hingga enzim separase memotongnya saat anafase?',
    options: ['Kohesin (SMC1/SMC3–RAD21)', 'Tubulin α/β', 'Shelterin', 'Telomerase'],
    correctIndex: 0,
    explanation: 'Cincin kohesin menahan kromatid saudara tetap rapat sampai Spindle Assembly Checkpoint (SAC) terpenuhi dan separase memotong RAD21.',
  },
  {
    id: 'c8',
    category: 'konsep',
    prompt: 'Jaringan protein KMN (Ndc80, Mis12, Knl1) berada pada lapisan mana untuk menambat K-fibers?',
    options: ['Pelat luar kinetokor', 'Daerah NOR', 'Ujung 3′ telomer', 'Pita G+ distal'],
    correctIndex: 0,
    explanation: 'Pelat luar kinetokor trilaminar memuat jaringan KMN yang menambat 20–30 mikrotubulus benang spindel (K-fibers).',
  },
  {
    id: 'c9',
    category: 'konsep',
    prompt: 'Sindrom Cri-du-chat disebabkan oleh kelainan struktur kromosom bernotasi ISCN...',
    options: ['46,XY,del(5)(p15.2)', '46,XY,inv(9)(p11q13)', '45,XY,rob(14;21)(q10;q10)', '46,XY,t(9;22)(q34.1;q11.2)'],
    correctIndex: 0,
    explanation: 'Delesi terminal pada ujung lengan pendek kromosom 5 di pita 5p15.2 menyebabkan Sindrom Cri-du-chat.',
  },
  {
    id: 'c10',
    category: 'konsep',
    prompt: 'Translokasi resiprokal t(9;22)(q34.1;q11.2) menghasilkan kromosom Philadelphia dan fusi onkogen...',
    options: ['BCR::ABL1', 'SMC1::SMC3', 'TRF1::TRF2', 'CENP-A::H4'],
    correctIndex: 0,
    explanation: 'Pertukaran segmen 9q34.1 dan 22q11.2 memendekkan Chr 22 (der(22)) serta menciptakan fusi tirosin kinase BCR::ABL1 pada CML.',
  },
  {
    id: 'c11',
    category: 'konsep',
    prompt: 'Berapa jumlah total kromosom pada pembawa seimbang translokasi Robertsonik rob(14;21)(q10;q10)?',
    options: ['47 kromosom', '46 kromosom', '45 kromosom', '44 kromosom'],
    correctIndex: 2,
    explanation: 'Karena kromosom 14 dan 21 berfusi di sentromer menjadi satu kromosom derivatif, pembawa seimbang memiliki 45 kromosom.',
  },
  {
    id: 'c12',
    category: 'konsep',
    prompt: 'Mengapa inv(9)(p11q13) disebut inversi perisentrik?',
    options: [
      'Karena menghilangkan seluruh lengan p',
      'Karena kedua titik patahan (p11 dan q13) mengapit sentromer',
      'Karena terjadi fusi antar-dua kromosom akrosentris',
      'Karena hanya memengaruhi ujung telomer',
    ],
    correctIndex: 1,
    explanation: 'Inversi disebut perisentrik bila titik patah terletak di sisi berlawanan sentromer (satu di lengan p, satu di lengan q).',
  },
];

function levanLabelId(cls: ReturnType<typeof classifyLevanMorphology>): string {
  switch (cls) {
    case 'metacentric':
      return 'Metasentris';
    case 'submetacentric':
      return 'Submetasentris';
    case 'subtelocentric':
      return 'Subtelosentris';
    case 'acrocentric':
      return 'Akrosentris';
    default:
      return 'Telosentris';
  }
}

export function generateDynamicQuestions(rng: () => number = Math.random): StudyQuizQuestion[] {
  const qs: StudyQuizQuestion[] = [];

  // D1: Centromere index calculation → morphology
  const pairs = [
    { p: 12.0, q: 13.0 },
    { p: 6.5, q: 18.5 },
    { p: 2.5, q: 20.5 },
  ];
  const pick1 = pairs[Math.floor(rng() * pairs.length)];
  const ci1 = calculateCentromereIndex(pick1.p, pick1.q);
  const ans1 = levanLabelId(classifyLevanMorphology(pick1.p, pick1.q));
  const opts1 = ['Metasentris', 'Submetasentris', 'Subtelosentris', 'Akrosentris'];
  qs.push({
    id: 'd1',
    category: 'dinamis',
    prompt: `Suatu kromosom memiliki lengan p = ${pick1.p.toFixed(1)} dan q = ${pick1.q.toFixed(1)}. Menurut Levan et al. (1964), klasifikasi morfologinya adalah...`,
    options: opts1,
    correctIndex: opts1.indexOf(ans1),
    explanation: `CI = (${pick1.p.toFixed(1)} / ${(pick1.p + pick1.q).toFixed(1)}) × 100% = ${ci1.toFixed(1)}%, masuk kategori ${ans1}.`,
  });

  // D2: Exact CI percentage calculation
  const p2 = [4, 6, 9, 12][Math.floor(rng() * 4)];
  const q2 = [16, 14, 15, 13][Math.floor(rng() * 4)];
  const ci2 = calculateCentromereIndex(p2, q2);
  const ciOpts = [
    `${ci2.toFixed(1)}%`,
    `${Math.min(95, ci2 + 11.5).toFixed(1)}%`,
    `${Math.max(4, ci2 - 9.2).toFixed(1)}%`,
    `${((q2 / p2) * 10).toFixed(1)}%`,
  ];
  qs.push({
    id: 'd2',
    category: 'dinamis',
    prompt: `Hitung Indeks Sentromer CI = p / (p + q) × 100% bila panjang p = ${p2} µm dan q = ${q2} µm:`,
    options: ciOpts,
    correctIndex: 0,
    explanation: `CI = (${p2} / ${p2 + q2}) × 100% = ${ci2.toFixed(1)}%.`,
  });

  // D3: Arm ratio r = q / p
  const p3 = [3, 5, 8][Math.floor(rng() * 3)];
  const q3 = [15, 10, 12][Math.floor(rng() * 3)];
  const r3 = q3 / p3;
  qs.push({
    id: 'd3',
    category: 'dinamis',
    prompt: `Rasio lengan r = q / p untuk kromosom dengan p = ${p3} µm dan q = ${q3} µm adalah...`,
    options: [
      r3.toFixed(2),
      (p3 / q3).toFixed(2),
      ((p3 + q3) / p3).toFixed(2),
      (r3 * 1.6).toFixed(2),
    ],
    correctIndex: 0,
    explanation: `Rasio lengan Levan r = q / p = ${q3} / ${p3} = ${r3.toFixed(2)}.`,
  });

  // D4: Satellite NOR discrimination (all 4 options strictly unique!)
  const norOptions = [
    'Ya, memiliki tangkai & satelit NOR',
    'Tidak, bertipe akrosentris tanpa satelit NOR',
    'Tidak, bertipe metasentris tanpa NOR',
    'Tidak, bertipe submetasentris tanpa NOR',
  ];
  const norCases = [
    { chr: 'Kromosom 14', correctIdx: 0 },
    { chr: 'Kromosom 21', correctIdx: 0 },
    { chr: 'Kromosom Y', correctIdx: 1 },
    { chr: 'Kromosom 1', correctIdx: 2 },
    { chr: 'Kromosom 4', correctIdx: 3 },
  ];
  const pick4 = norCases[Math.floor(rng() * norCases.length)];
  qs.push({
    id: 'd4',
    category: 'dinamis',
    prompt: `Apakah ${pick4.chr} memiliki daerah satelit NOR pengkode rRNA?`,
    options: norOptions,
    correctIndex: pick4.correctIdx,
    explanation: `${pick4.chr}: ${norOptions[pick4.correctIdx]}. Autosom bersatelit NOR adalah 13, 14, 15, 21, dan 22.`,
  });

  // D5: Structural mutation clinical match
  const mutCases = [
    { label: 'Sindrom Cri-du-chat', ans: 'del(5)(p15.2)' },
    { label: 'Leukemia Mieloid Kronis (CML)', ans: 't(9;22)(q34.1;q11.2)' },
    { label: 'Fusi akrosentris 45 kromosom', ans: 'rob(14;21)(q10;q10)' },
    { label: 'Varian inversi perisentrik jinak', ans: 'inv(9)(p11q13)' },
  ];
  const pick5 = mutCases[Math.floor(rng() * mutCases.length)];
  const opts5 = mutCases.map((m) => m.ans);
  qs.push({
    id: 'd5',
    category: 'dinamis',
    prompt: `Notasi sitogenetika ISCN yang tepat untuk "${pick5.label}" adalah...`,
    options: opts5,
    correctIndex: opts5.indexOf(pick5.ans),
    explanation: `"${pick5.label}" dituliskan sebagai ${pick5.ans} menurut standar ISCN 2020/2024.`,
  });

  // D6: Mitosis checkpoint / anaphase failure
  qs.push({
    id: 'd6',
    category: 'dinamis',
    prompt:
      'Jika salah satu kinetokor belum tertambat K-fibers dengan tegangan seimbang saat metafase, apa yang dilakukan Spindle Assembly Checkpoint (SAC)?',
    options: [
      'Menunda pemotongan kohesin agar anafase berhenti sementara',
      'Memutus telomer secara paksa',
      'Menghapus seluruh pita G-bands',
      'Mengubah kromosom metasentris menjadi akrosentris',
    ],
    correctIndex: 0,
    explanation: 'Sinyal Mad2/BubR1 pada SAC menahan aktivitas separase sehingga kromatid tidak mengalami gagal pisah (nondisjunction).',
  });

  return qs;
}

export function getFullQuizBank(rng: () => number = Math.random): StudyQuizQuestion[] {
  return [...CONCEPTUAL_BANK, ...generateDynamicQuestions(rng)];
}

export function generateQuizSession(
  count: 5 | 10,
  rng: () => number = Math.random,
): StudyQuizQuestion[] {
  const shuffle = <T,>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const dynCount = count === 10 ? 4 : 2;
  const conceptCount = count - dynCount;
  const picked = [
    ...shuffle(CONCEPTUAL_BANK).slice(0, conceptCount),
    ...shuffle(generateDynamicQuestions(rng)).slice(0, dynCount),
  ];
  return shuffle(picked);
}
