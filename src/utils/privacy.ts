export const PRIVACY_STORAGE_KEY = 'sempila_hide_values';

export function getStoredHideValues(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setStoredHideValues(hidden: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(hidden));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

/**
 * Masks currency string when hideValues is enabled.
 * Keeps sign/prefix clean while hiding digits reliably.
 */
export function maskMoney(
  formattedValue: string,
  hideValues: boolean,
  prefix: '' | '+' | '-' | '+ ' | '- ' = ''
): string {
  if (!hideValues) {
    return prefix ? `${prefix}${formattedValue}` : formattedValue;
  }
  return prefix ? `${prefix}R$ ••••` : 'R$ ••••';
}

/**
 * Compact mask for tiny calendar day cells (+2k, -120) so cells keep uniform height and width.
 */
export function maskCompactMoney(
  compactValue: string,
  hideValues: boolean,
  sign: '' | '+' | '-' = ''
): string {
  if (!hideValues) {
    return `${sign}${compactValue}`;
  }
  return `${sign}••`;
}
