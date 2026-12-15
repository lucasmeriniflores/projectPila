import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBRL,
  parseBRL,
  getMonthKey,
  resolveMonthPartsFromIsoDate,
  getPreviousMonth,
  getNextMonth,
  calculateMonthSummary,
  createExampleMonthData,
  copyCategoriesFromPreviousMonth,
  validateAndParseImportJSON,
  calculateCalendarSearchTotals,
  calculateCalendarDaysStats,
  exportMonthSummaryAsCSV,
  getSmartDefaultDateForMonth,
  getFrequentDescriptionsForCategory,
  calculateCumulativeGoalSaved,
  applyInstallmentsAcrossMonths,
  applyRecurringTemplatesToMonth,
  calculateMonthComparison,
  pauseRecurringTemplateInMonths,
  syncRecurringTemplateInMonths,
  detachRecurringTemplateFromMonths,
  countSavedMonths,
  shouldAutoApplyRecurringToMonth,
  createDefaultSpendingCategories,
  ensureDefaultSpendingCategoriesInMonth,
} from './finance';
import { MonthData, RecurringTemplate } from '../types/finance';
import { resolveCategoryIconKey, AVAILABLE_ICON_KEYS } from '../components/CategoryIcon';

test('formatBRL formats Brazilian Real correctly', () => {
  const result = formatBRL(2000);
  // Replaces non-breaking space if any
  const normalized = result.replace(/\u00a0/g, ' ');
  assert.match(normalized, /R\$\s*2\.000,00/);
  
  const zeroResult = formatBRL(0).replace(/\u00a0/g, ' ');
  assert.match(zeroResult, /R\$\s*0,00/);
});

test('parseBRL handles various Brazilian numeric inputs', () => {
  assert.equal(parseBRL('2000'), 2000);
  assert.equal(parseBRL('2.000,00'), 2000);
  assert.equal(parseBRL('1.560,50'), 1560.5);
  assert.equal(parseBRL('R$ 300,00'), 300);
  assert.equal(parseBRL('60,50'), 60.5);
  assert.equal(parseBRL(''), 0);
  assert.equal(parseBRL(500), 500);
});

test('month navigation calculates next and previous correctly', () => {
  assert.deepEqual(getPreviousMonth(1, 2026), { month: 12, year: 2025 });
  assert.deepEqual(getPreviousMonth(5, 2026), { month: 4, year: 2026 });
  assert.deepEqual(getNextMonth(12, 2026), { month: 1, year: 2027 });
  assert.deepEqual(getNextMonth(10, 2026), { month: 11, year: 2026 });
  assert.equal(getMonthKey(3, 2026), '2026-03');
  assert.equal(getMonthKey(11, 2026), '2026-11');
  assert.deepEqual(resolveMonthPartsFromIsoDate('2026-12-09', 11, 2026), {
    month: 12,
    year: 2026,
    key: '2026-12',
  });
  assert.deepEqual(resolveMonthPartsFromIsoDate('', 11, 2026), {
    month: 11,
    year: 2026,
    key: '2026-11',
  });
});

test('calculateMonthSummary calculates initial example exactly as requested', () => {
  const exampleMonth = createExampleMonthData(10, 2026);
  const summary = calculateMonthSummary(exampleMonth);

  // User requested:
  // Renda: R$ 2.000,00.
  // Categorias:
  // - Assinaturas: R$ 300,00.
  // - Cabelo: R$ 60,00.
  // - Rolês: R$ 400,00.
  // - Investimentos: R$ 300,00.
  // - Moto: R$ 500,00.
  // Mostrar:
  // - Renda: R$ 2.000,00.
  // - Total separado: R$ 1.560,00.
  // - Dinheiro livre: R$ 440,00.
  assert.equal(summary.income, 2000);
  assert.equal(summary.totalBudgeted, 1560);
  assert.equal(summary.freeMoney, 440);
  assert.equal(summary.totalSpent, 0);
  assert.equal(summary.totalRemaining, 2000);
});

