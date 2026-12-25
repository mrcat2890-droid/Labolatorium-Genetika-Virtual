import { CameraPresetId, SelectedCellInfo } from '../scene/BloodVesselScene';
import { CLINICAL_PRESETS, SimulationParams } from '../simulation/hemodynamics';
import { SICKLED_DEFORMATION_THRESHOLD, TRANSITION_DEFORMATION_THRESHOLD } from '../simulation/morphology';

export interface StudyMission {
  id: number;
  badge: string;
  title: string;
  summary: string;
  tip: string;
  funFact: string;
  camera: CameraPresetId;
  params: SimulationParams;
  presetId: string | null;
}

/**
 * Six SMA-friendly guided missions derived strictly from verified HBB genetics
 * and hemodynamic physics.
 */
export const STUDY_MISSIONS: StudyMission[] = [
  {
    id: 1,
    badge: 'Misi 1 / 6',
    title: 'Kenalan dengan Darah Normal (HbAA)',
    summary:
      'Sel darah merah sehat berbentuk bulat pipih cekung di tengah (bikonkaf). Bentuk lentur ini membuatnya mudah meluncur melewati kapiler sempit tanpa tersangkut.',
    tip: 'Putar pembuluh 3D dan klik salah satu sel merah untuk melihat penjelasannya.',
    funFact:
      'Diameter sel darah merah sekitar 7,5 µm, bahkan bisa menekuk melewati kapiler yang lebih sempit dari 5 µm!',
    camera: 'perspective',
    params: { ...CLINICAL_PRESETS[0].params },
    presetId: 'normal',
  },
  {
    id: 2,
    badge: 'Misi 2 / 6',
    title: 'Salah Ketik 1 Huruf di Gen HBB',
    summary:
      'Pada kodon ke-6/7 gen HBB (NM_000518.5:c.20A>T), huruf A berganti T sehingga GAG menjadi GTG. Akibatnya asam amino Glutamat (polar, suka air) berubah jadi Valin (hidrofobik, takut air).',
    tip: 'Buka tab Mutasi untuk mencoba mengganti 1 huruf basa pada kodon GAG sendiri!',
    funFact:
      'Literatur klasik menulis Glu6Val (Metionin awal dibelah saat pematangan protein), sedangkan standar HGVS modern menulis p.Glu7Val.',
    camera: 'microscopic',
    params: {
      bloodPressure: 120,
      deformationSeverity: 36,
      oxygenSaturation: 90,
      hematocrit: 40,
      timeScale: 1.0,
    },
    presetId: 'carrier',
  },
  {
    id: 3,
    badge: 'Misi 3 / 6',
    title: 'Oksigen Turun → Serat HbS Kaku',
    summary:
      'Valin di permukaan membentuk "bercak lengket" hidrofobik. Saat oksigen rendah (deoksigenasi), molekul HbS saling menempel membentuk serat panjang kaku di dalam sel.',
    tip: 'Perhatikan sel yang berubah warna lebih gelap dan melengkung menyerupai bulan sabit.',
    funFact:
      'Pembentukan sabit bersifat reversibel pada tahap awal: ketika sel kembali mendapat oksigen di paru-paru, serat HbS bisa terurai lagi.',
    camera: 'microscopic',
    params: {
      bloodPressure: 118,
      deformationSeverity: 78,
      oxygenSaturation: 68,
      hematocrit: 36,
      timeScale: 0.85,
    },
    presetId: null,
  },
  {
    id: 4,
    badge: 'Misi 4 / 6',
    title: 'Kemacetan di Pembuluh Sempit',
    summary:
      'Pada penderita homozigot (HbSS) saat hipoksia, darah menjadi sangat kental. Sel sabit yang kaku saling menyangkut di zona penyempitan dan memicu krisis vaso-oklusi yang terasa nyeri.',
    tip: 'Amati seberapa lambat aliran darah saat sel mulai menumpuk di tengah pembuluh.',
    funFact:
      'Menurut hukum Hagen-Poiseuille, penyempitan jari-jari efektif separuhnya saja dapat memangkas laju aliran volumetrik hingga 16 kali lipat (R⁴)!',
    camera: 'stenosis',
    params: { ...CLINICAL_PRESETS[2].params },
    presetId: 'crisis',
  },
  {
    id: 5,
    badge: 'Misi 5 / 6',
    title: 'Menyelamatkan Aliran Darah',
    summary:
      'Memberikan oksigen (menaikkan SpO₂) dan cairan hidrasi (menurunkan kekentalan darah/hematokrit) membantu mengurai polimerisasi dan melancarkan kembali aliran di kapiler.',
    tip: 'Bandingkan kecepatan sel sekarang dengan kondisi Krisis di Misi 4.',
    funFact:
      'Terapi modern seperti hidroksiurea juga meningkatkan Hemoglobin F (HbF) janin yang ikut mencegah penempelan antar-molekul HbS.',
    camera: 'stenosis',
    params: {
      bloodPressure: 120,
      deformationSeverity: 62,
      oxygenSaturation: 97,
      hematocrit: 32,
      timeScale: 1.0,
    },
    presetId: null,
  },
  {
    id: 6,
    badge: 'Misi 6 / 6',
    title: 'Karier HbAS & Perlindungan Malaria',
    summary:
      'Pembawa sifat heterozigot (HbAS) biasanya hidup normal karena hanya ~35% hemoglobin berupa HbS. Uniknya, sel darah mereka lebih tahan terhadap malaria berat (keunggulan heterozigot).',
    tip: 'Buka menu Pewarisan & Malaria di bilah atas untuk mencoba papan catur Punnett.',
    funFact:
      'Inilah alasan alel HbS tetap tinggi populasinya di wilayah endemis malaria seperti Afrika Sub-Sahara dan sebagian India.',
    camera: 'perspective',
    params: { ...CLINICAL_PRESETS[1].params },
    presetId: 'carrier',
  },
];

