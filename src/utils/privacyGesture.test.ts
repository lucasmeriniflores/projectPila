import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPointerOverOrb,
  findClosestHoveredOrbId,
  computeWalletDragOffset,
  computeRadialDragOffset,
  shouldCancelPendingHold,
  SETTINGS_THEME_DRAG_TRIGGER_PX,
  shouldTriggerSettingsThemeDrag,
  computeSettingsGearPullOffset,
} from './privacyGesture';

test('isPointerOverOrb detects pointer inside orb bounds and tolerance halo', () => {
  const rect = { left: 40, right: 88, top: 700, bottom: 748 };
  assert.equal(isPointerOverOrb({ x: 64, y: 724 }, rect), true);
  assert.equal(isPointerOverOrb({ x: 25, y: 724 }, rect, 20), true);
  assert.equal(isPointerOverOrb({ x: 10, y: 724 }, rect, 20), false);
  assert.equal(isPointerOverOrb({ x: 64, y: 790 }, rect, 20), false);
});

test('findClosestHoveredOrbId selects matching orb or closest center among adjacent orbs', () => {
  const targets = [
    { id: 'income', rect: { left: 220, right: 268, top: 740, bottom: 788 } },
    { id: 'refund', rect: { left: 245, right: 293, top: 685, bottom: 733 } },
    { id: 'category', rect: { left: 300, right: 348, top: 665, bottom: 713 } },
  ];

  // Directly over 'income'
  assert.equal(findClosestHoveredOrbId({ x: 244, y: 764 }, targets, 18), 'income');
  // Directly over 'refund'
  assert.equal(findClosestHoveredOrbId({ x: 269, y: 709 }, targets, 18), 'refund');
  // Directly over 'category'
  assert.equal(findClosestHoveredOrbId({ x: 324, y: 689 }, targets, 18), 'category');
  // Boundary between refund and category — closer to category center (324, 689)
  assert.equal(findClosestHoveredOrbId({ x: 302, y: 692 }, targets, 20), 'category');
  // Far away — nothing hovered
  assert.equal(findClosestHoveredOrbId({ x: 100, y: 500 }, targets, 18), null);
});

test('computeWalletDragOffset lifts upward subtly and clamps cleanly', () => {
  assert.equal(computeWalletDragOffset(15), 0);
  assert.equal(computeWalletDragOffset(0), 0);
  assert.ok(computeWalletDragOffset(-20) < 0 && computeWalletDragOffset(-20) > -12);
  assert.equal(computeWalletDragOffset(-200), -12);
});

test('computeRadialDragOffset handles directional movement and clamps radius', () => {
  assert.deepEqual(computeRadialDragOffset(0, 0), { x: 0, y: 0 });
  assert.deepEqual(computeRadialDragOffset(NaN, -10), { x: 0, y: 0 });

  const small = computeRadialDragOffset(-20, -20, 10);
  assert.ok(small.x < 0 && small.y < 0);
  assert.ok(Math.hypot(small.x, small.y) <= 10);

  const clamped = computeRadialDragOffset(-300, -300, 10);
  assert.ok(Math.abs(Math.hypot(clamped.x, clamped.y) - 10) < 0.001);
});

test('shouldCancelPendingHold cancels only when movement exceeds threshold', () => {
  assert.equal(shouldCancelPendingHold({ x: 50, y: 800 }, { x: 55, y: 796 }), false);
  assert.equal(shouldCancelPendingHold({ x: 50, y: 800 }, { x: 50, y: 780 }), true);
});

test('shouldTriggerSettingsThemeDrag activates on downward drag and rejects horizontal/upward', () => {
  assert.equal(shouldTriggerSettingsThemeDrag(0, SETTINGS_THEME_DRAG_TRIGGER_PX), true);
  assert.equal(shouldTriggerSettingsThemeDrag(8, 36), true);
  assert.equal(shouldTriggerSettingsThemeDrag(0, 10), false);
  assert.equal(shouldTriggerSettingsThemeDrag(0, -30), false);
  assert.equal(shouldTriggerSettingsThemeDrag(90, 26), false);
  assert.equal(computeSettingsGearPullOffset(-10), 0);
  assert.ok(computeSettingsGearPullOffset(20) > 0 && computeSettingsGearPullOffset(20) <= 10);
  assert.equal(computeSettingsGearPullOffset(200), 10);
});
