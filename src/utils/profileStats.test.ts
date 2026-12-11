import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppData } from '../types/finance';
import { UserProfile } from '../types/profile';
import {
  computeProfileFinancialOverview,
  computeProfileRank,
  findNextProfileMilestone,
  getProfileBannerEvolution,
  getRelevantProfileMonths,
} from './profileStats';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    username: 'lucas',
    avatarId: 'avatar-1',
    bio: '',
    createdAt: '2026-01-10T10:00:00.000Z',
    unlockedBadges: {},
    ...overrides,
  };
}

describe('profileStats', () => {
  it('filters out empty future browsed months from relevant profile months', () => {
    const refDate = new Date(2026, 10, 15); // Nov 2026
    const months: AppData['months'] = {
      '2026-10': {
        month: 10,
        year: 2026,
        income: 3000,
        incomes: [],
        categories: [],
        updatedAt: '2026-10-10T00:00:00.000Z',
      },
      '2026-11': {
        month: 11,
        year: 2026,
        income: 0,
        incomes: [],
        categories: [],
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      '2026-12': {
        month: 12,
        year: 2026,
        income: 5000,
        incomes: [],
        categories: [],
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    };

    const result = getRelevantProfileMonths(months, refDate);
    assert.equal(result.length, 2);
    assert.deepEqual(
      result.map((m) => `${m.year}-${m.month}`),
      ['2026-10', '2026-11']
    );
  });

  it('computes holistic Cofrinhos, Rotina, Agenda, and 6-month history metrics', () => {
    const refDate = new Date(2026, 10, 20); // Nov 2026
    const appData: AppData = {
      version: 2,
      creditCards: [{ id: 'card-1', name: 'Inter', limit: 5000, closingDay: 10, dueDay: 17, color: 'amber' }],
      recurringTemplates: [
        {
          id: 'rec-1',
          type: 'expense',
          name: 'Internet',
          amount: 100,
          dayOfMonth: 10,
          startMonth: 9,
          startYear: 2026,
          active: true,
        },
      ],
      habits: [
        {
          id: 'hab-1',
          name: 'Treinar',
          frequencyDays: [],
          completedDates: ['2026-11-18', '2026-11-19', '2026-11-20'],
          createdAt: 1,
        },
      ],
      appointments: [
        { id: 'a1', title: 'Fatura', date: '2026-11-10', done: true, createdAt: 1 },
        { id: 'a2', title: 'Médico', date: '2026-11-25', done: false, createdAt: 2 },
      ],
      months: {
        '2026-09': {
          month: 9,
          year: 2026,
          income: 3000,
          incomes: [],
          categories: [
            {
              id: 'c1',
              name: 'Mercado',
              budgeted: 0,
              icon: 'cart',
              expenses: [{ id: 'e1', amount: 1200, date: '2026-09-10', createdAt: 0 }],
            },
            {
              id: 'g1',
              name: 'Reserva',
              kind: 'goal',
              budgeted: 500,
              icon: 'piggy-bank',
              expenses: [{ id: 'e2', amount: 500, date: '2026-09-15', createdAt: 0 }],
            },
          ],
          updatedAt: '2026-09-15T00:00:00.000Z',
        },
        '2026-10': {
          month: 10,
          year: 2026,
          income: 4500,
          incomes: [],
          categories: [
            {
              id: 'c2',
              name: 'Contas',
              budgeted: 0,
              icon: 'home',
              expenses: [{ id: 'e3', amount: 1500, date: '2026-10-05', createdAt: 0 }],
            },
            {
              id: 'g2',
              name: 'Reserva',
              kind: 'goal',
              budgeted: 800,
              icon: 'piggy-bank',
              expenses: [{ id: 'e4', amount: 800, date: '2026-10-10', createdAt: 0 }],
            },
          ],
          updatedAt: '2026-10-15T00:00:00.000Z',
        },
        '2026-11': {
          month: 11,
          year: 2026,
          income: 0,
          incomes: [],
          categories: [
            {
              id: 'g3',
              name: 'Reserva',
              kind: 'goal',
              budgeted: 800,
              icon: 'piggy-bank',
              expenses: [],
            },
          ],
          updatedAt: '2026-11-15T00:00:00.000Z',
        },
      },
    };

    const profile = makeProfile({
      unlockedBadges: {
        cofrinho_builder: { highestTier: 3, unlockedAt: 'Outubro de 2026', tierHistory: {} },
        habit_discipline: { highestTier: 2, unlockedAt: 'Novembro de 2026', tierHistory: {} },
        // Legacy badge key should be ignored in unlockedCount
        income_tier: { highestTier: 4, unlockedAt: 'Outubro de 2026', tierHistory: {} },
      },
    });

    const overview = computeProfileFinancialOverview(profile, appData, refDate);
    assert.equal(overview.maxIncome, 4500);
    assert.equal(overview.maxSpent, 1500);
    assert.equal(overview.bestNetAmount, 3000);
    assert.equal(overview.bestNetLabel, 'Out/26');
    assert.equal(overview.totalCofrinhosAccumulated, 1300);
    assert.equal(overview.activeCofrinhosCount, 1);
    assert.equal(overview.totalHabitCheckins, 3);
    assert.equal(overview.bestHabitStreak, 3);
    assert.equal(overview.completedAppointmentsCount, 1);
    assert.equal(overview.totalAppointmentsCount, 2);
    assert.equal(overview.cardsAndSubscriptionsCount, 2);
    assert.equal(overview.unlockedCount, 2);
    assert.equal(overview.rank.title, 'Organizador');
  });

  it('recognizes creator rank and finds closest next milestone', () => {
    const creator = makeProfile({
      username: 'nevascaaw',
      unlockedBadges: {
        cofrinho_builder: { highestTier: 2, unlockedAt: 'Novembro de 2026', tierHistory: {} },
      },
    });

    const rank = computeProfileRank(creator);
    assert.equal(rank.title, 'Arquiteto Pila');

    const milestone = findNextProfileMilestone(creator);
    assert.ok(milestone);
    assert.equal(milestone.badgeDef.id, 'cofrinho_builder');
    assert.equal(milestone.nextTierNumber, 3);
  });

  it('evolves profile banner smoothly across achievement counts, tier points, and creator status', () => {
    const stage1 = getProfileBannerEvolution(0, 8, 0, false);
    const stage2 = getProfileBannerEvolution(2, 8, 5, false);
    const stage3 = getProfileBannerEvolution(4, 8, 12, false);
    const stage4 = getProfileBannerEvolution(6, 8, 22, false);
    const stage5 = getProfileBannerEvolution(7, 8, 32, false);
    const creator = getProfileBannerEvolution(3, 8, 9, true);

    assert.equal(stage1.stageNumber, 1);
    assert.equal(stage2.stageNumber, 2);
    assert.equal(stage3.stageNumber, 3);
    assert.equal(stage4.stageNumber, 4);
    assert.equal(stage5.stageNumber, 5);
    assert.equal(stage5.shimmerEnabled, true);
    assert.equal(creator.stageNumber, 6);
    assert.equal(creator.stageName, 'Arquiteto Pila');
  });
});
