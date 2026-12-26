import { BT_ORDER, BloodType } from '../data/bloodSystem';
import type { SceneViewMode } from '../three/BloodSimulationScene';
import type { ExperienceMode } from './learningMode';

export interface SharedClassConfig {
  hasShareParams: boolean;
  mode?: ExperienceMode;
  bloodType?: BloodType;
  donorBloodType?: BloodType | null;
  viewMode?: SceneViewMode;
  missionNumber?: number;
}

export function isTeacherUrlEnabled(search: string): boolean {
  try {
    return new URLSearchParams(search).get('guru') === '1';
  } catch {
    return false;
  }
}

export function parseSharedClassParams(search: string): SharedClassConfig {
  const params = new URLSearchParams(search);
  const modeRaw = params.get('mode');
  const btRaw = params.get('bt');
  const donorRaw = params.get('donor');
  const viewRaw = params.get('view');
  const misiRaw = params.get('misi');

  const mode: ExperienceMode | undefined =
    modeRaw === 'learn' || modeRaw === 'lab' ? modeRaw : undefined;
  const bloodType: BloodType | undefined =
    btRaw && (BT_ORDER as string[]).includes(btRaw) ? (btRaw as BloodType) : undefined;
  const donorBloodType: BloodType | null | undefined =
    donorRaw && (BT_ORDER as string[]).includes(donorRaw)
      ? (donorRaw as BloodType)
      : donorRaw === 'none'
        ? null
        : undefined;
  const viewMode: SceneViewMode | undefined =
    viewRaw === 'vessel' || viewRaw === 'wells' || viewRaw === 'inspector' ? viewRaw : undefined;
  const misiNum = misiRaw ? Number(misiRaw) : NaN;
  const missionNumber =
    Number.isInteger(misiNum) && misiNum >= 1 && misiNum <= 6 ? misiNum : undefined;

  return {
    hasShareParams: Boolean(mode || bloodType || donorBloodType !== undefined || viewMode || missionNumber),
    mode,
    bloodType,
    donorBloodType,
    viewMode,
    missionNumber,
  };
}

/**
 * Builds a clean student share URL strictly omitting `guru=1` so teachers never leak toolbar access.
 */
export function buildStudentShareUrl(
  origin: string,
  pathname: string,
  opts: {
    mode: ExperienceMode;
    bloodType: BloodType;
    donorBloodType: BloodType | null;
    viewMode: SceneViewMode;
    missionNumber?: number;
  },
): string {
  const sp = new URLSearchParams();
  sp.set('mode', opts.mode);
  sp.set('bt', opts.bloodType);
  if (opts.donorBloodType) sp.set('donor', opts.donorBloodType);
  sp.set('view', opts.viewMode);
  if (opts.missionNumber) sp.set('misi', String(opts.missionNumber));
  return `${origin}${pathname}?${sp.toString()}`;
}
