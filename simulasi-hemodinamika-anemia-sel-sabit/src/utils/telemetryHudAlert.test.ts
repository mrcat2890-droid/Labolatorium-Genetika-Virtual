import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIGH_BLOOD_PRESSURE_INSTANT_MMHG,
  HIGH_BLOOD_PRESSURE_SYSTOLIC_MMHG,
  evaluateTelemetryHudAlert,
} from './telemetryHudAlert';

test('returns no pulse during normotensive optimal or impaired perfusion', () => {
  const optimal = evaluateTelemetryHudAlert({
    status: 'optimal',
    systolicPressure: 120,
    instantPressure: 112,
  });
  assert.equal(optimal.mode, 'none');
  assert.equal(optimal.shouldPulse, false);
  assert.equal(optimal.isHighBloodPressure, false);
  assert.equal(optimal.isOcclusionCrisis, false);

  const borderline = evaluateTelemetryHudAlert({
    status: 'impaired',
    systolicPressure: HIGH_BLOOD_PRESSURE_SYSTOLIC_MMHG - 1,
    instantPressure: HIGH_BLOOD_PRESSURE_INSTANT_MMHG - 1,
  });
  assert.equal(borderline.mode, 'none');
  assert.equal(borderline.shouldPulse, false);
});

test('triggers subtle hypertension pulse when systolic or instantaneous pressure exceeds threshold', () => {
  const systolicHigh = evaluateTelemetryHudAlert({
    status: 'optimal',
    systolicPressure: HIGH_BLOOD_PRESSURE_SYSTOLIC_MMHG,
    instantPressure: 128,
  });
  assert.equal(systolicHigh.mode, 'hypertension');
  assert.equal(systolicHigh.shouldPulse, true);
  assert.equal(systolicHigh.isHighBloodPressure, true);
  assert.equal(systolicHigh.isOcclusionCrisis, false);
  assert.ok(systolicHigh.pulseDurationSec > 1.5);

  const instantPeakHigh = evaluateTelemetryHudAlert({
    status: 'impaired',
    systolicPressure: 138,
    instantPressure: HIGH_BLOOD_PRESSURE_INSTANT_MMHG,
  });
  assert.equal(instantPeakHigh.mode, 'hypertension');
  assert.equal(instantPeakHigh.shouldPulse, true);
});

test('triggers occlusion pulse during normotensive vaso-occlusion crisis', () => {
  const occlusion = evaluateTelemetryHudAlert({
    status: 'occlusion',
    systolicPressure: 108,
    instantPressure: 86,
  });
  assert.equal(occlusion.mode, 'occlusion');
  assert.equal(occlusion.shouldPulse, true);
  assert.equal(occlusion.isHighBloodPressure, false);
  assert.equal(occlusion.isOcclusionCrisis, true);
  assert.equal(occlusion.pulseDurationSec, 1.65);
});

test('escalates to critical pulse when vaso-occlusion coincides with high blood pressure', () => {
  const critical = evaluateTelemetryHudAlert({
    status: 'occlusion',
    systolicPressure: 165,
    instantPressure: 152,
  });
  assert.equal(critical.mode, 'critical');
  assert.equal(critical.shouldPulse, true);
  assert.equal(critical.isHighBloodPressure, true);
  assert.equal(critical.isOcclusionCrisis, true);
  assert.ok(critical.pulseDurationSec < 1.65);
});
