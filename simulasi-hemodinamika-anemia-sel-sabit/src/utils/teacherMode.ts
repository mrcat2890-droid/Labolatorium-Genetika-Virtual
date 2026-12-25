import { SimulationParams } from '../simulation/hemodynamics';
import { ExperienceMode } from './learningMode';

export function isTeacherUrlEnabled(search: string): boolean {
  try {
    return new URLSearchParams(search).get('guru') === '1';
  } catch {
    return false;
  }
}

export interface SharedClassConfig {
  mode?: ExperienceMode;
  mission?: number;
  params?: Partial<SimulationParams>;
  hasShareParams: boolean;
}

function clampNum(raw: string | null, min: number, max: number): number | undefined {
  if (raw === null || raw.trim() === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, n));
}

/**
 * Parses student class-share query parameters cleanly clamped within physiological bounds.
 */
export function parseSharedClassParams(search: string): SharedClassConfig {
  try {
    const sp = new URLSearchParams(search);
    const modeRaw = sp.get('mode');
    const mode: ExperienceMode | undefined =
      modeRaw === 'learn' || modeRaw === 'lab' ? modeRaw : undefined;

    const bp = clampNum(sp.get('bp'), 60, 180);
    const hbs = clampNum(sp.get('hbs'), 0, 100);
    const spo2 = clampNum(sp.get('spo2'), 55, 100);
    const hct = clampNum(sp.get('hct'), 25, 60);
    const missionRaw = clampNum(sp.get('misi'), 1, 6);
    const mission = missionRaw !== undefined ? Math.round(missionRaw) : undefined;

    const params: Partial<SimulationParams> = {};
    if (bp !== undefined) params.bloodPressure = bp;
    if (hbs !== undefined) params.deformationSeverity = hbs;
    if (spo2 !== undefined) params.oxygenSaturation = spo2;
    if (hct !== undefined) params.hematocrit = hct;

    const hasParams = Object.keys(params).length > 0;
    return {
      mode,
      mission,
      params: hasParams ? params : undefined,
      hasShareParams: Boolean(mode || mission || hasParams),
    };
  } catch {
    return { hasShareParams: false };
  }
}

/**
 * Builds a clean shareable student URL intentionally stripping `guru=1`
 * so students never accidentally enter the teacher toolbar.
 */
export function buildStudentShareUrl(
  origin: string,
  pathname: string,
  opts: {
    mode: ExperienceMode;
    params: SimulationParams;
    missionNumber?: number;
  },
): string {
  const sp = new URLSearchParams();
  sp.set('mode', opts.mode);
  sp.set('bp', String(Math.round(opts.params.bloodPressure)));
  sp.set('hbs', String(Math.round(opts.params.deformationSeverity)));
  sp.set('spo2', String(Math.round(opts.params.oxygenSaturation)));
  sp.set('hct', String(Math.round(opts.params.hematocrit)));
  if (opts.missionNumber && opts.missionNumber >= 1 && opts.missionNumber <= 6) {
    sp.set('misi', String(opts.missionNumber));
  }
  return `${origin}${pathname}?${sp.toString()}`;
}
