export interface PwaEnvironmentSnapshot {
  displayModeStandalone?: boolean;
  displayModeFullscreen?: boolean;
  displayModeWindowControlsOverlay?: boolean;
  navigatorStandalone?: boolean;
  referrer?: string;
  search?: string;
}

/**
 * Pure check determining whether the app is currently running inside an installed PWA
 * (standalone window, iOS Home Screen, TWA, or launched via PWA start_url).
 */
export function isRunningAsInstalledPwa(snapshot: PwaEnvironmentSnapshot): boolean {
  if (
    snapshot.displayModeStandalone ||
    snapshot.displayModeFullscreen ||
    snapshot.displayModeWindowControlsOverlay ||
    snapshot.navigatorStandalone
  ) {
    return true;
  }

  if (snapshot.referrer && snapshot.referrer.startsWith('android-app://')) {
    return true;
  }

  if (snapshot.search) {
    const params = new URLSearchParams(snapshot.search);
    if (params.get('source') === 'pwa' || params.get('mode') === 'pwa') {
      return true;
    }
  }

  return false;
}

/**
 * Determines whether the pre-app showcase landing site should be displayed.
 * Only appears in a regular browser session (never inside an installed PWA,
 * and skipped when `?autostart=1` or `?app=1` is passed or after entering the app).
 */
export function shouldShowLandingSite(
  snapshot: PwaEnvironmentSnapshot,
  hasEnteredApp: boolean
): boolean {
  if (hasEnteredApp) return false;
  if (isRunningAsInstalledPwa(snapshot)) return false;

  if (snapshot.search) {
    const params = new URLSearchParams(snapshot.search);
    if (params.get('autostart') === '1' || params.get('app') === '1') {
      return false;
    }
  }

  return true;
}

export function readBrowserPwaSnapshot(): PwaEnvironmentSnapshot {
  if (typeof window === 'undefined') return {};

  const matchMedia =
    typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null;

  return {
    displayModeStandalone: Boolean(matchMedia?.('(display-mode: standalone)').matches),
    displayModeFullscreen: Boolean(matchMedia?.('(display-mode: fullscreen)').matches),
    displayModeWindowControlsOverlay: Boolean(
      matchMedia?.('(display-mode: window-controls-overlay)').matches
    ),
    navigatorStandalone:
      (window.navigator as unknown as { standalone?: boolean })?.standalone === true,
    referrer: typeof document !== 'undefined' ? document.referrer : '',
    search: window.location.search,
  };
}
