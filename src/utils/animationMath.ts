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

/**
 * Interpolates a keyed dictionary of currency values at once using a single eased progress,
 * allowing components with multiple animated numbers to share one RAF tick and one state commit.
 */
export function interpolateCurrencyGroup<T extends Record<string, number>>(
  starts: T,
  targets: T,
  rawProgress: number
): T {
  const result: Record<string, number> = {};
  const eased = rawProgress >= 1 ? 1 : rawProgress <= 0 ? 0 : easeOutCubic(rawProgress);

  for (const key of Object.keys(targets)) {
    const start = starts[key] ?? 0;
    const target = targets[key] ?? 0;
    if (eased >= 1 || Math.abs(target - start) < 0.005) {
      result[key] = target;
    } else if (eased <= 0) {
      result[key] = start;
    } else {
      result[key] = Math.round((start + (target - start) * eased) * 100) / 100;
    }
  }

  return result as T;
}

export interface CofrinhoProgressItemInput {
  accumulated: number;
  target: number;
  monthlyReserve?: number;
  monthlySaved?: number;
}

export interface CofrinhoRingProgressResult {
  savedAmount: number;
  targetAmount: number;
  percent: number;
  mode: 'goalTarget' | 'monthlyReserve' | 'none';
}

/**
 * Computes overall Cofrinhos progress comparing total saved vs total defined targets
 * (falling back to monthly reserve targets if no final goal target was defined).
 */
export function computeCofrinhoRingProgress(
  items: CofrinhoProgressItemInput[]
): CofrinhoRingProgressResult {
  const totalSaved = items.reduce((sum, item) => sum + Math.max(0, item.accumulated || 0), 0);
  const totalTarget = items.reduce((sum, item) => sum + Math.max(0, item.target || 0), 0);

  if (totalTarget > 0) {
    return {
      savedAmount: totalSaved,
      targetAmount: totalTarget,
      percent: clampProgressPercent(Math.round((totalSaved / totalTarget) * 100)),
      mode: 'goalTarget',
    };
  }

  const totalMonthlyReserve = items.reduce(
    (sum, item) => sum + Math.max(0, item.monthlyReserve || 0),
    0
  );
  if (totalMonthlyReserve > 0) {
    const totalMonthlySaved = items.reduce(
      (sum, item) => sum + Math.max(0, item.monthlySaved || 0),
      0
    );
    return {
      savedAmount: totalMonthlySaved,
      targetAmount: totalMonthlyReserve,
      percent: clampProgressPercent(Math.round((totalMonthlySaved / totalMonthlyReserve) * 100)),
      mode: 'monthlyReserve',
    };
  }

  return {
    savedAmount: totalSaved,
    targetAmount: 0,
    percent: 0,
    mode: 'none',
  };
}

