import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areBadgeMapsEqual,
  compactAppDataForStorage,
  createIdleScheduler,
  hydrateAppDataFromStorage,
  isMonthNonEmpty,
  trimMonthsForLocalFallback,
} from './storageOptimization';
import { exportDataAsJSON, formatShortBRDate } from './finance';
import { AppData } from '../types/finance';

test('compactAppDataForStorage prunes empty placeholder months, empty arrays, blank descriptions, and duplicated avatar', () => {
  const input: AppData = {
    version: 2,
    recurringTemplates: [],
    profile: {
      username: 'nevasca',
      displayName: 'Nevasca',
      avatarId: 'avatar-1',
      customAvatarUrl: 'data:image/jpeg;base64,' + 'A'.repeat(4000),
      bio: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      unlockedBadges: {},
    },
    months: {
      '2026-09': {
        month: 9,
        year: 2026,
        income: 0,
        incomes: [],
        categories: [],
        appliedRecurringIds: [],
        updatedAt: '2026-09-01T00:00:00.000Z',
      },
      '2026-10': {
        month: 10,
        year: 2026,
        income: 3000,
        incomes: [],
        appliedRecurringIds: [],
        updatedAt: '2026-10-05T00:00:00.000Z',
        categories: [
          {
            id: 'cat-1',
            name: 'Mercado',
            budgeted: 800,
            icon: 'shopping-cart',
            expenses: [
              {
                id: 'exp-1',
                amount: 120,
                description: '   ',
                date: '2026-10-02',
                createdAt: 1000,
              },
              {
                id: 'exp-2',
                amount: 45,
                description: 'Feira',
                date: '2026-10-03',
                createdAt: 1001,
              },
            ],
          },
        ],
      },
      '2026-11': {
        month: 11,
        year: 2026,
        income: 0,
        incomes: [],
        categories: [],
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    },
  };

  const compacted = compactAppDataForStorage(input, { stripAvatar: true });

  // Empty placeholder months 2026-09 and 2026-11 were pruned
  assert.deepEqual(Object.keys(compacted.months), ['2026-10']);
  // Empty recurringTemplates array omitted
  assert.equal(compacted.recurringTemplates, undefined);
  // Duplicated base64 customAvatarUrl stripped
  assert.equal(compacted.profile?.customAvatarUrl, undefined);
  assert.equal(compacted.profile?.username, 'nevasca');

  // Empty incomes / appliedRecurringIds omitted on 2026-10
  const oct = compacted.months['2026-10'];
  assert.equal('incomes' in oct, false);
  assert.equal('appliedRecurringIds' in oct, false);
  // Blank description omitted, valid description preserved
  assert.equal('description' in oct.categories[0].expenses[0], false);
  assert.equal(oct.categories[0].expenses[1].description, 'Feira');

  // Original input remained untouched (non-mutating)
  assert.equal(Object.keys(input.months).length, 3);
  assert.ok(input.profile?.customAvatarUrl);
});

test('compactAppDataForStorage preserves at least latest month when all months are empty and keeps avatar when stripAvatar=false', () => {
  const emptyAll: AppData = {
    version: 2,
    profile: {
      username: 'user',
      displayName: 'User',
      avatarId: 'avatar-1',
      customAvatarUrl: 'data:image/png;base64,XYZ',
      bio: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      unlockedBadges: {},
    },
    months: {
      '2026-08': {
        month: 8,
        year: 2026,
        income: 0,
        incomes: [],
        categories: [],
        updatedAt: '2026-08-01T00:00:00.000Z',
      },
      '2026-10': {
        month: 10,
        year: 2026,
        income: 0,
        incomes: [],
        categories: [],
        updatedAt: '2026-10-01T00:00:00.000Z',
      },
    },
  };

  assert.equal(isMonthNonEmpty(emptyAll.months['2026-08']), false);
  const compacted = compactAppDataForStorage(emptyAll, { stripAvatar: false });
  assert.deepEqual(Object.keys(compacted.months), ['2026-10']);
  assert.equal(compacted.profile?.customAvatarUrl, 'data:image/png;base64,XYZ');
});

test('hydrateAppDataFromStorage restores missing arrays safely', () => {
  const compacted = compactAppDataForStorage({
    version: 2,
    months: {
      '2026-11': {
        month: 11,
        year: 2026,
        income: 1500,
        incomes: [],
        categories: [
          {
            id: 'c1',
            name: 'Contas',
            budgeted: 500,
            icon: 'home',
            expenses: [],
          },
        ],
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    },
  });

  const hydrated = hydrateAppDataFromStorage(compacted);
  assert.deepEqual(hydrated.months['2026-11'].incomes, []);
  assert.deepEqual(hydrated.months['2026-11'].categories[0].expenses, []);
});

test('trimMonthsForLocalFallback keeps only the N most recent months', () => {
  const data: AppData = {
    version: 2,
    months: {
      '2026-01': { month: 1, year: 2026, income: 100, categories: [], updatedAt: '' },
      '2026-02': { month: 2, year: 2026, income: 200, categories: [], updatedAt: '' },
      '2026-03': { month: 3, year: 2026, income: 300, categories: [], updatedAt: '' },
      '2026-04': { month: 4, year: 2026, income: 400, categories: [], updatedAt: '' },
      '2026-05': { month: 5, year: 2026, income: 500, categories: [], updatedAt: '' },
    },
  };

  const trimmed = trimMonthsForLocalFallback(data, 3);
  assert.deepEqual(Object.keys(trimmed.months), ['2026-03', '2026-04', '2026-05']);
});

test('areBadgeMapsEqual detects equal and unequal badge records without JSON.stringify', () => {
  const mapA = {
    first_step: { highestTier: 1, unlockedAt: '2026-01-01', tierHistory: { 1: '2026-01-01' } },
    saver: { highestTier: 2, unlockedAt: '2026-02-01', tierHistory: { 1: '2026-01-10', 2: '2026-02-01' } },
  };
  const mapB = {
    saver: { highestTier: 2, unlockedAt: '2026-02-01', tierHistory: { 1: '2026-01-10', 2: '2026-02-01' } },
    first_step: { highestTier: 1, unlockedAt: '2026-01-01', tierHistory: { 1: '2026-01-01' } },
  };
  const mapC = {
    ...mapB,
    saver: { highestTier: 3, unlockedAt: '2026-02-01', tierHistory: { 1: '2026-01-10', 2: '2026-02-01', 3: '2026-03-01' } },
  };

  assert.equal(areBadgeMapsEqual(mapA, mapB), true);
  assert.equal(areBadgeMapsEqual(mapA, mapC), false);
  assert.equal(areBadgeMapsEqual(undefined, {}), true);
});

test('createIdleScheduler debounces multiple rapid schedules and supports synchronous flush', async () => {
  let runs = 0;
  const scheduler = createIdleScheduler(() => {
    runs += 1;
  }, 40);

  scheduler.schedule();
  scheduler.schedule();
  scheduler.schedule();
  assert.equal(runs, 0);

  // Synchronous flush triggers immediately once and clears pending timer
  scheduler.flush();
  assert.equal(runs, 1);

  await new Promise((r) => setTimeout(r, 70));
  assert.equal(runs, 1);

  // Scheduled call fires automatically after delay when not flushed
  scheduler.schedule();
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(runs, 2);
});

test('formatShortBRDate formats ISO dates without allocating Date objects', () => {
  assert.equal(formatShortBRDate('2026-11-30'), '30/11/2026');
  assert.equal(formatShortBRDate('2026-02-05T14:22:00.000Z'), '05/02/2026');
  assert.equal(formatShortBRDate(''), '');
});

test('exportDataAsJSON compacts empty months and minifies multi-year backups cleanly', () => {
  const largeData: AppData = {
    version: 2,
    months: {},
  };

  for (let i = 1; i <= 15; i++) {
    const year = 2025 + Math.floor((i - 1) / 12);
    const month = ((i - 1) % 12) + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    largeData.months[key] = {
      month,
      year,
      income: 2000,
      incomes: [],
      categories: [
        {
          id: `cat-${i}`,
          name: 'Mercado',
          budgeted: 500,
          icon: 'shopping-cart',
          expenses: [
            { id: `exp-${i}`, amount: 100, description: '', date: `${key}-10`, createdAt: i },
          ],
        },
      ],
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
  }
  // Empty visited month should be pruned on export
  largeData.months['2027-06'] = {
    month: 6,
    year: 2027,
    income: 0,
    incomes: [],
    categories: [],
    updatedAt: '2027-06-01T00:00:00.000Z',
  };

  const json = exportDataAsJSON(largeData);
  // Large backup (> 12 months) is minified (no pretty newlines)
  assert.equal(json.includes('\n'), false);
  const parsed = JSON.parse(json) as AppData;
  assert.equal(Object.keys(parsed.months).length, 15);
  assert.equal(parsed.months['2027-06'], undefined);
});

