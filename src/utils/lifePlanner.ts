import {
  AppointmentItem,
  HabitItem,
  MonthData,
  PersonalGoal,
} from '../types/finance';
import { calculateCumulativeGoalSaved } from './finance';

export function formatIsoDateLocal(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatIsoDateLocal(dt);
}

export function getDayOfWeekFromIso(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).getDay();
}

export function isHabitScheduledForDate(habit: HabitItem, isoDate: string): boolean {
  if (habit.archived) return false;
  if (!Array.isArray(habit.frequencyDays) || habit.frequencyDays.length === 0) {
    return true;
  }
  const dow = getDayOfWeekFromIso(isoDate);
  return habit.frequencyDays.includes(dow);
}

/**
 * Returns the Monday-Sunday week dates centered on the week containing `anchorIso`.
 */
export function getWeekDatesAroundIso(anchorIso: string): string[] {
  const dow = getDayOfWeekFromIso(anchorIso); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const mondayIso = addDaysToIso(anchorIso, offsetToMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysToIso(mondayIso, i));
}

/**
 * Computes current consecutive scheduled-day streak up to `referenceIso` (inclusive or yesterday if today isn't marked yet).
 */
export function computeHabitStreak(habit: HabitItem, referenceIso: string): number {
  const completedSet = new Set(habit.completedDates || []);
  if (completedSet.size === 0) return 0;

  let cursor = referenceIso;
  // If today isn't checked yet, start counting from yesterday so active streaks don't drop mid-day
  if (!completedSet.has(cursor)) {
    cursor = addDaysToIso(cursor, -1);
  }

  let streak = 0;
  for (let i = 0; i < 730; i += 1) {
    const scheduled = isHabitScheduledForDate(habit, cursor);
    if (completedSet.has(cursor)) {
      streak += 1;
      cursor = addDaysToIso(cursor, -1);
      continue;
    }
    if (!scheduled) {
      // Rest days in frequency don't break a scheduled streak
      cursor = addDaysToIso(cursor, -1);
      continue;
    }
    break;
  }
  return streak;
}

/**
 * Computes best all-time consecutive streak on a habit.
 */
export function computeHabitBestStreak(habit: HabitItem): number {
  const sorted = Array.from(new Set(habit.completedDates || [])).sort();
  if (sorted.length === 0) return 0;

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const completedSet = new Set(sorted);

  let best = 0;
  let current = 0;
  let cursor = first;

  for (let i = 0; i < 1500; i += 1) {
    if (completedSet.has(cursor)) {
      current += 1;
      if (current > best) best = current;
    } else if (isHabitScheduledForDate(habit, cursor)) {
      current = 0;
    }
    if (cursor >= last) break;
    cursor = addDaysToIso(cursor, 1);
  }
  return best;
}

export function computeTodayHabitsProgress(
  habits: HabitItem[],
  dayIso: string
): { completed: number; total: number; pct: number } {
  const scheduled = habits.filter((h) => isHabitScheduledForDate(h, dayIso));
  if (scheduled.length === 0) {
    return { completed: 0, total: 0, pct: 0 };
  }
  const completed = scheduled.filter((h) => (h.completedDates || []).includes(dayIso)).length;
  return {
    completed,
    total: scheduled.length,
    pct: Math.round((completed / scheduled.length) * 100),
  };
}

export function computeWeeklyHabitsConsistency(
  habits: HabitItem[],
  weekDates: string[],
  limitUpToIso?: string
): { completedSlots: number; totalSlots: number; pct: number | null } {
  const active = habits.filter((h) => !h.archived);
  if (active.length === 0) {
    return { completedSlots: 0, totalSlots: 0, pct: null };
  }

  let totalSlots = 0;
  let completedSlots = 0;

  for (const dayIso of weekDates) {
    if (limitUpToIso && dayIso > limitUpToIso) continue;
    for (const h of active) {
      if (!isHabitScheduledForDate(h, dayIso)) continue;
      totalSlots += 1;
      if ((h.completedDates || []).includes(dayIso)) {
        completedSlots += 1;
      }
    }
  }

  if (totalSlots === 0) {
    return { completedSlots: 0, totalSlots: 0, pct: null };
  }
  return {
    completedSlots,
    totalSlots,
    pct: Math.round((completedSlots / totalSlots) * 100),
  };
}

export function getUpcomingAppointments(
  appointments: AppointmentItem[],
  fromIso: string,
  limit: number = 8
): AppointmentItem[] {
  return [...appointments]
    .filter((apt) => !apt.done && apt.date >= fromIso)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99'))
    .slice(0, limit);
}

export interface ComputedGoalProgress {
  goal: PersonalGoal;
  effectiveSavedAmount: number;
  targetAmount: number;
  financialPct: number;
  currentHabitStreak: number;
  habitTargetStreak: number;
  habitPct: number;
  overallPct: number;
  daysLeft: number | null;
  status: 'completed' | 'on_track' | 'attention';
}

export function computeGoalProgress(
  goal: PersonalGoal,
  habits: HabitItem[],
  allMonths: Record<string, MonthData>,
  currentMonth: number,
  currentYear: number,
  todayIso: string = formatIsoDateLocal()
): ComputedGoalProgress {
  const linkedSaved = goal.linkedCategoryName
    ? calculateCumulativeGoalSaved(
        allMonths,
        goal.linkedCategoryName,
        currentMonth,
        currentYear
      )
    : 0;

  const effectiveSavedAmount = Math.max(Number(goal.savedAmount) || 0, linkedSaved);
  const targetAmount = Math.max(0, Number(goal.targetAmount) || 0);
  const financialPct =
    targetAmount > 0
      ? Math.min(100, Math.round((effectiveSavedAmount / targetAmount) * 100))
      : goal.completed
      ? 100
      : 0;

  const linkedHabit = goal.linkedHabitId
    ? habits.find((h) => h.id === goal.linkedHabitId && !h.archived)
    : undefined;
  const currentHabitStreak = linkedHabit ? computeHabitStreak(linkedHabit, todayIso) : 0;
  const habitTargetStreak = Math.max(
    0,
    Number(goal.habitTargetStreak) || Number(linkedHabit?.targetStreak) || 0
  );
  const habitPct =
    habitTargetStreak > 0
      ? Math.min(100, Math.round((currentHabitStreak / habitTargetStreak) * 100))
      : 0;

  const parts: number[] = [];
  if (targetAmount > 0) parts.push(financialPct);
  if (habitTargetStreak > 0 && linkedHabit) parts.push(habitPct);

  const overallPct =
    goal.completed
      ? 100
      : parts.length > 0
      ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length)
      : 0;

  let daysLeft: number | null = null;
  if (goal.deadlineDate) {
    const [y1, m1, d1] = todayIso.split('-').map((n) => parseInt(n, 10));
    const [y2, m2, d2] = goal.deadlineDate.split('-').map((n) => parseInt(n, 10));
    if (y1 && y2) {
      const t1 = new Date(y1, m1 - 1, d1).getTime();
      const t2 = new Date(y2, m2 - 1, d2).getTime();
      daysLeft = Math.round((t2 - t1) / 86400000);
    }
  }

  let status: ComputedGoalProgress['status'] = 'on_track';
  if (goal.completed || overallPct >= 100) {
    status = 'completed';
  } else if (daysLeft !== null && daysLeft < 7 && overallPct < 75) {
    status = 'attention';
  }

  return {
    goal,
    effectiveSavedAmount,
    targetAmount,
    financialPct,
    currentHabitStreak,
    habitTargetStreak,
    habitPct,
    overallPct,
    daysLeft,
    status,
  };
}
