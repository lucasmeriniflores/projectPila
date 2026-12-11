import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_DEFINITIONS,
  getCofrinhoTier,
  getHabitDisciplineTier,
  getAgendaPlannerTier,
  getSmartCaptureTier,
  getCardsControlTier,
  getPositiveBalanceTier,
  isCreatorUsername,
  normalizeUsername,
  calculateUsageMonths,
  getUsageTimeTier,
  evaluateAllBadges,
  countDistinctActiveMovementDays,
} from './badges';
import { AppData, MonthData } from '../types/finance';
import { UserProfile } from '../types/profile';

test('getCofrinhoTier calculates cumulative cofrinho savings tiers', () => {
  assert.equal(getCofrinhoTier(0), 0);
  assert.equal(getCofrinhoTier(50), 1);
  assert.equal(getCofrinhoTier(250), 2);
  assert.equal(getCofrinhoTier(1000), 3);
  assert.equal(getCofrinhoTier(2500), 4);
  assert.equal(getCofrinhoTier(5000), 5);
  assert.equal(getCofrinhoTier(15000), 6);
  assert.equal(getCofrinhoTier(50000), 7);
});

test('getHabitDisciplineTier calculates check-in tiers accurately', () => {
  assert.equal(getHabitDisciplineTier(0), 0);
  assert.equal(getHabitDisciplineTier(1), 1);
  assert.equal(getHabitDisciplineTier(5), 2);
  assert.equal(getHabitDisciplineTier(15), 3);
  assert.equal(getHabitDisciplineTier(30), 4);
  assert.equal(getHabitDisciplineTier(60), 5);
  assert.equal(getHabitDisciplineTier(120), 6);
  assert.equal(getHabitDisciplineTier(250), 7);
});

test('getAgendaPlannerTier calculates completed appointments tiers', () => {
  assert.equal(getAgendaPlannerTier(0), 0);
  assert.equal(getAgendaPlannerTier(1), 1);
  assert.equal(getAgendaPlannerTier(3), 2);
  assert.equal(getAgendaPlannerTier(7), 3);
  assert.equal(getAgendaPlannerTier(15), 4);
  assert.equal(getAgendaPlannerTier(30), 5);
  assert.equal(getAgendaPlannerTier(60), 6);
  assert.equal(getAgendaPlannerTier(100), 7);
});

test('getSmartCaptureTier evaluates distinct active movement days', () => {
  assert.equal(getSmartCaptureTier(0), 0);
  assert.equal(getSmartCaptureTier(1), 1);
  assert.equal(getSmartCaptureTier(3), 2);
  assert.equal(getSmartCaptureTier(6), 3);
  assert.equal(getSmartCaptureTier(11), 4);
  assert.equal(getSmartCaptureTier(16), 5);
  assert.equal(getSmartCaptureTier(21), 6);
  assert.equal(getSmartCaptureTier(26), 7);
});

test('getCardsControlTier evaluates cards + active subscriptions + paid invoices', () => {
  assert.equal(getCardsControlTier(0), 0);
  assert.equal(getCardsControlTier(1), 1);
  assert.equal(getCardsControlTier(2), 2);
  assert.equal(getCardsControlTier(4), 3);
  assert.equal(getCardsControlTier(7), 4);
  assert.equal(getCardsControlTier(12), 5);
  assert.equal(getCardsControlTier(20), 6);
  assert.equal(getCardsControlTier(35), 7);
});

test('getPositiveBalanceTier evaluates positive remaining balance tiers', () => {
  assert.equal(getPositiveBalanceTier(0), 0);
  assert.equal(getPositiveBalanceTier(99), 0);
  assert.equal(getPositiveBalanceTier(100), 1);
  assert.equal(getPositiveBalanceTier(500), 2);
  assert.equal(getPositiveBalanceTier(1500), 3);
  assert.equal(getPositiveBalanceTier(3000), 4);
  assert.equal(getPositiveBalanceTier(5000), 5);
  assert.equal(getPositiveBalanceTier(10000), 6);
  assert.equal(getPositiveBalanceTier(50000), 7);
});

test('isCreatorUsername detects @nevascaaw accurately and case-insensitively', () => {
  assert.equal(isCreatorUsername('@nevascaaw'), true);
  assert.equal(isCreatorUsername('nevascaaw'), true);
  assert.equal(isCreatorUsername('  @Nevascaaw  '), true);
  assert.equal(isCreatorUsername('@NEVASCAAW'), true);
  assert.equal(isCreatorUsername('nevasca'), false);
  assert.equal(normalizeUsername('@@nevascaaw'), 'nevascaaw');
});

test('calculateUsageMonths and getUsageTimeTier calculate account age correctly', () => {
  const ref = new Date('2026-11-05T00:00:00Z');
  assert.equal(calculateUsageMonths('2026-10-05T00:00:00Z', ref), 1);
  assert.equal(getUsageTimeTier(1), 1);
  assert.equal(calculateUsageMonths('2026-08-05T00:00:00Z', ref), 3);
  assert.equal(getUsageTimeTier(3), 2);
  assert.equal(calculateUsageMonths('2025-11-05T00:00:00Z', ref), 12);
  assert.equal(getUsageTimeTier(12), 4);
  assert.equal(calculateUsageMonths('2016-11-05T00:00:00Z', ref), 120);
  assert.equal(getUsageTimeTier(120), 7);
});

