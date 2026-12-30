import type {
  ChromosomePartId,
  ChromosomePartInfo,
  LevanClass,
  MorphologyConfig,
  MorphologyId,
  TutorialSlide,
  VisualModeId,
} from '../types/chromosome';

/**
 * Standar morfologi kromosom kuantitatif Levan, Fredga & Sandberg (1964)
 * yang terintegrasi dalam klasifikasi sitogenetika manusia ISCN 2020.
 *
 * - Arm ratio (r) = q / p
 * - Centromere Index (CI) = (p / (p + q)) × 100%
 */
export function calculateArmRatio(pLength: number, qLength: number): number {
  if (pLength <= 0) return Number.POSITIVE_INFINITY;
  if (qLength < 0) return 0;
  return qLength / pLength;
}

export function calculateCentromereIndex(pLength: number, qLength: number): number {
  const total = pLength + qLength;
  if (total <= 0) return 0;
  if (pLength <= 0) return 0;
  return (pLength / total) * 100;
}

export function classifyLevanMorphology(pLength: number, qLength: number): LevanClass {
  if (pLength <= 0) return 'telocentric';
  const ci = calculateCentromereIndex(pLength, qLength);
  if (ci >= 36.8) return 'metacentric';
  if (ci >= 25.0) return 'submetacentric';
  if (ci >= 12.5) return 'subtelocentric';
  return 'acrocentric';
}

export const VISUAL_MODES: Array<{
  id: VisualModeId;
  name: string;
  subtitle: string;
}> = [
  {
    id: 'sem',
    name: 'SEM Relief Kromatin',
    subtitle: 'Permukaan lup nukleosom ~10–11 nm & cincin kohesin',
  },
  {
    id: 'fluorescent',
    name: 'Fluorescent Karyotype',
    subtitle: 'Pita G-Bands ISCN, DAPI & probe telomer FISH',
  },
  {
    id: 'hierarchical',
    name: 'Hierarki Kromatin',
    subtitle: '1400 nm → lup kondensin II/I → nukleosom ~11 nm',
  },
];

export const ACROCENTRIC_AUTOSOMES = [13, 14, 15, 21, 22] as const;

