import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRaioxItemsToMonths,
  formatRaioxImportFeedback,
  normalizeAiRaioxDate,
  remapDateToMonthYear,
  summarizeRaioxTargetMonths,
  RaioxImportEntry,
} from './raioxImport';
import { createEmptyMonthData } from './finance';

test('routes June statement items into 2026-06 even when currently viewing December 2026', () => {
  const sourceCategories = [
    {
      id: 'cat-dec-food',
      name: 'Comida',
      budgeted: 0,
      icon: 'utensils',
      color: '#10b981',
      kind: 'budget' as const,
      expenses: [],
    },
    {
      id: 'cat-dec-market',
      name: 'Mercado',
      budgeted: 0,
      icon: 'shopping-cart',
      color: '#3b82f6',
      kind: 'budget' as const,
      expenses: [],
    },
  ];

  const decMonth = {
    ...createEmptyMonthData(12, 2026, 1000),
    categories: sourceCategories,
  };

  const items: RaioxImportEntry[] = [
    {
      id: 'rx-1',
      selected: true,
      type: 'expense',
      description: 'iFood Burger',
      amount: 68.5,
      date: '2026-06-10',
      suggestedCategory: 'Delivery & Lanches',
      categoryId: 'cat-dec-food',
    },
    {
      id: 'rx-2',
      selected: true,
      type: 'income',
      description: 'Pix Salário',
      amount: 4500,
      date: '2026-06-05',
      suggestedCategory: 'Entrada',
    },
    {
      id: 'rx-3',
      selected: true,
      type: 'expense',
      description: 'Farmácia',
      amount: 42.0,
      date: '2026-06-18',
      suggestedCategory: 'Saúde',
      // No categoryId -> direct expense
    },
    {
      id: 'rx-ignored',
      selected: false,
      type: 'expense',
      description: 'Ignorado',
      amount: 999,
      date: '2026-12-01',
      suggestedCategory: 'Outros',
    },
  ];

  const result = applyRaioxItemsToMonths({
    months: { '2026-12': decMonth },
    items,
    sourceCategories,
    fallbackMonth: 12,
    fallbackYear: 2026,
    nowTs: 1700000000000,
  });

  // December stays untouched
  assert.equal(result.months['2026-12'].income, 1000);
  assert.equal(result.months['2026-12'].categories[0].expenses.length, 0);
  assert.equal((result.months['2026-12'].directExpenses || []).length, 0);

  // June gets created and populated accurately
  const june = result.months['2026-06'];
  assert.ok(june);
  assert.equal(june.month, 6);
  assert.equal(june.year, 2026);
  assert.equal(june.income, 4500);
  assert.equal(june.incomes?.length, 1);
  assert.equal(june.incomes?.[0].name, 'Pix Salário');

  const juneFood = june.categories.find((c) => c.name === 'Comida');
  assert.ok(juneFood);
  assert.equal(juneFood.expenses.length, 1);
  assert.equal(juneFood.expenses[0].amount, 68.5);
  assert.equal(juneFood.expenses[0].date, '2026-06-10');

  assert.equal(june.directExpenses?.length, 1);
  assert.equal(june.directExpenses?.[0].description, 'Farmácia');

  assert.equal(result.importedCount, 3);
  assert.equal(result.targetMonths.length, 1);
  assert.equal(result.targetMonths[0].label, 'Junho de 2026');
  assert.equal(
    formatRaioxImportFeedback(result.importedCount, result.targetMonths),
    '3 lançamentos importados para Junho de 2026!'
  );
});

test('assigns credit card invoiceMonthKey when importing onto a selected card', () => {
  const result = applyRaioxItemsToMonths({
    months: {},
    items: [
      {
        id: 'rx-card-1',
        selected: true,
        type: 'expense',
        description: 'Netflix',
        amount: 55.9,
        date: '2026-06-20',
        suggestedCategory: 'Assinaturas',
      },
    ],
    sourceCategories: [],
    targetCard: {
      id: 'card-nubank',
      name: 'Nubank',
      limit: 5000,
      closingDay: 15,
      dueDay: 22,
      color: 'violet',
    },
    fallbackMonth: 12,
    fallbackYear: 2026,
    nowTs: 1700000000000,
  });

  const juneExp = result.months['2026-06'].directExpenses?.[0];
  assert.ok(juneExp);
  assert.equal(juneExp.cardId, 'card-nubank');
  // Purchase on day 20 after closingDay 15 rolls invoice to 2026-07
  assert.equal(juneExp.invoiceMonthKey, '2026-07');
});