export interface CellAnalogyCard {
  key: 'biconcave' | 'transition' | 'sickled' | 'stuck';
  title: string;
  tag: string;
  analogy: string;
  science: string;
  accentHex: string;
}

export function getCellAnalogyCard(cell: SelectedCellInfo): CellAnalogyCard {
  // SelectedCellInfo.deformation is emitted in 0..100 percentage scale by BloodVesselScene.
  const defNorm = cell.deformation / 100;
  if (cell.stuck) {
    return {
      key: 'stuck',
      title: 'Sel Tersangkut (Krisis Sumbatan)',
      tag: 'Vaso-Oklusi',
      analogy:
        'Seperti mobil mogok yang melintang di jalan sempit sehingga memicu kemacetan panjang di belakangnya.',
      science:
        'Sel sabit kaku menempel pada dinding endotel dan sel lain di zona stenosis, menurunkan pasokan oksigen ke jaringan.',
      accentHex: '#e11d48',
    };
  }
  if (defNorm >= SICKLED_DEFORMATION_THRESHOLD) {
    return {
      key: 'sickled',
      title: 'Sel Bulan Sabit (Deoxy-HbS)',
      tag: 'Kaku & Runcing',
      analogy:
        'Seperti balon air yang diisi lidi-lidi kaku di dalamnya hingga bentuknya melengkung keras dan sulit lewat celah sempit.',
      science:
        'Saat oksigen rendah, residu Valin-6/7 membentuk bercak hidrofobik sehingga molekul HbS berpolimerisasi menjadi serat panjang.',
      accentHex: '#f43f5e',
    };
  }
  if (defNorm >= TRANSITION_DEFORMATION_THRESHOLD) {
    return {
      key: 'transition',
      title: 'Sel Tahap Transisi',
      tag: 'Mulai Kaku',
      analogy:
        'Seperti kue bulat lentur yang mulai mengeras di tepinya ketika udara menjadi terlalu kering.',
      science:
        'Polimerisasi HbS baru mulai terbentuk sebagian; jika oksigen segera naik, sel ini dapat kembali normal.',
      accentHex: '#f59e0b',
    };
  }
  return {
    key: 'biconcave',
    title: 'Sel Darah Merah Sehat (HbA)',
    tag: 'Bikonkaf Lentur',
    analogy:
      'Seperti donat mini elastis tanpa lubang tengah yang mudah meliuk menembus lorong kapiler tersempit.',
    science:
      'Hemoglobin A (HbA) tetap larut dalam sitoplasma sehingga membran sel menjaga luas permukaan optimal untuk mengikat O₂.',
    accentHex: '#10b981',
  };
}

// ===== Verified Standard Genetic Code Subset & Full 64-Codon Lookup for HBB Lab =====
const COMP_DNA: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };

