/**
 * Cubic ease-out curve for smooth number count-ups and progress fills.
 */
export function easeOutCubic(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Interpolates between start and target using easeOutCubic, rounding to 2 decimal places
 * so BRL currency values advance cleanly without floating point noise.
 */
export function interpolateCurrencyValue(
  start: number,
  target: number,
  rawProgress: number
): number {
  if (rawProgress >= 1) return target;
  if (rawProgress <= 0) return start;
  const eased = easeOutCubic(rawProgress);
  const value = start + (target - start) * eased;
  return Math.round(value * 100) / 100;
}

/**
 * Clamps progress percentage safely between 0 and 100.
 */
export function clampProgressPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.max(0, Math.min(100, percent));
}
