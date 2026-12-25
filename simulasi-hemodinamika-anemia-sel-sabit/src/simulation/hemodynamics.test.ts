import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTERIOLE_PHYSICAL_RADIUS_UM,
  CLINICAL_PRESETS,
  HBA_P50_MMHG,
  HBS_P50_MMHG,
  HILL_COOPERATIVITY_N,
  HemodynamicsEngine,
  OCCLUSION_CRISIS_THRESHOLD,
  STENOSIS_CENTER_X,
  STENOSIS_WIDTH,
  VELOCITY_WORLD_TO_MM,
  VESSEL_BASE_RADIUS,
  computeEffectiveViscosity,
  computeHeartRateBpm,
  computeHemodynamicMetrics,
  computeHillOxygenSaturation,
  computeInverseHillPO2,
  computeMaxClotCapacity,
  computePolymerizationFraction,
  computePulsatilePressure,
  computeWallShearStress,
  vesselRadiusAt,
} from './hemodynamics';
import { computeMorphologyDistribution } from './morphology';

test('vesselRadiusAt narrows smoothly at the capillary stenosis center', () => {
  const inletR = vesselRadiusAt(-10);
  const stenosisR = vesselRadiusAt(STENOSIS_CENTER_X);
  assert.ok(inletR > stenosisR, 'Stenosis radius must be smaller than inlet radius');
  assert.ok(Math.abs(inletR - VESSEL_BASE_RADIUS) < 0.05);
  assert.ok(stenosisR < VESSEL_BASE_RADIUS * 0.72);
});

test('effective blood viscosity increases with HbS deformation and hypoxia', () => {
  const normal = computeEffectiveViscosity(CLINICAL_PRESETS[0].params);
  const carrier = computeEffectiveViscosity(CLINICAL_PRESETS[1].params);
  const crisis = computeEffectiveViscosity(CLINICAL_PRESETS[2].params);

  assert.ok(normal >= 3.0 && normal <= 5.5, `Normal viscosity expected ~3.5-5.5 cP, got ${normal}`);
  assert.ok(carrier > normal, 'Carrier viscosity must exceed normal');
  assert.ok(crisis > carrier * 1.5, 'HbSS crisis viscosity must sharply exceed carrier');
});

test('hypoxia accelerates deoxy-HbS polymerization', () => {
  const highO2 = computePolymerizationFraction(70, 98);
  const lowO2 = computePolymerizationFraction(70, 65);
  assert.ok(lowO2 > highO2, 'Lower SpO2 must increase HbS polymerization');
  assert.equal(computePolymerizationFraction(0, 60), 0, 'HbAA normal has zero polymerization');
});

test('pulsatile pressure stays within systolic and diastolic bounds', () => {
  for (let t = 0; t < 3.0; t += 0.07) {
    const p = computePulsatilePressure(120, t);
    assert.ok(p.instant >= p.diastolic - 0.1 && p.instant <= 120.1);
    assert.ok(p.map > p.diastolic && p.map < 120);
  }
});

test('flow velocity scales positively with blood pressure and negatively with occlusion', () => {
  const lowP = computeHemodynamicMetrics(
    { ...CLINICAL_PRESETS[0].params, bloodPressure: 80 },
    0.2,
    0,
    96,
    0,
  );
  const highP = computeHemodynamicMetrics(
    { ...CLINICAL_PRESETS[0].params, bloodPressure: 160 },
    0.2,
    0,
    96,
    0,
  );
  assert.ok(highP.flowVelocity > lowP.flowVelocity);

  const occluded = computeHemodynamicMetrics(
    CLINICAL_PRESETS[2].params,
    0.2,
    24,
    96,
    0.85,
  );
  const unoccluded = computeHemodynamicMetrics(
    CLINICAL_PRESETS[2].params,
    0.2,
    0,
    96,
    0.85,
  );
  assert.ok(occluded.flowVelocity < unoccluded.flowVelocity);
  assert.equal(occluded.status, 'occlusion');
});