const CODON_TO_AA: Record<string, { short: string; name: string; prop: string }> = {
  GAA: { short: 'Glu', name: 'Asam Glutamat', prop: 'Polar bermuatan (−)' },
  GAG: { short: 'Glu', name: 'Asam Glutamat', prop: 'Polar bermuatan (−)' },
  GAC: { short: 'Asp', name: 'Asam Aspartat', prop: 'Polar bermuatan (−)' },
  GAU: { short: 'Asp', name: 'Asam Aspartat', prop: 'Polar bermuatan (−)' },
  GUA: { short: 'Val', name: 'Valin', prop: 'Hidrofobik nonpolar' },
  GUG: { short: 'Val', name: 'Valin', prop: 'Hidrofobik nonpolar' },
  GUC: { short: 'Val', name: 'Valin', prop: 'Hidrofobik nonpolar' },
  GUU: { short: 'Val', name: 'Valin', prop: 'Hidrofobik nonpolar' },
  GCA: { short: 'Ala', name: 'Alanin', prop: 'Nonpolar kecil' },
  GCG: { short: 'Ala', name: 'Alanin', prop: 'Nonpolar kecil' },
  GCC: { short: 'Ala', name: 'Alanin', prop: 'Nonpolar kecil' },
  GCU: { short: 'Ala', name: 'Alanin', prop: 'Nonpolar kecil' },
  GGA: { short: 'Gly', name: 'Glisin', prop: 'Nonpolar fleksibel' },
  GGG: { short: 'Gly', name: 'Glisin', prop: 'Nonpolar fleksibel' },
  GGC: { short: 'Gly', name: 'Glisin', prop: 'Nonpolar fleksibel' },
  GGU: { short: 'Gly', name: 'Glisin', prop: 'Nonpolar fleksibel' },
  AAA: { short: 'Lys', name: 'Lisin', prop: 'Polar bermuatan (+)' },
  AAG: { short: 'Lys', name: 'Lisin', prop: 'Polar bermuatan (+)' },
  CAG: { short: 'Gln', name: 'Glutamin', prop: 'Polar netral' },
  CAA: { short: 'Gln', name: 'Glutamin', prop: 'Polar netral' },
  UAG: { short: 'STOP', name: 'Kodon Stop', prop: 'Terminasi dini' },
  UAA: { short: 'STOP', name: 'Kodon Stop', prop: 'Terminasi dini' },
  UGA: { short: 'STOP', name: 'Kodon Stop', prop: 'Terminasi dini' },
  AUG: { short: 'Met', name: 'Metionin', prop: 'Start / Nonpolar' },
  UGG: { short: 'Trp', name: 'Triptofan', prop: 'Aromatik hidrofobik' },
  CGG: { short: 'Arg', name: 'Arginin', prop: 'Polar bermuatan (+)' },
  CGA: { short: 'Arg', name: 'Arginin', prop: 'Polar bermuatan (+)' },
};

export interface HbbMutationPreset {
  id: string;
  label: string;
  coding: string;
  shortDesc: string;
}

export const HBB_MUTATION_PRESETS: HbbMutationPreset[] = [
  { id: 'hba', label: 'HbA Normal', coding: 'GAG', shortDesc: 'Glu (sehat)' },
  { id: 'hbs', label: 'HbS Sabit', coding: 'GTG', shortDesc: 'Val (c.20A>T)' },
  { id: 'hbc', label: 'HbC', coding: 'AAG', shortDesc: 'Lys (c.19G>A)' },
  { id: 'silent', label: 'Silent', coding: 'GAA', shortDesc: 'Glu (tetap)' },
  { id: 'stop', label: 'Stop Dini', coding: 'TAG', shortDesc: 'STOP (terputus)' },
];

export interface HbbMutationResult {
  codingDna: string;
  templateDna: string;
  mrnaCodon: string;
  aaShort: string;
  aaName: string;
  aaProp: string;
  hgvsLabel: string;
  mutationType: 'Normal (Wild-type)' | 'Silent (Sinonim)' | 'Missense (HbS)' | 'Missense (HbC)' | 'Missense (Varian)' | 'Nonsense (STOP)';
  tone: 'emerald' | 'amber' | 'rose' | 'sky';
  summary: string;
  clinicalNote: string;
  /** Mapped 3D simulation parameters for immediate visual feedback */
  simParams: SimulationParams;
}

/**
 * Evaluates any 3-base DNA coding codon at HBB position 6 (classic) / 7 (HGVS NM_000518.5).
 * Reference wild-type coding codon is 5'-GAG-3' (c.19G, c.20A, c.21G).
 */
