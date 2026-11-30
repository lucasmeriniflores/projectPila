import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  parseStoredTheme,
  getThemeColorHex,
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
