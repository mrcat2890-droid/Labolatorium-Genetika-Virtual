export interface AnaphaseCurvePoint {
  /** Normalized progression 0 (Metafase) → 1 (Anafase B akhir). */
  t: number;
  timeSec: number;
  /** Inter-kinetochore / sister-chromatid separation distance (µm, illustrative). */
  separationUm: number;
  /** Cohesin ring integrity (1 = intact metaphase, 0 = fully cleaved by separase). */
  cohesinIntegrity: number;
  /** Relative kinetochore tension / K-fiber pulling force (0..1 normalized). */
  tensionNorm: number;
  phase: 'Metafase' | 'Pemotongan Kohesin' | 'Anafase A' | 'Anafase B';
}

/**
 * Generates illustrative mitosis separation kinetics curve (Metafase → Anafase A → Anafase B)
 * for interactive SVG scrubbing (mirrors dna-3d thermodynamics melting curve!).
 */
export function buildAnaphaseCurve(steps = 40): AnaphaseCurvePoint[] {
  const pts: AnaphaseCurvePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const timeSec = Math.round(t * 240); // illustrative 4-minute anaphase window
    // Separase cleaves cohesin sharply around t = 0.18..0.34
    const cohesinIntegrity =
      t < 0.18 ? 1 : t > 0.34 ? 0 : 1 - (t - 0.18) / 0.16;
    // Sigmoidal sister separation starting right after cohesin release
    const separationUm =
      t < 0.2 ? 0.4 + t * 0.4 : 0.48 + 11.2 * Math.pow((t - 0.2) / 0.8, 1.18);
    // K-fiber pulling tension peaks during early Anaphase A then relaxes
    const tensionNorm =
      t < 0.18
        ? 0.45 + (t / 0.18) * 0.25
        : t < 0.45
          ? 0.7 + ((t - 0.18) / 0.27) * 0.3
          : Math.max(0.18, 1 - ((t - 0.45) / 0.55) * 0.78);

    const phase: AnaphaseCurvePoint['phase'] =
      t < 0.18
        ? 'Metafase'
        : t < 0.34
          ? 'Pemotongan Kohesin'
          : t < 0.72
            ? 'Anafase A'
            : 'Anafase B';

    pts.push({
      t: Number(t.toFixed(3)),
      timeSec,
      separationUm: Number(separationUm.toFixed(2)),
      cohesinIntegrity: Number(cohesinIntegrity.toFixed(2)),
      tensionNorm: Number(tensionNorm.toFixed(2)),
      phase,
    });
  }
  return pts;
}
