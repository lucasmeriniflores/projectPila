import test from 'node:test';
import assert from 'node:assert/strict';
import {
  easeOutCubic,
  interpolateCurrencyValue,
  clampProgressPercent,
} from './animationMath';

test('easeOutCubic clamps inputs and reaches endpoints accurately', () => {
  assert.equal(easeOutCubic(-0.5), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(1.5), 1);
  assert.ok(easeOutCubic(0.5) > 0.8);
});

test('interpolateCurrencyValue starts at start and ends cleanly at target', () => {
  assert.equal(interpolateCurrencyValue(0, 1500.5, 0), 0);
  assert.equal(interpolateCurrencyValue(0, 1500.5, 1), 1500.5);
  assert.equal(interpolateCurrencyValue(200, -100, 1), -100);
  const mid = interpolateCurrencyValue(0, 1000, 0.5);
  assert.ok(mid > 800 && mid < 1000);
});

test('clampProgressPercent guards against negative, >100, and non-finite inputs', () => {
  assert.equal(clampProgressPercent(-15), 0);
  assert.equal(clampProgressPercent(64.5), 64.5);
  assert.equal(clampProgressPercent(145), 100);
  assert.equal(clampProgressPercent(Number.NaN), 0);
});
