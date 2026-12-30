import type {
  MorphologyId,
  StructuralMutationId,
} from '../types/chromosome.ts';

export type ComparePresetId =
  | 'off'
  | 'meta_vs_acro'
  | 'normal_vs_mut'
  | 'meta_vs_ana';

export interface SplitSideConfig {
  label: string;
  sublabel: string;
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  anaphase: boolean;
}

export interface SplitPresetSpec {
  id: Exclude<ComparePresetId, 'off'>;
  shortLabel: string;
  left: SplitSideConfig;
  right: SplitSideConfig;
}

export const COMPARE_PRESET_ORDER: Array<Exclude<ComparePresetId, 'off'>> = [
  'meta_vs_acro',
  'normal_vs_mut',
  'meta_vs_ana',
];

const MUTATION_META: Record<
  StructuralMutationId,
  { label: string; sub: string; morph: MorphologyId }
> = {
  normal: { label: 't(9;22) Philadelphia', sub: 'BCR::ABL1 · der(22)', morph: 'acrocentric' },
  del_5p: { label: 'Delesi 5p−', sub: 'del(5)(p15.2) Cri-du-chat', morph: 'submetacentric' },
  inv_9: { label: 'Inversi 9', sub: 'inv(9)(p11q13)', morph: 'submetacentric' },
  rob_14_21: { label: 'rob(14;21)', sub: 'Fusi 14q;21q tanpa NOR', morph: 'acrocentric' },
  t_9_22: { label: 't(9;22) Philadelphia', sub: 'BCR::ABL1 · der(22)', morph: 'acrocentric' },
};

export function resolveSplitPreset(
  preset: Exclude<ComparePresetId, 'off'>,
  activeMutation: StructuralMutationId,
): SplitPresetSpec {
  if (preset === 'meta_vs_acro') {
    return {
      id: 'meta_vs_acro',
      shortLabel: 'Meta vs Akro',
      left: {
        label: 'Metasentris (Chr 1)',
        sublabel: 'CI ≈ 48,4% · p ≈ q',
        morphology: 'metacentric',
        mutation: 'normal',
        anaphase: false,
      },
      right: {
        label: 'Akrosentris + NOR (Chr 21)',
        sublabel: 'CI ≈ 11,3% · Satelit NOR',
        morphology: 'acrocentric',
        mutation: 'normal',
        anaphase: false,
      },
    };
  }
  if (preset === 'normal_vs_mut') {
    const mutKey = activeMutation === 'normal' ? 't_9_22' : activeMutation;
    const meta = MUTATION_META[mutKey];
    return {
      id: 'normal_vs_mut',
      shortLabel: 'Normal vs Mutan',
      left: {
        label: 'Kromosom Normal',
        sublabel: 'Referensi 46,XY utuh',
        morphology: meta.morph,
        mutation: 'normal',
        anaphase: false,
      },
      right: {
        label: meta.label,
        sublabel: meta.sub,
        morphology: meta.morph,
        mutation: mutKey,
        anaphase: false,
      },
    };
  }
  return {
    id: 'meta_vs_ana',
    shortLabel: 'Metafase vs Anafase',
    left: {
      label: 'Metafase',
      sublabel: 'Kohesin utuh · bi-orientasi',
      morphology: 'metacentric',
      mutation: 'normal',
      anaphase: false,
    },
    right: {
      label: 'Anafase',
      sublabel: 'Kohesin terpotong · tarikan kutub',
      morphology: 'metacentric',
      mutation: 'normal',
      anaphase: true,
    },
  };
}
