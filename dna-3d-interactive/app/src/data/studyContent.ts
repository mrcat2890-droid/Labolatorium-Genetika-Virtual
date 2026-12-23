import { AssemblyModeType, ConformationType, FilterComponentType, MolecularConditionType, RenderModeType } from '../types/dna';

export interface StudyLessonStep {
    id: number;
    badge: string;
    title: string;
    summary: string;
    tip: string;
    funFact: string;
    applyState: {
        conformation?: ConformationType;
        renderMode?: RenderModeType;
        condition?: MolecularConditionType;
        assemblyMode?: AssemblyModeType;
        filterComponent?: FilterComponentType;
        autoRotate?: boolean;
        showIons?: boolean;
        temperatureC?: number;
        labelsVisible?: boolean;
        sequence?: string;
    };
}

export const STUDY_LESSONS: StudyLessonStep[] = [
    {
        id: 1,
        badge: 'Misi 1 dari 6',
        title: 'Kenalan dengan Tangga DNA',
        summary: 'Bayangkan DNA seperti tangga tali yang terpilin. Dua pegangan di samping (pita ungu) menjaga kode rahasia di anak tangga tengah.',
        tip: 'Geser layar untuk memutar DNA 360° dan cubit/scroll untuk memperbesar.',
        funFact: 'Jika seluruh DNA di 1 sel tubuhmu diluruskan, panjangnya hampir 2 meter!',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'normal',
            assemblyMode: 'assembled',
            filterComponent: 'all',
            autoRotate: true,
            showIons: false,
            temperatureC: 37,
            labelsVisible: true
        }
    },
    {
        id: 2,
        badge: 'Misi 2 dari 6',
        title: 'Siapa Berpasangan dengan Siapa?',
        summary: 'Anak tangga DNA punya pasangan tetap (Aturan Chargaff): Biru (A) selalu dengan Kuning (T) lewat 2 ikatan. Hijau (G) selalu dengan Merah (C) lewat 3 ikatan yang lebih kuat.',
        tip: 'Coba ketuk salah satu basa warna (A, T, G, atau C) langsung di model 3D!',
        funFact: 'Trik hafalan cepat: A-T ("Apel di Tas") dan G-C ("Gula di Cangkir").',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'normal',
            assemblyMode: 'assembled',
            filterComponent: 'all',
            autoRotate: false,
            temperatureC: 37
        }
    },
    {
        id: 3,
        badge: 'Misi 3 dari 6',
        title: 'Membuka Ritsleting DNA',
        summary: 'Saat sel perlu membaca atau menyalin kode genetik, jembatan ikatan hidrogen di tengah dibuka perlahan seperti ritsleting agar kedua untai terpisah.',
        tip: 'Amati bagaimana ikatan hidrogen meregang dan putus satu per satu dari bawah.',
        funFact: 'Bagian yang banyak A=T lebih mudah terbuka karena hanya punya 2 ikatan.',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'normal',
            assemblyMode: 'unzipped',
            filterComponent: 'all',
            autoRotate: false
        }
    },
    {
        id: 4,
        badge: 'Misi 4 dari 6',
        title: 'DNA Menggandakan Diri',
        summary: 'DNA membelah menjadi dua cabang. Setiap untai lama langsung dipasangi nukleotida baru (berwarna hijau terang) sehingga terbentuk 2 DNA kembar yang identik.',
        tip: 'Perhatikan sisi kanan (untai lambat) yang tersusun dalam potongan kecil (fragmen Okazaki).',
        funFact: 'Proses ini disebut Replikasi Semikonservatif karena setiap DNA baru menyimpan separuh untai lama.',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'normal',
            assemblyMode: 'replication',
            filterComponent: 'all',
            autoRotate: false
        }
    },
    {
        id: 5,
        badge: 'Misi 5 dari 6',
        title: 'Efek Sinar UV pada DNA',
        summary: 'Radiasi sinar UV matahari dapat membuat dua huruf T bersebelahan saling menempel (Dimer Timin / CPD), sehingga batang DNA melengkung sekitar 30°.',
        tip: 'Lihat tahap 1: ikatan silang terbentuk dulu, lalu tahap 2: DNA perlahan membengkok!',
        funFact: 'Itulah alasan kita perlu tabir surya (sunscreen) — agar sel kulit tidak kerepotan memperbaiki DNA yang bengkok.',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'thymine_dimer',
            assemblyMode: 'assembled',
            filterComponent: 'all',
            autoRotate: true
        }
    },
    {
        id: 6,
        badge: 'Misi 6 dari 6',
        title: 'Dari DNA ke Protein (Dogma Sentral)',
        summary: 'Sel menyalin sebagian DNA menjadi pita tunggal mRNA berwarna ungu. Di mRNA, huruf T diganti dengan U (Urasil). Setiap 3 huruf mRNA (kodon) akan menjadi 1 asam amino!',
        tip: 'Buka tab "Dogma" untuk menyusun mRNA sendiri lalu melihat urutan asam aminonya.',
        funFact: 'Kodon AUG selalu menjadi sinyal "START" (Metionina) untuk memulai pembuatan protein.',
        applyState: {
            conformation: 'B',
            renderMode: 'bio',
            condition: 'normal',
            assemblyMode: 'transcription',
            filterComponent: 'all',
            autoRotate: false,
            sequence: 'ATGGCCTTCGATTAA'
        }
    }
];

