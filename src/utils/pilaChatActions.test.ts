import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MonthData } from '../types/finance';
import {
  applyPilaProposedActionsToMonth,
  buildPilaChatMonthContext,
  normalizePilaProposedActions,
  PilaProposedAction,
} from './pilaChatActions';

function makeSampleMonth(): MonthData {
  return {
    month: 11,
    year: 2026,
    income: 3000,
    incomes: [
      {
        id: 'inc-1',
        name: 'Salário',
        amount: 3000,
        date: '2026-11-05',
        createdAt: 1000,
      },
    ],
    categories: [
      {
        id: 'cat-market',
        name: 'Mercado',
        budgeted: 800,
        icon: 'shopping-cart',
        color: 'text-zinc-200',
        kind: 'budget',
        expenses: [
          {
            id: 'exp-1',
            amount: 120,
            description: 'Feira',
            date: '2026-11-10',
            createdAt: 1200,
          },
        ],
      },
    ],
    updatedAt: '2026-11-10T12:00:00.000Z',
  };
}

describe('pilaChatActions', () => {
  it('builds compact month context including spent amounts per category', () => {
    const month = makeSampleMonth();
    const ctx = buildPilaChatMonthContext(month, 2200);

    assert.equal(ctx.month, 11);
    assert.equal(ctx.year, 2026);
    assert.match(ctx.todayIso, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(ctx.income, 3000);
    assert.equal(ctx.freeMoney, 2200);
    assert.equal(ctx.totalSpent, 120);
    assert.equal(ctx.balance, 2880);
    assert.equal(ctx.categories.length, 1);
    assert.equal(ctx.categories[0].spent, 120);
    assert.equal(ctx.recentExpenses.length, 1);
    assert.equal(ctx.recentExpenses[0].description, 'Feira');
  });

  it('normalizes matched existing categories vs suggested new categories safely', () => {
    const month = makeSampleMonth();
    const actions = normalizePilaProposedActions(
      [
        {
          type: 'expense',
          description: 'Supermercado Extra',
          amount: 145.9,
          date: '2026-11-18',
          matchedCategoryId: 'cat-market',
        },
        {
          type: 'expense',
          description: 'Uber Viagem',
          amount: 38.5,
          matchedCategoryId: null,
          newCategoryName: 'Transporte',
          newCategoryIcon: 'car',
        },
        {
          type: 'income',
          description: 'Pix Freelance',
          amount: 450,
        },
        {
          type: 'expense',
          description: 'Inválido zero',
          amount: 0,
        },
      ],
      month.categories,
      11,
      2026
    );

    assert.equal(actions.length, 3);
    assert.equal(actions[0].targetCategoryId, 'cat-market');
    assert.equal(actions[1].targetCategoryId, undefined);
    assert.equal(actions[1].proposedCategoryName, 'Transporte');
    assert.equal(actions[1].proposedCategoryIcon, 'car');
    assert.ok((actions[1].proposedCategoryBudget || 0) >= 38.5);
    assert.equal(actions[2].type, 'income');
    assert.match(actions[2].date, /^2026-11-/);
  });

  it('applies confirmed actions creating missing categories once and skipping deselected items', () => {
    const month = makeSampleMonth();
    const confirmed: PilaProposedAction[] = [
      {
        id: 'a1',
        selected: true,
        type: 'expense',
        description: 'Assaí Atacadista',
        amount: 210,
        date: '2026-11-20',
        targetCategoryId: 'cat-market',
      },
      {
        id: 'a2',
        selected: true,
        type: 'expense',
        description: 'Uber Centro',
        amount: 32,
        date: '2026-11-21',
        proposedCategoryName: 'Transporte',
        proposedCategoryIcon: 'car',
        proposedCategoryBudget: 150,
      },
      {
        id: 'a3',
        selected: true,
        type: 'expense',
        description: '99Pop Volta',
        amount: 28,
        date: '2026-11-21',
        proposedCategoryName: 'Transporte',
        proposedCategoryIcon: 'car',
        proposedCategoryBudget: 150,
      },
      {
        id: 'a4',
        selected: true,
        type: 'income',
        description: 'Pix Recebido',
        amount: 500,
        date: '2026-11-22',
      },
      {
        id: 'a5',
        selected: false,
        type: 'expense',
        description: 'Ignorado pelo usuário',
        amount: 99,
        date: '2026-11-22',
        targetCategoryId: 'cat-market',
      },
    ];

    const result = applyPilaProposedActionsToMonth(month, confirmed, 50000);

    assert.equal(result.createdCategoriesCount, 1);
    assert.equal(result.addedExpensesCount, 3);
    assert.equal(result.addedIncomesCount, 1);
    assert.equal(result.nextMonthData.income, 3500);
    assert.equal(result.nextMonthData.categories.length, 2);

    const market = result.nextMonthData.categories.find((c) => c.id === 'cat-market');
    assert.equal(market?.expenses.length, 2);
    assert.equal(market?.expenses[0].description, 'Assaí Atacadista');

    const transport = result.nextMonthData.categories.find((c) => c.name === 'Transporte');
    assert.ok(transport);
    assert.equal(transport?.expenses.length, 2);
    assert.equal(transport?.icon, 'car');
  });

  it('parses negative debit amounts, Brazilian currency strings, and DD/MM dates cleanly', () => {
    const month = makeSampleMonth();
    const actions = normalizePilaProposedActions(
      [
        {
          type: 'expense',
          description: 'Farmácia',
          amount: -45.9 as unknown as number,
          date: '25/11/2026',
          newCategoryName: 'Saúde',
        },
        {
          type: 'expense',
          description: 'Aluguel',
          amount: 'R$ 1.250,75' as unknown as number,
          date: '10/11',
          newCategoryName: 'Moradia',
        },
      ],
      month.categories,
      11,
      2026
    );

    assert.equal(actions.length, 2);
    assert.equal(actions[0].amount, 45.9);
    assert.equal(actions[0].date, '2026-11-25');
    assert.equal(actions[1].amount, 1250.75);
    assert.equal(actions[1].date, '2026-11-10');
  });

  it('normalizes Portuguese action types like despesa, receita, and estorno', () => {
    const month = makeSampleMonth();
    const actions = normalizePilaProposedActions(
      [
        {
          type: 'despesa',
          description: 'Padaria',
          amount: 18.5,
          date: '2026-11-26',
          newCategoryName: 'Alimentação',
        },
        {
          type: 'receita',
          description: 'Freela',
          amount: 350,
          date: '2026-11-26',
        },
        {
          type: 'estorno',
          description: 'Reembolso Uber',
          amount: 12,
          date: '2026-11-26',
          newCategoryName: 'Transporte',
        },
      ],
      month.categories,
      11,
      2026
    );

    assert.equal(actions.length, 3);
    assert.equal(actions[0].type, 'expense');
    assert.equal(actions[1].type, 'income');
    assert.equal(actions[2].type, 'refund');
  });

  it('sanitizes edited and blank descriptions when applying confirmed actions', () => {
    const month = makeSampleMonth();
    const confirmed: PilaProposedAction[] = [
      {
        id: 'e1',
        selected: true,
        type: 'expense',
        description: '   Café Especial Padaria   ',
        amount: 24.5,
        date: '2026-11-26',
        targetCategoryId: 'cat-market',
      },
      {
        id: 'e2',
        selected: true,
        type: 'income',
        description: '   ',
        amount: 100,
        date: '2026-11-26',
      },
    ];

    const result = applyPilaProposedActionsToMonth(month, confirmed, 90000);
    const market = result.nextMonthData.categories.find((c) => c.id === 'cat-market');
    assert.equal(market?.expenses[0].description, 'Café Especial Padaria');
    assert.equal(result.nextMonthData.incomes?.[0].name, 'Entrada do extrato');
  });

  it('strips leaked JSON or guillemet artifacts from AI-suggested category names and descriptions', () => {
    const month = makeSampleMonth();
    const actions = normalizePilaProposedActions(
      [
        {
          type: 'expense',
          description: 'iFood *Burger King», «amount»: 58.9',
          amount: 58.9,
          date: '2026-11-26',
          newCategoryName: 'Alimentação e Delivery», «newCategoryIcon»: «utensils',
          newCategoryIcon: 'utensils',
        },
      ],
      month.categories,
      11,
      2026
    );

    assert.equal(actions.length, 1);
    assert.equal(actions[0].description, 'iFood *Burger King');
    assert.equal(actions[0].proposedCategoryName, 'Alimentação e Delivery');
  });
});
