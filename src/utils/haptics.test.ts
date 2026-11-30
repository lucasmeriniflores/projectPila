import test from 'node:test';
import assert from 'node:assert/strict';
import { getHapticPattern, triggerHaptic } from './haptics';

test('triggerHaptic does not vibrate when animationsEnabled is false', () => {
  let called = 0;
  const mockNav = {
    vibrate: () => {
      called += 1;
      return true;
    },
  };

  const result = triggerHaptic('success', false, mockNav);
  assert.equal(result, false);
  assert.equal(called, 0);
});

test('triggerHaptic invokes vibrate with preset pattern when animationsEnabled is true', () => {
  const calls: Array<number | number[]> = [];
  const mockNav = {
    vibrate: (pattern: number | number[]) => {
      calls.push(pattern);
      return true;
    },
  };

  assert.equal(triggerHaptic('tap', true, mockNav), true);
  assert.equal(triggerHaptic('success', true, mockNav), true);
  assert.equal(triggerHaptic('ai', true, mockNav), true);
  assert.equal(triggerHaptic('warning', true, mockNav), true);

  assert.deepEqual(calls, [
    getHapticPattern('tap'),
    getHapticPattern('success'),
    getHapticPattern('ai'),
    getHapticPattern('warning'),
  ]);
});

test('triggerHaptic handles missing or throwing navigator gracefully', () => {
  assert.equal(triggerHaptic('tap', true, undefined), false);
  assert.equal(
    triggerHaptic('tap', true, {
      vibrate: () => {
        throw new Error('blocked');
      },
    }),
    false
  );
});