export interface StudyQuickCard {
    title: string;
    nickname: string;
    pairLabel: string;
    analogy: string;
    whyItMatters: string;
    colorHex: string;
}

export const STUDY_COMPONENT_CARDS: Record<string, StudyQuickCard> = {
    A: {
        title: 'Adenina (A)',
        nickname: 'Huruf Biru · Purin',
        pairLabel: 'Selalu berpasangan dengan T (2 ikatan)',
        analogy: 'Trik hafal: "Apel di Tas" (A–T). Punya 2 cincin sehingga ukurannya agak panjang.',
        whyItMatters: 'Karena hanya punya 2 ikatan hidrogen, area kaya A–T lebih mudah dibuka saat sel mulai menyalin gen.',
        colorHex: '#1d63ff'
    },
    T: {
        title: 'Timina (T)',
        nickname: 'Huruf Kuning · Pirimidin',
        pairLabel: 'Selalu berpasangan dengan A (2 ikatan)',
        analogy: 'Huruf khusus DNA (di RNA diganti Urasil/U). Punya 1 cincin yang pas dipasangkan dengan A.',
        whyItMatters: 'Kalau kena sinar UV berlebihan, dua huruf T yang bersebelahan bisa lengket dan menekuk DNA.',
        colorHex: '#ffb703'
    },
    G: {
        title: 'Guanina (G)',
        nickname: 'Huruf Hijau · Purin',
        pairLabel: 'Selalu berpasangan dengan C (3 ikatan)',
        analogy: 'Trik hafal: "Gula di Cangkir" (G–C). Ukurannya 2 cincin sama seperti A.',
        whyItMatters: 'Tiga ikatan hidrogen membuat pasangan G–C lebih tahan panas dan memperkokoh tangga DNA.',
        colorHex: '#00d659'
    },
    C: {
        title: 'Sitosina (C)',
        nickname: 'Huruf Merah · Pirimidin',
        pairLabel: 'Selalu berpasangan dengan G (3 ikatan)',
        analogy: 'Pasangan kuat dari G. Bentuknya 1 cincin tunggal agar lebar tangga DNA selalu sama.',
        whyItMatters: 'Di sinilah sel sering menempelkan "sakelar mati" (metilasi 5-mC) untuk mengatur kapan gen aktif.',
        colorHex: '#ff2a4b'
    },
    backbone: {
        title: 'Pita Gula–Fosfat',
        nickname: 'Pegangan Tangga DNA',
        pairLabel: 'Dua untai berlawanan arah (5′→3′)',
        analogy: 'Seperti dua sisi pegangan tangga yang kuat dan melindungi kode huruf di bagian tengah.',
        whyItMatters: 'Tersusun dari gula deoksiribosa dan fosfat bermuatan negatif sehingga DNA mudah larut di dalam sel.',
        colorHex: '#5c6ae4'
    },
    hbond: {
        title: 'Ikatan Hidrogen',
        nickname: 'Resleting Tengah DNA',
        pairLabel: 'A=T (2 ikatan) · G≡C (3 ikatan)',
        analogy: 'Seperti magnet kecil yang cukup kuat untuk menyatukan dua sisi, tapi tetap bisa dibuka tanpa merusak DNA.',
        whyItMatters: 'Inilah yang membuat DNA bisa membuka diri saat replikasi lalu menutup kembali dengan rapi.',
        colorHex: '#38bdf8'
    },
    methylation: {
        title: 'Sakelar Gen (Metilasi)',
        nickname: 'Gugus Metil 5-mC',
        pairLabel: 'Menempel di huruf C',
        analogy: 'Seperti selotip penutup sakelar lampu — huruf DNA tidak berubah, tetapi gen tersebut "diistirahatkan".',
        whyItMatters: 'Itulah mengapa sel otak dan sel otot punya DNA yang sama persis, namun tugasnya berbeda.',
        colorHex: '#c084fc'
    },
    thymine_dimer: {
        title: 'DNA Bengkok (Sinar UV)',
        nickname: 'Dimer Timin / CPD',
        pairLabel: 'Dua T bersebelahan menempel',
        analogy: 'Seperti dua anak tangga yang meleleh dan lengket gara-gara terlalu lama kena sinar matahari.',
        whyItMatters: 'Lengkungan 30° ini menghalangi mesin penyalin DNA; jika tidak diperbaiki dapat memicu mutasi kulit.',
        colorHex: '#fb923c'
    },
    intercalator: {
        title: 'Molekul Penyisip (Obat)',
        nickname: 'Interkalator Planar',
        pairLabel: 'Menyelip di antara anak tangga',
        analogy: 'Seperti kartu pipih yang diselipkan paksa di antara tumpukan buku sehingga jaraknya meregang.',
        whyItMatters: 'Obat kemoterapi memakai cara ini untuk menghentikan perbanyakan sel kanker.',
        colorHex: '#f43f5e'
    },
    ion_mg: {
        title: 'Ion Magnesium (Mg²⁺)',
        nickname: 'Pelindung Muatan DNA',
        pairLabel: 'Mendampingi pita fosfat (-)',
        analogy: 'Seperti bantal peredam agar dua pita DNA bermuatan negatif tidak saling dorong dan tercerai-berai.',
        whyItMatters: 'Membantu menjaga bentuk heliks ganda tetap stabil di dalam cairan sel.',
        colorHex: '#2dd4bf'
    },
    water_hydration: {
        title: 'Molekul Air (H₂O)',
        nickname: 'Pengunci Bentuk B-DNA',
        pairLabel: 'Berbaris rapi di lekukan minor',
        analogy: 'Lapisan air yang memeluk celah DNA seperti bantal penahan kelembapan.',
        whyItMatters: 'Jika air hilang (dehidrasi), DNA berubah bentuk dari B-DNA menjadi A-DNA yang lebih lebar.',
        colorHex: '#67e8f9'
    },
    C_atom: {
        title: 'Atom Karbon (C)',
        nickname: 'Rangka Utama Molekul',
        pairLabel: 'Bola abu-abu gelap di mode atom',
        analogy: 'Seperti balok LEGO utama yang menyusun cincin basa dan tulang gula DNA.',
        whyItMatters: 'Karbon bisa membentuk 4 ikatan sekaligus sehingga molekul kehidupan bisa bercabang dan stabil.',
        colorHex: '#64748b'
    },
    N_atom: {
        title: 'Atom Nitrogen (N)',
        nickname: 'Identitas Basa Nitrogen',
        pairLabel: 'Bola biru di mode atom',
        analogy: 'Inilah alasan A, T, G, dan C disebut "basa nitrogen" — karena atom N ada di tengah cincinnya.',
        whyItMatters: 'Atom nitrogen ikut membentuk ikatan hidrogen yang menghubungkan kedua sisi tangga DNA.',
        colorHex: '#2563eb'
    },
    O_atom: {
        title: 'Atom Oksigen (O)',
        nickname: 'Pembawa Muatan Negatif',
        pairLabel: 'Bola merah di mode atom',
        analogy: 'Seperti magnet kecil yang suka menarik air dan ion bermuatan positif (Mg²⁺).',
        whyItMatters: 'Oksigen pada gugus fosfat membuat DNA mudah larut di dalam cairan sel tubuh.',
        colorHex: '#ef4444'
    },
    P_atom: {
        title: 'Atom Fosfor (P)',
        nickname: 'Inti Pegangan Tangga',
        pairLabel: 'Bola oranye/kuning di pita luar',
        analogy: 'Seperti paku penyambung antar-anak tangga di sepanjang pegangan luar DNA.',
        whyItMatters: 'Fosfor menyatukan gula satu dengan gula berikutnya lewat ikatan fosfodiester yang kuat.',
        colorHex: '#f59e0b'
    },
    H_atom: {
        title: 'Atom Hidrogen (H)',
        nickname: 'Atom Paling Kecil',
        pairLabel: 'Bola putih di mode atom',
        analogy: 'Pengait mungil yang menjadi jembatan "ritsleting" antara pasangan A–T dan G–C.',
        whyItMatters: 'Ikatan hidrogen mudah dibuka saat suhu naik atau saat sel ingin menyalin kode DNA.',
        colorHex: '#e2e8f0'
    },
    electrostatic: {
        title: 'Peta Muatan Listrik (ESP)',
        nickname: 'Merah (−) · Netral · Biru (+)',
        pairLabel: 'Visualisasi gaya listrik permukaan DNA',
        analogy: 'Pita luar tampak merah karena penuh gugus fosfat bermuatan negatif, seperti kulit magnet tolak-menolak.',
        whyItMatters: 'Muatan negatif inilah yang menarik protein histon (bermuatan positif) agar DNA bisa tergulung rapi.',
        colorHex: '#ef4444'
    },
    U: {
        title: 'Urasil (U)',
        nickname: 'Huruf Pink Khusus RNA',
        pairLabel: 'Menggantikan T saat berpasangan dengan A',
        analogy: 'Bayangkan U seperti "kembaran ringan" dari huruf T yang hanya dipakai saat menyalin pesan ke mRNA.',
        whyItMatters: 'Ciri utama pembeda RNA dari DNA: mRNA memakai A, U, G, C (bukan A, T, G, C).',
        colorHex: '#db2777'
    },
    mrna: {
        title: 'Untai mRNA',
        nickname: 'Kurir Kode Genetik (Pita Ungu)',
        pairLabel: 'Untai tunggal hasil transkripsi DNA',
        analogy: 'Seperti foto salinan 1 halaman resep dari buku induk DNA yang bisa dibawa keluar perpustakaan sel.',
        whyItMatters: 'mRNA membawa kode triplet (kodon) menuju ribosom untuk dirangkai menjadi protein tubuhmu.',
        colorHex: '#9333ea'
    }
};

