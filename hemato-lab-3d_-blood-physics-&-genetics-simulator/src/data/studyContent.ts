import {
  AboGenotype,
  BLOOD_DATA,
  BloodType,
  RhGenotype,
  aboPhenoFromGeno,
  formatAlleleMarkup,
  rhPhenoFromGeno,
} from './bloodSystem';
import type { SceneViewMode, SelectedCellTelemetry, ZoomPreset } from '../three/BloodSimulationScene';

export interface BloodStudyMission {
  id: number;
  title: string;
  badge: string;
  goal: string;
  takeaway: string;
  viewMode: SceneViewMode;
  zoomPreset: ZoomPreset;
  bloodType: BloodType;
  donorBloodType: BloodType | null;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  triggerHemolysis: boolean;
  runForwardTest?: boolean;
}

export const BLOOD_STUDY_MISSIONS: ReadonlyArray<BloodStudyMission> = [
  {
    id: 1,
    title: 'Kenalan dengan Epitop A, B & D',
    badge: 'Epitop 10.000×',
    goal: 'Amati langsung "bendera penanda" gula & protein di permukaan sel darah merah golongan AB+.',
    takeaway: 'Golongan AB+ punya 3 penanda sekaligus: Antigen A (GalNAc), B (D-Galaktosa), dan D (RhD).',
    viewMode: 'inspector',
    zoomPreset: '10000x',
    bloodType: 'AB+',
    donorBloodType: null,
    activeReagents: { antiA: false, antiB: false, antiD: false },
    triggerHemolysis: false,
  },
  {
    id: 2,
    title: 'Uji Aglutinasi 3-Sumur',
    badge: 'Forward Typing',
    goal: 'Teteskan serum Anti-A, Anti-B, dan Anti-D pada sampel A+ untuk melihat sumur mana yang menggumpal.',
    takeaway: 'A+ menggumpal di sumur Anti-A dan Anti-D, tetapi tetap cair di sumur Anti-B.',
    viewMode: 'wells',
    zoomPreset: '100x',
    bloodType: 'A+',
    donorBloodType: null,
    activeReagents: { antiA: true, antiB: true, antiD: true },
    triggerHemolysis: false,
    runForwardTest: true,
  },
  {
    id: 3,
    title: 'Donor Universal (O−) & Resipien (AB+)',
    badge: 'Transfusi Aman',
    goal: 'Masukkan darah donor O− ke pembuluh pasien A+ dan amati sel tetap mengalir bebas.',
    takeaway: 'Eritrosit O− tidak punya penanda A, B, atau RhD sehingga tidak diserang antibodi pasien.',
    viewMode: 'vessel',
    zoomPreset: '400x',
    bloodType: 'A+',
    donorBloodType: 'O-',
    activeReagents: { antiA: false, antiB: false, antiD: false },
    triggerHemolysis: false,
  },
  {
    id: 4,
    title: 'Bahaya Salah Transfusi (C5b-9)',
    badge: 'Reaksi Hemolitik',
    goal: 'Lihat apa yang terjadi ketika darah AB+ masuk ke pembuluh pasien O− yang membawa Anti-A & Anti-B.',
    takeaway: 'Antibodi IgM mengikat erat sel donor hingga menggumpal dan komplemen C5b-9 melubangi membrannya.',
    viewMode: 'vessel',
    zoomPreset: '400x',
    bloodType: 'O-',
    donorBloodType: 'AB+',
    activeReagents: { antiA: false, antiB: false, antiD: false },
    triggerHemolysis: true,
  },
  {
    id: 5,
    title: 'Kodominansi Gen ABO (AB)',
    badge: 'Genetika ABO',
    goal: 'Perhatikan bagaimana alel Iᴬ dan Iᴮ bekerja bersama menampilkan antigen A & B secara seimbang.',
    takeaway: 'Tidak ada yang mengalahkan satu sama lain: kedua gula (GalNAc & D-Gal) muncul bersamaan di sel AB−.',
    viewMode: 'inspector',
    zoomPreset: '10000x',
    bloodType: 'AB-',
    donorBloodType: null,
    activeReagents: { antiA: false, antiB: false, antiD: false },
    triggerHemolysis: false,
  },
  {
    id: 6,
    title: 'Faktor Rhesus & Risiko HDN',
    badge: 'RhoGAM',
    goal: 'Uji reaksi Anti-D pada paparan Rh+ ke pasien Rh− untuk memahami sensitivitas imunisasi Rhesus.',
    takeaway: 'Ibu Rh− (dd) yang mengandung janin Rh+ butuh suntikan pencegahan RhoGAM agar tidak membentuk IgG Anti-D.',
    viewMode: 'wells',
    zoomPreset: '100x',
    bloodType: 'O+',
    donorBloodType: 'O+',
    activeReagents: { antiA: false, antiB: false, antiD: true },
    triggerHemolysis: false,
  },
];