test('handles mixed-month statements and summarizes target months chronologically', () => {
  const items: RaioxImportEntry[] = [
    {
      id: '1',
      selected: true,
      type: 'expense',
      description: 'Compra A',
      amount: 10,
      date: '2026-07-02',
      suggestedCategory: 'Outros',
    },
    {
      id: '2',
      selected: true,
      type: 'expense',
      description: 'Compra B',
      amount: 20,
      date: '2026-06-28',
      suggestedCategory: 'Outros',
    },
  ];

  const summary = summarizeRaioxTargetMonths(items, 12, 2026);
  assert.deepEqual(
    summary.map((s) => s.key),
    ['2026-06', '2026-07']
  );
  assert.equal(
    formatRaioxImportFeedback(2, summary),
    '2 lançamentos importados para Junho de 2026 e Julho de 2026!'
  );
});

test('supports individual per-item cardId overrides and forcedInvoiceMonthKey for June statements', () => {
  const nubank = {
    id: 'card-nubank',
    name: 'Nubank',
    limit: 5000,
    closingDay: 15,
    dueDay: 22,
    color: 'violet' as const,
  };
  const inter = {
    id: 'card-inter',
    name: 'Inter',
    limit: 3000,
    closingDay: 10,
    dueDay: 17,
    color: 'amber' as const,
  };

  const result = applyRaioxItemsToMonths({
    months: {},
    items: [
      {
        id: 'rx-1',
        selected: true,
        type: 'expense',
        description: 'Uber',
        amount: 32.5,
        date: '2026-06-20',
        suggestedCategory: 'Transporte',
        cardId: 'card-inter', // Individual card override
      },
      {
        id: 'rx-2',
        selected: true,
        type: 'expense',
        description: 'Padaria Pix',
        amount: 18.0,
        date: '2026-06-21',
        suggestedCategory: 'Alimentação',
        cardId: '', // Explicit cash/account override even with targetCard set
      },
      {
        id: 'rx-3',
        selected: true,
        type: 'expense',
        description: 'Netflix',
        amount: 55.9,
        date: '2026-06-22',
        suggestedCategory: 'Assinaturas',
        // cardId undefined -> falls back to targetCard (Nubank)
      },
    ],
    sourceCategories: [],
    creditCards: [nubank, inter],
    targetCard: nubank,
    forcedInvoiceMonthKey: '2026-06',
    fallbackMonth: 12,
    fallbackYear: 2026,
    nowTs: 1700000000000,
  });

  assert.equal(result.months['2026-12'], undefined);
  const juneDirect = result.months['2026-06']?.directExpenses || [];
  assert.equal(juneDirect.length, 3);

  const byDesc = new Map(juneDirect.map((e) => [e.description, e]));
  assert.equal(byDesc.get('Uber')?.cardId, 'card-inter');
  assert.equal(byDesc.get('Uber')?.invoiceMonthKey, '2026-06');

  assert.equal(byDesc.get('Padaria Pix')?.cardId, undefined);
  assert.equal(byDesc.get('Padaria Pix')?.invoiceMonthKey, undefined);

  assert.equal(byDesc.get('Netflix')?.cardId, 'card-nubank');
  assert.equal(byDesc.get('Netflix')?.invoiceMonthKey, '2026-06');
});

test('remapDateToMonthYear clamps month-end days and normalizeAiRaioxDate prevents active month leaks', () => {
  assert.equal(remapDateToMonthYear('2026-12-31', 6, 2026), '2026-06-30');
  assert.equal(remapDateToMonthYear('2026-01-29', 2, 2026), '2026-02-28');

  // Guard against Gemini leaking active December (12) on a June (6) statement
  assert.equal(normalizeAiRaioxDate('2026-12-14', 12, 2026, 6, 2026), '2026-06-14');
  assert.equal(normalizeAiRaioxDate('', 12, 2026, 6, 2026), '2026-06-01');
  assert.equal(normalizeAiRaioxDate('2026-06-18', 12, 2026, 6, 2026), '2026-06-18');
});
