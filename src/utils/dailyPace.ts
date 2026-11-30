import { MonthSummary } from '../types/finance';

export type MonthTimeStatus = 'current' | 'past' | 'future';
export type DailyPaceStatus = 'empty' | 'comfortable' | 'watch' | 'over';

export interface DailySpendingPace {
  monthStatus: MonthTimeStatus;
  daysInMonth: number;
  elapsedDays: number;
  remainingDays: number;
  /** Ideal daily pace across the entire month based on income (income / daysInMonth) */
  dailyBudgetTarget: number;
  /** Safe spending allowance per remaining day to finish the month >= R$ 0 */
  dailyRemainingAllowance: number;
  /** Actual average spent per elapsed day so far */
  actualDailyAverage: number;
  /** Linear projection of end-of-month spending at current daily average */
  projectedMonthSpent: number;
  paceStatus: DailyPaceStatus;
}

export function getMonthTimeStatus(
  month: number,
  year: number,
  today: Date = new Date()
): MonthTimeStatus {
  const targetSerial = year * 12 + month;
  const currentSerial = today.getFullYear() * 12 + (today.getMonth() + 1);
  if (targetSerial === currentSerial) return 'current';
  return targetSerial < currentSerial ? 'past' : 'future';
}

export function calculateDailySpendingPace(input: {
  summary: Pick<MonthSummary, 'income' | 'totalSpent' | 'totalRemaining'>;
  month: number;
  year: number;
  today?: Date;
}): DailySpendingPace {
  const { summary, month, year, today = new Date() } = input;
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthStatus = getMonthTimeStatus(month, year, today);

  const elapsedDays =
    monthStatus === 'current'
      ? Math.min(daysInMonth, Math.max(1, today.getDate()))
      : monthStatus === 'past'
      ? daysInMonth
      : 0;

  const remainingDays =
    monthStatus === 'current'
      ? Math.max(1, daysInMonth - today.getDate() + 1)
      : monthStatus === 'future'
      ? daysInMonth
      : 0;

  const income = Math.max(0, Number(summary.income) || 0);
  const totalSpent = Math.max(0, Number(summary.totalSpent) || 0);
  const totalRemaining = Number(summary.totalRemaining) || 0;

  const dailyBudgetTarget = income > 0 ? income / daysInMonth : 0;

  const dailyRemainingAllowance =
    totalRemaining > 0 && remainingDays > 0 ? totalRemaining / remainingDays : 0;

  const actualDailyAverage = elapsedDays > 0 ? totalSpent / elapsedDays : 0;

  const projectedMonthSpent =
    monthStatus === 'past'
      ? totalSpent
      : monthStatus === 'current' && totalSpent > 0
      ? actualDailyAverage * daysInMonth
      : 0;

  let paceStatus: DailyPaceStatus = 'comfortable';
  if (income <= 0 && totalSpent <= 0) {
    paceStatus = 'empty';
  } else if (totalRemaining < 0 || (income > 0 && totalRemaining === 0)) {
    paceStatus = 'over';
  } else if (monthStatus === 'current' && dailyBudgetTarget > 0) {
    if (
      dailyRemainingAllowance < dailyBudgetTarget * 0.7 ||
      actualDailyAverage > dailyBudgetTarget * 1.15
    ) {
      paceStatus = 'watch';
    }
  }

  return {
    monthStatus,
    daysInMonth,
    elapsedDays,
    remainingDays,
    dailyBudgetTarget,
    dailyRemainingAllowance,
    actualDailyAverage,
    projectedMonthSpent,
    paceStatus,
  };
}

export function calculateCategoryDailyAllowance(input: {
  remaining: number;
  isGoal?: boolean;
  month: number;
  year: number;
  today?: Date;
}): { dailyAllowance: number; remainingDays: number; monthStatus: MonthTimeStatus } {
  const { remaining, isGoal = false, month, year, today = new Date() } = input;
  const monthStatus = getMonthTimeStatus(month, year, today);
  if (isGoal || monthStatus === 'past' || remaining <= 0) {
    return { dailyAllowance: 0, remainingDays: 0, monthStatus };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const remainingDays =
    monthStatus === 'current'
      ? Math.max(1, daysInMonth - today.getDate() + 1)
      : daysInMonth;

  return {
    dailyAllowance: remaining / remainingDays,
    remainingDays,
    monthStatus,
  };
}
