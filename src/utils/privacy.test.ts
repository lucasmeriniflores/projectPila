import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIVACY_STORAGE_KEY,
  maskMoney,
  maskCompactMoney,
} from './privacy';

test('PRIVACY_STORAGE_KEY is stable', () => {
  assert.equal(PRIVACY_STORAGE_KEY, 'sempila_hide_values');
});

test('maskMoney returns original formatted value when hideValues is false', () => {
  assert.equal(maskMoney('R$ 1.250,00', false), 'R$ 1.250,00');
  assert.equal(maskMoney('R$ 50,00', false, '+ '), '+ R$ 50,00');
  assert.equal(maskMoney('R$ 50,00', false, '-'), '-R$ 50,00');
});

test('maskMoney obscures digits cleanly when hideValues is true', () => {
  assert.equal(maskMoney('R$ 1.250,00', true), 'R$ ••••');
  assert.equal(maskMoney('R$ 50,00', true, '+'), '+R$ ••••');
  assert.equal(maskMoney('R$ 50,00', true, '-'), '-R$ ••••');
});

test('maskCompactMoney preserves optional sign when masked', () => {
  assert.equal(maskCompactMoney('120', false, '-'), '-120');
  assert.equal(maskCompactMoney('120', true, '-'), '-••');
  assert.equal(maskCompactMoney('2k', true, '+'), '+••');
  assert.equal(maskCompactMoney('45', true), '••');
});