test('HemodynamicsEngine simulates smooth normal flow, induces occlusion in HbSS crisis, and recovers', () => {
  const engine = new HemodynamicsEngine(90, 42);

  // Run normal HbAA for 2 seconds -> zero trapped cells, optimal status
  let metrics = engine.step(0.03, CLINICAL_PRESETS[0].params);
  for (let i = 0; i < 60; i++) {
    metrics = engine.step(0.03, CLINICAL_PRESETS[0].params);
  }
  assert.equal(metrics.trappedCellCount, 0);
  assert.equal(metrics.status, 'optimal');
  assert.ok(engine.history.length >= 10, 'Telemetry history should populate');

  // Switch to HbSS Crisis for several seconds -> cells deform and trap in stenosis
  for (let i = 0; i < 240; i++) {
    metrics = engine.step(0.04, CLINICAL_PRESETS[2].params);
  }
  assert.ok(metrics.sickledPercent > 50, `Expected sickledPercent > 50, got ${metrics.sickledPercent}`);
  assert.ok(metrics.trappedCellCount > 0, 'Crisis mode should trigger vaso-occlusive trapping');

  // Return to Normal HbAA -> cells depolymerize and release
  for (let i = 0; i < 180; i++) {
    metrics = engine.step(0.04, CLINICAL_PRESETS[0].params);
  }
  assert.equal(metrics.trappedCellCount, 0, 'Returning to HbAA normal should clear vaso-occlusion');
});

test('Quemada + Fahraeus-Lindqvist viscosity matches physiological calibration targets', () => {
  const normal = computeEffectiveViscosity(CLINICAL_PRESETS[0].params);
  const carrier = computeEffectiveViscosity(CLINICAL_PRESETS[1].params);
  const crisis = computeEffectiveViscosity(CLINICAL_PRESETS[2].params);
  const extreme = computeEffectiveViscosity({
    bloodPressure: 60,
    deformationSeverity: 100,
    oxygenSaturation: 55,
    hematocrit: 60,
    timeScale: 1.0,
  });

  assert.ok(normal >= 3.8 && normal <= 4.4, `Normal expected 3.8-4.4 cP, got ${normal}`);
  assert.ok(carrier >= 4.0 && carrier <= 5.0, `Carrier expected ~4.32 cP, got ${carrier}`);
  assert.ok(crisis >= 10 && crisis <= 16, `Crisis expected 10-16 cP, got ${crisis}`);
  assert.ok(Number.isFinite(extreme) && extreme > 25 && extreme < 35, `Extreme expected ~31.25 cP, got ${extreme}`);
});

test('Hill oxyhemoglobin dissociation curve and Bohr/hydration/HbF modifiers behave accurately', () => {
  // At pO2 == P50, saturation is exactly 0.5
  assert.ok(Math.abs(computeHillOxygenSaturation(HBA_P50_MMHG, HBA_P50_MMHG, HILL_COOPERATIVITY_N) - 0.5) < 1e-6);
  const pO2From98 = computeInverseHillPO2(0.98, HBA_P50_MMHG, HILL_COOPERATIVITY_N);
  assert.ok(pO2From98 > 90 && pO2From98 < 130, `SpO2 98% pO2 expected ~114 mmHg, got ${pO2From98}`);

  // HbS has right-shifted P50 compared to HbA
  const sHbA = computeHillOxygenSaturation(30, HBA_P50_MMHG);
  const sHbS = computeHillOxygenSaturation(30, HBS_P50_MMHG);
  assert.ok(sHbS < sHbA, 'HbS must have lower O2 affinity than HbA at 30 mmHg');

  const basePoly = computePolymerizationFraction(86, 72);
  const acidosisPoly = computePolymerizationFraction(86, 72, 7.2);
  const dehydratedPoly = computePolymerizationFraction(86, 72, 7.4, 1.2);
  const hbfPoly = computePolymerizationFraction(86, 72, 7.4, 1.0, 0.3);

  assert.ok(acidosisPoly > basePoly, 'Acidosis (Bohr shift) must accelerate HbS polymerization');
  assert.ok(dehydratedPoly > basePoly, 'Cellular dehydration must accelerate HbS polymerization');
  assert.ok(hbfPoly < basePoly, 'Fetal hemoglobin (HbF) must attenuate HbS polymerization');
});