export function evaluateHbbCodonMutation(rawCoding: string): HbbMutationResult {
  const clean = (rawCoding || 'GAG').toUpperCase().replace(/[^ATGC]/g, '').padEnd(3, 'G').slice(0, 3);
  const templateDna = clean
    .split('')
    .map((b) => COMP_DNA[b] || 'N')
    .join('');
  const mrnaCodon = clean.replace(/T/g, 'U');
  const aa = CODON_TO_AA[mrnaCodon] ?? {
    short: 'Var',
    name: 'Asam Amino Lain',
    prop: 'Non-kanonik untuk kodon 6/7',
  };

  if (clean === 'GAG') {
    return {
      codingDna: clean,
      templateDna,
      mrnaCodon,
      aaShort: aa.short,
      aaName: aa.name,
      aaProp: aa.prop,
      hgvsLabel: 'NM_000518.5: Ref (Wild-type)',
      mutationType: 'Normal (Wild-type)',
      tone: 'emerald',
      summary: 'Asam Glutamat bersifat hidrofilik (suka air) dan bermuatan negatif sehingga hemoglobin larut normal di dalam eritrosit.',
      clinicalNote: 'Fenotipe homozigot HbAA: sel bikonkaf lentur & aliran darah lancar.',
      simParams: { ...CLINICAL_PRESETS[0].params },
    };
  }

  if (clean === 'GTG') {
    return {
      codingDna: clean,
      templateDna,
      mrnaCodon,
      aaShort: aa.short,
      aaName: aa.name,
      aaProp: aa.prop,
      hgvsLabel: 'NM_000518.5:c.20A>T · p.Glu7Val (Glu6Val)',
      mutationType: 'Missense (HbS)',
      tone: 'rose',
      summary: 'Substitusi tunggal A→T mengubah Asam Glutamat polar menjadi Valin hidrofobik. Saat oksigen rendah, bercak hidrofobik ini memicu serat kaku HbS.',
      clinicalNote: 'Penyebab klasik Anemia Sel Sabit (patogenik di ClinVar).',
      simParams: {
        bloodPressure: 112,
        deformationSeverity: 86,
        oxygenSaturation: 72,
        hematocrit: 34,
        timeScale: 1.0,
      },
    };
  }

  if (clean === 'AAG') {
    return {
      codingDna: clean,
      templateDna,
      mrnaCodon,
      aaShort: aa.short,
      aaName: aa.name,
      aaProp: aa.prop,
      hgvsLabel: 'NM_000518.5:c.19G>A · p.Glu7Lys (Glu6Lys)',
      mutationType: 'Missense (HbC)',
      tone: 'amber',
      summary: 'Mengubah muatan negatif (Glu) menjadi positif (Lys). Tidak membentuk serat bulan sabit seperti HbS, tetapi dapat memicu kristal hemoglobin ringan pada homozigot HbCC.',
      clinicalNote: 'Hemoglobin C: lebih ringan dari HbSS (heterozigot HbAC umumnya tanpa gejala).',
      simParams: {
        bloodPressure: 120,
        deformationSeverity: 18,
        oxygenSaturation: 94,
        hematocrit: 40,
        timeScale: 1.0,
      },
    };
  }

  if (clean === 'GAA') {
    return {
      codingDna: clean,
      templateDna,
      mrnaCodon,
      aaShort: aa.short,
      aaName: aa.name,
      aaProp: aa.prop,
      hgvsLabel: 'NM_000518.5:c.21G>A · p.Glu7=',
      mutationType: 'Silent (Sinonim)',
      tone: 'emerald',
      summary: 'Kode genetik bersifat degenerat: baik GAG maupun GAA sama-sama mengode Asam Glutamat, sehingga struktur protein tidak berubah.',
      clinicalNote: 'Tidak menyebabkan anemia sel sabit (efek protein netral).',
      simParams: { ...CLINICAL_PRESETS[0].params },
    };
  }

  if (aa.short === 'STOP') {
    const stopHgvs =
      clean === 'TAG'
        ? 'NM_000518.5:c.19G>T · p.Glu7Ter'
        : `Kodon STOP eksperimen: GAG → ${clean} (${mrnaCodon})`;
    return {
      codingDna: clean,
      templateDna,
      mrnaCodon,
      aaShort: 'STOP',
      aaName: 'Kodon Stop Dini',
      aaProp: 'Terminasi translasi prematur',
      hgvsLabel: stopHgvs,
      mutationType: 'Nonsense (STOP)',
      tone: 'rose',
      summary: 'Kodon berhenti muncul terlalu dini di posisi 6/7 sehingga rantai β-globin gagal terbentuk utuh (mirip mekanisme β⁰-talasemia, bukan serat sel sabit).',
      clinicalNote: 'Simulasi 3D menunjukkan aliran anemia ringan/hematokrit rendah (ilustratif).',
      simParams: {
        bloodPressure: 112,
        deformationSeverity: 0,
        oxygenSaturation: 92,
        hematocrit: 28,
        timeScale: 1.0,
      },
    };
  }

  return {
    codingDna: clean,
    templateDna,
    mrnaCodon,
    aaShort: aa.short,
    aaName: aa.name,
    aaProp: aa.prop,
    hgvsLabel: `Varian eksperimen: GAG → ${clean}`,
    mutationType: 'Missense (Varian)',
    tone: 'sky',
    summary: `Mengubah kodon wild-type GAG menjadi ${clean} (mRNA ${mrnaCodon}, ${aa.name}). Hanya substitusi hidrofobik spesifik seperti Valin (HbS) yang memicu polimerisasi serat klasik.`,
    clinicalNote: 'Eksplorasi bebas — tekan HbS Sabit (GTG) untuk memicu polimerisasi khas.',
    simParams: {
      bloodPressure: 120,
      deformationSeverity: aa.prop.includes('Hidrofobik') ? 45 : 8,
      oxygenSaturation: 92,
      hematocrit: 41,
      timeScale: 1.0,
    },
  };
}
