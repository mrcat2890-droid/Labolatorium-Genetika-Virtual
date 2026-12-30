import type { MorphologyId, StructuralMutationId } from '../types/chromosome';

export interface StructuralMutationSpec {
  id: StructuralMutationId;
  shortName: string;
  title: string;
  iscnNotation: string;
  syndrome: string;
  category: 'normal' | 'delesi' | 'inversi' | 'translokasi';
  breakpoints: string;
  targetMorphology: MorphologyId;
  chromosomeCountNote: string;
  accentHex: string;
  studyExplanation: string;
  molecularNote: string;
  clinicalImpact: string;
  visualCue: string;
}

/**
 * Verified canonical ISCN 2020/2024 structural rearrangement definitions.
 */
export const STRUCTURAL_MUTATIONS: Record<StructuralMutationId, StructuralMutationSpec> = {
  normal: {
    id: 'normal',
    shortName: 'Normal',
    title: 'Kromosom Referensi Normal',
    iscnNotation: '46,XX / 46,XY',
    syndrome: 'Euploid seimbang',
    category: 'normal',
    breakpoints: 'Tidak ada patahan struktural',
    targetMorphology: 'metacentric',
    chromosomeCountNote: '46 kromosom (22 pasang autosom + 1 pasang gonosom)',
    accentHex: '#10b981',
    studyExplanation:
      'Kedua lengan kromosom p dan q utuh, pita G-bands berurutan teratur, serta tidak ada potongan DNA yang hilang atau bertukar tempat.',
    molecularNote:
      'Kromosom homolog berpasangan rapi saat meiosis sehingga gamet menerima dosis gen yang seimbang.',
    clinicalImpact: 'Normal / tanpa kelainan struktur kromosom.',
    visualCue: 'Lengan p dan q simetris utuh tanpa penanda titik patah.',
  },
  del_5p: {
    id: 'del_5p',
    shortName: 'Delesi 5p−',
    title: 'Delesi Terminal Lengan Pendek Chr\u00a05',
    iscnNotation: '46,XY,del(5)(p15.2)',
    syndrome: 'Sindrom Cri-du-chat',
    category: 'delesi',
    breakpoints: '5p15.2 (ujung terminal lengan p terputus)',
    targetMorphology: 'submetacentric',
    chromosomeCountNote: '46 kromosom (kehilangan segmen distal 5p)',
    accentHex: '#ef4444',
    studyExplanation:
      'Sebagian ujung lengan pendek kromosom 5 patah dan hilang. Karena banyak gen tumbuh-kembang hilang, suara tangis bayi terdengar khas seperti kucing.',
    molecularNote:
      'Delesi terminal di pita 5p15.2 menghilangkan region kritis haploinsufisiensi (termasuk lokus yang berperan pada perkembangan laring & saraf).',
    clinicalImpact:
      'Tangisan bernada tinggi khas pada bayi, mikrosefali, hipotonia, dan keterlambatan perkembangan.',
    visualCue: 'Ujung lengan p terpotong, cincin patahan merah menyala, dan fragmen transparan lepas di atas.',
  },
  inv_9: {
    id: 'inv_9',
    shortName: 'Inversi 9',
    title: 'Inversi Perisentrik Kromosom 9',
    iscnNotation: '46,XY,inv(9)(p11q13)',
    syndrome: 'Varian inversi perisentrik (umumnya jinak)',
    category: 'inversi',
    breakpoints: 'p11 dan q13 (mengapit sentromer)',
    targetMorphology: 'submetacentric',
    chromosomeCountNote: '46 kromosom (seimbang — tidak ada DNA hilang)',
    accentHex: '#a855f7',
    studyExplanation:
      'Segmen di sekitar sentromer patah di dua titik lalu berputar 180° dan menyambung kembali terbalik. Total gen tetap sama, hanya urutannya yang dibalik.',
    molecularNote:
      'Disebut perisentrik karena titik patah p11 dan q13 berada di sisi berlawanan sentromer; sering dianggap varian konstitusional umum (~1–3% populasi).',
    clinicalImpact:
      'Mayoritas pembawa sehat/asimtomatik; saat meiosis dapat terbentuk lup inversi yang kadang menurunkan kesuburan.',
    visualCue: 'Zona pita sekitar sentromer disorot ungu-amber sebagai segmen yang berputar 180°.',
  },
  rob_14_21: {
    id: 'rob_14_21',
    shortName: 'rob(14;21)',
    title: 'Translokasi Robertsonik (14;21)',
    iscnNotation: '45,XY,rob(14;21)(q10;q10)',
    syndrome: 'Risiko Sindrom Down translokasi (pada keturunan)',
    category: 'translokasi',
    breakpoints: '14q10 dan 21q10 (fusi sentromerik akrosentris)',
    targetMorphology: 'acrocentric',
    chromosomeCountNote: '45 kromosom pada pembawa seimbang (fusi Chr 14 + 21)',
    accentHex: '#f59e0b',
    studyExplanation:
      'Dua kromosom akrosentris (14 dan 21) bergabung di bagian sentromernya membentuk satu kromosom besar gabungan. Lengan sangat pendek (satelit NOR) hilang tanpa efek besar pada pembawa.',
    molecularNote:
      'Patahan di region sentromerik q10 menyatukan lengan panjang Chr 14 dan Chr 21 menjadi kromosom derivatif metasentris/submetasentris tanpa satelit NOR.',
    clinicalImpact:
      'Pembawa 45 kromosom umumnya sehat, namun berisiko menurunkan trisomi 21 translokasi (~4% kasus Sindrom Down).',
    visualCue: 'Satelit NOR hilang; kedua lengan q menyatu di sentromer (Chr 14q biru & Chr 21q amber).',
  },
  t_9_22: {
    id: 't_9_22',
    shortName: 't(9;22)',
    title: 'Kromosom Philadelphia (BCR::ABL1)',
    iscnNotation: '46,XY,t(9;22)(q34.1;q11.2)',
    syndrome: 'Leukemia Mieloid Kronis (CML)',
    category: 'translokasi',
    breakpoints: '9q34.1 dan 22q11.2 (translokasi resiprokal)',
    targetMorphology: 'acrocentric',
    chromosomeCountNote: '46 kromosom (membentuk der(22) Philadelphia memendek)',
    accentHex: '#ec4899',
    studyExplanation:
      'Ujung lengan panjang kromosom 9 dan kromosom 22 saling bertukar tempat! Hasilnya, kromosom 22 menjadi lebih pendek dan memunculkan gen gabungan pemicu pembelahan sel darah putih tak terkendali.',
    molecularNote:
      'Fusi gen BCR (22q11.2) dan ABL1 (9q34.1) pada derivative chromosome 22 menghasilkan tirosin kinase BCR::ABL1 yang aktif terus-menerus (target terapi imatinib).',
    clinicalImpact:
      'Penanda diagnostik klasik CML (~95% kasus) dan sebagian ALL dewasa.',
    visualCue: 'Lengan q memendek (der(22)) dengan ujung magenta dari 9q34.1 & cincin fusi BCR::ABL1.',
  },
};