export interface BloodCellAnalogyCard {
  key: 'hemolyzed' | 'agglutinated' | 'donor' | 'normal';
  title: string;
  analogy: string;
  tip: string;
  tone: 'rose' | 'amber' | 'sky' | 'emerald';
  epitopeLabels: string[];
}

function formatFriendlyEpitopes(antigens: ('A' | 'B' | 'D')[]): string[] {
  if (antigens.length === 0) return ['H-Antigen dasar (polos)'];
  return antigens.map((ag) => {
    if (ag === 'A') return 'A (GalNAc)';
    if (ag === 'B') return 'B (D-Gal)';
    return 'D (RhD)';
  });
}

/**
 * Translates technical 3D erythrocyte telemetry into a concise SMA-friendly analogy card.
 */
export function getBloodCellAnalogyCard(cell: SelectedCellTelemetry): BloodCellAnalogyCard {
  const epitopeLabels = formatFriendlyEpitopes(cell.antigens);

  if (cell.isHemolyzed) {
    return {
      key: 'hemolyzed',
      title: 'Sel Pecah (Lisis C5b-9)',
      analogy:
        'Seperti balon air yang tertusuk banyak jarum sekaligus: protein komplemen C5b-9 melubangi dinding sel karena darah donor tidak cocok.',
      tip: 'Kondisi darurat medis — pastikan donor cocok dengan golongan pasien.',
      tone: 'rose',
      epitopeLabels,
    };
  }

  if (cell.isAgglutinated) {
    return {
      key: 'agglutinated',
      title: 'Sel Menggumpal (Aglutinasi)',
      analogy:
        `Antibodi ${cell.boundAntibodies.join(' + ') || 'reagen'} bekerja seperti lem berkaki banyak yang menempelkan beberapa sel sekaligus.`,
      tip: 'Penggumpalan inilah tanda positif (+) pada uji 3-sumur golongan darah.',
      tone: 'amber',
      epitopeLabels,
    };
  }

  if (cell.isDonorCell) {
    return {
      key: 'donor',
      title: `Sel Tamu dari Donor (${cell.bloodType})`,
      analogy:
        'Sel ini berasal dari kantong transfusi dan sedang "melewati pos penjagaan" antibodi plasma pasien.',
      tip: 'Selama bendera antigennya tidak dikenali antibodi pasien, sel donor aman beredar.',
      tone: 'sky',
      epitopeLabels,
    };
  }

  return {
    key: 'normal',
    title: `Sel Darah Sehat (${cell.bloodType})`,
    analogy:
      cell.antigens.length === 0
        ? 'Berbentuk seperti donat lentur tanpa bendera A, B, atau D sehingga lolos dari hampir semua antibodi.'
        : `Berbentuk seperti donat lentur pembawa bendera identitas ${cell.antigens.join(' & ')} agar dikenali tubuh sendiri.`,
    tip: 'Coba teteskan reagen atau ganti gen di tab Mutasi untuk melihat perubahan bendera!',
    tone: 'emerald',
    epitopeLabels,
  };
}

export interface AboRhdMutationResult {
  aboGeno: AboGenotype;
  rhGeno: RhGenotype;
  aboDisplay: string;
  bloodType: BloodType;
  enzymeLabel: string;
  sugarTerminal: string;
  molecularNote: string;
  hgvsTags: string[];
  isCodominant: boolean;
  hasAntiDRisk: boolean;
  antigens: ('A' | 'B' | 'D')[];
}

