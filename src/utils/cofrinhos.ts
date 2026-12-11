export interface CofrinhoProjectionInput {
  accumulated: number;
  target: number;
  monthlyReserve: number;
}

export interface CofrinhoProjection {
  remainingToTarget: number;
  estimatedMonths: number | null;
  status: 'reached' | 'projected' | 'open_monthly' | 'flexible';
}

/**
 * Computes how much remains to reach a Cofrinho's target and how many months it
 * will take at the user's configured monthly reserve pace.
 */
export function computeCofrinhoProjection(
  input: CofrinhoProjectionInput
): CofrinhoProjection {
  const accumulated = Math.max(0, Number(input.accumulated) || 0);
  const target = Math.max(0, Number(input.target) || 0);
  const monthlyReserve = Math.max(0, Number(input.monthlyReserve) || 0);

  if (target <= 0) {
    return {
      remainingToTarget: 0,
      estimatedMonths: null,
      status: monthlyReserve > 0 ? 'open_monthly' : 'flexible',
    };
  }

  const remainingToTarget = Math.max(0, Math.round((target - accumulated) * 100) / 100);
  if (remainingToTarget <= 0) {
    return {
      remainingToTarget: 0,
      estimatedMonths: 0,
      status: 'reached',
    };
  }

  if (monthlyReserve <= 0) {
    return {
      remainingToTarget,
      estimatedMonths: null,
      status: 'flexible',
    };
  }

  const estimatedMonths = Math.max(1, Math.ceil(remainingToTarget / monthlyReserve));
  return {
    remainingToTarget,
    estimatedMonths,
    status: 'projected',
  };
}