export const CHROMOSOME_PARTS: Record<ChromosomePartId, ChromosomePartInfo> = {
  centromere: {
    id: 'centromere',
    name: 'Sentromer (Konstriksi Primer)',
    shortLabel: 'Sentromer',
    code: 'CEN',
    classification: 'Heterokromatin sentromerik terkondensasi padat',
    composition: 'DNA satelit alfa (~171 bp berulang) + nukleosom varian CENP-A',
    location: 'Penyempitan primer penghubung dua kromatid saudara',
    role: 'Penyatuan kromatid via cincin kohesin & landasan kinetokor',
    clinical:
      'Kerusakan sentromer memicu gagal pisah kromosom (nondisjunction → aneuploidi)',
    colorHex: '#f59e0b',
    description:
      'Sentromer adalah daerah penyempitan primer tempat dua kromatid saudara menyatu erat melalui kompleks cincin protein kohesin (SMC1/SMC3–RAD21). Daerah ini kaya sekuens DNA satelit alfa dan menggantikan histon H3 standar dengan varian epigenetik CENP-A sebagai penanda lokasi perakitan kinetokor.',
    functionText:
      'Menahan kromatid saudara tetap bersatu hingga pos pemeriksaan perakitan spindel (SAC) terpenuhi, kemudian dilepas enzim separase pada transisi metafase → anafase.',
    studySummary:
      'Pinggang pengikat dua kromatid saudara sebelum ditarik ke kutub sel saat pembelahan.',
  },
  kinetochore: {
    id: 'kinetochore',
    name: 'Kinetokor Trilaminar',
    shortLabel: 'Kinetokor',
    code: 'KIN',
    classification: 'Kompleks multi-protein berlapis tiga (Jaringan KMN)',
    composition: 'Pelat dalam (CENP-C/T) + interzona + pelat luar (Ndc80, Mis12, Knl1)',
    location: 'Permukaan lateral heterokromatin sentromerik di kedua kromatid',
    role: 'Penambat ujung plus K-fibers & sensor tegangan mekanik mitosis',
    clinical:
      'Target pengawasan Spindle Assembly Checkpoint (Mad2 / BubR1) untuk mencegah aneuploidi',
    colorHex: '#ef4444',
    description:
      'Kinetokor adalah rakitan cakram protein tiga lapis di sisi luar sentromer. Pelat dalam menempel pada kromatin CENP-A, zona tengah menjadi celah transmisi, dan pelat luar (jaringan KMN) menambat 20–30 mikrotubulus benang spindel (K-fibers).',
    functionText:
      'Mendeteksi bi-orientasi tarikan kutub yang seimbang. Selama masih ada kinetokor belum tertambat atau kurang tegang, sinyal SAC menunda anafase agar pembagian genom tetap akurat.',
    studySummary:
      'Pengait protein tiga lapis tempat tali spindel menempel untuk menarik kromatid.',
  },
  telomere: {
    id: 'telomere',
    name: 'Telomer & Struktur T-Loop',
    shortLabel: 'Telomer',
    code: 'TEL',
    classification: 'Tudung pelindung terminal & kompleks shelterin',
    composition: 'Ulangan tandem (TTAGGG)ₙ (~10–15 kb) + shelterin (TRF1, TRF2, POT1)',
    location: 'Keempat ujung terminal lengan kromatid p dan q',
    role: 'Mencegah degradasi enzimatik & fusi ujung antar-kromosom',
    clinical:
      'Pemendekan progresif terkait penuaan sel (senescence); reaktivasi telomerase lazim pada kanker',
    colorHex: '#eab308',
    description:
      'Telomer adalah tudung nukleoprotein di ujung kromosom linear manusia. Ujung untai tunggal 3′ melipat kembali ke dalam dupleks membentuk lengkung T-loop dan D-loop yang distabilkan kompleks shelterin sehingga tersembunyi dari sensor kerusakan DNA.',
    functionText:
      'Melindungi DNA terminal dari enzim nuklease dan mencegah sistem perbaikan sel mengira ujung kromosom sebagai patahan untai ganda (double-strand break) yang memicu kromosom cincin atau translokasi.',
    studySummary:
      'Tudung pelindung ujung kromosom seperti aglet tali sepatu agar DNA tidak terurai.',
  },
  parm: {
    id: 'parm',
    name: 'Lengan Pendek (Lengan p)',
    shortLabel: 'Lengan p',
    code: 'p',
    classification: 'Segmen kromatin superior di atas sentromer',
    composition:
      'Massa nukleosom ~10–11 nm tersusun dalam lup bersarang kondensin II (~400 kb) & kondensin I (~80 kb)',
    location: 'Sisi superior (proksimal atas) dari konstriksi primer sentromer',
    role: 'Menampung kluster gen fungsional & menentukan indeks sentromer',
    clinical:
      'Delesi terminal lengan pendek memicu sindrom genetik, contohnya Cri-du-chat (5p−)',
    colorHex: '#06b6d4',
    description:
      'Lengan p (dari bahasa Prancis petite, kecil) terletak di atas sentromer pada orientasi sitogenetika standar. Studi modern (Maeshima et al. 2016; Gibcus et al. 2018) menunjukkan kromatin metafase tidak membentuk serat kaku 30 nm, melainkan massa nukleosom ~10–11 nm yang dilipat menjadi lup bersarang oleh kondensin II dan kondensin I pada perancah heliks.',
    functionText:
      'Menyimpan kluster gen penting bagi perkembangan dan metabolisme. Perbandingan panjang p terhadap (p + q) menghasilkan Indeks Sentromer (CI) untuk mengklasifikasikan morfologi kromosom.',
    studySummary:
      'Lengan atas kromosom yang lebih pendek; rasionya menentukan bentuk kromosom.',
  },
  qarm: {
    id: 'qarm',
    name: 'Lengan Panjang (Lengan q)',
    shortLabel: 'Lengan q',
    code: 'q',
    classification: 'Segmen kromatin inferior di bawah sentromer',
    composition:
      'Lup kondensin II (~400 kb) & kondensin I (~80 kb) berporos heliks + Topoisomerase IIα',
    location: 'Sisi inferior (distal bawah) dari konstriksi primer sentromer',
    role: 'Menampung mayoritas urutan pengkode genom manusia',
    clinical:
      'Translokasi timbal balik t(9;22)(q34;q11) menghasilkan kromosom Philadelphia (BCR-ABL1) pada CML',
    colorHex: '#3b82f6',
    description:
      'Lengan q (huruf setelah p / sering diasosiasikan dengan queue) membawa porsi DNA terbesar pada hampir seluruh kromosom manusia. Kondensasi kompak dengan pola perancah heliks (spiral staircase) memampatkan DNA sentimeter menjadi beberapa mikrometer tanpa kusut.',
    functionText:
      'Memuat ribuan gen pengkode protein, reseptor, serta elemen pengatur transkripsi jarak jauh (enhancer dan insulator) yang diwariskan utuh ke sel anak.',
    studySummary:
      'Lengan bawah kromosom yang lebih panjang dan memuat sebagian besar informasi gen.',
  },
  bands: {
    id: 'bands',
    name: 'Pita G-Bands (Pewarnaan Giemsa)',
    shortLabel: 'G-Bands',
    code: 'G-B',
    classification: 'Pola pita melintang sitogenetika standar ISCN 2020',
    composition: 'Pita gelap G+ (heterokromatin kaya A–T) vs pita terang G− (eukromatin kaya G–C)',
    location: 'Berselang-seling di sepanjang lengan p dan q',
    role: 'Kode batang genetik untuk identifikasi pasangan kromosom 1–22, X, Y',
    clinical:
      'Memungkinkan pemetaan titik patah (breakpoint) delesi, inversi, duplikasi, dan translokasi',
    colorHex: '#94a3b8',
    description:
      'Pita G-Bands terbentuk setelah perlakuan enzim tripsin parsial diikuti pewarnaan Giemsa. Daerah gelap (G+) mencerminkan kromatin padat kaya pasangan basa A–T yang bereplikasi lebih lambat, sedangkan daerah terang (G−) lebih kaya G–C dan padat gen aktif.',
    functionText:
      'Menjadi penanda standar internasional (ISCN 2020) agar analis kariotipe dapat mengenali setiap kromosom secara pasti serta mendeteksi kelainan struktur mikro maupun makro.',
    studySummary:
      'Belang gelap-terang khas seperti barcode untuk mengenali nomor kromosom & kelainannya.',
  },
  satellite: {
    id: 'satellite',
    name: 'Satelit & Daerah NOR',
    shortLabel: 'Satelit NOR',
    code: 'NOR',
    classification: 'Trabant terminal & konstriksi sekunder akrosentris',
    composition: 'Kluster tandem gen rRNA (18S, 5.8S, 28S) + UBF / RNA Polimerase I',
    location:
      'Ujung lengan pendek kromosom akrosentris autosom (13, 14, 15, 21, 22); kromosom Y tidak memiliki NOR',
    role: 'Pusat pembentukan nukleolus & transkripsi RNA ribosom (rRNA)',
    clinical:
      'Fusi sentromerik antar-akrosentris memicu translokasi Robertsonik, misalnya rob(14;21)',
    colorHex: '#10b981',
    description:
      'Satelit kromosom (trabant) merupakan massa kromatin kecil yang dihubungkan ke ujung lengan p melalui tangkai konstriksi sekunder tipis. Tangkai ini berisi Nucleolar Organizer Region (NOR) pada autosom akrosentris 13, 14, 15, 21, dan 22 (sedangkan kromosom Y bersifat akrosentris tanpa satelit NOR).',
    functionText:
      'Mengatur pembentukan nukleolus selama interfase guna memproduksi RNA ribosom secara masif untuk perakitan ribosom sel.',
    studySummary:
      'Antena kecil di ujung lengan pendek kromosom 13, 14, 15, 21, dan 22 untuk membuat ribosom.',
  },
  spindle: {
    id: 'spindle',
    name: 'Serat Spindel Kinetokor (K-Fibers)',
    shortLabel: 'K-Fibers',
    code: 'K-F',
    classification: 'Berkas mikrotubulus paralel polimer α/β-tubulin',
    composition: '20–30 mikrotubulus (Ø 25 nm) per kinetokor yang tertambat di kompleks Ndc80',
    location: 'Membentang dari sentrosom kutub sel hingga pelat luar kinetokor',
    role: 'Membangkitkan gaya tarik depolimerisasi saat anafase',
    clinical:
      'Target kemoterapi anti-mitosis yang menstabilkan/mengganggu tubulin (paclitaxel, vinblastin)',
    colorHex: '#38bdf8',
    description:
      'K-fibers adalah berkas paralel mikrotubulus yang menghubungkan kutub sentrosom ke masing-masing pelat luar kinetokor. Pemendekan ujung plus (mekanisme depolimerisasi) disertai aliran balik tubulin menarik kromatid saudara ke arah kutub berlawanan.',
    functionText:
      'Menghasilkan tegangan bi-orientasi pada metafase dan menarik kromatid terpisah setelah kohesin terpotong pada anafase.',
    studySummary:
      'Kabel penarik sel yang memendek untuk memisahkan kromatid saudara ke dua kutub.',
  },
};