test('countDistinctActiveMovementDays counts unique days across incomes, directExpenses, and categories', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    incomes: [{ id: 'inc1', name: 'Salário', amount: 3000, date: '2026-11-05', createdAt: 1 }],
    directExpenses: [{ id: 'd1', amount: 25, date: '2026-11-01', createdAt: 2 }],
    categories: [
      {
        id: 'cat-1',
        name: 'Comida',
        budgeted: 0,
        icon: 'utensils',
        expenses: [
          { id: '1', amount: 50, date: '2026-11-01', createdAt: 1 }, // same day as d1
          { id: '2', amount: 30, date: '2026-11-02', createdAt: 2 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  assert.equal(countDistinctActiveMovementDays(monthData), 3);
});

test('evaluateAllBadges unlocks holistic Pila achievements, prunes legacy keys, and preserves creator badge logic', () => {
  assert.equal(BADGE_DEFINITIONS.length, 8);

  const initialProfile: UserProfile = {
    username: 'organizado',
    avatarId: 'avatar-1',
    createdAt: new Date('2026-08-01T00:00:00Z').toISOString(),
    unlockedBadges: {
      // Legacy keys that must be pruned
      income_tier: { highestTier: 4, unlockedAt: 'Outubro de 2026', tierHistory: { 4: 'Outubro de 2026' } },
      spent_amount: { highestTier: 2, unlockedAt: 'Outubro de 2026', tierHistory: { 2: 'Outubro de 2026' } },
    },
  };

  const appData: AppData = {
    version: 2,
    creditCards: [{ id: 'card-1', name: 'Nubank', limit: 5000, closingDay: 10, dueDay: 17, color: 'violet' }],
    recurringTemplates: [
      {
        id: 'rec-1',
        type: 'expense',
        name: 'Spotify',
        amount: 21.9,
        dayOfMonth: 5,
        startMonth: 9,
        startYear: 2026,
        active: true,
      },
    ],
    habits: [
      {
        id: 'hab-1',
        name: 'Beber água',
        frequencyDays: [],
        completedDates: ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05'],
        createdAt: 1,
      },
    ],
    appointments: [
      { id: 'apt-1', title: 'Pagar aluguel', date: '2026-10-05', done: true, createdAt: 1 },
      { id: 'apt-2', title: 'Dentista', date: '2026-10-10', done: true, createdAt: 2 },
      { id: 'apt-3', title: 'Revisão', date: '2026-10-12', done: true, createdAt: 3 },
    ],
    months: {
      '2026-09': {
        month: 9,
        year: 2026,
        income: 5000,
        incomes: [{ id: 'i1', name: 'Salário', amount: 5000, date: '2026-09-05', createdAt: 1 }],
        categories: [
          {
            id: 'cofre-1',
            name: 'Reserva',
            kind: 'goal',
            budgeted: 500,
            goalTarget: 2000,
            icon: 'piggy-bank',
            expenses: [{ id: 'e1', amount: 1100, date: '2026-09-10', createdAt: 1 }],
          },
          {
            id: 'cat-1',
            name: 'Comida',
            budgeted: 0,
            icon: 'utensils',
            expenses: [{ id: 'e2', amount: 600, date: '2026-09-12', createdAt: 2 }],
          },
        ],
        updatedAt: '2026-09-30T00:00:00Z',
      },
    },
  };

  const badges = evaluateAllBadges(initialProfile, appData, new Date('2026-11-05T00:00:00Z'));

  // Legacy keys pruned
  assert.equal(badges.income_tier, undefined);
  assert.equal(badges.spent_amount, undefined);

  // New holistic badges
  assert.equal(badges.cofrinho_builder.highestTier, 3); // R$ 1100 -> tier 3
  assert.equal(badges.habit_discipline.highestTier, 2); // 5 check-ins -> tier 2
  assert.equal(badges.agenda_planner.highestTier, 2); // 3 completed -> tier 2
  assert.equal(badges.smart_capture.highestTier, 2); // 3 active days -> tier 2
  assert.equal(badges.cards_control.highestTier, 2); // 1 card + 1 active sub = 2 -> tier 2
  assert.equal(badges.positive_balance.highestTier, 4); // 5000 - 600 - 1100 = 3300 -> tier 4
  assert.equal(badges.app_usage_time.highestTier, 2); // Aug -> Nov = 3 months -> tier 2
  assert.equal(badges.creator_special, undefined);

  // @nevascaaw unlocks creator_special
  const creatorBadges = evaluateAllBadges(
    { ...initialProfile, username: '@nevascaaw' },
    appData,
    new Date('2026-11-05T00:00:00Z')
  );
  assert.equal(creatorBadges.creator_special.highestTier, 1);

  // Renaming away removes creator_special while keeping earned achievements
  const renamedBadges = evaluateAllBadges(
    { ...initialProfile, username: 'outro', unlockedBadges: creatorBadges },
    appData,
    new Date('2026-11-05T00:00:00Z')
  );
  assert.equal(renamedBadges.creator_special, undefined);
  assert.equal(renamedBadges.cofrinho_builder.highestTier, 3);
});