export const STUDY_COLOR_LEGEND = [
    { key: 'A', label: 'A (Biru)', color: '#1d63ff' },
    { key: 'T', label: 'T (Kuning)', color: '#ffb703' },
    { key: 'G', label: 'G (Hijau)', color: '#00d659' },
    { key: 'C', label: 'C (Merah)', color: '#ff2a4b' },
    { key: 'backbone', label: 'Pita Ungu', color: '#5c6ae4' },
    { key: 'hbond', label: 'Ikatan H', color: '#38bdf8' }
];

export interface StudyQuizQuestion {
    id: number;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
}

export const STUDY_QUIZ_QUESTIONS: StudyQuizQuestion[] = [
    {
        id: 1,
        question: 'Jika satu untai DNA memiliki urutan A–T–G–C, apa urutan untai pasangannya?',
        options: ['T–A–C–G', 'A–T–G–C', 'C–G–T–A', 'G–C–A–T'],
        correctIndex: 0,
        explanation: 'Benar! Menurut aturan Chargaff, A selalu berpasangan dengan T dan G selalu berpasangan dengan C.'
    },
    {
        id: 2,
        question: 'Mengapa daerah DNA yang kaya pasangan G–C lebih tahan panas daripada A–T?',
        options: [
            'Karena G–C dihubungkan 3 ikatan hidrogen, sedangkan A–T hanya 2',
            'Karena warna G–C lebih gelap menyerap panas',
            'Karena G–C tidak punya ikatan hidrogen',
            'Karena A–T tidak memiliki gula deoksiribosa'
        ],
        correctIndex: 0,
        explanation: 'Tepat! G≡C memiliki 3 ikatan hidrogen sehingga butuh energi (suhu) lebih besar untuk memisahkannya.'
    },
    {
        id: 3,
        question: 'Apa arti dari "Replikasi Semikonservatif" pada DNA?',
        options: [
            'DNA baru sepenuhnya terbuat dari bahan lama',
            'Setiap DNA baru berisi 1 untai lama + 1 untai baru hasil salinan',
            'DNA hanya menyalin setengah panjangnya saja',
            'DNA tidak bisa membuka kedua untainya'
        ],
        correctIndex: 1,
        explanation: 'Betul! Dua untai induk memisah, lalu masing-masing menjadi cetakan bagi 1 untai baru (berwarna hijau pada simulasi).'
    },
    {
        id: 4,
        question: 'Apa dampak langsung paparan sinar UV-B pada dua basa Timin (T) yang bersebelahan?',
        options: [
            'Menempel (Dimer Timin) dan menekuk sumbu DNA sekitar 30°',
            'Mengubah semua huruf T menjadi huruf G',
            'Membuat DNA berubah menjadi kristal garam',
            'Tidak memengaruhi bentuk DNA sama sekali'
        ],
        correctIndex: 0,
        explanation: 'Tepat sekali! Ikatan silang siklobutana (CPD) mengunci dua huruf T dan membengkokkan struktur heliks ganda.'
    },
    {
        id: 5,
        question: 'Apa fungsi utama metilasi (penambahan gugus -CH₃) pada sitosin (C)?',
        options: [
            'Memutus pita gula-fosfat menjadi potongan kecil',
            'Mematikan atau menurunkan aktivitas gen sementara tanpa mengubah urutan DNA',
            'Menambah panjang tangga DNA dua kali lipat',
            'Mengganti warna pasangan basa menjadi kuning'
        ],
        correctIndex: 1,
        explanation: 'Mantap! Metilasi bertindak seperti sakelar epigenetik yang mengatur kapan suatu gen aktif atau diistirahatkan.'
    },
    {
        id: 6,
        question: 'Bagian luar "pegangan tangga" DNA tersusun dari...',
        options: ['Gula deoksiribosa dan gugus fosfat', 'Asam amino dan lemak', 'Gula ribosa dan urasil', 'Hanya ikatan hidrogen'],
        correctIndex: 0,
        explanation: 'Tepat! Tulang punggung DNA tersusun dari pengulangan gula deoksiribosa dan fosfat (bermuatan negatif).'
    },
    {
        id: 7,
        question: 'Apa sifat kedua untai DNA yang saling berhadapan?',
        options: ['Paralel searah (5′→3′ dan 5′→3′)', 'Antiparalel berlawanan arah (5′→3′ dan 3′→5′)', 'Berpotongan tegak lurus', 'Terpisah seluruhnya'],
        correctIndex: 1,
        explanation: 'Betul! Kedua untai berjalan berlawanan arah agar pasangan basa dapat sejajar membentuk ikatan hidrogen.'
    },
    {
        id: 8,
        question: 'Bentuk DNA paling umum di dalam sel tubuh yang berair adalah...',
        options: ['B-DNA (heliks kanan, 10,5 pb/putaran)', 'Z-DNA (heliks kidal)', 'A-DNA (sangat kering)', 'RNA ganda'],
        correctIndex: 0,
        explanation: 'Benar! B-DNA adalah bentuk fisiologis utama dalam lingkungan berair di dalam sel.'
    },
    {
        id: 9,
        question: 'Apa ciri khas Z-DNA dibanding B-DNA?',
        options: ['Berpilin ke kiri (kidal) dengan pita zigzag', 'Hanya memiliki huruf A dan T', 'Tidak memiliki gugus fosfat', 'Selalu membentuk protein'],
        correctIndex: 0,
        explanation: 'Tepat! Z-DNA berpilin ke kiri (−30°/pb) dan tulang punggung gula-fosfatnya berbentuk zigzag.'
    },
    {
        id: 10,
        question: 'Apa yang terjadi jika DNA didehidrasi (kekurangan air)?',
        options: ['B-DNA cenderung berubah menjadi A-DNA yang lebih lebar', 'DNA berubah menjadi karbohidrat', 'Semua ikatan kovalen putus', 'Huruf G berubah menjadi U'],
        correctIndex: 0,
        explanation: 'Benar! Hilangnya lapisan air di lekukan minor memicu perubahan konformasi B-DNA menjadi A-DNA.'
    },
    {
        id: 11,
        question: 'Potongan pendek DNA baru yang terbentuk pada untai lambat saat replikasi disebut...',
        options: ['Fragmen Okazaki', 'Kodon Stop', 'Dimer Timin', 'Intron'],
        correctIndex: 0,
        explanation: 'Mantap! Fragmen Okazaki disintesis terputus-putus lalu disambungkan oleh enzim DNA ligase.'
    },
    {
        id: 12,
        question: 'Basa nitrogen apa yang hanya ada di RNA (menggantikan Timin)?',
        options: ['Urasil (U)', 'Guanina (G)', 'Adenina (A)', 'Sitosina (C)'],
        correctIndex: 0,
        explanation: 'Tepat! Di mRNA tidak ada Timin (T) — posisinya digantikan oleh Urasil (U).'
    },
    {
        id: 13,
        question: 'Kodon mRNA apa yang selalu menjadi sinyal START pembuatan protein?',
        options: ['AUG (Metionina)', 'UAA', 'GGG', 'UUU'],
        correctIndex: 0,
        explanation: 'Benar! AUG mengkode asam amino Metionina dan menandai awal proses translasi di ribosom.'
    },
    {
        id: 14,
        question: 'Manakah yang termasuk kodon STOP pada mRNA?',
        options: ['UAA, UAG, dan UGA', 'AUG dan GGC', 'AAA dan CCC', 'UUU dan UUC'],
        correctIndex: 0,
        explanation: 'Betul! Ketika ribosom bertemu UAA, UAG, atau UGA, rantai protein selesai dilepaskan.'
    },
    {
        id: 15,
        question: 'Berapa jumlah huruf mRNA (nukleotida) yang membentuk 1 kodon asam amino?',
        options: ['3 huruf (triplet)', '2 huruf', '4 huruf', '5 huruf'],
        correctIndex: 0,
        explanation: 'Tepat! Satu kodon terdiri dari 3 basa berurutan sehingga dapat membentuk 64 kombinasi.'
    },
    {
        id: 16,
        question: 'Mekanisme sel untuk memotong dan menambal Timin rusak akibat sinar UV disebut...',
        options: ['NER (Nucleotide Excision Repair)', 'Transkripsi balik', 'Mitosis', 'Osmosis'],
        correctIndex: 0,
        explanation: 'Benar! Sistem NER memotong segmen rusak, meluruskan DNA, lalu menambalnya dengan nukleotida baru.'
    },
    {
        id: 17,
        question: 'Bagaimana cara kerja agen interkalasi (seperti beberapa obat kemoterapi) pada DNA?',
        options: ['Menyelip di antara pasangan basa dan meregangkan jaraknya', 'Menghapus gugus gula dari luar', 'Mengubah warna membran sel', 'Mengubah DNA menjadi air'],
        correctIndex: 0,
        explanation: 'Tepat! Penyisipan molekul datar ini menghambat enzim penyalin DNA pada sel yang membelah cepat.'
    },
    {
        id: 18,
        question: 'Mengapa ion Mg²⁺ penting di sekitar tulang punggung DNA?',
        options: ['Meredam gaya tolak-menolak antar-muatan negatif fosfat', 'Memecah DNA menjadi energi', 'Mengubah A menjadi G', 'Menyerap sinar UV'],
        correctIndex: 0,
        explanation: 'Mantap! Muatan positif Mg²⁺ membantu menstabilkan dua pita fosfat yang bermuatan negatif.'
    }
];