export const MORPHOLOGY_CONFIGS: Record<MorphologyId, MorphologyConfig> = {
  metacentric: {
    id: 'metacentric',
    name: 'Metasentris (p ≈ q)',
    shortName: 'Metasentris',
    ratioHint: 'p ≈ q · CI ≈ 48,4%',
    exampleChromosomes: 'Chr 1, 3, 16, 19, 20',
    iscnGroup: 'Grup A / E / F',
    referenceNote: 'Skematik terinspirasi Kromosom 1 (Levan: CI 36,8–50,0%)',
    pLength: 12.2,
    qLength: 13.0,
    radius: 1.32,
    hasSatellite: false,
    satelliteOffset: 0,
    pBands: [
      { tStart: 0.14, tEnd: 0.28, stain: 'gpos75', label: 'p13' },
      { tStart: 0.40, tEnd: 0.56, stain: 'gpos100', label: 'p22' },
      { tStart: 0.68, tEnd: 0.80, stain: 'gpos50', label: 'p32' },
      { tStart: 0.88, tEnd: 0.94, stain: 'gpos75', label: 'p36' },
    ],
    qBands: [
      { tStart: 0.08, tEnd: 0.20, stain: 'gvar', label: 'q12' },
      { tStart: 0.30, tEnd: 0.44, stain: 'gpos100', label: 'q23' },
      { tStart: 0.54, tEnd: 0.68, stain: 'gpos75', label: 'q31' },
      { tStart: 0.78, tEnd: 0.88, stain: 'gpos50', label: 'q41' },
    ],
  },
  submetacentric: {
    id: 'submetacentric',
    name: 'Submetasentris (p < q)',
    shortName: 'Submetasentris',
    ratioHint: 'p < q · CI ≈ 27,2%',
    exampleChromosomes: 'Chr 2, 4, 5, 7, X',
    iscnGroup: 'Grup B / C',
    referenceNote: 'Skematik terinspirasi Kromosom 4 / 7 (Levan: CI 25,0–36,8%)',
    pLength: 6.8,
    qLength: 18.2,
    radius: 1.32,
    hasSatellite: false,
    satelliteOffset: 0,
    pBands: [
      { tStart: 0.18, tEnd: 0.42, stain: 'gpos75', label: 'p13' },
      { tStart: 0.58, tEnd: 0.82, stain: 'gpos100', label: 'p15' },
    ],
    qBands: [
      { tStart: 0.10, tEnd: 0.22, stain: 'gpos75', label: 'q13' },
      { tStart: 0.32, tEnd: 0.44, stain: 'gpos100', label: 'q22' },
      { tStart: 0.54, tEnd: 0.67, stain: 'gpos50', label: 'q28' },
      { tStart: 0.76, tEnd: 0.88, stain: 'gpos100', label: 'q33' },
    ],
  },
  acrocentric: {
    id: 'acrocentric',
    name: 'Akrosentris + Satelit NOR',
    shortName: 'Akrosentris',
    ratioHint: 'p ≪ q · CI ≈ 11,3%',
    exampleChromosomes: 'Chr 13, 14, 15, 21, 22 (Y tanpa NOR)',
    iscnGroup: 'Grup D / G',
    referenceNote: 'Skematik terinspirasi Kromosom 21 / 14 (Levan: CI < 12,5%)',
    pLength: 2.6,
    qLength: 20.4,
    radius: 1.30,
    hasSatellite: true,
    satelliteOffset: 3.1,
    pBands: [{ tStart: 0.25, tEnd: 0.72, stain: 'gpos75', label: 'p11.2' }],
    qBands: [
      { tStart: 0.10, tEnd: 0.24, stain: 'gpos100', label: 'q11–q21' },
      { tStart: 0.36, tEnd: 0.52, stain: 'gpos75', label: 'q21.3' },
      { tStart: 0.64, tEnd: 0.78, stain: 'gpos100', label: 'q22.1' },
      { tStart: 0.84, tEnd: 0.92, stain: 'gpos50', label: 'q22.3' },
    ],
  },
};

