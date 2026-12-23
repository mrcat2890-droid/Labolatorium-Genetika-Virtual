import { ComponentDetails, ConformationConfig, ConformationType, SequencePreset } from '../types/dna';

export const COMPLEMENT_MAP: Record<string, string> = {
    A: 'T',
    T: 'A',
    G: 'C',
    C: 'G'
};

export const SEQUENCE_PRESETS: SequencePreset[] = [
    {
        id: 'watson-crick',
        label: 'Watson-Crick (16 pb)',
        sequence: 'ATGCGTACCTACGATC',
        description: 'Sekuens dupleks seimbang (50% GC) untuk observasi B-DNA'
    },
    {
        id: '1bna-dodecamer',
        label: '1BNA Dickerson (12 pb)',
        sequence: 'CGCGAATTCGCG',
        description: 'Dodekamer kristalografi klasik Drew & Dickerson (1982)'
    },
    {
        id: 'cpg-island',
        label: 'CpG Island (20 pb)',
        sequence: 'CGCGCGGCCGCGCGCGGCGC',
        description: 'Kaya G≡C (100% GC), target metilasi epigenetik 5-mC & titik leleh tinggi'
    },
    {
        id: 'tata-box',
        label: 'TATA Box (20 pb)',
        sequence: 'TATAAATATAAATATATATA',
        description: 'Kaya A=T (100% AT), promotor transkripsi mudah terdenaturasi'
    },
    {
        id: 'poly-gc-z',
        label: 'poly(dG-dC) (24 pb)',
        sequence: 'CGCGCGCGCGCGCGCGCGCGCGCG',
        description: 'Purin-pirimidin bergantian pemicu konformasi Z-DNA kidal'
    }
];

