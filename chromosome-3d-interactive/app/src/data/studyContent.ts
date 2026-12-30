import type {
  ChromosomePartId,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../types/chromosome';

export interface StudyMissionStep {
  id: number;
  badge: string;
  title: string;
  summary: string;
  tip: string;
  funFact: string;
  applyState: {
    morphology?: MorphologyId;
    visualMode?: VisualModeId;
    mutation?: StructuralMutationId;
    filterId?: 'all' | ChromosomePartId;
    spindleVisible?: boolean;
    labelsVisible?: boolean;
    autoRotate?: boolean;
    triggerAnaphase?: boolean;
  };
}

export const STUDY_MISSIONS: StudyMissionStep[] = [
  {
    id: 1,
    badge: 'Misi 1 dari 6',
    title: 'Kenalan dengan Lengan p, q & Sentromer',
    summary:
      'Kromosom metafase terdiri dari dua kromatid saudara kembar yang diikat oleh pinggang sentromer. Lengan atas disebut p (petite/pendek) dan lengan bawah disebut q (queue/panjang).',
    tip: 'Geser layar untuk memutar 360° dan ketuk langsung bagian kromosom berwarna.',
    funFact:
      'Lengan kromosom bukan serat kaku 30 nm, melainkan massa nukleosom ~10–11 nm yang terlipat dalam lup kondensin II & I.',
    applyState: {
      morphology: 'metacentric',
      visualMode: 'sem',
      mutation: 'normal',
      filterId: 'all',
      labelsVisible: true,
      autoRotate: true,
      spindleVisible: true,
    },
  },
  {
    id: 2,
    badge: 'Misi 2 dari 6',
    title: 'Kinetokor & Tarikan Anafase',
    summary:
      'Di sisi luar sentromer ada pengait protein tiga lapis bernama kinetokor. Saat semua tali spindel (K-fibers) menempel seimbang, cincin kohesin dipotong dan kromatid ditarik ke kutub berlawanan.',
    tip: 'Perhatikan cincin kohesin kuning menghilang saat kromatid mulai membengkok terpisah!',
    funFact:
      'Satu kinetokor manusia menambat sekitar 20–30 mikrotubulus paralel sekaligus.',
    applyState: {
      morphology: 'metacentric',
      visualMode: 'sem',
      mutation: 'normal',
      filterId: 'all',
      spindleVisible: true,
      autoRotate: false,
      triggerAnaphase: true,
    },
  },
  {
    id: 3,
    badge: 'Misi 3 dari 6',
    title: 'Telomer T-Loop & Penuaan Sel',
    summary:
      'Keempat ujung kromosom dilindungi tudung telomer dengan urutan berulang (TTAGGG)ₙ yang melipat membentuk T-loop agar DNA tidak terurai atau saling menempel.',
    tip: 'Coba ketuk tudung kuning telomer di ujung lengan untuk membaca fungsi shelterin.',
    funFact:
      'Telomer sedikit memendek tiap kali sel membelah — mekanisme ini disebut jam biologis penuaan seluler.',
    applyState: {
      morphology: 'metacentric',
      visualMode: 'fluorescent',
      mutation: 'normal',
      filterId: 'telomere',
      autoRotate: true,
    },
  },
  {
    id: 4,
    badge: 'Misi 4 dari 6',
    title: 'Morfologi ISCN & Satelit NOR',
    summary:
      'Posisi sentromer membagi kromosom menjadi metasentris, submetasentris, dan akrosentris. Autosom akrosentris (13, 14, 15, 21, 22) memiliki tangkai konstriksi sekunder & satelit NOR di ujung lengan p.',
    tip: 'Lihat bahwa telomer pelindung selalu berada di ujung paling luar satelit NOR.',
    funFact:
      'Kromosom Y juga bertipe akrosentris, tetapi TIDAK memiliki satelit NOR pengkode rRNA!',
    applyState: {
      morphology: 'acrocentric',
      visualMode: 'sem',
      mutation: 'normal',
      filterId: 'all',
      autoRotate: false,
    },
  },
  {
    id: 5,
    badge: 'Misi 5 dari 6',
    title: 'Pita G-Bands: Barcode Genetik',
    summary:
      'Pewarnaan Giemsa memunculkan belang gelap (G+, padat heterokromatin kaya A–T) dan terang (G−, kaya G–C & aktif gen). Pola belang inilah yang dipakai dokter mengenali pasangan kromosom 1–22, X, Y.',
    tip: 'Mode Fluorescent Karyotype menonjolkan kontras pita gelap-terang khas sitogenetika klinis.',
    funFact:
      'Dari pola pita G-bands, ahli genetika bisa melacak segmen kecil DNA yang hilang atau berpindah tempat.',
    applyState: {
      morphology: 'submetacentric',
      visualMode: 'fluorescent',
      mutation: 'normal',
      filterId: 'bands',
      autoRotate: true,
    },
  },
  {
    id: 6,
    badge: 'Misi 6 dari 6',
    title: 'Mutasi Struktural & Translokasi',
    summary:
      'Jika kromosom patah dan salah sambung, dapat muncul delesi (seperti 5p− Cri-du-chat), inversi, translokasi Robertsonik rob(14;21), hingga kromosom Philadelphia t(9;22).',
    tip: 'Buka tab "Mutasi" di panel kiri untuk membandingkan keempat kelainan tersebut di 3D!',
    funFact:
      'Translokasi t(9;22) memendekkan kromosom 22 dan melahirkan fusi BCR::ABL1 yang kini bisa ditarget terapi modern.',
    applyState: {
      morphology: 'acrocentric',
      visualMode: 'fluorescent',
      mutation: 't_9_22',
      filterId: 'all',
      autoRotate: false,
    },
  },
];

export interface StudyQuickCard {
  title: string;
  nickname: string;
  pairLabel: string;
  analogy: string;
  whyItMatters: string;
  colorHex: string;
}

export const STUDY_COMPONENT_CARDS: Record<ChromosomePartId, StudyQuickCard> = {
  centromere: {
    title: 'Sentromer',
    nickname: 'Pinggang Pengikat Kromatid',
    pairLabel: 'Diikat cincin kohesin & marka CENP-A',
    analogy: 'Seperti sabuk yang mengikat dua tali sepatu kembar sampai waktunya dipisah.',
    whyItMatters:
      'Kalau sentromer gagal bekerja, kromosom bisa tertarik dua-duanya ke satu sel (nondisjunction).',
    colorHex: '#f59e0b',
  },
  kinetochore: {
    title: 'Kinetokor Trilaminar',
    nickname: 'Pengait Tali Spindel',
    pairLabel: '3 lapis protein (jaringan KMN)',
    analogy: 'Seperti karabiner panjat tebing yang mengaitkan kabel derek ke kromosom.',
    whyItMatters:
      'Mendeteksi tegangan tarikan kedua kutub supaya pembagian genom tidak timpang.',
    colorHex: '#ef4444',
  },
  telomere: {
    title: 'Telomer & T-Loop',
    nickname: 'Tudung Pelindung Ujung',
    pairLabel: 'Ulangan (TTAGGG)ₙ + Shelterin',
    analogy: 'Persis seperti plastik kecil (aglet) di ujung tali sepatu agar tidak berserabut.',
    whyItMatters:
      'Mencegah enzim sel memakan ujung DNA atau menyambungkan dua kromosom yang salah.',
    colorHex: '#eab308',
  },
  parm: {
    title: 'Lengan Pendek (p)',
    nickname: 'Petite Arm (Bagian Atas)',
    pairLabel: 'Di atas konstriksi primer sentromer',
    analogy: 'Lengan atas pada huruf X; makin pendek lengan p, makin tinggi letak sentromernya.',
    whyItMatters:
      'Delesi ujung lengan pendek seperti 5p− (Cri-du-chat) dapat menimbulkan gangguan perkembangan berat.',
    colorHex: '#06b6d4',
  },
  qarm: {
    title: 'Lengan Panjang (q)',
    nickname: 'Queue Arm (Bagian Bawah)',
    pairLabel: 'Di bawah konstriksi primer sentromer',
    analogy: 'Bagian kaki panjang kromosom tempat ribuan instruksi protein disimpan.',
    whyItMatters:
      'Pertukaran ujung lengan q pada kromosom 9 dan 22 memicu leukemia CML (kromosom Philadelphia).',
    colorHex: '#3b82f6',
  },
  bands: {
    title: 'Pita G-Bands',
    nickname: 'Barcode Identitas Kromosom',
    pairLabel: 'G+ gelap (A–T) · G− terang (G–C)',
    analogy: 'Seperti kode batang barang di minimarket untuk mengenali nomor kromosom 1–22, X, Y.',
    whyItMatters:
      'Membantu analis kariotipe menemukan lokasi tepat potongan DNA yang hilang atau berpindah.',
    colorHex: '#94a3b8',
  },
  satellite: {
    title: 'Satelit & Daerah NOR',
    nickname: 'Antena Pembuat Ribosom',
    pairLabel: 'Hanya di autosom 13, 14, 15, 21, 22',
    analogy: 'Seperti stasiun kecil di ujung lengan p yang khusus mencetak komponen ribosom (rRNA).',
    whyItMatters:
      'Kromosom Y bersifat akrosentris tanpa NOR. Fusi dua akrosentris menghasilkan rob(14;21).',
    colorHex: '#10b981',
  },
  spindle: {
    title: 'Serat Spindel (K-Fibers)',
    nickname: 'Kabel Penarik Kutub',
    pairLabel: '20–30 mikrotubulus per kinetokor',
    analogy: 'Seperti tali katrol yang memendek untuk menarik kromatid ke sisi kiri dan kanan sel.',
    whyItMatters:
      'Obat kemoterapi tertentu (paclitaxel/vinblastin) menghentikan pembelahan sel kanker lewat serat ini.',
    colorHex: '#38bdf8',
  },
};