export const TUTORIAL_SLIDES: TutorialSlide[] = [
  {
    id: 1,
    title: '1. Arsitektur Kromatid & Model Lup Kondensin Modern',
    lead: 'Kromosom metafase tersusun atas dua kromatid saudara identik hasil replikasi DNA yang dipadatkan oleh perancah heliks kondensin II (~400 kb) dan kondensin I (~80 kb) — bukan serat kaku 30 nm (Maeshima et al. 2016; Gibcus et al. 2018).',
    cards: [
      {
        title: 'Lengan p & Lengan q',
        body: 'Lengan pendek p (petite) dan lengan panjang q (queue) dipisahkan oleh konstriksi primer sentromer. Rasio p / (p + q) menentukan kelas morfologi menurut Levan et al. (1964).',
      },
      {
        title: 'Telomer & T-Loop',
        body: 'Tudung ulangan (TTAGGG)ₙ bersama kompleks shelterin di keempat ujung lengan menyembunyikan DNA terminal agar tidak terurai atau saling menyatu.',
      },
    ],
  },
  {
    id: 2,
    title: '2. Sentromer, Kinetokor & Tarikan Anafase',
    lead: 'Dua kromatid saudara tetap terikat cincin kohesin di sentromer hingga pos pemeriksaan perakitan spindel (SAC) memastikan kedua kinetokor tertambat seimbang ke kutub berlawanan.',
    cards: [
      {
        title: 'Kinetokor Trilaminar',
        body: 'Rakitan protein berlapis tiga (jaringan KMN) menambat 20–30 mikrotubulus K-fibers sebagai pengait gaya tarik mitosis.',
      },
      {
        title: 'Pemisahan Anafase Fleksibel',
        body: 'Tekan tombol Anafase untuk menyaksikan kromatid melengkung fleksibel akibat gesekan viskos sitoplasma saat K-fibers memendek menuju kutub sentrosom.',
      },
    ],
  },
  {
    id: 3,
    title: '3. Tiga Mode Visual & Morfologi ISCN 2020',
    lead: 'Beralih antara tampilan relief SEM, pendaran fluoresen G-bands/FISH, serta skema hierarki kromatin multi-skala sesuai standar sitogenetika klinis.',
    cards: [
      {
        title: 'SEM, Fluoresens & Hierarki',
        body: 'Mode Hierarki memperlihatkan poros heliks kondensin dan lup kromatin bersarang di dalam bayangan kromatid metafase.',
      },
      {
        title: 'Satelit NOR Akrosentris',
        body: 'Mode Akrosentris menampilkan konstriksi sekunder dan satelit NOR pengkode rRNA (dimiliki autosom 13, 14, 15, 21, 22 — kromosom Y akrosentris tanpa NOR).',
      },
    ],
  },
];

export const PART_ORDER: ChromosomePartId[] = [
  'centromere',
  'kinetochore',
  'telomere',
  'parm',
  'qarm',
  'bands',
  'satellite',
  'spindle',
];

export const QUICK_INSPECTOR_COMPONENTS = PART_ORDER.map((id) => ({
  key: id,
  code: CHROMOSOME_PARTS[id].code,
  label: CHROMOSOME_PARTS[id].shortLabel,
  color: CHROMOSOME_PARTS[id].colorHex,
}));