export const DNA_DATA: Record<string, ComponentDetails> = {
    A: {
        name: 'Adenina (Adenine)',
        class: 'Basa Nitrogen Purin (Cincin Ganda: Cincin 6 + Cincin 5)',
        formula: 'C₅H₅N₅',
        weight: '135.13 g/mol',
        partner: 'Timina (T) melalui 2 Ikatan Hidrogen',
        bonds: '2 Jembatan Ikatan Hidrogen (A = T)',
        colorHex: '#1d63ff',
        colorNum: 0x1d63ff,
        desc: 'Basa heterosiklik purin dengan dua cincin terpadu (cincin pirimidina 6-atom dan cincin imidazola 5-atom). Berorientasi planar dengan sedikit propeller twist untuk memaksimalkan tumpukan hidrofobik π-π.',
        func: 'Menjaga stabilitas kode genetik dan membentuk pasangan A=T dengan energi disosiasi lebih rendah sehingga mempermudah inisiasi pembukaan replikasi dan transkripsi.'
    },
    T: {
        name: 'Timina (Thymine)',
        class: 'Basa Nitrogen Pirimidina (Cincin Tunggal: Heksagon 6-Atom)',
        formula: 'C₅H₆N₂O₂',
        weight: '126.11 g/mol',
        partner: 'Adenina (A) melalui 2 Ikatan Hidrogen',
        bonds: '2 Jembatan Ikatan Hidrogen (T = A)',
        colorHex: '#ffb703',
        colorNum: 0xffb703,
        desc: 'Basa pirimidina cincin tunggal dengan gugus metil (-CH₃) pada C5 dan dua gugus karbonil (=O). Rentan membentuk dimer siklobutana (CPD) apabila terpapar radiasi UV-B.',
        func: 'Membedakan DNA dari RNA (pengganti Urasil) guna mencegah kesalahan perbaikan deaminasi spontan sitosin serta menyediakan penanda hidrofobik di lekukan mayor.'
    },
    G: {
        name: 'Guanina (Guanine)',
        class: 'Basa Nitrogen Purin (Cincin Ganda: Cincin 6 + Cincin 5)',
        formula: 'C₅H₅N₅O',
        weight: '151.13 g/mol',
        partner: 'Sitosina (C) melalui 3 Ikatan Hidrogen',
        bonds: '3 Jembatan Ikatan Hidrogen (G ≡ C)',
        colorHex: '#00d659',
        colorNum: 0x00d659,
        desc: 'Basa purin beroksigen dengan gugus karbonil C6=O dan gugus amino ekstrasiklik C2-NH₂. Berpasangan eksklusif dengan Sitosina membentuk tiga ikatan hidrogen kokoh.',
        func: 'Memberikan stabilitas termodinamika tertinggi pada heliks ganda dan menaikkan titik leleh (Tₘ) secara signifikan pada wilayah genom kaya GC.'
    },
    C: {
        name: 'Sitosina (Cytosine)',
        class: 'Basa Nitrogen Pirimidina (Cincin Tunggal: Heksagon 6-Atom)',
        formula: 'C₄H₅N₃O',
        weight: '111.10 g/mol',
        partner: 'Guanina (G) melalui 3 Ikatan Hidrogen',
        bonds: '3 Jembatan Ikatan Hidrogen (C ≡ G)',
        colorHex: '#ff2a4b',
        colorNum: 0xff2a4b,
        desc: 'Basa pirimidina cincin tunggal dengan gugus amino C4 dan gugus keto C2. Target utama enzim DNA metiltransferase (DNMT) pada dinukleotida CpG.',
        func: 'Menjamin kepadatan struktur dupleks melalui pasangan G≡C dan menjadi sakelar regulasi epigenetik utama melalui metilasi karbon-5 (5-mC).'
    },
    backbone: {
        name: 'Sugar-Phosphate Backbone',
        class: "Pita Heliks Gula Deoksiribosa-Fosfat Antiparalel (5' → 3')",
        formula: '[PO₄⁻ - C₅H₈O₃]ₙ',
        weight: '~330 Da per nukleotida',
        partner: "Untai Komplementer Antiparalel (3' ← 5')",
        bonds: 'Ikatan Fosfodiester Kovalen (3\'-O-P-O-5\')',
        colorHex: '#5c6ae4',
        colorNum: 0x5c6ae4,
        desc: 'Kerangka hidrofilik bermuatan negatif di bagian luar heliks yang tersusun atas pengulangan cincin furanosa 2\'-deoksiribosa dan jembatan fosfat tetrahedral (PO₄⁻).',
        func: 'Melindungi inti basa hidrofobik dari air sekaligus membentuk Lekukan Mayor (~2.2 nm) dan Lekukan Minor (~1.2 nm) sebagai situs pengikatan protein.'
    },
    hbond: {
        name: 'Hydrogen Bonds (Ikatan Hidrogen)',
        class: 'Jembatan Elektrostatik Non-Kovalen Watson-Crick',
        formula: 'N-H···O / N-H···N',
        weight: '2 – 5 kkal/mol per ikatan',
        partner: 'Penghubung Antar-Basa Komplementer',
        bonds: '2 Ikatan pada A=T | 3 Ikatan pada G≡C',
        colorHex: '#38bdf8',
        colorNum: 0x38bdf8,
        desc: 'Interaksi elektrostatik arah-spesifik antara donor proton (N-H) dan akseptor pasangan elektron bebas (=O atau -N=). Dapat putus secara reversibel oleh suhu tinggi atau enzim helikase.',
        func: 'Memungkinkan pembukaan untai ganda secara akurat selama replikasi, transkripsi, dan denaturasi termal tanpa memutus rantai kovalen tulang punggung.'
    },
    C_atom: {
        name: 'Atom Karbon (C)',
        class: 'Unsur Kerangka Organik CPK',
        formula: '¹²C (Nomor Atom: 6)',
        weight: '12.011 u',
        partner: 'Membentuk 4 Ikatan Kovalen Planar / Tetrahedral',
        bonds: 'C-C, C=C, C-H, C-N, C-O',
        colorHex: '#475569',
        colorNum: 0x475569,
        desc: 'Atom pembentuk kerangka utama cincin aromatik purin, pirimidin, serta cincin gula deoksiribosa 5-karbon.',
        func: 'Menghasilkan stabilitas geometris dan interaksi tumpukan hidrofobik di inti heliks ganda.'
    },
    N_atom: {
        name: 'Atom Nitrogen (N)',
        class: 'Unsur Basa Heterosiklik CPK',
        formula: '¹⁴N (Nomor Atom: 7)',
        weight: '14.007 u',
        partner: 'Akseptor / Donor Ikatan Hidrogen & Ikatan Glikosidik',
        bonds: 'C-N, N-H (Aromatik & Amino)',
        colorHex: '#2563eb',
        colorNum: 0x2563eb,
        desc: 'Atom elektronegatif pada cincin basa nitrogen yang mengikat gula deoksiribosa (ikatan β-N-glikosidik) dan memediasi spesifisitas pengenalan pasangan basa.',
        func: 'Menentukan identitas donor/akseptor ikatan hidrogen Watson-Crick dan pengenalan sekuens di lekukan mayor.'
    },
    O_atom: {
        name: 'Atom Oksigen (O)',
        class: 'Unsur Elektronegatif Kuat CPK',
        formula: '¹⁶O (Nomor Atom: 8)',
        weight: '15.999 u',
        partner: 'Gugus Fosfat, Gula & Karbonil Basa',
        bonds: 'P=O, P-O, C-O, C=O',
        colorHex: '#ef4444',
        colorNum: 0xef4444,
        desc: 'Atom oksigen non-bridging pada gugus fosfat bermuatan negatif, oksigen cincin O4\' gula, dan oksigen karbonil pada T, G, dan C.',
        func: 'Sumber utama muatan elektrostatik negatif (-1e per fosfat) dan akseptor ikatan hidrogen kuat bagi basa dan molekul air.'
    },
    P_atom: {
        name: 'Atom Fosfor (P)',
        class: 'Pusat Gugus Fosfat Tetrahedral CPK',
        formula: '³¹P (Nomor Atom: 15)',
        weight: '30.974 u',
        partner: 'Terkoordinasi dengan 4 Atom Oksigen',
        bonds: "Ikatan Fosfodiester (5'-O-P-O-3')",
        colorHex: '#f59e0b',
        colorNum: 0xf59e0b,
        desc: 'Inti gugus fosfat PO₄⁻ yang menjembatani C3\' nukleotida sebelumnya ke C5\' nukleotida berikutnya sepanjang tulang punggung DNA.',
        func: 'Mempertahankan kelarutan DNA dalam sitoplasma dan berinteraksi dengan protein histon bermuatan positif serta ion Mg²⁺.'
    },
    H_atom: {
        name: 'Atom Hidrogen (H)',
        class: 'Unsur Proton & Jembatan Hidrogen CPK',
        formula: '¹H (Nomor Atom: 1)',
        weight: '1.008 u',
        partner: 'Terikat pada N, O, atau C',
        bonds: 'N-H, O-H, C-H (Donor Ikatan H)',
        colorHex: '#e2e8f0',
        colorNum: 0xe2e8f0,
        desc: 'Atom terkecil dalam struktur DNA yang bertindak sebagai donor muatan parsial positif (δ+) dalam ikatan hidrogen antarpasangan basa.',
        func: 'Membentuk jembatan non-kovalen selektif antara pasangan A=T dan G≡C serta menstabilkan pita air solvasi.'
    },
    methylation: {
        name: '5-Metilsitosina (5-mC) Epigenetik',
        class: 'Modifikasi Kovalen Epigenetik Sitosina',
        formula: 'C₅H₇N₃O (Gugus -CH₃ pada C5)',
        weight: '125.13 g/mol',
        partner: 'Kovalen pada Posisi C5 Cincin Sitosina',
        bonds: 'Ikatan Kovalen C-C ke Lekukan Mayor',
        colorHex: '#c084fc',
        colorNum: 0xc084fc,
        desc: 'Transfer gugus metil (-CH₃) oleh enzim DNA metiltransferase (DNMT) ke karbon C5 sitosina yang menonjol keluar ke Lekukan Mayor.',
        func: 'Membungkam ekspresi gen (gene silencing) melalui pencegahan pengikatan faktor transkripsi dan perekrutan kompleks remodeler kromatin.'
    },
    thymine_dimer: {
        name: 'Dimer Timin (Siklobutana CPD)',
        class: 'Lesi Mutagenik Fotoproduk Radiasi UV-B',
        formula: '[C₅H₆N₂O₂]₂ (Cincin Siklobutana)',
        weight: '252.22 g/mol',
        partner: 'Ikatan Silang Antara 2 Timin Bersebelahan',
        bonds: '2 Ikatan Kovalen Siklobutana C5-C5 & C6-C6',
        colorHex: '#fb923c',
        colorNum: 0xfb923c,
        desc: 'Fotolesi akibat radiasi UV yang mengunci dua basa timin bertetangga secara kovalen sehingga menekuk sumbu heliks ganda sekitar 30°.',
        func: 'Memblokir jalannya DNA polimerase; bila gagal diperbaiki oleh mekanisme NER (Nucleotide Excision Repair), dapat memicu mutasi pemicu kanker kulit.'
    },
    intercalator: {
        name: 'Agen Interkalasi (Etidium / Doxorubicin)',
        class: 'Molekul Aromatik Polisiklik Antikanker',
        formula: 'C₂₁H₂₀ClN₃ / Kromofor Planar',
        weight: '394.31 g/mol',
        partner: 'Menyisip di Antara Pasangan Basa (π-π Stacking)',
        bonds: 'Gaya Van der Waals & Interaksi π-π',
        colorHex: '#f43f5e',
        colorNum: 0xf43f5e,
        desc: 'Senyawa pipih polisiklik yang menyelip di antara dua pasangan basa berturutan, menggandakan jarak aksial (rise) dan mengurai pilinan heliks sebesar ~26°.',
        func: 'Digunakan sebagai obat kemoterapi untuk menghambat topoisomerase II serta pewarna fluoresens asam nukleat di laboratorium.'
    },
    ion_mg: {
        name: 'Ion Magnesium Pelindung (Mg²⁺)',
        class: 'Kation Divalen Penstabil Heliks (Manning Condensation)',
        formula: 'Mg²⁺ (Lapisan Solvasi Sitoplasma)',
        weight: '24.305 u',
        partner: 'Oksigen Anionik Gugus Fosfat (PO₄⁻)',
        bonds: 'Gaya Elektrostatik Kation-Anion',
        colorHex: '#2dd4bf',
        colorNum: 0x2dd4bf,
        desc: 'Ion divalen terhidrasi yang menyaring gaya tolak-menolak antar-muatan negatif pada dua tulang punggung fosfat yang berhadapan.',
        func: 'Menstabilkan dupleks DNA serta bertindak sebagai kofaktor katalitik wajib bagi enzim polimerase, ligase, dan nuklease.'
    },
    water_hydration: {
        name: 'Pita Air Lekukan Minor (Spine of Hydration)',
        class: 'Lapisan Solvasi Molekuler Teratur',
        formula: 'H₂O (Kristalografi Sinar-X PDB 1BNA)',
        weight: '18.015 g/mol',
        partner: 'Atom O2 Timin & N3 Adenin di Lekukan Minor',
        bonds: 'Jejaring Ikatan Hidrogen Terkoordinasi',
        colorHex: '#67e8f9',
        colorNum: 0x67e8f9,
        desc: 'Barisan molekul air terstruktur di dasar lekukan minor B-DNA (Drew & Dickerson, 1981) yang mengunci geometri heliks fisiologis.',
        func: 'Mengatur kestabilan konformasi B-DNA terhadap dehidrasi (transisi ke A-DNA) dan memengaruhi afinitas pengikatan obat minor-groove.'
    },
    U: {
        name: 'Urasil (Uracil)',
        class: 'Basa Nitrogen Pirimidina RNA (Cincin Tunggal)',
        formula: 'C₄H₄N₂O₂',
        weight: '112.09 g/mol',
        partner: 'Adenina (A) pada Untai Cetakan DNA (2 Ikatan H)',
        bonds: '2 Jembatan Ikatan Hidrogen (A = U)',
        colorHex: '#db2777',
        colorNum: 0xdb2777,
        desc: 'Basa pirimidina khas molekul RNA yang menggantikan Timina (T) — tidak memiliki gugus metil (-CH₃) pada karbon C5.',
        func: 'Membawa kode genetik dari DNA cetakan menuju ribosom dalam bentuk triplet kodon mRNA untuk sintesis protein.'
    },
    mrna: {
        name: 'Pita mRNA (Ribosa–Fosfat)',
        class: 'Messenger RNA Untai Tunggal (5′ → 3′)',
        formula: '[PO₄⁻ - C₅H₈O₄]ₙ',
        weight: '~345 Da per nukleotida',
        partner: 'Hibridisasi Sementara dengan Untai Cetakan DNA (3′→5′)',
        bonds: 'Ikatan Fosfodiester Kovalen (gula ribosa 2′-OH)',
        colorHex: '#9333ea',
        colorNum: 0x9333ea,
        desc: 'Salinan untai tunggal hasil transkripsi oleh RNA polimerase yang menggunakan gula ribosa dan basa Urasil (U).',
        func: 'Membawa informasi sekuens gen keluar dari inti sel untuk dibaca ribosom (translasi) menjadi rantai asam amino.'
    }
};

