import test from 'node:test';
import assert from 'node:assert/strict';
import { isRunningAsInstalledPwa, shouldShowLandingSite } from './pwaDisplayMode';

test('isRunningAsInstalledPwa detects standalone, iOS home screen, TWA, and PWA start_url', () => {
  assert.equal(isRunningAsInstalledPwa({}), false);
  assert.equal(isRunningAsInstalledPwa({ displayModeStandalone: true }), true);
  assert.equal(isRunningAsInstalledPwa({ navigatorStandalone: true }), true);
  assert.equal(isRunningAsInstalledPwa({ displayModeWindowControlsOverlay: true }), true);
  assert.equal(isRunningAsInstalledPwa({ referrer: 'android-app://com.google.android.apps' }), true);
  assert.equal(isRunningAsInstalledPwa({ search: '?source=pwa' }), true);
});

test('shouldShowLandingSite shows site only in regular browser before entering the app', () => {
  // Regular browser visit -> show landing site
  assert.equal(shouldShowLandingSite({ search: '' }, false), true);

  // User clicked "Ver o app" -> hide landing site
  assert.equal(shouldShowLandingSite({ search: '' }, true), false);

  // Installed PWA (standalone / iOS / start_url ?source=pwa) -> NEVER show landing site
  assert.equal(shouldShowLandingSite({ displayModeStandalone: true }, false), false);
  assert.equal(shouldShowLandingSite({ navigatorStandalone: true }, false), false);
  assert.equal(shouldShowLandingSite({ search: '?source=pwa' }, false), false);

  // Explicit direct app param -> skip landing site
  assert.equal(shouldShowLandingSite({ search: '?autostart=1' }, false), false);
  assert.equal(shouldShowLandingSite({ search: '?app=1' }, false), false);
});
