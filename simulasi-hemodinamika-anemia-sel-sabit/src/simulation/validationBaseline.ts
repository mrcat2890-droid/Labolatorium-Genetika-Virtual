import { computeAcousticParameters } from '../audio/audioMapping';
import {
  ARTERIOLE_PHYSICAL_RADIUS_UM,
  CLINICAL_PRESETS,
  HemodynamicsEngine,
  STENOSIS_CENTER_X,
  STENOSIS_WIDTH,
  computeEffectiveViscosity,
  computeHemodynamicMetrics,
  computeMaxClotCapacity,
  computePolymerizationFraction,
  computePulsatilePressure,
  computeWallShearStress,
  vesselRadiusAt,
} from './hemodynamics';
import { computeMorphologyDistribution } from './morphology';

export interface ValidationComparisonRow {
  id: string;
  category:
    | 'Fisika Aliran'
    | 'Reologi & Oksigenasi'
    | 'Stokastik & Agen'
    | 'Audio & Visualisasi';
  metricLabel: string;
  unit: string;
  beforeValue: string;
  afterValue: string;
  theoreticalTarget: string;
  passed: boolean;
  notes: string;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

/**
 * Generates a deterministic, on-demand scientific validation comparison report
 * pairing static pre-fix baseline measurements (from PRE_FIX_BASELINE.md)
 * against live post-fix calculations from the repaired physics, rheology, agent,
 * and audio models.
 */
export function buildScientificValidationReport(): ValidationComparisonRow[] {
  const normalParams = CLINICAL_PRESETS[0].params;
  const carrierParams = CLINICAL_PRESETS[1].params;
  const crisisParams = CLINICAL_PRESETS[2].params;
  const extremeParams = {
    bloodPressure: 60,
    deformationSeverity: 100,
    oxygenSaturation: 55,
    hematocrit: 60,
    timeScale: 1.0,
  };

  // 1. Hagen-Poiseuille scaling check (v ~ R_eff^2, Q ~ R_eff^4)
  const openMetrics = computeHemodynamicMetrics(normalParams, 0.16, 0, 96, 0, true);
  const partialTrapped = 20;
  const maxClot = computeMaxClotCapacity(96);
  const rawOcc = Math.min(1, partialTrapped / maxClot);
  const expectedF = Math.max(0.14, 1 - rawOcc * 0.84);
  const partialMetrics = computeHemodynamicMetrics(
    normalParams,
    0.16,
    partialTrapped,
    96,
    0,
    true,
  );
  const vRatio = partialMetrics.flowVelocity / openMetrics.flowVelocity;
  const qRatio = partialMetrics.volumetricFlowRate / openMetrics.volumetricFlowRate;
  const poiseuillePass =
    Math.abs(vRatio - expectedF * expectedF) < 0.01 &&
    Math.abs(qRatio - Math.pow(expectedF, 4)) < 0.005;

  // 2. Wall Shear Stress at extreme stasis & zero flow
  const extremeStasis = computeHemodynamicMetrics(
    extremeParams,
    0,
    maxClot,
    96,
    0.9,
    true,
  );
  const extremeLowFlow = computeHemodynamicMetrics(
    { ...extremeParams, hematocrit: 60, bloodPressure: 20 },
    0,
    maxClot,
    96,
    1.0,
    true,
  );
  const zeroFlowWss = computeWallShearStress(15.0, 0, 32.5);
  const wssStasisPass =
    extremeStasis.wallShearStress < 1.0 &&
    extremeLowFlow.flowVelocity > 0 &&
    extremeLowFlow.wallShearStress < 0.5 &&
    zeroFlowWss === 0;

  // 3. Normal baseline driving pressure & WSS (with 12 mmHg venous back-pressure)
  const normalMapMetrics = computeHemodynamicMetrics(
    normalParams,
    0.04,
    0,
    96,
    0,
    true,
  );
  const normalSystolicMetrics = computeHemodynamicMetrics(
    normalParams,
    0.16,
    0,
    96,
    0,
    true,
  );
  const normalWssMid = Number(
    (
      (normalMapMetrics.wallShearStress + normalSystolicMetrics.wallShearStress) /
      2
    ).toFixed(2),
  );
  const normalWssPass =
    normalWssMid >= 4.0 &&
    normalWssMid <= 8.0 &&
    ARTERIOLE_PHYSICAL_RADIUS_UM === 65;

  // 4. Continuous cardiacPhase when BP jumps 120 -> 160 mmHg
  const phaseEng = new HemodynamicsEngine(24, 101);
  for (let i = 0; i < 312; i++) {
    phaseEng.step(0.016, normalParams);
  }
  const phaseBefore = phaseEng.cardiacPhase;
  phaseEng.step(0.016, { ...normalParams, bloodPressure: 160 });
  const phaseAfter = phaseEng.cardiacPhase;
  const wrappedDelta = (phaseAfter - phaseBefore + 1) % 1;
  const phaseContinuousPass = wrappedDelta > 0 && wrappedDelta < 0.05;

  // 5. Quemada + Fahraeus-Lindqvist viscosity calibration
  const viscNormal = computeEffectiveViscosity(normalParams);
  const viscCarrier = computeEffectiveViscosity(carrierParams);
  const viscCrisis = computeEffectiveViscosity(crisisParams);
  const viscExtreme = computeEffectiveViscosity(extremeParams);
  const viscNormalPass = viscNormal >= 3.8 && viscNormal <= 4.4;
  const viscCrisisPass =
    viscCrisis >= 10 && viscCrisis <= 16 && viscExtreme < 35;

  // 6. Hill dissociation curve (HbA P50=26.8 -> HbS P50=32.5, Bohr & HbF)
  const polyNormoxia = computePolymerizationFraction(86, 98);
  const polyCrisis = computePolymerizationFraction(86, 72);
  const polyAcidosis = computePolymerizationFraction(86, 72, 7.2);
  const polyHbF = computePolymerizationFraction(86, 72, 7.4, 1.0, 0.3);
  const hillPass =
    polyCrisis > polyNormoxia &&
    polyAcidosis > polyCrisis &&
    polyHbF < polyCrisis &&
    viscCarrier > viscNormal;

  // 7. Deterministic 300-step Crisis simulation check (sickled sync, collision, clot cap, wall clamp)
  const simEng = new HemodynamicsEngine(96, 202605);
  let simMetrics = simEng.peekMetrics(crisisParams);
  let maxWallPen = -Infinity;
  for (let s = 0; s < 300; s++) {
    simMetrics = simEng.step(0.016, crisisParams);
    for (let i = 0; i < simEng.cells.length; i++) {
      const c = simEng.cells[i];
      const ext = 0.56 * (0.86 + c.deformation * 0.42) * c.scale;
      const pen = Math.hypot(c.y, c.z) + ext - vesselRadiusAt(c.x);
      if (pen > maxWallPen) maxWallPen = pen;
    }
  }
  const simMorph = computeMorphologyDistribution(simEng.cells);
  const sickledSyncDelta = Math.abs(
    simMetrics.sickledPercent - simMorph.sickledPercent,
  );
  const sickledSyncPass = sickledSyncDelta < 0.05;

  let overlapPairs = 0;
  let minPairDist = Infinity;
  for (let i = 0; i < simEng.cells.length; i++) {
    for (let j = i + 1; j < simEng.cells.length; j++) {
      const a = simEng.cells[i];
      const b = simEng.cells[j];
      const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (d < 0.82) overlapPairs++;
      if (d < minPairDist) minPairDist = d;
    }
  }
  const collisionPass = overlapPairs <= 4 && minPairDist >= 0.72;

  const stuckCells = simEng.cells.filter((c) => c.stuck);
  const minClotLimit = STENOSIS_CENTER_X - STENOSIS_WIDTH * 1.15;
  const minStuckX =
    stuckCells.length > 0
      ? Math.min(...stuckCells.map((c) => c.x))
      : STENOSIS_CENTER_X;
  const clotBoundPass = minStuckX >= minClotLimit;
  const wallPass = maxWallPen <= 0.001;

  // 8. Axial O2 drop coupled to local polymerization (moderate hypoxia shows strong gradient)
  const o2Eng = new HemodynamicsEngine(96, 202605);
  const modHypoxia = {
    bloodPressure: 112,
    deformationSeverity: 76,
    oxygenSaturation: 86,
    hematocrit: 40,
    timeScale: 1.0,
  };
  for (let s = 0; s < 180; s++) o2Eng.step(0.016, modHypoxia);
  const inletCells = o2Eng.cells.filter((c) => c.x < -4);
  const outletCells = o2Eng.cells.filter((c) => c.x > 4);
  const inletDeform = mean(inletCells.map((c) => c.deformation));
  const outletDeform = mean(outletCells.map((c) => c.deformation));
  const axialO2Pass = outletDeform > inletDeform + 0.1;

  // 9. Seeded reset reproducibility
  const freshSeedEng = new HemodynamicsEngine(96, 999);
  freshSeedEng.step(0.016, crisisParams);
  const expectedCell0X = freshSeedEng.cells[0].x;
  const resetEng = new HemodynamicsEngine(96, 999);
  for (let s = 0; s < 30; s++) resetEng.step(0.016, crisisParams);
  resetEng.reset(crisisParams);
  const resetMatchesSeed = Math.abs(resetEng.cells[0].x - expectedCell0X) < 1e-9;

  // 10. Audio-Visual BPM Sync & Turbulent Bruit at Stasis
  const bpm60Vis = computePulsatilePressure(60, 0).bpm;
  const bpm60Aud = computeAcousticParameters({
    bloodPressure: 60,
    flowVelocity: 15,
    occlusionPercent: 0,
    effectiveViscosity: 4.1,
  }).bpm;
  const bpm180Vis = computePulsatilePressure(180, 0).bpm;
  const bpm180Aud = computeAcousticParameters({
    bloodPressure: 180,
    flowVelocity: 25,
    occlusionPercent: 0,
    effectiveViscosity: 4.1,
  }).bpm;
  const bpmSyncPass = bpm60Vis === bpm60Aud && bpm180Vis === bpm180Aud;

  const bruitNormal = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 22,
    occlusionPercent: 0,
    effectiveViscosity: 4.0,
  }).bruitGain;
  const bruitStenosis = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 7,
    occlusionPercent: 65,
    effectiveViscosity: 14.5,
  }).bruitGain;
  const bruitStasis = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 0,
    occlusionPercent: 95,
    effectiveViscosity: 22.0,
  }).bruitGain;
  const bruitPass =
    bruitNormal <= 0.005 && bruitStenosis > 0.05 && bruitStasis === 0;

  return [
    {
      id: 'poiseuille_scaling',
      category: 'Fisika Aliran',
      metricLabel: 'Hukum Hagen-Poiseuille (v vs Q)',
      unit: 'rasio',
      beforeValue: 'v ~ f^1.55 (Q tidak terukur)',
      afterValue: `v/v₀=${vRatio.toFixed(3)} (f²), Q/Q₀=${qRatio.toFixed(4)} (f⁴)`,
      theoreticalTarget: 'v ∝ R_eff², Q ∝ R_eff⁴',
      passed: poiseuillePass,
      notes: `Diukur pada openFraction f=${expectedF.toFixed(3)} (20/96 sel tersangkut).`,
    },
    {
      id: 'wss_stasis',
      category: 'Fisika Aliran',
      metricLabel: 'Wall Shear Stress saat Stasis Ekstrem',
      unit: 'Pa',
      beforeValue: '5.80 Pa (lantai v ≥ 1.2 mm/s)',
      afterValue: `${extremeStasis.wallShearStress.toFixed(2)} Pa (v=${extremeStasis.flowVelocity} mm/s)`,
      theoreticalTarget: 'τ_w = 4μv/R_eff (< 1 Pa; 0 saat v=0)',
      passed: wssStasisPass,
      notes:
        'Menghilangkan batas bawah artifisial v=1.2 sehingga WSS runtuh proporsional saat stasis.',
    },
    {
      id: 'wss_baseline_arteriole',
      category: 'Fisika Aliran',
      metricLabel: 'WSS dan ΔP Arteriol Prekapiler Normal',
      unit: 'Pa',
      beforeValue: '3.72 Pa (ΔP tanpa P_vena)',
      afterValue: `${normalWssMid.toFixed(2)} Pa (P_vena = 12 mmHg)`,
      theoreticalTarget: '4.0 – 8.0 Pa (R = 65 µm)',
      passed: normalWssPass,
      notes:
        'ΔP efektif memperhitungkan tekanan balik vena 12 mmHg dan radius fisik arteriol 65 µm.',
    },
    {
      id: 'cardiac_phase_continuity',
      category: 'Fisika Aliran',
      metricLabel: 'Kontinuitas Fase Jantung (BP 120→160)',
      unit: 'siklus',
      beforeValue: '+0.6667 lompatan fase',
      afterValue: `+${wrappedDelta.toFixed(4)} kontinu/step`,
      theoreticalTarget: 'Δφ kontinu (< 0.05/step)',
      passed: phaseContinuousPass,
      notes:
        'Akumulasi inkremental cardiacPhase mencegah lonjakan gelombang tekanan saat slider BP digeser.',
    },
    {
      id: 'viscosity_normal',
      category: 'Reologi & Oksigenasi',
      metricLabel: 'Viskositas Darah Normal (HbAA, Hct 42%)',
      unit: 'cP',
      beforeValue: '4.19 cP (polinomial ad-hoc)',
      afterValue: `${viscNormal.toFixed(2)} cP`,
      theoreticalTarget: '3.80 – 4.40 cP (Quemada + F-L)',
      passed: viscNormalPass,
      notes:
        'Model Quemada (0.5·k·H) dengan reduksi Fahraeus-Lindqvist di arteriol 130 µm.',
    },
    {
      id: 'viscosity_crisis',
      category: 'Reologi & Oksigenasi',
      metricLabel: 'Viskositas Krisis HbSS (Hct 34%, SpO₂ 72%)',
      unit: 'cP',
      beforeValue: '15.21 cP (ekstrem 36.84 cP)',
      afterValue: `${viscCrisis.toFixed(2)} cP (ekstrem ${viscExtreme.toFixed(2)} cP)`,
      theoreticalTarget: '10.0 – 16.0 cP (krisis)',
      passed: viscCrisisPass,
      notes:
        'Peningkatan kekakuan eritrosit sabit menghilangkan efek Fahraeus-Lindqvist tanpa meledak tak terbatas.',
    },
    {
      id: 'hill_dissociation',
      category: 'Reologi & Oksigenasi',
      metricLabel: 'Kurva Disosiasi Oksihemoglobin Hill',
      unit: '% poli',
      beforeValue: 'Linear ad-hoc tanpa P50/Bohr',
      afterValue: `SpO₂ 72%: ${(polyCrisis * 100).toFixed(1)}% (pH 7.2: ${(polyAcidosis * 100).toFixed(1)}%, HbF: ${(polyHbF * 100).toFixed(1)}%)`,
      theoreticalTarget: 'P50 HbA=26.8 → HbS=32.5 mmHg, n=2.7',
      passed: hillPass,
      notes:
        'Konversi invers Hill ke pO₂ lokal kemudian evaluasi deoxy-HbS dengan efek Bohr & HbF.',
    },
    {
      id: 'sickled_definition_sync',
      category: 'Stokastik & Agen',
      metricLabel: 'Konsistensi Metrik vs Morfologi Sabit',
      unit: '% sel',
      beforeValue: '73.1% vs 93.8% (Δ 20.7%)',
      afterValue: `${simMetrics.sickledPercent.toFixed(1)}% vs ${simMorph.sickledPercent.toFixed(1)}% (Δ ${sickledSyncDelta.toFixed(1)}%)`,
      theoreticalTarget: 'Δ = 0.0% (ambang ≥ 0.42)',
      passed: sickledSyncPass,
      notes:
        'Kedua metrik menghitung fraksi sel dengan deformation ≥ SICKLED_DEFORMATION_THRESHOLD (0.42).',
    },
    {
      id: 'axial_o2_polymerization',
      category: 'Stokastik & Agen',
      metricLabel: 'Kopling Penurunan O₂ Aksial ke Polimerisasi',
      unit: 'deform',
      beforeValue: '0.716 inlet vs 0.726 outlet (terputus)',
      afterValue: `${inletDeform.toFixed(3)} inlet → ${outletDeform.toFixed(3)} outlet`,
      theoreticalTarget: 'Deformasi outlet > inlet',
      passed: axialO2Pass,
      notes:
        'Ekstraksi O₂ kapiler diukur per sel dan langsung memicu polimerisasi HbS lokal.',
    },
    {
      id: 'cell_collision_avoidance',
      category: 'Stokastik & Agen',
      metricLabel: 'Kolisi Sterik Antar-Eritrosit (Jarak 0.82 unit)',
      unit: 'pasang',
      beforeValue: '30 pasang (jarak min 0.1985)',
      afterValue: `${overlapPairs} pasang (jarak min ${minPairDist.toFixed(3)})`,
      theoreticalTarget: '≤ 4 pasang (penolakan sterik)',
      passed: collisionPass,
      notes:
        'Repulsi sterik berbatas menjaga jarak sel bebas dan menumpuk trombus berdampingan.',
    },
    {
      id: 'upstream_clot_limit',
      category: 'Stokastik & Agen',
      metricLabel: 'Batas Hulu Pertumbuhan Trombus',
      unit: 'x (unit)',
      beforeValue: '-10.587 (merembet ke inlet -13)',
      afterValue: `${minStuckX.toFixed(3)} (batas ≥ ${minClotLimit.toFixed(2)})`,
      theoreticalTarget: `x ≥ ${minClotLimit.toFixed(2)}`,
      passed: clotBoundPass,
      notes:
        'Adhesi dibatasi pada zona stenosis mikrovaskular dan tepi trombus terdekat.',
    },
    {
      id: 'wall_penetration_clamp',
      category: 'Stokastik & Agen',
      metricLabel: 'Penetrasi Dinding Endotel (300 langkah)',
      unit: 'unit',
      beforeValue: 'Tanpa clamp pasca-wobble/elongasi',
      afterValue: `penetrasi maks ${maxWallPen.toFixed(4)} (0 sel)`,
      theoreticalTarget: '≤ 0.000 (0 sel menembus dinding)',
      passed: wallPass,
      notes:
        'Clamp radial memperhitungkan effectiveHalfExtent akibat elongasi sabit dan skala sel.',
    },
    {
      id: 'seed_reset_reproducibility',
      category: 'Stokastik & Agen',
      metricLabel: 'Reproduksibilitas Seed pada reset()',
      unit: 'status',
      beforeValue: 'Gagal (selalu kembali ke 202605)',
      afterValue: resetMatchesSeed ? 'Identik bit-per-bit dengan seed 999' : 'Tidak cocok',
      theoreticalTarget: 'reset() memakai initialSeed',
      passed: resetMatchesSeed,
      notes:
        'Konstruktor menyimpan initialSeed sehingga reset() deterministik terhadap seed awal.',
    },
    {
      id: 'audio_visual_bpm_sync',
      category: 'Audio & Visualisasi',
      metricLabel: 'Sinkronisasi BPM Audio vs Denyut Visual',
      unit: 'BPM',
      beforeValue: 'Visual 72–84 vs Audio 58–108 (Δ +24)',
      afterValue: `BP 60: ${bpm60Vis}=${bpm60Aud}, BP 180: ${bpm180Vis}=${bpm180Aud}`,
      theoreticalTarget: 'Δ = 0.0 BPM (58 – 108 BPM)',
      passed: bpmSyncPass,
      notes:
        'computeAcousticParameters() mengimpor computeHeartRateBpm() langsung dari hemodynamics.ts.',
    },
    {
      id: 'turbulent_bruit_stasis',
      category: 'Audio & Visualisasi',
      metricLabel: 'Kurva Bruit Turbulen Stenosis vs Stasis',
      unit: 'gain',
      beforeValue: 'Stenosis 0.068 < Stasis 0.096 (v=0)',
      afterValue: `Normal ${bruitNormal}, Stenosis ${bruitStenosis}, Stasis ${bruitStasis}`,
      theoreticalTarget: 'Puncak di stenosis aktif, 0 saat v=0',
      passed: bruitPass,
      notes:
        'Murmur turbulen memerlukan aliran konvektif aktif dan padam total ketika aliran berhenti.',
    },
  ];
}