/**
 * Crystallographically calibrated helical conformations:
 * - B-DNA: 34.29°/bp (0.598 rad), 10.5 bp/turn, rise 3.38 Å, diameter 20 Å, pitch 35.5 Å
 * - A-DNA: 32.73°/bp (0.571 rad), 11.0 bp/turn, rise 2.56 Å, diameter 23 Å, pitch 28.2 Å, tilt ~19°
 * - Z-DNA: -30.0°/bp (-0.524 rad), 12.0 bp/turn, rise 3.71 Å, diameter 18 Å, pitch 44.5 Å, zigzag
 */
export const CONFORMATIONS: Record<ConformationType, ConformationConfig> = {
    B: {
        name: 'B-DNA (Fisiologis)',
        shortDesc: 'Heliks Kanan · 10.5 pb/putaran · Diameter 2.0 nm',
        radius: 4.5,
        heightStep: 1.48,
        angleStep: (2 * Math.PI) / 10.5, // ~0.5984 rad = 34.29°
        twistDeg: 34.29,
        bpPerTurn: 10.5,
        majorMinorOffset: 2.38, // ~136° creating ~2.2 nm major / ~1.2 nm minor groove
        tilt: 0.02,
        propeller: 0.14,
        zigzag: false,
        riseAngstrom: 3.38,
        radiusAngstrom: 10.0,
        metrics: {
            dia: '2.0 nm (20 Å)',
            rise: '0.34 nm (3.4 Å)',
            pitch: '3.55 nm (10.5 pb)'
        }
    },
    A: {
        name: 'A-DNA (Terdehidrasi)',
        shortDesc: 'Heliks Kanan · 11.0 pb/putaran · Kemiringan Basa 19°',
        radius: 5.2,
        heightStep: 1.15,
        angleStep: (2 * Math.PI) / 11.0, // ~0.5712 rad = 32.73°
        twistDeg: 32.73,
        bpPerTurn: 11.0,
        majorMinorOffset: 2.02, // ~116° deep narrow major groove, wide shallow minor groove
        tilt: 0.33, // ~19° base tilt
        propeller: 0.19,
        zigzag: false,
        riseAngstrom: 2.56,
        radiusAngstrom: 11.5,
        metrics: {
            dia: '2.3 nm (23 Å)',
            rise: '0.26 nm (2.6 Å)',
            pitch: '2.82 nm (11.0 pb)'
        }
    },
    Z: {
        name: 'Z-DNA (Heliks Kidal)',
        shortDesc: 'Heliks Kidal · 12.0 pb/putaran · Diameter 1.8 nm',
        radius: 4.05,
        heightStep: 1.62,
        angleStep: -(2 * Math.PI) / 12.0, // -0.5236 rad = -30.0°
        twistDeg: -30.0,
        bpPerTurn: 12.0,
        majorMinorOffset: 2.95, // ~169° almost symmetric grooves with zigzag backbone
        tilt: -0.12,
        propeller: 0.08,
        zigzag: true,
        riseAngstrom: 3.71,
        radiusAngstrom: 9.0,
        metrics: {
            dia: '1.8 nm (18 Å)',
            rise: '0.37 nm (3.7 Å)',
            pitch: '4.45 nm (12.0 pb)'
        }
    }
};