export const ABO_GENOTYPE_OPTIONS: ReadonlyArray<{ id: AboGenotype; label: string }> = [
  { id: 'IAIA', label: 'IᴬIᴬ' },
  { id: 'IAi', label: 'Iᴬi' },
  { id: 'IBIB', label: 'IᴮIᴮ' },
  { id: 'IBi', label: 'Iᴮi' },
  { id: 'IAIB', label: 'IᴬIᴮ' },
  { id: 'ii', label: 'ii' },
];

export const RH_GENOTYPE_OPTIONS: ReadonlyArray<{ id: RhGenotype; label: string }> = [
  { id: 'DD', label: 'DD' },
  { id: 'Dd', label: 'Dd' },
  { id: 'dd', label: 'dd' },
];

/**
 * Evaluates ABO (9q34.2) & RHD (1p36.11) allele combinations into enzyme activity,
 * terminal carbohydrate epitope, and clinically verified HGVS tags.
 */
export function evaluateAboRhdGenotype(
  aboGeno: AboGenotype,
  rhGeno: RhGenotype,
): AboRhdMutationResult {
  const aboPheno = aboPhenoFromGeno(aboGeno);
  const rhPheno = rhPhenoFromGeno(rhGeno);
  const bloodType = `${aboPheno}${rhPheno}` as BloodType;
  const spec = BLOOD_DATA[bloodType];

  const hasIA = aboGeno.includes('IA');
  const hasIB = aboGeno.includes('IB');
  const hasLittleI = aboGeno.includes('i');

  let enzymeLabel = 'Tidak aktif (delesi frameshift)';
  let molecularNote =
    'Prekursor H-Antigen (fukosa dari gen FUT1) dibiarkan polos tanpa tambahan gula A atau B karena kedua alel i membawa delesi c.261delG.';

  if (hasIA && hasIB) {
    enzymeLabel = 'Dual: α-1,3-GalNAc + α-1,3-Gal Transferase';
    molecularNote =
      'Kodominansi! Kedua enzim aktif bersamaan di aparatus Golgi sehingga gula GalNAc (A) dan D-Galaktosa (B) terpasang di permukaan eritrosit.';
  } else if (hasIA) {
    enzymeLabel = 'α-1,3-N-asetilgalaktosaminiltransferase (A)';
    molecularNote = hasLittleI
      ? 'Satu salinan alel Iᴬ cukup aktif menempelkan gula GalNAc pada H-Antigen; alel i resesif tertutupi.'
      : 'Dua salinan alel Iᴬ aktif penuh menempelkan gula GalNAc (Antigen A) pada prekursor H-Antigen.';
  } else if (hasIB) {
    enzymeLabel = 'α-1,3-galaktosiltransferase (B)';
    molecularNote = hasLittleI
      ? 'Substitusi Leu266Met & Gly268Ala pada alel Iᴮ mengubah enzim agar menempelkan gula D-Galaktosa (Antigen B); alel i tertutupi.'
      : 'Dua salinan alel Iᴮ menempelkan gula D-Galaktosa (Antigen B) pada prekursor H-Antigen.';
  }

  const hgvsTags: string[] = [];
  if (hasLittleI) hgvsTags.push('ABO c.261delG (alel i)');
  if (hasIB) hgvsTags.push('ABO c.796C>A / c.803G>C (alel Iᴮ)');
  if (hasIA && !hasIB && !hasLittleI) hgvsTags.push('ABO referensi (Iᴬ)');
  if (rhPheno === '-') {
    hgvsTags.push('RHD delesi homozigot (dd)');
  } else {
    hgvsTags.push(rhGeno === 'Dd' ? 'RHD heterozigot (Dd)' : 'RHD utuh (DD)');
  }

  return {
    aboGeno,
    rhGeno,
    aboDisplay: formatAlleleMarkup(aboGeno),
    bloodType,
    enzymeLabel,
    sugarTerminal: spec.sugarTerminal,
    molecularNote,
    hgvsTags,
    isCodominant: hasIA && hasIB,
    hasAntiDRisk: rhPheno === '-',
    antigens: spec.antigens,
  };
}
