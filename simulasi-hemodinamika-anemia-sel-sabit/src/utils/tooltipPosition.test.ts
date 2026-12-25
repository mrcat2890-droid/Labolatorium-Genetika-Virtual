import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTooltipPosition } from './tooltipPosition';

test('places tooltip centered above trigger in normal bottom-dock position', () => {
  const layout = computeTooltipPosition(
    { left: 600, top: 760, width: 120, height: 24, right: 720, bottom: 784 },
    { width: 260, height: 84 },
    { width: 1440, height: 900 },
    10,
    12,
  );

  assert.equal(layout.placement, 'top');
  assert.equal(layout.left, 530); // center 660 - 130
  assert.equal(layout.top, 666); // 760 - 84 - 10
  assert.equal(layout.arrowLeft, 130);
});

test('clamps tooltip inside left and right viewport edges while aiming arrow at trigger', () => {
  const rightEdge = computeTooltipPosition(
    { left: 1350, top: 760, width: 70, height: 24, right: 1420, bottom: 784 },
    { width: 260, height: 80 },
    { width: 1440, height: 900 },
    10,
    12,
  );

  assert.equal(rightEdge.placement, 'top');
  assert.equal(rightEdge.left, 1168); // 1440 - 260 - 12
  assert.ok(rightEdge.arrowLeft > 180 && rightEdge.arrowLeft <= 246);

  const leftEdge = computeTooltipPosition(
    { left: 16, top: 760, width: 60, height: 24, right: 76, bottom: 784 },
    { width: 260, height: 80 },
    { width: 1440, height: 900 },
    10,
    12,
  );

  assert.equal(leftEdge.left, 12);
  assert.ok(leftEdge.arrowLeft >= 14 && leftEdge.arrowLeft < 50);
});

test('flips tooltip below trigger when there is insufficient room above', () => {
  const topTrigger = computeTooltipPosition(
    { left: 400, top: 20, width: 100, height: 28, right: 500, bottom: 48 },
    { width: 240, height: 90 },
    { width: 1440, height: 900 },
    10,
    12,
  );

  assert.equal(topTrigger.placement, 'bottom');
  assert.equal(topTrigger.top, 58); // 48 + 10
});

test('chooses side with more available space and clamps top when neither side fits completely', () => {
  // Trigger near bottom on compact mobile viewport where neither above nor below fits 180px tooltip
  const moreRoomAbove = computeTooltipPosition(
    { left: 40, top: 150, width: 120, height: 30, right: 160, bottom: 180 },
    { width: 260, height: 180 },
    { width: 375, height: 260 },
    10,
    12,
  );
  // spaceAbove = 138, spaceBelow = 68 -> must choose 'top' (unlike old buggy formula)
  assert.equal(moreRoomAbove.placement, 'top');
  assert.ok(moreRoomAbove.top >= 12);
  assert.ok(moreRoomAbove.top <= 260 - 180 - 12);

  // Trigger near top on compact viewport -> spaceBelow > spaceAbove -> 'bottom'
  const moreRoomBelow = computeTooltipPosition(
    { left: 40, top: 60, width: 120, height: 30, right: 160, bottom: 90 },
    { width: 260, height: 180 },
    { width: 375, height: 260 },
    10,
    12,
  );
  // spaceAbove = 48, spaceBelow = 158 -> must choose 'bottom'
  assert.equal(moreRoomBelow.placement, 'bottom');
  assert.ok(moreRoomBelow.top >= 12);
  assert.ok(moreRoomBelow.top <= 260 - 180 - 12);
});

test('guards missing or zero tooltip/trigger dimensions without NaN', () => {
  const layout = computeTooltipPosition(
    { left: 100, top: 300, width: 0, height: 0, right: 100, bottom: 300 },
    { width: 0, height: 0 },
    { width: 375, height: 667 },
    10,
    12,
  );
  assert.ok(Number.isFinite(layout.left));
  assert.ok(Number.isFinite(layout.top));
  assert.ok(Number.isFinite(layout.arrowLeft));
});
