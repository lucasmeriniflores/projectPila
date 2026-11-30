import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getIncomeTier,
  getIncomeEntriesTier,
  getSpentAmountTier,
  getActiveDaysTier,
  getSavingsTier,
  getCategoryMasteryTier,
  isCreatorUsername,
  normalizeUsername,
  calculateUsageMonths,
  getUsageTimeTier,
  evaluateAllBadges,
  countDistinctSpendingDays,
} from './badges';
import { AppData, MonthData } from '../types/finance';
import { UserProfile } from '../types/profile';

test('getIncomeTier calculates correct tier levels', () => {
  assert.equal(getIncomeTier(0), 0);
  assert.equal(getIncomeTier(500), 1);
  assert.equal(getIncomeTier(1000), 2);
  assert.equal(getIncomeTier(2500), 2);
  assert.equal(getIncomeTier(3000), 3);
  assert.equal(getIncomeTier(4500), 3);
  assert.equal(getIncomeTier(5000), 4);
  assert.equal(getIncomeTier(8500), 4);
  assert.equal(getIncomeTier(10000), 5);
  assert.equal(getIncomeTier(50000), 5);
  assert.equal(getIncomeTier(100000), 6);
  assert.equal(getIncomeTier(500000), 6);
  assert.equal(getIncomeTier(1000000), 7);
  assert.equal(getIncomeTier(2500000), 7);
});

test('getIncomeEntriesTier calculates correct inflow frequency tiers', () => {
  assert.equal(getIncomeEntriesTier(0), 0);
  assert.equal(getIncomeEntriesTier(1), 1);
  assert.equal(getIncomeEntriesTier(2), 1);
  assert.equal(getIncomeEntriesTier(3), 2);
  assert.equal(getIncomeEntriesTier(4), 2);
  assert.equal(getIncomeEntriesTier(5), 3);
  assert.equal(getIncomeEntriesTier(9), 3);
  assert.equal(getIncomeEntriesTier(10), 4);
  assert.equal(getIncomeEntriesTier(29), 4);
  assert.equal(getIncomeEntriesTier(30), 5);
  assert.equal(getIncomeEntriesTier(49), 5);
  assert.equal(getIncomeEntriesTier(50), 6);
  assert.equal(getIncomeEntriesTier(99), 6);
  assert.equal(getIncomeEntriesTier(100), 7);
  assert.equal(getIncomeEntriesTier(150), 7);
});

test('getSpentAmountTier calculates correct spending power brackets', () => {
  assert.equal(getSpentAmountTier(0), 0);
  assert.equal(getSpentAmountTier(200), 1);
  assert.equal(getSpentAmountTier(500), 2);
  assert.equal(getSpentAmountTier(800), 2);
  assert.equal(getSpentAmountTier(1000), 3);
  assert.equal(getSpentAmountTier(2500), 3);
  assert.equal(getSpentAmountTier(3000), 4);
  assert.equal(getSpentAmountTier(4999), 4);
  assert.equal(getSpentAmountTier(5000), 5);
  assert.equal(getSpentAmountTier(9999), 5);
  assert.equal(getSpentAmountTier(10000), 6);
  assert.equal(getSpentAmountTier(99999), 6);
  assert.equal(getSpentAmountTier(100000), 7);
  assert.equal(getSpentAmountTier(250000), 7);
});

test('getActiveDaysTier evaluates distinct active expense days', () => {
  assert.equal(getActiveDaysTier(0), 0);
  assert.equal(getActiveDaysTier(1), 1);
  assert.equal(getActiveDaysTier(2), 1);
  assert.equal(getActiveDaysTier(3), 2);
  assert.equal(getActiveDaysTier(5), 2);
  assert.equal(getActiveDaysTier(6), 3);
  assert.equal(getActiveDaysTier(10), 3);
  assert.equal(getActiveDaysTier(11), 4);
  assert.equal(getActiveDaysTier(15), 4);
  assert.equal(getActiveDaysTier(16), 5);
  assert.equal(getActiveDaysTier(20), 5);
  assert.equal(getActiveDaysTier(21), 6);
  assert.equal(getActiveDaysTier(25), 6);
  assert.equal(getActiveDaysTier(26), 7);
  assert.equal(getActiveDaysTier(31), 7);
});

test('getSavingsTier evaluates positive remaining balance tiers', () => {
  assert.equal(getSavingsTier(0), 0);
  assert.equal(getSavingsTier(50), 0);
  assert.equal(getSavingsTier(100), 1);
  assert.equal(getSavingsTier(400), 1);
  assert.equal(getSavingsTier(500), 2);
  assert.equal(getSavingsTier(1500), 3);
  assert.equal(getSavingsTier(3000), 4);
  assert.equal(getSavingsTier(5000), 5);
  assert.equal(getSavingsTier(10000), 6);
  assert.equal(getSavingsTier(50000), 7);
});

test('getCategoryMasteryTier evaluates active budgeted categories', () => {
  assert.equal(getCategoryMasteryTier(0), 0);
  assert.equal(getCategoryMasteryTier(1), 1);
  assert.equal(getCategoryMasteryTier(2), 1);
  assert.equal(getCategoryMasteryTier(3), 2);
  assert.equal(getCategoryMasteryTier(5), 3);
  assert.equal(getCategoryMasteryTier(7), 4);
  assert.equal(getCategoryMasteryTier(9), 5);
  assert.equal(getCategoryMasteryTier(12), 6);
  assert.equal(getCategoryMasteryTier(16), 7);
});