export const QUICK_INSPECTOR_COMPONENTS: Array<{ key: string; code: string; label: string; color: string }> = [
    { key: 'A', code: 'A', label: 'Adenina', color: '#1d63ff' },
    { key: 'T', code: 'T', label: 'Timina', color: '#ffb703' },
    { key: 'G', code: 'G', label: 'Guanina', color: '#00d659' },
    { key: 'C', code: 'C', label: 'Sitosina', color: '#ff2a4b' },
    { key: 'backbone', code: 'P-S', label: 'Pita Gula-Fosfat', color: '#5c6ae4' },
    { key: 'hbond', code: 'H···', label: 'Ikatan Hidrogen', color: '#38bdf8' },
    { key: 'methylation', code: '5mC', label: 'Metilasi Sitosin', color: '#c084fc' },
    { key: 'thymine_dimer', code: 'CPD', label: 'Dimer Timin UV', color: '#fb923c' },
    { key: 'intercalator', code: 'INT', label: 'Agen Interkalasi', color: '#f43f5e' },
    { key: 'ion_mg', code: 'Mg²⁺', label: 'Ion Magnesium', color: '#2dd4bf' },
    { key: 'water_hydration', code: 'H₂O', label: 'Pita Air Solvasi', color: '#67e8f9' },
    { key: 'C_atom', code: 'C', label: 'Atom Karbon', color: '#64748b' },
    { key: 'N_atom', code: 'N', label: 'Atom Nitrogen', color: '#2563eb' },
    { key: 'O_atom', code: 'O', label: 'Atom Oksigen', color: '#ef4444' },
    { key: 'P_atom', code: 'P', label: 'Atom Fosfor', color: '#f59e0b' },
    { key: 'H_atom', code: 'H', label: 'Atom Hidrogen', color: '#e2e8f0' },
    { key: 'U', code: 'U', label: 'Urasil (RNA)', color: '#db2777' },
    { key: 'mrna', code: 'mRNA', label: 'Pita mRNA', color: '#9333ea' }
];
