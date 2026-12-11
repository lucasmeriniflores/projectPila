import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCofrinhoProjection } from './cofrinhos';

test('computeCofrinhoProjection returns reached when accumulated meets or exceeds target', () => {
  const proj = computeCofrinhoProjection({
    accumulated: 5200,
    target: 5000,
    monthlyReserve: 500,
  });
  assert.equal(proj.status, 'reached');
  assert.equal(proj.remainingToTarget, 0);
  assert.equal(proj.estimatedMonths, 0);
});

test('computeCofrinhoProjection estimates ceil months from remaining balance and monthly reserve', () => {
  const proj = computeCofrinhoProjection({
    accumulated: 520,
    target: 5000,
    monthlyReserve: 400,
  });
  assert.equal(proj.status, 'projected');
  assert.equal(proj.remainingToTarget, 4480);
  assert.equal(proj.estimatedMonths, 12);
});

test('computeCofrinhoProjection handles flexible reserves without target or monthly rate', () => {
  const noRate = computeCofrinhoProjection({
    accumulated: 100,
    target: 1000,
    monthlyReserve: 0,
  });
  assert.equal(noRate.status, 'flexible');
  assert.equal(noRate.remainingToTarget, 900);
  assert.equal(noRate.estimatedMonths, null);

  const openMonthly = computeCofrinhoProjection({
    accumulated: 300,
    target: 0,
    monthlyReserve: 250,
  });
  assert.equal(openMonthly.status, 'open_monthly');
  assert.equal(openMonthly.estimatedMonths, null);
});