function randSeq(len: number): string {
    const b = ['A', 'T', 'G', 'C'];
    let s = '';
    for (let i = 0; i < len; i++) s += b[Math.floor(Math.random() * 4)];
    return s;
}

function makeComplementQuestion(): StudyQuizQuestion {
    const seq = randSeq(6);
    const map: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
    const ans = seq.split('').map(c => map[c]).join('');
    const d1 = seq;
    const d2 = ans.split('').reverse().join('');
    const d3 = seq.split('').map(c => (c === 'A' ? 'G' : c === 'G' ? 'A' : c === 'T' ? 'C' : 'T')).join('');
    const uniqueOpts = Array.from(new Set([ans, d1, d2, d3]));
    while (uniqueOpts.length < 4) {
        const extra = randSeq(6);
        if (!uniqueOpts.includes(extra)) uniqueOpts.push(extra);
    }
    const shuffled = uniqueOpts.slice(0, 4).sort(() => Math.random() - 0.5);
    return {
        id: 901,
        question: `Apa urutan komplemen DNA dari untai 5′–${seq}–3′?`,
        options: shuffled.map(x => `3′–${x}–5′`),
        correctIndex: shuffled.indexOf(ans),
        explanation: `Betul! Dengan aturan A–T dan G–C, pasangan dari ${seq} adalah ${ans}.`
    };
}

