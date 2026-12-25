import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCALE_BAR_LENS_FRACTION,
  WORLD_UNIT_TO_MICRONS,
  computeLensSubView,
} from './microscopeLens';

test('computes centered distortion-free optical sub-frustum and tighter field at higher zoom', () => {
  const zoom2x = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1440,
    viewportHeight: 900,
    lensSize: 204,
    zoom: 2,
    cameraDistance: 14.5,
    fovDeg: 42,
  });

  const zoom5x = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1440,
    viewportHeight: 900,
    lensSize: 204,
    zoom: 5,
    cameraDistance: 14.5,
    fovDeg: 42,
  });

  assert.equal(zoom2x.subSize, 102);
  assert.equal(zoom2x.subX, 720 - 51);
  assert.equal(zoom2x.subY, 450 - 51);

  const expected2xMicrons = Number(
    (
      2 *
      14.5 *
      Math.tan((42 * Math.PI) / 360) *
      (102 / 900) *
      WORLD_UNIT_TO_MICRONS *
      SCALE_BAR_LENS_FRACTION
    ).toFixed(1),
  );
  assert.equal(zoom2x.scaleBarMicrons, expected2xMicrons);

  assert.ok(zoom5x.subSize < zoom2x.subSize);
  assert.ok(zoom5x.scaleBarMicrons < zoom2x.scaleBarMicrons);
  assert.ok(Math.abs(zoom2x.scaleBarMicrons / zoom5x.scaleBarMicrons - 2.5) < 0.05);
});

test('scaleBarMicrons scales linearly with cameraDistance, tan(fov/2), and inversely with viewportHeight', () => {
  const base = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1280,
    viewportHeight: 800,
    lensSize: 204,
    zoom: 3.5,
    cameraDistance: 10,
    fovDeg: 42,
  });

  const doubleDistance = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1280,
    viewportHeight: 800,
    lensSize: 204,
    zoom: 3.5,
    cameraDistance: 20,
    fovDeg: 42,
  });
  assert.ok(Math.abs(doubleDistance.scaleBarMicrons / base.scaleBarMicrons - 2) < 0.05);

  const widerFov = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1280,
    viewportHeight: 800,
    lensSize: 204,
    zoom: 3.5,
    cameraDistance: 10,
    fovDeg: 70,
  });
  const expectedFovRatio = Math.tan((70 * Math.PI) / 360) / Math.tan((42 * Math.PI) / 360);
  assert.ok(
    Math.abs(widerFov.scaleBarMicrons / base.scaleBarMicrons - expectedFovRatio) < 0.05,
  );

  const halfViewportHeight = computeLensSubView({
    cursorNormX: 0.5,
    cursorNormY: 0.5,
    viewportWidth: 1280,
    viewportHeight: 400,
    lensSize: 204,
    zoom: 3.5,
    cameraDistance: 10,
    fovDeg: 42,
  });
  assert.ok(Math.abs(halfViewportHeight.scaleBarMicrons / base.scaleBarMicrons - 2) < 0.05);
});

test('clamps lens sub-frustum cleanly inside viewport edges when cursor reaches corners', () => {
  const topLeft = computeLensSubView({
    cursorNormX: 0,
    cursorNormY: 0,
    viewportWidth: 1440,
    viewportHeight: 900,
    lensSize: 204,
    zoom: 3.5,
  });

  assert.equal(topLeft.subX, 0);
  assert.equal(topLeft.subY, 0);

  const bottomRight = computeLensSubView({
    cursorNormX: 1,
    cursorNormY: 1,
    viewportWidth: 1440,
    viewportHeight: 900,
    lensSize: 204,
    zoom: 3.5,
  });

  assert.ok(bottomRight.subX + bottomRight.subSize <= 1440.05);
  assert.ok(bottomRight.subY + bottomRight.subSize <= 900.05);
});
