import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSelectableCategoriesForQuickEntry,
  parseQuickEntryText,
} from './quickEntryParser';
import { Category, CreditCard } from '../types/finance';

const CATEGORIES: Category[] = [
  { id: 'cat-transp', name: 'Transporte', budgeted: 500, icon: 'car', kind: 'budget', expenses: [] },
  { id: 'cat-merc', name: 'Mercado', budgeted: 1000, icon: 'shopping-cart', kind: 'budget', expenses: [] },
  { id: 'cat-goal', name: 'Viagem', budgeted: 400, icon: 'piggy-bank', kind: 'goal', expenses: [] },
];

const CARDS: CreditCard[] = [
  { id: 'c1', name: 'Nubank', limit: 4000, closingDay: 3, dueDay: 10, color: 'violet' },
];

test('parseQuickEntryText parses simple Brazilian expense with auto category inference', () => {
  const parsed = parseQuickEntryText('uber 23,50', {
    categories: CATEGORIES,
    cards: CARDS,
    month: 12,
    year: 2026,
    today: new Date(2026, 11, 8),
  });

  assert.equal(parsed.valid, true);
  assert.equal(parsed.kind, 'expense');
  assert.equal(parsed.amount, 23.5);
  assert.equal(parsed.description, 'Uber');
  assert.equal(parsed.matchedCategoryId, 'cat-transp');
  assert.equal(parsed.date, '2026-12-08');
  assert.equal(parsed.installmentsCount, 1);
});

test('parseQuickEntryText parses card installment purchase and routes invoice cycle', () => {
  const parsed = parseQuickEntryText('mercado 360 nubank 3x', {
    categories: CATEGORIES,
    cards: CARDS,
    month: 12,
    year: 2026,
    today: new Date(2026, 11, 8),
  });

  assert.equal(parsed.valid, true);
  assert.equal(parsed.kind, 'expense');
  assert.equal(parsed.amount, 360);
  assert.equal(parsed.matchedCardId, 'c1');
  assert.equal(parsed.installmentsCount, 3);
  assert.equal(parsed.matchedCategoryId, 'cat-merc');
  // Dec 8 > closing day 3 => Jan 2027 invoice
  assert.equal(parsed.invoiceMonthKey, '2027-01');
});

test('parseQuickEntryText detects income and goal deposits cleanly', () => {
  const inc = parseQuickEntryText('recebi 3000 salário', {
    categories: CATEGORIES,
    cards: CARDS,
    month: 12,
    year: 2026,
    today: new Date(2026, 11, 8),
  });
  assert.equal(inc.kind, 'income');
  assert.equal(inc.amount, 3000);

  const goal = parseQuickEntryText('guardar 250 viagem', {
    categories: CATEGORIES,
    cards: CARDS,
    month: 12,
    year: 2026,
    today: new Date(2026, 11, 8),
  });
  assert.equal(goal.kind, 'goal');
  assert.equal(goal.amount, 250);
  assert.equal(goal.matchedCategoryId, 'cat-goal');
});

test('regular expenses never match or select goal categories (Cofrinhos)', () => {
  const expenseMentioningGoal = parseQuickEntryText('passagem viagem 180', {
    categories: CATEGORIES,
    cards: CARDS,
    month: 12,
    year: 2026,
    today: new Date(2026, 11, 8),
  });
  assert.equal(expenseMentioningGoal.kind, 'expense');
  assert.notEqual(expenseMentioningGoal.matchedCategoryId, 'cat-goal');

  const expenseOptions = getSelectableCategoriesForQuickEntry(CATEGORIES, 'expense');
  assert.deepEqual(
    expenseOptions.map((c) => c.id),
    ['cat-transp', 'cat-merc']
  );

  const goalOptions = getSelectableCategoriesForQuickEntry(CATEGORIES, 'goal');
  assert.deepEqual(
    goalOptions.map((c) => c.id),
    ['cat-goal']
  );

  assert.deepEqual(getSelectableCategoriesForQuickEntry(CATEGORIES, 'income'), []);
});