test('Hagen-Poiseuille scaling enforces Q ~ R_eff^4, v ~ R_eff^2, and exact WSS (0 at zero flow)', () => {
  const normalParams = CLINICAL_PRESETS[0].params;
  const open = computeHemodynamicMetrics(normalParams, 0.16, 0, 96, 0, true);
  const partialTrapped = 20;
  const maxClot = computeMaxClotCapacity(96);
  const f = Math.max(0.14, 1 - Math.min(1, partialTrapped / maxClot) * 0.84);
  const partial = computeHemodynamicMetrics(normalParams, 0.16, partialTrapped, 96, 0, true);

  assert.ok(Math.abs(partial.flowVelocity / open.flowVelocity - f * f) < 0.01);
  assert.ok(Math.abs(partial.volumetricFlowRate / open.volumetricFlowRate - Math.pow(f, 4)) < 0.005);

  const expectedWss =
    (4 * (open.effectiveViscosity * 1e-3) * (open.flowVelocity * 1e-3)) /
    (ARTERIOLE_PHYSICAL_RADIUS_UM * 1e-6);
  assert.ok(Math.abs(open.wallShearStress - expectedWss) < 0.05);

  // Near-stasis & zero-flow boundary
  const extremeParams = {
    bloodPressure: 60,
    deformationSeverity: 100,
    oxygenSaturation: 55,
    hematocrit: 60,
    timeScale: 1.0,
  };
  const stasis = computeHemodynamicMetrics(extremeParams, 0, maxClot, 96, 0.9, true);
  assert.ok(stasis.wallShearStress < 1.0, `WSS must collapse at stasis, got ${stasis.wallShearStress}`);

  // Extreme low-flow metrics remain bounded & non-negative, and zero-flow WSS is strictly 0
  const extremeLowFlow = computeHemodynamicMetrics(
    { ...extremeParams, bloodPressure: 14 },
    0,
    maxClot,
    96,
    1.0,
    true,
  );
  assert.ok(extremeLowFlow.flowVelocity > 0 && extremeLowFlow.wallShearStress < 0.5);
  assert.equal(computeWallShearStress(15.0, 0, 32.5), 0);
  assert.equal(
    computeWallShearStress(open.effectiveViscosity, open.flowVelocity, ARTERIOLE_PHYSICAL_RADIUS_UM),
    open.wallShearStress,
  );
  assert.equal(OCCLUSION_CRISIS_THRESHOLD, 42);
  assert.equal(VELOCITY_WORLD_TO_MM, 3.6);
});

test('continuous cardiacPhase avoids phase jumps when blood pressure changes', () => {
  assert.equal(computeHeartRateBpm(60), 58);
  assert.equal(computeHeartRateBpm(120), 83);
  assert.equal(computeHeartRateBpm(180), 108);

  const eng = new HemodynamicsEngine(24, 77);
  for (let i = 0; i < 312; i++) {
    eng.step(0.016, CLINICAL_PRESETS[0].params);
  }
  const beforePhase = eng.cardiacPhase;
  eng.step(0.016, { ...CLINICAL_PRESETS[0].params, bloodPressure: 160 });
  const delta = (eng.cardiacPhase - beforePhase + 1) % 1;
  assert.ok(delta > 0 && delta < 0.05, `Expected continuous phase increment, got ${delta}`);
});

test('peekMetrics evaluates state without mutating time, cells, or history', () => {
  const eng = new HemodynamicsEngine(48, 123);
  eng.step(0.016, CLINICAL_PRESETS[1].params);
  const prevTime = eng.elapsedTime;
  const prevPhase = eng.cardiacPhase;
  const prevHistoryLen = eng.history.length;
  const prevCell0X = eng.cells[0].x;

  const peeked = eng.peekMetrics({ ...CLINICAL_PRESETS[2].params, bloodPressure: 170 });
  assert.equal(eng.elapsedTime, prevTime);
  assert.equal(eng.cardiacPhase, prevPhase);
  assert.equal(eng.history.length, prevHistoryLen);
  assert.equal(eng.cells[0].x, prevCell0X);
  assert.ok(peeked.instantPressure > 100);
});

