import {
    AssemblyModeType,
    ConformationType,
    MolecularConditionType,
    RenderModeType
} from '../types/dna';
import { sanitizeSequence } from '../science/thermodynamics';

export interface SharedAppState {
    mode?: 'study' | 'lab';
    conformation?: ConformationType;
    assemblyMode?: AssemblyModeType;
    condition?: MolecularConditionType;
    renderMode?: RenderModeType;
    sequence?: string;
    mission?: number;
    labels?: boolean;
    guru?: boolean;
    hasExplicitScene: boolean;
}

const VALID_CONF: ConformationType[] = ['B', 'A', 'Z'];
const VALID_PROC: AssemblyModeType[] = ['assembled', 'melting', 'replication', 'transcription', 'unzipped', 'exploded'];
const VALID_COND: MolecularConditionType[] = ['normal', 'methylation', 'thymine_dimer', 'intercalation'];
const VALID_RENDER: RenderModeType[] = ['bio', 'cpk', 'ballstick', 'electrostatic'];

/**
 * Parses URL query parameters sent by a teacher (or ?guru=1 bookmark).
 * Never throws; invalid values are silently ignored.
 */
export function parseSharedUrlState(): SharedAppState {
    try {
        const params = new URLSearchParams(window.location.search);
        const modeRaw = params.get('mode');
        const mode = modeRaw === 'study' || modeRaw === 'lab' ? modeRaw : undefined;

        const confRaw = params.get('conf')?.toUpperCase() as ConformationType | undefined;
        const conformation = confRaw && VALID_CONF.includes(confRaw) ? confRaw : undefined;

        const procRaw = params.get('proc') as AssemblyModeType | null;
        const assemblyMode = procRaw && VALID_PROC.includes(procRaw) ? procRaw : undefined;

        const condRaw = params.get('cond') as MolecularConditionType | null;
        const condition = condRaw && VALID_COND.includes(condRaw) ? condRaw : undefined;

        const renderRaw = params.get('render') as RenderModeType | null;
        const renderMode = renderRaw && VALID_RENDER.includes(renderRaw) ? renderRaw : undefined;

        const seqRaw = params.get('seq');
        const sequence = seqRaw && /^[ATGC]{4,48}$/i.test(seqRaw) ? sanitizeSequence(seqRaw) : undefined;

        const missionRaw = Number(params.get('mission') || '0');
        const mission = missionRaw >= 1 && missionRaw <= 6 ? Math.floor(missionRaw) : undefined;

        const labelsRaw = params.get('labels');
        const labels = labelsRaw === '1' ? true : labelsRaw === '0' ? false : undefined;

        const guru = params.get('guru') === '1';

        const hasExplicitScene = Boolean(
            mode || conformation || assemblyMode || condition || renderMode || sequence || mission
        );

        return { mode, conformation, assemblyMode, condition, renderMode, sequence, mission, labels, guru, hasExplicitScene };
    } catch {
        return { hasExplicitScene: false };
    }
}

/**
 * Builds a clean student-facing share link WITHOUT guru=1 so students open the
 * exact prepared DNA scene in an uncluttered student interface.
 */
export function buildShareableUrl(opts: {
    mode: 'study' | 'lab';
    conformation: ConformationType;
    assemblyMode: AssemblyModeType;
    condition: MolecularConditionType;
    renderMode: RenderModeType;
    sequence: string;
    labelsVisible: boolean;
    mission?: number;
}): string {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('mode', opts.mode);
    url.searchParams.set('conf', opts.conformation);
    url.searchParams.set('proc', opts.assemblyMode);
    url.searchParams.set('cond', opts.condition);
    url.searchParams.set('render', opts.renderMode);
    url.searchParams.set('seq', sanitizeSequence(opts.sequence));
    url.searchParams.set('labels', opts.labelsVisible ? '1' : '0');
    if (opts.mode === 'study' && opts.mission && opts.mission >= 1 && opts.mission <= 6) {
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
        // fall through to textarea fallback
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