function makeMrnaQuestion(): StudyQuizQuestion {
    const tmpl = randSeq(6);
    const map: Record<string, string> = { A: 'U', T: 'A', G: 'C', C: 'G' };
    const dnaMap: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
    const ans = tmpl.split('').map(c => map[c]).join('');
    const wrongWithT = tmpl.split('').map(c => dnaMap[c]).join('');
    const wrongSame = tmpl;
    const wrongRev = ans.split('').reverse().join('');
    const uniqueOpts = Array.from(new Set([ans, wrongWithT, wrongSame, wrongRev]));
    while (uniqueOpts.length < 4) {
        const extra = randSeq(6).replace(/T/g, 'U');
        if (!uniqueOpts.includes(extra)) uniqueOpts.push(extra);
    }
    const shuffled = uniqueOpts.slice(0, 4).sort(() => Math.random() - 0.5);
    return {
        id: 902,
        question: `Apa hasil transkripsi mRNA dari DNA cetakan 3′–${tmpl}–5′?`,
        options: shuffled.map(x => `5′–${x}–3′`),
        correctIndex: shuffled.indexOf(ans),
        explanation: `Tepat! Ingat pada mRNA, A di DNA cetakan berpasangan dengan U (Urasil) sehingga hasilnya ${ans}.`
    };
}

export function generateQuizSession(count: 5 | 10 = 5): StudyQuizQuestion[] {
    const staticPool = [...STUDY_QUIZ_QUESTIONS].sort(() => Math.random() - 0.5);
    const genCount = count === 10 ? 2 : 1;
    const generated = genCount === 2
        ? [makeComplementQuestion(), makeMrnaQuestion()]
        : [Math.random() < 0.5 ? makeComplementQuestion() : makeMrnaQuestion()];
    return [...staticPool.slice(0, count - generated.length), ...generated].sort(() => Math.random() - 0.5);
}