test('reset() preserves constructor initialSeed and matches fresh engine deterministically', () => {
  const crisis = CLINICAL_PRESETS[2].params;
  const fresh = new HemodynamicsEngine(96, 999);
  const freshMetrics = fresh.step(0.016, crisis);

  const eng = new HemodynamicsEngine(96, 999);
  for (let i = 0; i < 40; i++) eng.step(0.016, crisis);
  const resetMetrics = eng.reset(crisis);

  assert.equal(resetMetrics.flowVelocity, freshMetrics.flowVelocity);
  assert.equal(eng.cells[0].x, fresh.cells[0].x);
  assert.equal(eng.cells[15].y, fresh.cells[15].y);
});

test('engine enforces sickledPercent sync, axialO2Drop polymerization, bounded clot, steric collision, wall clamp, and timeScale', () => {
  const crisis = CLINICAL_PRESETS[2].params;
  const eng = new HemodynamicsEngine(96, 202605);
  let metrics = eng.peekMetrics(crisis);
  let maxPenetration = -Infinity;

  for (let s = 0; s < 300; s++) {
    metrics = eng.step(0.016, crisis);
    for (const c of eng.cells) {
      const ext = 0.56 * (0.86 + c.deformation * 0.42) * c.scale;
      const pen = Math.hypot(c.y, c.z) + ext - vesselRadiusAt(c.x);
      if (pen > maxPenetration) maxPenetration = pen;
    }
  }

  // 1. Unified sickledPercent == MorphologyDistribution.sickledPercent
  const morph = computeMorphologyDistribution(eng.cells);
  assert.ok(
    Math.abs(metrics.sickledPercent - morph.sickledPercent) < 0.05,
    `Metrics sickledPercent (${metrics.sickledPercent}) must match morphology (${morph.sickledPercent})`,
  );

  // 2. Zero vessel wall penetrations
  assert.ok(maxPenetration <= 0.001, `Cell penetrated vessel wall by ${maxPenetration}`);

  // 3. Upstream clot limit
  const minClotX = STENOSIS_CENTER_X - STENOSIS_WIDTH * 1.15;
  for (const c of eng.cells) {
    if (c.stuck) {
      assert.ok(c.x >= minClotX, `Stuck cell at x=${c.x} violated upstream limit ${minClotX}`);
    }
  }

  // 4. Steric collision avoidance (greatly reduced overlaps, min distance >= 0.72)
  let overlapPairs = 0;
  let minPairDist = Infinity;
  for (let i = 0; i < eng.cells.length; i++) {
    for (let j = i + 1; j < eng.cells.length; j++) {
      const a = eng.cells[i];
      const b = eng.cells[j];
      const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (d < 0.82) overlapPairs++;
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(overlapPairs <= 4, `Expected <= 4 overlapping pairs, got ${overlapPairs}`);
  assert.ok(minPairDist >= 0.72, `Expected minPairDist >= 0.72, got ${minPairDist}`);

  // 5. axialO2Drop drives higher downstream polymerization/deformation under moderate hypoxia
  const modEng = new HemodynamicsEngine(96, 202605);
  const modParams = {
    bloodPressure: 112,
    deformationSeverity: 76,
    oxygenSaturation: 86,
    hematocrit: 40,
    timeScale: 1.0,
  };
  for (let s = 0; s < 180; s++) modEng.step(0.016, modParams);
  const inletDeform =
    modEng.cells.filter((c) => c.x < -4).reduce((s, c) => s + c.deformation, 0) /
    modEng.cells.filter((c) => c.x < -4).length;
  const outletDeform =
    modEng.cells.filter((c) => c.x > 4).reduce((s, c) => s + c.deformation, 0) /
    modEng.cells.filter((c) => c.x > 4).length;
  assert.ok(
    outletDeform > inletDeform + 0.1,
    `Expected outlet deformation (${outletDeform}) > inlet (${inletDeform})`,
  );

  // 6. timeScale scales elapsedTime & cell displacement proportionally
  const slowEng = new HemodynamicsEngine(24, 55);
  const fastEng = new HemodynamicsEngine(24, 55);
  slowEng.step(0.02, { ...CLINICAL_PRESETS[0].params, timeScale: 0.5 });
  fastEng.step(0.02, { ...CLINICAL_PRESETS[0].params, timeScale: 2.0 });
  assert.ok(Math.abs(fastEng.elapsedTime / slowEng.elapsedTime - 4) < 1e-6);
  assert.ok(fastEng.cells[0].x > slowEng.cells[0].x);
});
