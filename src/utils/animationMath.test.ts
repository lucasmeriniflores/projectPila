import test from 'node:test';
import assert from 'node:assert/strict';
import {
  easeOutCubic,
  interpolateCurrencyValue,
  clampProgressPercent,
  interpolateCurrencyGroup,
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

test('interpolateCurrencyGroup interpolates all keys cleanly with one eased step', () => {
  const starts = { income: 0, spent: 100, unchanged: 50 };
  const targets = { income: 2000, spent: 300, unchanged: 50 };

  assert.deepEqual(interpolateCurrencyGroup(starts, targets, 0), starts);
  assert.deepEqual(interpolateCurrencyGroup(starts, targets, 1), targets);

  const mid = interpolateCurrencyGroup(starts, targets, 0.5);
  assert.ok(mid.income > 1600 && mid.income < 2000);
  assert.ok(mid.spent > 250 && mid.spent < 300);
  assert.equal(mid.unchanged, 50);
});
