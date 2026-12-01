import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  parseStoredTheme,
  getThemeColorHex,
  clampThemeOrigin,
  computeThemeRevealRadius,
} from './theme';

test('theme defaults to dark and validates light/dark values cleanly', () => {
  assert.equal(THEME_STORAGE_KEY, 'sempila_theme');
  assert.equal(DEFAULT_THEME, 'dark');
  assert.equal(parseStoredTheme(null), 'dark');
  assert.equal(parseStoredTheme(undefined), 'dark');
  assert.equal(parseStoredTheme('unknown'), 'dark');
  assert.equal(parseStoredTheme('dark'), 'dark');
  assert.equal(parseStoredTheme('light'), 'light');
});

test('getThemeColorHex returns matching surface backgrounds for light and dark mode', () => {
  assert.equal(getThemeColorHex('light'), '#fafafa');
  assert.equal(getThemeColorHex('dark'), '#09090b');
});

test('computeThemeRevealRadius covers the farthest viewport corner from origin', () => {
  const viewport = { width: 390, height: 844 };
  assert.deepEqual(clampThemeOrigin({ x: -10, y: 900 }, viewport), { x: 0, y: 844 });
  assert.equal(computeThemeRevealRadius({ x: 0, y: 0 }, viewport), Math.ceil(Math.hypot(390, 844)));
  assert.equal(
    computeThemeRevealRadius({ x: 280, y: 740 }, viewport),
    Math.ceil(Math.hypot(280, 740))
  );
  assert.equal(
    computeThemeRevealRadius({ x: 195, y: 422 }, viewport),
    Math.ceil(Math.hypot(195, 422))
  );
});
