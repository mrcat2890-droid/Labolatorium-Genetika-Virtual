import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAcousticParameters } from './audioMapping';
import { computeHeartRateBpm, computePulsatilePressure } from '../simulation/hemodynamics';

test('higher blood pressure increases heartbeat BPM, S1/S2 frequencies, and flow frequency intensity', () => {
  const lowBP = computeAcousticParameters({
    bloodPressure: 70,
    flowVelocity: 12,
    occlusionPercent: 0,
    effectiveViscosity: 4.1,
  });
  const normalBP = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 22,
    occlusionPercent: 0,
    effectiveViscosity: 4.1,
  });
  const highBP = computeAcousticParameters({
    bloodPressure: 175,
    flowVelocity: 30,
    occlusionPercent: 0,
    effectiveViscosity: 4.1,
  });

  assert.ok(highBP.bpm > normalBP.bpm && normalBP.bpm > lowBP.bpm);
  assert.ok(highBP.s1FreqHz > normalBP.s1FreqHz && normalBP.s1FreqHz > lowBP.s1FreqHz);
  assert.ok(highBP.s2FreqHz > normalBP.s2FreqHz && normalBP.s2FreqHz > lowBP.s2FreqHz);
  assert.ok(highBP.heartbeatGain > lowBP.heartbeatGain);
  assert.ok(highBP.flowCenterHz > normalBP.flowCenterHz && normalBP.flowCenterHz > lowBP.flowCenterHz);
  assert.ok(highBP.flowGain > lowBP.flowGain);
  assert.ok(highBP.s1ToS2DelaySec < lowBP.s1ToS2DelaySec);
});

test('vaso-occlusion and elevated viscosity amplify turbulent vascular bruit frequency and gain', () => {
  const clear = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 22,
    occlusionPercent: 0,
    effectiveViscosity: 4.0,
  });
  const occluded = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 7,
    occlusionPercent: 65,
    effectiveViscosity: 14.5,
  });

  assert.ok(occluded.bruitGain > clear.bruitGain);
  assert.ok(occluded.bruitCenterHz > clear.bruitCenterHz);
  assert.ok(occluded.flowQ > clear.flowQ);
});

test('blood pressure inputs outside nominal bounds are safely clamped', () => {
  const extremeLow = computeAcousticParameters({
    bloodPressure: 10,
    flowVelocity: -5,
    occlusionPercent: -10,
    effectiveViscosity: 1,
  });
  const extremeHigh = computeAcousticParameters({
    bloodPressure: 300,
    flowVelocity: 120,
    occlusionPercent: 200,
    effectiveViscosity: 40,
  });

  assert.equal(extremeLow.bpm, 58);
  assert.equal(extremeHigh.bpm, 108);
  assert.ok(extremeLow.flowGain >= 0.04 && extremeHigh.flowGain <= 0.36);
});

test('audio BPM strictly matches visual cardiac BPM across blood pressure range', () => {
  for (const bp of [60, 90, 120, 150, 180]) {
    const audio = computeAcousticParameters({
      bloodPressure: bp,
      flowVelocity: 18,
      occlusionPercent: 10,
      effectiveViscosity: 4.5,
    });
    const visual = computePulsatilePressure(bp, 0.25);
    assert.equal(audio.bpm, computeHeartRateBpm(bp));
    assert.equal(audio.bpm, visual.bpm);
  }
});

test('turbulent vascular bruit peaks at active partial stenosis and drops to 0 at total stasis', () => {
  const normal = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 22,
    occlusionPercent: 0,
    effectiveViscosity: 4.0,
  });
  const activeStenosis = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 7,
    occlusionPercent: 65,
    effectiveViscosity: 14.5,
  });
  const totalStasis = computeAcousticParameters({
    bloodPressure: 120,
    flowVelocity: 0,
    occlusionPercent: 95,
    effectiveViscosity: 22.0,
  });

  assert.equal(normal.bruitGain, 0);
  assert.ok(activeStenosis.bruitGain > 0.05, `Expected active stenosis bruit > 0.05, got ${activeStenosis.bruitGain}`);
  assert.equal(totalStasis.bruitGain, 0, 'Total stasis (v = 0) must silence turbulent bruit');
});
