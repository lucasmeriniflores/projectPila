import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGoalProgress,
  computeHabitBestStreak,
  computeHabitStreak,
  computeTodayHabitsProgress,
  computeWeeklyHabitsConsistency,
  getUpcomingAppointments,
  getWeekDatesAroundIso,
} from './lifePlanner';
import { AppointmentItem, HabitItem, MonthData, PersonalGoal } from '../types/finance';

test('habit streak calculates consecutive days cleanly and preserves active streak mid-day', () => {
  const habit: HabitItem = {
    id: 'h-1',
    name: 'Beber 2L de água',
    frequencyDays: [],
    completedDates: ['2026-12-05', '2026-12-06', '2026-12-07'],
    createdAt: 1,
  };

  // Dec 8 not marked yet: still keeps 3-day active streak from Dec 5..7
  assert.equal(computeHabitStreak(habit, '2026-12-08'), 3);
  // Once Dec 8 is marked: becomes 4
  habit.completedDates.push('2026-12-08');
  assert.equal(computeHabitStreak(habit, '2026-12-08'), 4);
  assert.equal(computeHabitBestStreak(habit), 4);
});

test('getWeekDatesAroundIso returns Monday through Sunday around anchor date', () => {
  // 2026-12-08 is Tuesday
  const week = getWeekDatesAroundIso('2026-12-08');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-07'); // Monday
  assert.equal(week[6], '2026-12-13'); // Sunday
});

test('today progress and weekly consistency evaluate scheduled habits cleanly', () => {
  const habits: HabitItem[] = [
    {
      id: 'h-daily',
      name: 'Ler 10 páginas',
      frequencyDays: [],
      completedDates: ['2026-12-07', '2026-12-08'],
      createdAt: 1,
    },
    {
      id: 'h-tue',
      name: 'Sem delivery',
      frequencyDays: [2], // Tuesday only (2026-12-08)
      completedDates: [],
      createdAt: 2,
    },
  ];

  const today = computeTodayHabitsProgress(habits, '2026-12-08');
  assert.equal(today.completed, 1);
  assert.equal(today.total, 2);
  assert.equal(today.pct, 50);

  const week = getWeekDatesAroundIso('2026-12-08');
  const weekly = computeWeeklyHabitsConsistency(habits, week, '2026-12-08');
  // Mon: h-daily (1/1). Tue: h-daily + h-tue (1/2) => 2/3 = 67%
  assert.equal(weekly.completedSlots, 2);
  assert.equal(weekly.totalSlots, 3);
  assert.equal(weekly.pct, 67);
});

test('getUpcomingAppointments sorts future unfinished items by date then time', () => {
  const appointments: AppointmentItem[] = [
    { id: 'a1', title: 'Passado', date: '2026-12-07', time: '09:00', createdAt: 1 },
    { id: 'a2', title: 'Concluído', date: '2026-12-09', time: '09:00', done: true, createdAt: 2 },
    { id: 'a3', title: 'Dentista', date: '2026-12-08', time: '14:30', createdAt: 3 },
    { id: 'a4', title: 'Academia', date: '2026-12-08', time: '07:00', createdAt: 4 },
  ];

  const upcoming = getUpcomingAppointments(appointments, '2026-12-08');
  assert.deepEqual(
    upcoming.map((a) => a.id),
    ['a4', 'a3']
  );
});

test('computeGoalProgress combines linked Cofrinho cumulative savings and habit streak', () => {
  const months: Record<string, MonthData> = {
    '2026-12': {
      month: 12,
      year: 2026,
      income: 5000,
      categories: [
        {
          id: 'cat-trip',
          name: 'Viagem',
          budgeted: 1500,
          icon: 'plane',
          kind: 'goal',
          goalTarget: 3000,
          expenses: [{ id: 'e1', amount: 1500, date: '2026-12-05', createdAt: 1 }],
        },
      ],
      updatedAt: '2026-12-05T00:00:00Z',
    },
  };

  const habits: HabitItem[] = [
    {
      id: 'h-nodelivery',
      name: 'Sem delivery',
      frequencyDays: [],
      targetStreak: 10,
      completedDates: ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'],
      createdAt: 1,
    },
  ];

  const goal: PersonalGoal = {
    id: 'g-1',
    title: 'Viagem em Julho',
    targetAmount: 3000,
    linkedCategoryName: 'Viagem',
    linkedHabitId: 'h-nodelivery',
    habitTargetStreak: 10,
    deadlineDate: '2027-07-01',
    createdAt: 1,
  };

  const progress = computeGoalProgress(goal, habits, months, 12, 2026, '2026-12-08');
  assert.equal(progress.effectiveSavedAmount, 1500);
  assert.equal(progress.financialPct, 50);
  assert.equal(progress.currentHabitStreak, 5);
  assert.equal(progress.habitPct, 50);
  assert.equal(progress.overallPct, 50);
  assert.equal(progress.status, 'on_track');
});
