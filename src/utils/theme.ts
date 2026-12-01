export type AppTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'sempila_theme';
export const DEFAULT_THEME: AppTheme = 'dark';

export function parseStoredTheme(value: string | null | undefined): AppTheme {
  return value === 'light' ? 'light' : 'dark';
}

export function getThemeColorHex(theme: AppTheme): string {
  return theme === 'light' ? '#fafafa' : '#09090b';
}

export function getStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    return parseStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function setStoredTheme(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function applyThemeToDocument(theme: AppTheme, doc: Document | undefined = typeof document !== 'undefined' ? document : undefined): void {
  if (!doc) return;
  const root = doc.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const themeColor = getThemeColorHex(theme);
  const metaThemeColor = doc.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', themeColor);
  }
  const metaStatusBar = doc.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (metaStatusBar) {
    metaStatusBar.setAttribute('content', theme === 'light' ? 'default' : 'black');
  }
}

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

export function clampThemeOrigin(
  origin: ThemeTransitionOrigin,
  viewport: { width: number; height: number }
): ThemeTransitionOrigin {
  const width = Math.max(1, viewport.width);
  const height = Math.max(1, viewport.height);
  return {
    x: Math.min(width, Math.max(0, origin.x)),
    y: Math.min(height, Math.max(0, origin.y)),
  };
}

export function computeThemeRevealRadius(
  origin: ThemeTransitionOrigin,
  viewport: { width: number; height: number }
): number {
  const clamped = clampThemeOrigin(origin, viewport);
  const maxX = Math.max(clamped.x, viewport.width - clamped.x);
  const maxY = Math.max(clamped.y, viewport.height - clamped.y);
  return Math.ceil(Math.hypot(maxX, maxY));
}