test('calculateMonthSummary handles expenses and remaining balances', () => {
  const monthData: MonthData = {
    month: 10,
    year: 2026,
    income: 2000,
    categories: [
      {
        id: 'cat-1',
        name: 'Rolês',
        budgeted: 400,
        icon: '🍻',
        expenses: [
          { id: 'exp-1', amount: 150, description: 'Barzinho', date: '2026-10-12', createdAt: 1 },
          { id: 'exp-2', amount: 50, description: 'Lanche', date: '2026-10-13', createdAt: 2 },
        ],
      },
      {
        id: 'cat-2',
        name: 'Moto',
        budgeted: 500,
        icon: '🏍️',
        expenses: [
          { id: 'exp-3', amount: 100, description: 'Gasolina', date: '2026-10-10', createdAt: 3 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const summary = calculateMonthSummary(monthData);

  assert.equal(summary.income, 2000);
  assert.equal(summary.totalBudgeted, 900);
  assert.equal(summary.freeMoney, 1100);
  assert.equal(summary.totalSpent, 300);
  assert.equal(summary.totalRemaining, 1700);

  const cat1Summary = summary.categoriesSummary.find((c) => c.category.id === 'cat-1')!;
  assert.equal(cat1Summary.spent, 200);
  assert.equal(cat1Summary.remaining, 200);
  assert.equal(cat1Summary.percentage, 50);
  assert.equal(cat1Summary.isOverBudget, false);

  const cat2Summary = summary.categoriesSummary.find((c) => c.category.id === 'cat-2')!;
  assert.equal(cat2Summary.spent, 100);
  assert.equal(cat2Summary.remaining, 400);
  assert.equal(cat2Summary.percentage, 20);
});

test('copyCategoriesFromPreviousMonth copies categories without expenses', () => {
  const previousMonth = createExampleMonthData(9, 2026);
  // Add an expense to previous month
  previousMonth.categories[0].expenses.push({
    id: 'old-exp',
    amount: 100,
    date: '2026-09-05',
    createdAt: 1,
  });

  const nextMonthData = copyCategoriesFromPreviousMonth(previousMonth, 10, 2026);

  assert.equal(nextMonthData.month, 10);
  assert.equal(nextMonthData.year, 2026);
  assert.equal(nextMonthData.income, 2000);
  assert.equal(nextMonthData.categories.length, 5);
  // Expenses should be reset to 0 in target month
  assert.equal(nextMonthData.categories[0].expenses.length, 0);
  assert.equal(nextMonthData.categories[0].budgeted, 300);
});

test('validateAndParseImportJSON validates schema correctly', () => {
  const validData = {
    version: 1,
    months: {
      '2026-10': createExampleMonthData(10, 2026),
    },
  };

  const validResult = validateAndParseImportJSON(JSON.stringify(validData));
  assert.equal(validResult.success, true);
  assert.ok(validResult.data?.months['2026-10']);

  const invalidResult = validateAndParseImportJSON('invalid json string');
  assert.equal(invalidResult.success, false);

  const missingMonthsResult = validateAndParseImportJSON(JSON.stringify({ some: 'data' }));
  assert.equal(missingMonthsResult.success, false);
});

test('calculateMonthSummary handles completely empty month with 0 income and 0 categories', () => {
  const emptyMonth = {
    month: 10,
    year: 2026,
    income: 0,
    categories: [],
    updatedAt: new Date().toISOString(),
  };

  const summary = calculateMonthSummary(emptyMonth);
  assert.equal(summary.income, 0);
  assert.equal(summary.totalBudgeted, 0);
  assert.equal(summary.freeMoney, 0);
  assert.equal(summary.totalSpent, 0);
  assert.equal(summary.totalRemaining, 0);
  assert.equal(summary.categoriesSummary.length, 0);
});

test('calculateMonthSummary adds registered incoming money entries to total month income', () => {
  const monthWithIncomes: MonthData = {
    month: 10,
    year: 2026,
    income: 0,
    incomes: [
      { id: 'inc-1', name: 'Salário', amount: 2500, date: '2026-10-05', createdAt: 1 },
      { id: 'inc-2', name: 'Freelance Design', amount: 650, date: '2026-10-18', createdAt: 2 },
      { id: 'inc-3', name: 'Venda OLX', amount: 150, date: '2026-10-22', createdAt: 3 },
    ],
    categories: [
      {
        id: 'cat-1',
        name: 'Contas',
        budgeted: 1500,
        icon: 'home',
        expenses: [{ id: 'e-1', amount: 1200, date: '2026-10-10', createdAt: 1 }],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const summary = calculateMonthSummary(monthWithIncomes);

  // 2500 + 650 + 150 = 3300
  assert.equal(summary.income, 3300);
  assert.equal(summary.totalBudgeted, 1500);
  assert.equal(summary.freeMoney, 1800); // 3300 - 1500
  assert.equal(summary.totalSpent, 1200);
});

test('calculateCalendarSearchTotals computes income-only, expense-only, and mixed results', () => {
  const onlyIncome = calculateCalendarSearchTotals([
    { type: 'income', amount: 500 },
    { type: 'income', amount: 250.5 },
  ]);
  assert.equal(onlyIncome.totalEarned, 750.5);
  assert.equal(onlyIncome.totalSpent, 0);
  assert.equal(onlyIncome.earnedCount, 2);
  assert.equal(onlyIncome.spentCount, 0);
  assert.equal(onlyIncome.net, 750.5);

  const onlyExpense = calculateCalendarSearchTotals([
    { type: 'expense', amount: 120 },
    { type: 'expense', amount: 80.25 },
  ]);
  assert.equal(onlyExpense.totalEarned, 0);
  assert.equal(onlyExpense.totalSpent, 200.25);
  assert.equal(onlyExpense.earnedCount, 0);
  assert.equal(onlyExpense.spentCount, 2);
  assert.equal(onlyExpense.net, -200.25);

  const mixed = calculateCalendarSearchTotals([
    { type: 'income', amount: 1000 },
    { type: 'expense', amount: 350 },
    { type: 'expense', amount: 150 },
  ]);
  assert.equal(mixed.totalEarned, 1000);
  assert.equal(mixed.totalSpent, 500);
  assert.equal(mixed.earnedCount, 1);
  assert.equal(mixed.spentCount, 2);
  assert.equal(mixed.net, 500);

  const empty = calculateCalendarSearchTotals([]);
  assert.deepEqual(empty, {
    totalEarned: 0,
    totalSpent: 0,
    totalSaved: 0,
    earnedCount: 0,
    spentCount: 0,
    savedCount: 0,
    net: 0,
  });

  const withGoals = calculateCalendarSearchTotals([
    { type: 'income', amount: 2000 },
    { type: 'goal', amount: 500 },
    { type: 'expense', amount: 12 },
  ]);
  assert.equal(withGoals.totalEarned, 2000);
  assert.equal(withGoals.totalSaved, 500);
  assert.equal(withGoals.totalSpent, 12);
  assert.equal(withGoals.savedCount, 1);
  assert.equal(withGoals.spentCount, 1);
  assert.equal(withGoals.net, 1988);
});

test('exportMonthSummaryAsCSV generates UTF-8 BOM CSV sorted by date and category with summary', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [
      { id: 'i2', name: 'Freelance "Web"', amount: 500, date: '2026-11-10', createdAt: 2 },
      { id: 'i1', name: 'Salário, bônus', amount: 2500, date: '2026-11-01', createdAt: 1 },
    ],
    categories: [
      {
        id: 'c2',
        name: 'Mercado',
        budgeted: 800,
        icon: 'shopping-cart',
        expenses: [
          { id: 'e2', amount: 120.5, description: 'Feira', date: '2026-11-05', createdAt: 4 },
        ],
      },
      {
        id: 'c1',
        name: 'Alimentação',
        budgeted: 400,
        icon: 'utensils',
        expenses: [
          { id: 'e1', amount: 45, description: 'Almoço', date: '2026-11-05', createdAt: 3 },
          { id: 'e3', amount: 30, description: 'Café', date: '2026-11-02', createdAt: 5 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const csv = exportMonthSummaryAsCSV(monthData);

  // Starts with UTF-8 BOM
  assert.ok(csv.startsWith('\uFEFF'));

  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines[0], 'Data,Tipo,Categoria,Descrição,Valor (R$)');

  // Row 1: 01/11/2026 Salário, bônus (quoted due to comma)
  assert.ok(lines[1].startsWith('01/11/2026,Receita,Renda,"Salário, bônus","R$ 2.500,00"'));
  // Row 2: 02/11/2026 Alimentação Café
  assert.ok(lines[2].startsWith('02/11/2026,Despesa,Alimentação,Café,"R$ 30,00"'));
  // Row 3 & 4: Both on 05/11/2026 -> Alimentação before Mercado alphabetically!
  assert.ok(lines[3].startsWith('05/11/2026,Despesa,Alimentação,Almoço,"R$ 45,00"'));
  assert.ok(lines[4].startsWith('05/11/2026,Despesa,Mercado,Feira,"R$ 120,50"'));
  // Row 5: 10/11/2026 Freelance "Web" (quotes escaped)
  assert.ok(lines[5].startsWith('10/11/2026,Receita,Renda,"Freelance ""Web""","R$ 500,00"'));

  // Contains monthly summary totals and category breakdown
  assert.ok(csv.includes('Resumo de Novembro de 2026,Valor (R$)'));
  assert.ok(csv.includes('Total de Receitas,"R$ 3.000,00"'));
  assert.ok(csv.includes('Total de Despesas,"R$ 195,50"'));
  assert.ok(csv.includes('Saldo do Mês,"R$ 2.804,50"'));
  assert.ok(csv.includes('Alimentação,"R$ 400,00","R$ 75,00","R$ 325,00"'));
  assert.ok(csv.includes('Mercado,"R$ 800,00","R$ 120,50","R$ 679,50"'));
});

test('exportMonthSummaryAsCSV handles fixed income fallback and empty month', () => {
  const fixedMonth: MonthData = {
    month: 5,
    year: 2026,
    income: 1800,
    categories: [],
    updatedAt: new Date().toISOString(),
  };

  const fixedCsv = exportMonthSummaryAsCSV(fixedMonth);
  assert.ok(fixedCsv.includes('01/05/2026,Receita,Renda,Renda fixa mensal,"R$ 1.800,00"'));

  const emptyMonth: MonthData = {
    month: 6,
    year: 2026,
    income: 0,
    categories: [],
    updatedAt: new Date().toISOString(),
  };

  const emptyCsv = exportMonthSummaryAsCSV(emptyMonth);
  assert.ok(emptyCsv.includes('-,-,-,Nenhuma movimentação registrada neste mês,"R$ 0,00"'));
  assert.ok(emptyCsv.includes('Total de Receitas,"R$ 0,00"'));
});

test('calculateCalendarDaysStats counts spending days, spend-free days, and peak day', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [
      { id: 'i1', name: 'Salário', amount: 3000, date: '2026-11-05', createdAt: 1 },
    ],
    categories: [
      {
        id: 'c1',
        name: 'Alimentação',
        budgeted: 500,
        icon: 'utensils',
        expenses: [
          { id: 'e1', amount: 80, description: 'Almoço', date: '2026-11-06', createdAt: 2 },
          { id: 'e2', amount: 120, description: 'Mercado', date: '2026-11-06', createdAt: 3 },
          { id: 'e3', amount: 50, description: 'Lanche', date: '2026-11-10', createdAt: 4 },
        ],
      },
      {
        id: 'c2',
        name: 'Transporte',
        budgeted: 300,
        icon: 'car',
        expenses: [
          { id: 'e4', amount: 260, description: 'Gasolina', date: '2026-11-15', createdAt: 5 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const stats = calculateCalendarDaysStats(monthData);
  assert.equal(stats.daysInMonth, 30);
  assert.equal(stats.daysWithSpending, 3); // dias 6, 10, 15
  assert.equal(stats.daysWithoutSpending, 27);
  assert.equal(stats.daysWithIncome, 1);
  assert.equal(stats.peakSpendingDay, 15);
  assert.equal(stats.peakSpendingAmount, 260);
  assert.equal(stats.dailyAverageOnSpendingDays, 170); // (200 + 50 + 260) / 3

  const emptyStats = calculateCalendarDaysStats({
    month: 2,
    year: 2026,
    income: 0,
    categories: [],
    updatedAt: new Date().toISOString(),
  });
  assert.equal(emptyStats.daysInMonth, 28);
  assert.equal(emptyStats.daysWithSpending, 0);
  assert.equal(emptyStats.daysWithoutSpending, 28);
  assert.equal(emptyStats.peakSpendingDay, null);
  assert.equal(emptyStats.peakSpendingAmount, 0);
});

test('category refunds offset spent without altering month income (split bill scenario)', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [
      { id: 'i1', name: 'Salário', amount: 2000, date: '2026-11-05', createdAt: 1 },
    ],
    categories: [
      {
        id: 'cat-roles',
        name: 'Rolês',
        budgeted: 300,
        icon: 'sparkles',
        expenses: [
          {
            id: 'e1',
            amount: 450,
            description: 'Rolê rachado no bar',
            date: '2026-11-10',
            createdAt: 2,
          },
          {
            id: 'e2',
            amount: 300,
            description: 'Pix dos amigos',
            date: '2026-11-11',
            createdAt: 3,
            kind: 'refund',
          },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const summary = calculateMonthSummary(monthData);

  // Renda permanece intacta em R$ 2.000,00
  assert.equal(summary.income, 2000);
  // Gasto líquido em Rolês cai de R$ 450 para R$ 150
  assert.equal(summary.totalSpent, 150);
  assert.equal(summary.totalRemaining, 1850);

  const roles = summary.categoriesSummary[0];
  assert.equal(roles.spent, 150);
  assert.equal(roles.remaining, 150);
  assert.equal(roles.percentage, 50);
  assert.equal(roles.isOverBudget, false);

  // Dia 11 teve apenas reembolso (-300), então não conta como dia com gasto
  const daysStats = calculateCalendarDaysStats(monthData);
  assert.equal(daysStats.daysWithSpending, 1);
  assert.equal(daysStats.daysWithoutSpending, 29);
  assert.equal(daysStats.peakSpendingDay, 10);
  assert.equal(daysStats.peakSpendingAmount, 450);

  // Busca no calendário contabiliza reembolso como retorno e abate no saldo da busca
  const searchTotals = calculateCalendarSearchTotals([
    { type: 'expense', amount: 450 },
    { type: 'refund', amount: 300 },
  ]);
  assert.equal(searchTotals.totalEarned, 300);
  assert.equal(searchTotals.totalSpent, 450);
  assert.equal(searchTotals.net, -150);

  // CSV registra tipo Reembolso e totais líquidos corretos
  const csv = exportMonthSummaryAsCSV(monthData);
  assert.ok(csv.includes('10/11/2026,Despesa,Rolês,Rolê rachado no bar,"R$ 450,00"'));
  assert.ok(csv.includes('11/11/2026,Reembolso,Rolês,Pix dos amigos,"R$ 300,00"'));
  assert.ok(csv.includes('Total de Receitas,"R$ 2.000,00"'));
  assert.ok(csv.includes('Total de Despesas,"R$ 150,00"'));
  assert.ok(csv.includes('Rolês,"R$ 300,00","R$ 150,00","R$ 150,00"'));
});

test('getSmartDefaultDateForMonth returns today in current month and day 01 in other months', () => {
  const refToday = new Date(2026, 10, 23); // Nov 23, 2026 local
  assert.equal(getSmartDefaultDateForMonth(11, 2026, refToday), '2026-11-23');
  assert.equal(getSmartDefaultDateForMonth(10, 2026, refToday), '2026-10-01');
  assert.equal(getSmartDefaultDateForMonth(1, 2027, refToday), '2027-01-01');
});

test('getFrequentDescriptionsForCategory ranks frequent descriptions and strips installment suffix', () => {
  const months: Record<string, MonthData> = {
    '2026-10': {
      month: 10,
      year: 2026,
      income: 3000,
      categories: [
        {
          id: 'c1',
          name: 'Alimentação',
          budgeted: 800,
          icon: 'utensils',
          expenses: [
            { id: '1', amount: 45, description: 'Almoço', date: '2026-10-02', createdAt: 100 },
            { id: '2', amount: 120, description: 'Mercado (1/2)', date: '2026-10-03', createdAt: 200 },
          ],
        },
      ],
      updatedAt: '',
    },
    '2026-11': {
      month: 11,
      year: 2026,
      income: 3000,
      categories: [
        {
          id: 'c2',
          name: 'alimentação',
          budgeted: 800,
          icon: 'utensils',
          expenses: [
            { id: '3', amount: 50, description: 'Almoço', date: '2026-11-04', createdAt: 300 },
            { id: '4', amount: 30, description: 'Café', date: '2026-11-05', createdAt: 400 },
          ],
        },
      ],
      updatedAt: '',
    },
  };

  const suggestions = getFrequentDescriptionsForCategory('Alimentação', months, 5);
  assert.equal(suggestions[0], 'Almoço');
  assert.ok(suggestions.includes('Mercado'));
  assert.ok(suggestions.includes('Café'));
});

test('goal (Cofrinho) categories track savings without inflating totalSpent and accumulate across months', () => {
  const m10: MonthData = {
    month: 10,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: 'g1',
        name: 'Viagem',
        budgeted: 500,
        kind: 'goal',
        goalTarget: 3000,
        icon: 'piggy-bank',
        expenses: [{ id: 'd1', amount: 600, description: 'Aporte out', date: '2026-10-10', createdAt: 1 }],
      },
      {
        id: 'b1',
        name: 'Mercado',
        budgeted: 800,
        icon: 'shopping-cart',
        expenses: [{ id: 'e1', amount: 400, description: 'Compras', date: '2026-10-11', createdAt: 2 }],
      },
    ],
    updatedAt: '',
  };
  const m11: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: 'g2',
        name: 'Viagem',
        budgeted: 500,
        kind: 'goal',
        goalTarget: 3000,
        icon: 'piggy-bank',
        expenses: [{ id: 'd2', amount: 700, description: 'Aporte nov', date: '2026-11-10', createdAt: 3 }],
      },
    ],
    updatedAt: '',
  };

  const summaryOct = calculateMonthSummary(m10);
  assert.equal(summaryOct.totalSpent, 400);
  assert.equal(summaryOct.totalSavedGoals, 600);
  assert.equal(summaryOct.totalRemaining, 2000);
  assert.equal(summaryOct.categoriesSummary[0].isOverBudget, false);

  const cumulative = calculateCumulativeGoalSaved(
    { '2026-10': m10, '2026-11': m11 },
    'Viagem',
    11,
    2026
  );
  assert.equal(cumulative, 1300);
});

test('calculateCumulativeGoalSaved includes pre-existing goalInitialAmount without double-counting or draining month income', () => {
  const m10: MonthData = {
    month: 10,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: 'g-viagem',
        name: 'Viagem',
        budgeted: 300,
        kind: 'goal',
        goalTarget: 5000,
        goalInitialAmount: 500,
        icon: 'piggy-bank',
        expenses: [
          { id: 'dep1', amount: 250, description: 'Aporte out', date: '2026-10-12', createdAt: 1 },
        ],
      },
    ],
    updatedAt: '',
  };

  // Current month summary must NOT subtract the pre-existing 500 from October's income
  const summaryOct = calculateMonthSummary(m10);
  assert.equal(summaryOct.totalSavedGoals, 250);
  assert.equal(summaryOct.totalRemaining, 2750);

  // Cumulative saved equals initial 500 + deposit 250 = 750
  assert.equal(
    calculateCumulativeGoalSaved({ '2026-10': m10 }, 'Viagem', 10, 2026),
    750
  );

  // Copying to November keeps goalInitialAmount=500, must NOT double count 500+500
  const m11 = copyCategoriesFromPreviousMonth(m10, 11, 2026);
  m11.categories[0].expenses.push({
    id: 'w1',
    amount: 100,
    kind: 'refund',
    description: 'Resgate',
    date: '2026-11-05',
    createdAt: 2,
  });

  assert.equal(
    calculateCumulativeGoalSaved({ '2026-10': m10, '2026-11': m11 }, 'Viagem', 11, 2026),
    650
  );
});

test('applyInstallmentsAcrossMonths splits total cleanly across consecutive months and rolls years', () => {
  const months: Record<string, MonthData> = {
    '2026-11': {
      month: 11,
      year: 2026,
      income: 4000,
      categories: [
        { id: 'cat-eletr', name: 'Eletrônicos', budgeted: 500, icon: 'smartphone', expenses: [] },
      ],
      updatedAt: '',
    },
  };

  const result = applyInstallmentsAcrossMonths(months, {
    baseCategory: months['2026-11'].categories[0],
    enteredAmount: 100,
    isTotalAmount: true,
    installmentsCount: 3,
    startDateStr: '2026-11-30',
    description: 'Fone Bluetooth',
  });

  assert.equal(result['2026-11'].categories[0].expenses[0].amount, 33.34);
  assert.equal(result['2026-11'].categories[0].expenses[0].description, 'Fone Bluetooth (1/3)');
  assert.equal(result['2026-12'].categories[0].expenses[0].amount, 33.33);
  assert.equal(result['2026-12'].categories[0].expenses[0].date, '2026-12-30');
  assert.equal(result['2027-01'].categories[0].expenses[0].amount, 33.33);
  assert.equal(result['2027-01'].categories[0].expenses[0].description, 'Fone Bluetooth (3/3)');
});

test('applyRecurringTemplatesToMonth injects income/expense once per template and avoids duplicates', () => {
  const templates: RecurringTemplate[] = [
    {
      id: 'tpl-sal',
      type: 'income',
      name: 'Salário',
      amount: 3500,
      dayOfMonth: 5,
      startMonth: 10,
      startYear: 2026,
      active: true,
    },
    {
      id: 'tpl-net',
      type: 'expense',
      name: 'Internet Fibra',
      amount: 120,
      categoryName: 'Contas Fixas',
      categoryIcon: 'wifi',
      dayOfMonth: 31,
      startMonth: 10,
      startYear: 2026,
      active: true,
    },
  ];

  const baseNov: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [],
    categories: [],
    updatedAt: '',
  };

  const firstRun = applyRecurringTemplatesToMonth(baseNov, templates);
  assert.equal(firstRun.changed, true);
  assert.equal(firstRun.monthData.income, 3500);
  assert.equal(firstRun.monthData.incomes?.[0].date, '2026-11-05');
  assert.equal(firstRun.monthData.categories[0].name, 'Contas Fixas');
  // Nov has 30 days so day 31 clamps cleanly to Nov 30
  assert.equal(firstRun.monthData.categories[0].expenses[0].date, '2026-11-30');

  // Running again on the same month is a no-op (even if user deletes an instance)
  const secondRun = applyRecurringTemplatesToMonth(firstRun.monthData, templates);
  assert.equal(secondRun.changed, false);
});

test('calculateMonthComparison computes spending delta and top growing category', () => {
  const prev: MonthData = {
    month: 10,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: '1',
        name: 'Mercado',
        budgeted: 600,
        icon: 'shopping-cart',
        expenses: [{ id: 'a', amount: 400, date: '2026-10-05', createdAt: 1 }],
      },
    ],
    updatedAt: '',
  };
  const curr: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    categories: [
      {
        id: '2',
        name: 'Mercado',
        budgeted: 600,
        icon: 'shopping-cart',
        expenses: [{ id: 'b', amount: 500, date: '2026-11-05', createdAt: 2 }],
      },
    ],
    updatedAt: '',
  };

  const cmp = calculateMonthComparison(curr, prev);
  assert.equal(cmp.hasPreviousData, true);
  assert.equal(cmp.spentDelta, 100);
  assert.equal(cmp.spentDeltaPercent, 25);
  assert.deepEqual(cmp.topGrowingCategory, { name: 'Mercado', delta: 100 });
});

test('pauseRecurringTemplateInMonths removes current & future entries and preserves past months', () => {
  const tplId = 'rec-net';
  const incTplId = 'rec-sal';
  const months: Record<string, MonthData> = {
    '2026-10': {
      month: 10,
      year: 2026,
      income: 2000,
      incomes: [
        { id: 'i10', name: 'Salário', amount: 2000, date: '2026-10-05', createdAt: 1, recurringTemplateId: incTplId },
      ],
      categories: [
        {
          id: 'c10',
          name: 'Assinaturas',
          budgeted: 100,
          icon: 'tv',
          expenses: [
            { id: 'e10', amount: 50, description: 'Netflix', date: '2026-10-10', createdAt: 1, recurringTemplateId: tplId },
          ],
        },
      ],
      appliedRecurringIds: [tplId, incTplId],
      updatedAt: '',
    },
    '2026-11': {
      month: 11,
      year: 2026,
      income: 2000,
      incomes: [
        { id: 'i11', name: 'Salário', amount: 2000, date: '2026-11-05', createdAt: 2, recurringTemplateId: incTplId },
      ],
      categories: [
        {
          id: 'c11',
          name: 'Assinaturas',
          budgeted: 100,
          icon: 'tv',
          expenses: [
            { id: 'e11', amount: 50, description: 'Netflix', date: '2026-11-10', createdAt: 2, recurringTemplateId: tplId },
            { id: 'e11-manual', amount: 20, description: 'Extra', date: '2026-11-12', createdAt: 3 },
          ],
        },
      ],
      appliedRecurringIds: [tplId, incTplId],
      updatedAt: '',
    },
    '2026-12': {
      month: 12,
      year: 2026,
      income: 2000,
      incomes: [
        { id: 'i12', name: 'Salário', amount: 2000, date: '2026-12-05', createdAt: 4, recurringTemplateId: incTplId },
      ],
      categories: [
        {
          id: 'c12',
          name: 'Assinaturas',
          budgeted: 100,
          icon: 'tv',
          expenses: [
            { id: 'e12', amount: 50, description: 'Netflix', date: '2026-12-10', createdAt: 4, recurringTemplateId: tplId },
          ],
        },
      ],
      appliedRecurringIds: [tplId, incTplId],
      updatedAt: '',
    },
  };

  const afterPauseExpense = pauseRecurringTemplateInMonths(months, tplId, 11, 2026);
  // Past month untouched
  assert.equal(afterPauseExpense['2026-10'].categories[0].expenses.length, 1);
  assert.ok(afterPauseExpense['2026-10'].appliedRecurringIds?.includes(tplId));
  // Current month stops counting recurring item, keeps manual item, clears applied id
  assert.equal(afterPauseExpense['2026-11'].categories[0].expenses.length, 1);
  assert.equal(afterPauseExpense['2026-11'].categories[0].expenses[0].id, 'e11-manual');
  assert.equal(afterPauseExpense['2026-11'].appliedRecurringIds?.includes(tplId), false);
  // Future month also cleared
  assert.equal(afterPauseExpense['2026-12'].categories[0].expenses.length, 0);
  assert.equal(afterPauseExpense['2026-12'].appliedRecurringIds?.includes(tplId), false);

  // Pausing income updates month income total
  const afterPauseIncome = pauseRecurringTemplateInMonths(afterPauseExpense, incTplId, 11, 2026);
  assert.equal(afterPauseIncome['2026-10'].income, 2000);
  assert.equal(afterPauseIncome['2026-11'].income, 0);
  assert.equal(afterPauseIncome['2026-12'].income, 0);
});

test('syncRecurringTemplateInMonths updates entries from current month onward and handles category moves', () => {
  const tplId = 'rec-aporte';
  const months: Record<string, MonthData> = {
    '2026-10': {
      month: 10,
      year: 2026,
      income: 3000,
      categories: [
        {
          id: 'g10',
          name: 'Reserva',
          budgeted: 300,
          kind: 'goal',
          icon: 'piggy-bank',
          expenses: [
            { id: 'e10', amount: 300, description: 'Aporte', date: '2026-10-05', createdAt: 1, recurringTemplateId: tplId },
          ],
        },
      ],
      appliedRecurringIds: [tplId],
      updatedAt: '',
    },
    '2026-11': {
      month: 11,
      year: 2026,
      income: 3000,
      categories: [
        {
          id: 'g11',
          name: 'Reserva',
          budgeted: 300,
          kind: 'goal',
          icon: 'piggy-bank',
          expenses: [
            { id: 'e11', amount: 300, description: 'Aporte', date: '2026-11-05', createdAt: 2, recurringTemplateId: tplId },
          ],
        },
        {
          id: 'g11-viagem',
          name: 'Viagem',
          budgeted: 500,
          kind: 'goal',
          icon: 'plane',
          expenses: [],
        },
      ],
      appliedRecurringIds: [tplId],
      updatedAt: '',
    },
  };

  const updatedTemplate: RecurringTemplate = {
    id: tplId,
    type: 'expense',
    name: 'Aporte Turbinado',
    amount: 450,
    categoryName: 'Viagem',
    categoryIcon: 'plane',
    categoryKind: 'goal',
    goalTarget: 5000,
    dayOfMonth: 15,
    startMonth: 10,
    startYear: 2026,
    active: true,
  };

  const synced = syncRecurringTemplateInMonths(months, updatedTemplate, 11, 2026);
  // Past stays untouched
  assert.equal(synced['2026-10'].categories[0].expenses[0].amount, 300);
  // Nov moved from Reserva to Viagem with updated amount, description, and day
  assert.equal(synced['2026-11'].categories[0].expenses.length, 0);
  assert.equal(synced['2026-11'].categories[1].expenses.length, 1);
  assert.equal(synced['2026-11'].categories[1].expenses[0].amount, 450);
  assert.equal(synced['2026-11'].categories[1].expenses[0].description, 'Aporte Turbinado');
  assert.equal(synced['2026-11'].categories[1].expenses[0].date, '2026-11-15');
});

test('detachRecurringTemplateFromMonths keeps current entry one-off and deletes future repetitions', () => {
  const tplId = 'rec-box';
  const months: Record<string, MonthData> = {
    '2026-11': {
      month: 11,
      year: 2026,
      income: 2000,
      categories: [
        {
          id: 'c11',
          name: 'Lazer',
          budgeted: 300,
          icon: 'sparkles',
          expenses: [
            { id: 'e11', amount: 80, description: 'Clube', date: '2026-11-10', createdAt: 1, recurringTemplateId: tplId },
          ],
        },
      ],
      appliedRecurringIds: [tplId],
      updatedAt: '',
    },
    '2026-12': {
      month: 12,
      year: 2026,
      income: 2000,
      categories: [
        {
          id: 'c12',
          name: 'Lazer',
          budgeted: 300,
          icon: 'sparkles',
          expenses: [
            { id: 'e12', amount: 80, description: 'Clube', date: '2026-12-10', createdAt: 2, recurringTemplateId: tplId },
          ],
        },
      ],
      appliedRecurringIds: [tplId],
      updatedAt: '',
    },
  };

  const detached = detachRecurringTemplateFromMonths(months, tplId, 11, 2026);
  // Current month keeps entry but without recurringTemplateId
  assert.equal(detached['2026-11'].categories[0].expenses.length, 1);
  assert.equal(detached['2026-11'].categories[0].expenses[0].recurringTemplateId, undefined);
  assert.equal(detached['2026-11'].appliedRecurringIds?.includes(tplId), false);
  // Future month entry removed
  assert.equal(detached['2026-12'].categories[0].expenses.length, 0);
  assert.equal(detached['2026-12'].appliedRecurringIds?.includes(tplId), false);
});

test('applyRecurringTemplatesToMonth preserves goal category metadata on unvisited months', () => {
  const templates: RecurringTemplate[] = [
    {
      id: 'rec-goal',
      type: 'expense',
      name: 'Aporte Reserva',
      amount: 500,
      categoryName: 'Reserva',
      categoryIcon: 'piggy-bank',
      categoryKind: 'goal',
      goalTarget: 6000,
      dayOfMonth: 10,
      startMonth: 11,
      startYear: 2026,
      active: true,
    },
  ];
  const emptyDec: MonthData = {
    month: 12,
    year: 2026,
    income: 0,
    incomes: [],
    categories: [],
    updatedAt: '',
  };

  const res = applyRecurringTemplatesToMonth(emptyDec, templates);
  assert.equal(res.changed, true);
  assert.equal(res.monthData.categories[0].kind, 'goal');
  assert.equal(res.monthData.categories[0].goalTarget, 6000);
  assert.equal(res.monthData.categories[0].expenses[0].amount, 500);
});

test('category iconography eliminates sparkles while preserving legacy mapping', () => {
  assert.equal(AVAILABLE_ICON_KEYS.includes('sparkles'), false);
  assert.equal(AVAILABLE_ICON_KEYS.includes('wine'), true);
  assert.equal(resolveCategoryIconKey('sparkles'), 'wine');
  assert.equal(resolveCategoryIconKey('🍻'), 'wine');

  const exampleMonth = createExampleMonthData(11, 2026);
  const rolesCat = exampleMonth.categories.find((c) => c.name === 'Rolês');
  assert.ok(rolesCat);
  assert.equal(rolesCat.icon, 'wine');
  assert.equal(
    exampleMonth.categories.some((c) => c.icon === 'sparkles'),
    false
  );
});

test('calculateCalendarDaysStats keeps Cofrinho (goal) deposits separate from daily spending and peak day', () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    incomes: [{ id: 'i1', name: 'Salário', amount: 3000, date: '2026-11-05', createdAt: 1 }],
    categories: [
      {
        id: 'c-food',
        name: 'Alimentação',
        budgeted: 500,
        icon: 'utensils',
        expenses: [
          { id: 'e1', amount: 12, description: 'Café', date: '2026-11-10', createdAt: 2 },
          { id: 'e2', amount: 8, description: 'Pão', date: '2026-11-14', createdAt: 3 },
        ],
      },
      {
        id: 'c-goal',
        name: 'Investimentos',
        budgeted: 500,
        kind: 'goal',
        goalTarget: 5000,
        icon: 'piggy-bank',
        expenses: [
          { id: 'g1', amount: 500, description: 'Aporte CDB', date: '2026-11-10', createdAt: 4 },
        ],
      },
    ],
    updatedAt: '',
  };

  const stats = calculateCalendarDaysStats(monthData);
  // Dia 10 teve R$ 12 de gasto e R$ 500 guardado — pico de gasto deve ser R$ 12, nunca R$ 512!
  assert.equal(stats.peakSpendingDay, 10);
  assert.equal(stats.peakSpendingAmount, 12);
  assert.equal(stats.totalSpent, 20);
  assert.equal(stats.daysWithSpending, 2);
  assert.equal(stats.daysWithoutSpending, 28);
  assert.equal(stats.totalSaved, 500);
  assert.equal(stats.daysWithSaving, 1);
  assert.equal(stats.peakSavingDay, 10);
  assert.equal(stats.peakSavingAmount, 500);
});

test('countSavedMonths anchors strictly to real current month and ignores future or empty months', () => {
  const refDate = new Date(2026, 10, 24); // Novembro 2026
  const months: Record<string, MonthData> = {
    '2026-09': {
      month: 9,
      year: 2026,
      income: 0,
      incomes: [],
      categories: [],
      updatedAt: '',
    },
    '2026-10': {
      month: 10,
      year: 2026,
      income: 2000,
      incomes: [],
      categories: [],
      updatedAt: '',
    },
    '2026-11': {
      month: 11,
      year: 2026,
      income: 0,
      incomes: [],
      categories: [],
      updatedAt: '',
    },
    '2026-12': {
      month: 12,
      year: 2026,
      income: 2000,
      incomes: [{ id: 'f1', name: 'Salário', amount: 2000, date: '2026-12-05', createdAt: 1 }],
      categories: [],
      updatedAt: '',
    },
    '2027-01': {
      month: 1,
      year: 2027,
      income: 2000,
      categories: [],
      updatedAt: '',
    },
  };

  // Counts only 2026-10 (non-empty past) and 2026-11 (current real month); ignores empty 2026-09 and future 2026-12 / 2027-01
  assert.equal(countSavedMonths(months, refDate), 2);
});

test('shouldAutoApplyRecurringToMonth blocks future and unvisited past months', () => {
  const refDate = new Date(2026, 10, 24); // Novembro 2026
  const existing: Record<string, MonthData> = {
    '2026-10': {
      month: 10,
      year: 2026,
      income: 1000,
      categories: [],
      updatedAt: '',
    },
    '2026-11': {
      month: 11,
      year: 2026,
      income: 0,
      categories: [],
      updatedAt: '',
    },
  };

  assert.equal(shouldAutoApplyRecurringToMonth(11, 2026, existing, refDate), true);
  assert.equal(shouldAutoApplyRecurringToMonth(10, 2026, existing, refDate), true);
  assert.equal(shouldAutoApplyRecurringToMonth(9, 2026, existing, refDate), false);
  assert.equal(shouldAutoApplyRecurringToMonth(12, 2026, existing, refDate), false);
  assert.equal(shouldAutoApplyRecurringToMonth(1, 2027, existing, refDate), false);
});

test('calculateMonthSummary and calculateCalendarDaysStats include directExpenses without requiring categories', () => {
  const month: MonthData = {
    month: 11,
    year: 2026,
    income: 3000,
    categories: [],
    directExpenses: [
      { id: 'd1', amount: 35, description: 'Uber', date: '2026-11-10', createdAt: 1 },
      { id: 'd2', amount: 150, description: 'Mercado', date: '2026-11-12', createdAt: 2, cardId: 'card-1', invoiceMonthKey: '2026-11' },
    ],
    updatedAt: '',
  };

  const summary = calculateMonthSummary(month);
  assert.equal(summary.totalSpent, 185);
  assert.equal(summary.directSpent, 185);
  assert.equal(summary.cashSpent, 35);
  assert.equal(summary.creditCardSpent, 150);
  assert.equal(summary.totalRemaining, 2815);

  const cal = calculateCalendarDaysStats(month);
  assert.equal(cal.daysWithSpending, 2);
  assert.equal(cal.totalSpent, 185);
  assert.equal(cal.peakSpendingDay, 12);
});

test('applyInstallmentsAcrossMonths supports directExpenses and credit card invoiceMonthKey when baseCategory is null', () => {
  const months: Record<string, MonthData> = {
    '2026-11': {
      month: 11,
      year: 2026,
      income: 4000,
      categories: [],
      directExpenses: [],
      updatedAt: '',
    },
  };

  const result = applyInstallmentsAcrossMonths(months, {
    baseCategory: null,
    enteredAmount: 300,
    isTotalAmount: true,
    installmentsCount: 3,
    startDateStr: '2026-11-26',
    description: 'Fone',
    cardId: 'card-nu',
    closingDay: 10,
  });

  const novExp = result['2026-11'].directExpenses?.[0];
  assert.ok(novExp);
  assert.equal(novExp.amount, 100);
  assert.equal(novExp.cardId, 'card-nu');
  // 26 > closingDay 10 -> rolls into 2026-12 invoice
  assert.equal(novExp.invoiceMonthKey, '2026-12');
  assert.equal(result['2026-12'].directExpenses?.[0].invoiceMonthKey, '2027-01');
  assert.equal(result['2027-01'].directExpenses?.[0].invoiceMonthKey, '2027-02');
});

test('createDefaultSpendingCategories pre-creates Comida, Lazer and friends without spending limits', () => {
  const defaults = createDefaultSpendingCategories(12345);
  assert.ok(defaults.length >= 6);
  assert.ok(defaults.some((c) => c.name === 'Comida'));
  assert.ok(defaults.some((c) => c.name === 'Lazer'));
  assert.ok(defaults.every((c) => c.budgeted === 0 && c.kind === 'budget'));
});

test('ensureDefaultSpendingCategoriesInMonth seeds empty spending months while keeping existing Cofrinhos', () => {
  const monthWithGoalOnly: MonthData = {
    month: 12,
    year: 2026,
    income: 0,
    categories: [
      {
        id: 'goal-1',
        name: 'Viagem',
        budgeted: 500,
        goalTarget: 3000,
        kind: 'goal',
        icon: 'plane',
        expenses: [],
      },
    ],
    updatedAt: '',
  };

  const first = ensureDefaultSpendingCategoriesInMonth(monthWithGoalOnly, 999);
  assert.equal(first.changed, true);
  assert.ok(first.monthData.categories.some((c) => c.id === 'goal-1' && c.kind === 'goal'));
  assert.ok(first.monthData.categories.some((c) => c.name === 'Comida' && c.budgeted === 0));

  const second = ensureDefaultSpendingCategoriesInMonth(first.monthData, 1000);
  assert.equal(second.changed, false);
});