export const STRUCTURAL_MUTATION_ORDER: StructuralMutationId[] = [
  'normal',
  'del_5p',
  'inv_9',
  'rob_14_21',
  't_9_22',
];

export interface KaryotypeChallenge {
  id: string;
  label: string;
  pLen: number;
  qLen: number;
  hasSatellite: boolean;
  expectedMorph: MorphologyId;
  iscnGroupHint: string;
  clue: string;
}

export const KARYOTYPE_CHALLENGES: KaryotypeChallenge[] = [
  {
    id: 'chr1',
    label: 'Sampel A · Besar, sentromer hampir di tengah',
    pLen: 12.2,
    qLen: 13.0,
    hasSatellite: false,
    expectedMorph: 'metacentric',
    iscnGroupHint: 'Grup A (contoh Chr 1)',
    clue: 'Bandingkan panjang lengan atas (p) dan bawah (q): selisihnya sangat kecil!',
  },
  {
    id: 'chr3',
    label: 'Sampel B · Sedang–besar, lengan seimbang',
    pLen: 11.4,
    qLen: 12.6,
    hasSatellite: false,
    expectedMorph: 'metacentric',
    iscnGroupHint: 'Grup A (contoh Chr 3)',
    clue: 'Hitung rasio lengan p terhadap panjang total — selisih keduanya sangat tipis!',
  },
  {
    id: 'chr4',
    label: 'Sampel C · Lengan p jelas lebih pendek dari q',
    pLen: 6.8,
    qLen: 18.2,
    hasSatellite: false,
    expectedMorph: 'submetacentric',
    iscnGroupHint: 'Grup B (contoh Chr 4)',
    clue: 'CI sekitar 27,2% (di antara 25,0% dan 36,8%).',
  },
  {
    id: 'chr7',
    label: 'Sampel D · Sentromer agak bergeser ke atas',
    pLen: 8.0,
    qLen: 17.0,
    hasSatellite: false,
    expectedMorph: 'submetacentric',
    iscnGroupHint: 'Grup C (contoh Chr 7)',
    clue: 'Rasio q/p ≈ 2,13; bukan tepat di tengah tetapi p masih cukup panjang.',
  },
  {
    id: 'chr21',
    label: 'Sampel E · Lengan p sangat pendek + satelit NOR',
    pLen: 2.6,
    qLen: 20.4,
    hasSatellite: true,
    expectedMorph: 'acrocentric',
    iscnGroupHint: 'Grup G (contoh Chr 21)',
    clue: 'Ada tangkai tipis & antena satelit NOR di ujung atas (CI < 12,5%).',
  },
  {
    id: 'chr14',
    label: 'Sampel F · Akrosentris pembawa gen rRNA',
    pLen: 2.4,
    qLen: 20.8,
    hasSatellite: true,
    expectedMorph: 'acrocentric',
    iscnGroupHint: 'Grup D (contoh Chr 14)',
    clue: 'Salah satu autosom 13, 14, 15, 21, 22 yang memiliki NOR (ingat: Y tanpa NOR).',
  },
];
