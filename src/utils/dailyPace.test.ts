import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCategoryDailyAllowance,
  calculateDailySpendingPace,
  getMonthTimeStatus,
} from './dailyPace';

test('getMonthTimeStatus detects current, past, and future months accurately', () => {
  const ref = new Date(2026, 10, 15); // Nov 15, 2026
  assert.equal(getMonthTimeStatus(11, 2026, ref), 'current');
  assert.equal(getMonthTimeStatus(10, 2026, ref), 'past');
  assert.equal(getMonthTimeStatus(12, 2026, ref), 'future');
  assert.equal(getMonthTimeStatus(1, 2027, ref), 'future');
});

test('calculateDailySpendingPace calculates comfortable pace in current month', () => {
  // Nov has 30 days. On Nov 21 -> 21 elapsed days, 10 remaining days (21..30)
  const today = new Date(2026, 10, 21);
  const pace = calculateDailySpendingPace({
    summary: { income: 3000, totalSpent: 1500, totalRemaining: 1500 },
    month: 11,
    year: 2026,
    today,
  });

  assert.equal(pace.monthStatus, 'current');
  assert.equal(pace.daysInMonth, 30);
  assert.equal(pace.elapsedDays, 21);
  assert.equal(pace.remainingDays, 10);
  assert.equal(pace.dailyBudgetTarget, 100);
  assert.equal(pace.dailyRemainingAllowance, 150);
  assert.ok(Math.abs(pace.actualDailyAverage - 1500 / 21) < 0.01);
  assert.ok(Math.abs(pace.projectedMonthSpent - (1500 / 21) * 30) < 0.1);
  assert.equal(pace.paceStatus, 'comfortable');
});

test('calculateDailySpendingPace flags watch and over statuses accurately', () => {
  const today = new Date(2026, 10, 10); // Nov 10 -> 10 elapsed, 21 remaining
  const watchPace = calculateDailySpendingPace({
    summary: { income: 3000, totalSpent: 1800, totalRemaining: 1200 },
    month: 11,
    year: 2026,
    today,
  });
  // avg = 180/day > 100 * 1.15 AND remaining/day = ~57 < 70
  assert.equal(watchPace.paceStatus, 'watch');

  const overPace = calculateDailySpendingPace({
    summary: { income: 2000, totalSpent: 2300, totalRemaining: -300 },
    month: 11,
    year: 2026,
    today,
  });
  assert.equal(overPace.dailyRemainingAllowance, 0);
  assert.equal(overPace.paceStatus, 'over');
});

test('calculateDailySpendingPace handles past and future months cleanly', () => {
  const today = new Date(2026, 10, 15);
  const pastPace = calculateDailySpendingPace({
    summary: { income: 3000, totalSpent: 2400, totalRemaining: 600 },
    month: 10, // Oct = 31 days
    year: 2026,
    today,
  });
  assert.equal(pastPace.monthStatus, 'past');
  assert.equal(pastPace.elapsedDays, 31);
  assert.equal(pastPace.remainingDays, 0);
  assert.equal(pastPace.dailyRemainingAllowance, 0);
  assert.equal(pastPace.projectedMonthSpent, 2400);

  const futurePace = calculateDailySpendingPace({
    summary: { income: 3100, totalSpent: 0, totalRemaining: 3100 },
    month: 12, // Dec = 31 days
    year: 2026,
    today,
  });
  assert.equal(futurePace.monthStatus, 'future');
  assert.equal(futurePace.remainingDays, 31);
  assert.equal(futurePace.dailyRemainingAllowance, 100);
});

test('calculateCategoryDailyAllowance divides remaining across remaining days except for goals and past months', () => {
  const today = new Date(2026, 10, 21); // 10 days left in Nov
  const catBudget = calculateCategoryDailyAllowance({
    remaining: 400,
    isGoal: false,
    month: 11,
    year: 2026,
    today,
  });
  assert.equal(catBudget.dailyAllowance, 40);
  assert.equal(catBudget.remainingDays, 10);

  const goalCat = calculateCategoryDailyAllowance({
    remaining: 400,
    isGoal: true,
    month: 11,
    year: 2026,
    today,
  });
  assert.equal(goalCat.dailyAllowance, 0);

  const pastCat = calculateCategoryDailyAllowance({
    remaining: 400,
    isGoal: false,
    month: 9,
    year: 2026,
    today,
  });
  assert.equal(pastCat.dailyAllowance, 0);
});
