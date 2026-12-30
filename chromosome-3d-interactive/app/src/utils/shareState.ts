import type {
  ExperienceMode,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../types/chromosome.ts';

export interface SharedKromoState {
  mode?: ExperienceMode;
  morph?: MorphologyId;
  view?: VisualModeId;
  mut?: StructuralMutationId;
  mission?: number;
  labels?: boolean;
  guru?: boolean;
  hasExplicitScene: boolean;
}

const VALID_MORPH: MorphologyId[] = ['metacentric', 'submetacentric', 'acrocentric'];
const VALID_VIEW: VisualModeId[] = ['sem', 'fluorescent', 'hierarchical'];
const VALID_MUT: StructuralMutationId[] = ['normal', 'del_5p', 'inv_9', 'rob_14_21', 't_9_22'];

/**
 * Parses URL parameters prepared by a teacher (or ?guru=1 bookmark).
 * Never throws; invalid parameters are safely ignored.
 */
export function parseSharedUrlState(search = typeof window !== 'undefined' ? window.location.search : ''): SharedKromoState {
  try {
    const params = new URLSearchParams(search);
    const modeRaw = params.get('mode')?.toLowerCase();
    const mode: ExperienceMode | undefined =
      modeRaw === 'learn' || modeRaw === 'study' || modeRaw === 'belajar'
        ? 'learn'
        : modeRaw === 'lab'
          ? 'lab'
          : undefined;

    const morphRaw = params.get('morph') as MorphologyId | null;
    const morph = morphRaw && VALID_MORPH.includes(morphRaw) ? morphRaw : undefined;

    const viewRaw = params.get('view') as VisualModeId | null;
    const view = viewRaw && VALID_VIEW.includes(viewRaw) ? viewRaw : undefined;

    const mutRaw = params.get('mut') as StructuralMutationId | null;
    const mut = mutRaw && VALID_MUT.includes(mutRaw) ? mutRaw : undefined;

    const missionNum = Number(params.get('mission') || '0');
    const mission = missionNum >= 1 && missionNum <= 6 ? Math.floor(missionNum) : undefined;

    const labelsRaw = params.get('labels');
    const labels = labelsRaw === '1' ? true : labelsRaw === '0' ? false : undefined;

    const guru = params.get('guru') === '1';

    const hasExplicitScene = Boolean(mode || morph || view || mut || mission);
    return { mode, morph, view, mut, mission, labels, guru, hasExplicitScene };
  } catch {
    return { hasExplicitScene: false };
  }
}

/**
 * Builds a clean student-facing classroom link WITHOUT guru=1!
 */
export function buildShareableUrl(
  baseHref: string,
  opts: {
    mode: ExperienceMode;
    morph: MorphologyId;
    view: VisualModeId;
    mut: StructuralMutationId;
    labelsVisible: boolean;
    mission?: number;
  },
): string {
  const url = new URL(baseHref);
  url.search = '';
  url.searchParams.set('mode', opts.mode);
  url.searchParams.set('morph', opts.morph);
  url.searchParams.set('view', opts.view);
  url.searchParams.set('mut', opts.mut);
  url.searchParams.set('labels', opts.labelsVisible ? '1' : '0');
  if (opts.mode === 'learn' && opts.mission && opts.mission >= 1 && opts.mission <= 6) {
    url.searchParams.set('mission', String(opts.mission));
  }
  return url.toString();
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
