import { BLOOD_DATA, BloodType, isTransfusionCompatible } from '../data/bloodSystem';

export type ExperienceMode = 'learn' | 'lab';
export type GlassLevelType = 'clear' | 'medium' | 'solid';

export const GLASS_LEVEL_OPTIONS: ReadonlyArray<{
  id: GlassLevelType;
  label: string;
}> = [
  { id: 'clear', label: 'Bening' },
  { id: 'medium', label: 'Sedang' },
  { id: 'solid', label: 'Jelas' },
];

export interface PlainBloodNarration {
  headline: string;
  body: string;
  tone: 'emerald' | 'amber' | 'rose';
}

export function getFriendlyAntigenText(bt: BloodType): string {
  const ag = BLOOD_DATA[bt].antigens;
  if (ag.length === 0) return 'Tidak ada (polos)';
  return ag.join(' + ');
}

export function getFriendlyAntibodyText(bt: BloodType): string {
  const ab = BLOOD_DATA[bt].antibodies;
  if (ab.length === 0) return 'Tidak ada';
  return ab.join(' & ');
}

/**
 * Generates plain-Indonesian educational narration for Mode Belajar students.
 */
export function buildBloodPlainNarration(
  bloodType: BloodType,
  donorBloodType: BloodType | null,
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean },
  triggerHemolysis: boolean,
): PlainBloodNarration {
  const spec = BLOOD_DATA[bloodType];

  if (donorBloodType) {
    const ok = isTransfusionCompatible(donorBloodType, bloodType);
    if (!ok || triggerHemolysis) {
      return {
        headline: `Bahaya! Donor ${donorBloodType} tidak cocok untuk ${bloodType}`,
        body: `Antibodi di plasma pasien mengenali antigen asing pada darah donor ${donorBloodType}. Sel darah menggumpal (aglutinasi) dan bisa pecah akibat komplemen C5b-9.`,
        tone: 'rose',
      };
    }
    return {
      headline: `Transfusi aman: ${donorBloodType} → ${bloodType}`,
      body: `Sel darah donor ${donorBloodType} tidak memiliki penanda yang diserang oleh antibodi pasien ${bloodType}, sehingga aliran darah tetap lancar.`,
      tone: 'emerald',
    };
  }

  const hits: string[] = [];
  if (activeReagents.antiA && spec.antigens.includes('A')) hits.push('Anti-A');
  if (activeReagents.antiB && spec.antigens.includes('B')) hits.push('Anti-B');
  if (activeReagents.antiD && spec.antigens.includes('D')) hits.push('Anti-D (Rh+)');

  if (hits.length > 0) {
    return {
      headline: `Terjadi penggumpalan pada ${hits.join(', ')}!`,
      body: `Antibodi reagen menempel pada penanda permukaan sel darah ${bloodType} dan mengikat beberapa sel sekaligus seperti lem hingga membentuk gumpalan.`,
      tone: 'amber',
    };
  }

  if (activeReagents.antiA || activeReagents.antiB || activeReagents.antiD) {
    return {
      headline: `Belum ada penggumpalan pada sampel ${bloodType}`,
      body: `Reagen yang diteteskan tidak menemukan penanda (antigen) pasangannya di permukaan sel darah ${bloodType}, sehingga sel tetap melayang bebas.`,
      tone: 'emerald',
    };
  }

  return {
    headline: `Mengamati sel darah golongan ${bloodType}`,
    body: `Permukaan sel memiliki penanda ${getFriendlyAntigenText(bloodType)}, sedangkan plasmanya membawa antibodi ${getFriendlyAntibodyText(bloodType)}. Coba teteskan serum atau pindah ke Uji 3-Sumur!`,
    tone: 'emerald',
  };
}