test('isCreatorUsername detects @nevascaaw accurately and case-insensitively', () => {
  assert.equal(isCreatorUsername('@nevascaaw'), true);
  assert.equal(isCreatorUsername('nevascaaw'), true);
  assert.equal(isCreatorUsername('  @Nevascaaw  '), true);
  assert.equal(isCreatorUsername('@NEVASCAAW'), true);
  assert.equal(isCreatorUsername('nevasca'), false);
  assert.equal(isCreatorUsername('otheruser'), false);
  assert.equal(normalizeUsername('@nevascaaw'), 'nevascaaw');
  assert.equal(normalizeUsername('@@nevascaaw'), 'nevascaaw');
});

test('calculateUsageMonths and getUsageTimeTier calculate account age correctly', () => {
  const ref = new Date('2026-11-05T00:00:00Z');
  
  // 1 month ago
  const oneMonthAgo = new Date('2026-10-05T00:00:00Z').toISOString();
  assert.equal(calculateUsageMonths(oneMonthAgo, ref), 1);
  assert.equal(getUsageTimeTier(1), 1);

  // 3 months ago
  const threeMonthsAgo = new Date('2026-08-05T00:00:00Z').toISOString();
  assert.equal(calculateUsageMonths(threeMonthsAgo, ref), 3);
  assert.equal(getUsageTimeTier(3), 2);

  // 1 year ago (12 months)
  const oneYearAgo = new Date('2025-11-05T00:00:00Z').toISOString();
  assert.equal(calculateUsageMonths(oneYearAgo, ref), 12);
  assert.equal(getUsageTimeTier(12), 4);

  // 10 years ago (120 months)
  const tenYearsAgo = new Date('2016-11-05T00:00:00Z').toISOString();
  assert.equal(calculateUsageMonths(tenYearsAgo, ref), 120);
  assert.equal(getUsageTimeTier(120), 7);
});

test('countDistinctSpendingDays counts unique days across multiple categories', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: 'cat-1',
        name: 'Comida',
        budgeted: 500,
        icon: 'utensils',
        expenses: [
          { id: '1', amount: 50, date: '2026-11-01', createdAt: 1 },
          { id: '2', amount: 30, date: '2026-11-02', createdAt: 2 },
          { id: '3', amount: 40, date: '2026-11-02', createdAt: 3 }, // duplicate day
        ],
      },
      {
        id: 'cat-2',
        name: 'Transporte',
        budgeted: 300,
        icon: 'bike',
        expenses: [
          { id: '4', amount: 20, date: '2026-11-03', createdAt: 4 },
          { id: '5', amount: 15, date: '2026-11-01', createdAt: 5 }, // already counted day 01
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  assert.equal(countDistinctSpendingDays(monthData), 3);
});

test('evaluateAllBadges permanently preserves unlocked badges and unlocks tiers with dates', () => {
  const initialProfile: UserProfile = {
    username: 'investidor',
    avatarId: 'avatar-1',
    createdAt: new Date('2026-08-01T00:00:00Z').toISOString(),
    unlockedBadges: {},
  };

  const appData: AppData = {
    version: 2,
    months: {
      '2026-09': {
        month: 9,
        year: 2026,
        income: 6000, // tier 4
        incomes: [
          { id: 'i1', name: 'Salário', amount: 5000, createdAt: 1 },
          { id: 'i2', name: 'Freela', amount: 1000, createdAt: 2 },
        ],
        categories: [
          {
            id: 'c1',
            name: 'Geral',
            budgeted: 2000,
            icon: 'wallet',
            expenses: [
              { id: 'e1', amount: 1200, date: '2026-09-02', createdAt: 1 }, // spent tier 3
            ],
          },
        ],
        updatedAt: '2026-09-30T00:00:00Z',
      },
      '2026-10': {
        month: 10,
        year: 2026,
        income: 0, // Empty month should NOT wipe out previous month's achievements!
        incomes: [],
        categories: [],
        updatedAt: '2026-10-31T00:00:00Z',
      },
    },
  };

  const badges = evaluateAllBadges(initialProfile, appData, new Date('2026-11-05T00:00:00Z'));

  // Income tier 4 should be unlocked from September 2026
  assert.equal(badges.income_tier.highestTier, 4);
  assert.equal(badges.income_tier.tierHistory[1], 'Setembro de 2026');
  assert.equal(badges.income_tier.tierHistory[4], 'Setembro de 2026');

  // Spent tier 3 should be unlocked
  assert.equal(badges.spent_amount.highestTier, 3);

  // Income entries tier 1 (2 entries in Sep)
  assert.equal(badges.income_entries.highestTier, 1);

  // Creator special badge should NOT be unlocked for 'investidor'
  assert.equal(badges.creator_special, undefined);

  // Now evaluate with @nevascaaw
  const nevascaawProfile: UserProfile = {
    ...initialProfile,
    username: '@nevascaaw',
  };
  const creatorBadges = evaluateAllBadges(nevascaawProfile, appData, new Date('2026-11-05T00:00:00Z'));
  assert.equal(creatorBadges.creator_special.highestTier, 1);
  assert.ok(creatorBadges.creator_special.unlockedAt.length > 0);

  // If user renames away from @nevascaaw, creator badge is removed, but historical monthly badges remain forever
  const renamedProfile: UserProfile = {
    ...nevascaawProfile,
    username: 'outro_user',
    unlockedBadges: creatorBadges,
  };
  const renamedBadges = evaluateAllBadges(renamedProfile, appData, new Date('2026-11-05T00:00:00Z'));
  assert.equal(renamedBadges.creator_special, undefined);
  assert.equal(renamedBadges.income_tier.highestTier, 4);
});
