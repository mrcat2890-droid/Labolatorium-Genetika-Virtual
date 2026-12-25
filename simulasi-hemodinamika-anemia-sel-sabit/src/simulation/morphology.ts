export const SICKLED_DEFORMATION_THRESHOLD = 0.42;
export const TRANSITION_DEFORMATION_THRESHOLD = 0.22;

export interface MorphologyDistribution {
  /** Total erythrocytes evaluated inside current camera viewport (or fallback population) */
  visibleCount: number;
  /** Number of normal elastic biconcave erythrocytes */
  biconcaveCount: number;
  /** Number of deformed rigid sickled erythrocytes */
  sickledCount: number;
  /** Percentage of biconcave erythrocytes (0 - 100) */
  biconcavePercent: number;
  /** Percentage of sickled erythrocytes (0 - 100) */
  sickledPercent: number;
  /** True when computed directly from erythrocytes inside the active 3D camera frustum */
  scopedToViewport: boolean;
}

/**
 * Pure classification helper computing biconcave vs. sickled erythrocyte distribution
 * from a list of cell deformation values in [0, 1].
 */
export function computeMorphologyDistribution(
  cells: ReadonlyArray<{ deformation: number }>,
  scopedToViewport = true,
): MorphologyDistribution {
  const total = cells.length;
  if (total === 0) {
    return {
      visibleCount: 0,
      biconcaveCount: 0,
      sickledCount: 0,
      biconcavePercent: 0,
      sickledPercent: 0,
      scopedToViewport,
    };
  }

  let sickledCount = 0;
  for (let i = 0; i < total; i++) {
    if (cells[i].deformation >= SICKLED_DEFORMATION_THRESHOLD) {
      sickledCount++;
    }
  }
  const biconcaveCount = total - sickledCount;

  const sickledPercent = Number(((sickledCount / total) * 100).toFixed(1));
  const biconcavePercent = Number((100 - sickledPercent).toFixed(1));

  return {
    visibleCount: total,
    biconcaveCount,
    sickledCount,
    biconcavePercent,
    sickledPercent,
    scopedToViewport,
  };
}
