import { Category, Expense, ExpenseKind, IncomeEntry, MonthData } from '../types/finance';
import { resolveCategoryIconKey } from '../components/CategoryIcon';

export type PilaProposedActionType = 'expense' | 'refund' | 'income';

export interface PilaProposedAction {
  id: string;
  selected: boolean;
  type: PilaProposedActionType;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  /** Existing category ID if matched, or undefined when creating a new category / income */
  targetCategoryId?: string;
  /** Suggested new category info when no existing category matches */
  proposedCategoryName?: string;
  proposedCategoryIcon?: string;
  proposedCategoryBudget?: number;
  reason?: string;
}

export interface PilaMonthContextPayload {
  month: number;
  year: number;
  todayIso: string;
  income: number;
  freeMoney: number;
  totalSpent: number;
  balance: number;
  categories: Array<{
    id: string;
    name: string;
    icon: string;
    kind: 'budget' | 'goal';
    budgeted: number;
    spent: number;
  }>;
  recentExpenses: Array<{
    description: string;
    amount: number;
    date: string;
    categoryName: string;
    kind: 'expense' | 'refund';
  }>;
}

export interface RawGeminiActionInput {
  type?: string;
  description?: string;
  amount?: number;
  date?: string;
  matchedCategoryId?: string | null;
  newCategoryName?: string | null;
  newCategoryIcon?: string | null;
  newCategoryBudget?: number | null;
  reason?: string | null;
}

export function formatLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildPilaChatMonthContext(
  monthData: MonthData,
  freeMoney: number
): PilaMonthContextPayload {
  const categories = (monthData.categories || []).map((cat) => {
    const spent = (cat.expenses || []).reduce((sum, exp) => {
      const val = Number(exp.amount) || 0;
      return exp.kind === 'refund' ? sum - val : sum + val;
    }, 0);
    return {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      kind: (cat.kind === 'goal' ? 'goal' : 'budget') as 'budget' | 'goal',
      budgeted: Number(cat.budgeted) || 0,
      spent: Math.max(0, Math.round(spent * 100) / 100),
    };
  });

  const totalSpent = Math.round(
    categories
      .filter((c) => c.kind !== 'goal')
      .reduce((sum, c) => sum + c.spent, 0) * 100
  ) / 100;
  const income = Number(monthData.income) || 0;
  const balance = Math.round((income - totalSpent) * 100) / 100;

  const recentExpenses = (monthData.categories || [])
    .flatMap((cat) =>
      (cat.expenses || []).map((exp) => ({
        description: exp.description || 'Gasto',
        amount: Math.round((Number(exp.amount) || 0) * 100) / 100,
        date: exp.date || '',
        categoryName: cat.name,
        kind: (exp.kind === 'refund' ? 'refund' : 'expense') as 'expense' | 'refund',
        createdAt: Number(exp.createdAt) || 0,
      }))
    )
    .filter((item) => item.amount > 0)
    .sort((a, b) => (b.date.localeCompare(a.date) || b.createdAt - a.createdAt))
    .slice(0, 8)
    .map(({ createdAt: _createdAt, ...rest }) => rest);

  return {
    month: monthData.month,
    year: monthData.year,
    todayIso: formatLocalIsoDate(),
    income,
    freeMoney: Number(freeMoney) || 0,
    totalSpent,
    balance,
    categories,
    recentExpenses,
  };
}

function parseFlexibleAmount(rawAmount: unknown): { value: number; wasNegative: boolean } {
  if (typeof rawAmount === 'number') {
    if (!Number.isFinite(rawAmount) || rawAmount === 0) return { value: 0, wasNegative: false };
    return {
      value: Math.round(Math.abs(rawAmount) * 100) / 100,
      wasNegative: rawAmount < 0,
    };
  }

  if (typeof rawAmount !== 'string') return { value: 0, wasNegative: false };
  const trimmed = rawAmount.trim();
  if (!trimmed) return { value: 0, wasNegative: false };

  const wasNegative = trimmed.startsWith('-') || /\(\s*R?\$?\s*[\d.,]+\s*\)/.test(trimmed);
  let cleaned = trimmed.replace(/[^\d.,]/g, '');
  if (!cleaned) return { value: 0, wasNegative: false };

  // Handle Brazilian formatting like "1.234,56" or "45,90" vs US "1,234.56" or "45.90"
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  if (lastComma > lastDot) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma && lastComma !== -1) {
    cleaned = cleaned.replace(/,/g, '');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return { value: 0, wasNegative: false };
  return {
    value: Math.round(num * 100) / 100,
    wasNegative,
  };
}

function normalizeDateString(rawDate: string | undefined, month: number, year: number): string {
  const paddedMonth = String(month).padStart(2, '0');
  const trimmed = (rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const brFullMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (brFullMatch) {
    const d = brFullMatch[1].padStart(2, '0');
    const m = brFullMatch[2].padStart(2, '0');
    return `${brFullMatch[3]}-${m}-${d}`;
  }
  const brShortMatch = /^(\d{1,2})\/(\d{1,2})$/.exec(trimmed);
  if (brShortMatch) {
    const d = brShortMatch[1].padStart(2, '0');
    const m = brShortMatch[2].padStart(2, '0');
    return `${year}-${m}-${d}`;
  }
  const now = new Date();
  const isCurrentMonth = now.getMonth() + 1 === month && now.getFullYear() === year;
  const day = isCurrentMonth ? now.getDate() : 1;
  return `${year}-${paddedMonth}-${String(day).padStart(2, '0')}`;
}

function sanitizeAiLabel(raw: unknown, maxLen: number): string {
  const cleaned = String(raw || '')
    .split(/[\r\n»"]|,\s*[«"]?(?:newCategory|matchedCategory|amount|date|type)\b/i)[0]
    .replace(/[«»{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLen).trim();
}

export function normalizePilaProposedActions(
  rawActions: RawGeminiActionInput[] | undefined,
  existingCategories: Category[],
  month: number,
  year: number
): PilaProposedAction[] {
  if (!Array.isArray(rawActions)) return [];

  const categoryById = new Map(existingCategories.map((c) => [c.id, c]));
  const categoryByNormalizedName = new Map(
    existingCategories.map((c) => [c.name.trim().toLowerCase(), c])
  );

  const normalized: PilaProposedAction[] = [];

  rawActions.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const parsedAmount = parseFlexibleAmount((raw as { amount?: unknown }).amount);
    const amount = parsedAmount.value;
    if (!Number.isFinite(amount) || amount <= 0) return;

    const rawType = String(raw.type || 'expense').trim().toLowerCase();
    const isIncomeType =
      rawType === 'income' ||
      rawType === 'receita' ||
      rawType === 'entrada' ||
      rawType === 'renda' ||
      rawType === 'salario' ||
      rawType === 'salário';
    const isRefundType =
      rawType === 'refund' ||
      rawType === 'estorno' ||
      rawType === 'reembolso' ||
      rawType === 'devolucao' ||
      rawType === 'devolução';

    const type: PilaProposedActionType =
      isIncomeType && !parsedAmount.wasNegative
        ? 'income'
        : isRefundType
        ? 'refund'
        : 'expense';

    const description =
      sanitizeAiLabel(raw.description, 80) ||
      (type === 'income' ? 'Entrada do extrato' : 'Lançamento do extrato');

    const date = normalizeDateString(raw.date, month, year);
    const reason = raw.reason ? String(raw.reason).trim().slice(0, 140) : undefined;

    if (type === 'income') {
      normalized.push({
        id: `act-${idx}-${Date.now()}`,
        selected: true,
        type,
        description,
        amount,
        date,
        reason,
      });
      return;
    }

    // Match existing category by ID first, then by exact lowercase name fallback
    let matchedCat =
      raw.matchedCategoryId && categoryById.has(raw.matchedCategoryId)
        ? categoryById.get(raw.matchedCategoryId)
        : undefined;

    const sanitizedNewName = sanitizeAiLabel(raw.newCategoryName, 40);
    if (!matchedCat && sanitizedNewName) {
      matchedCat = categoryByNormalizedName.get(sanitizedNewName.toLowerCase());
    }

    if (matchedCat) {
      normalized.push({
        id: `act-${idx}-${Date.now()}`,
        selected: true,
        type,
        description,
        amount,
        date,
        targetCategoryId: matchedCat.id,
        reason,
      });
      return;
    }

    const cleanNewName = sanitizedNewName || 'Outros Gastos';
    const suggestedBudgetRaw = Number(raw.newCategoryBudget) || 0;
    const suggestedBudget =
      suggestedBudgetRaw >= amount
        ? Math.round(suggestedBudgetRaw * 100) / 100
        : Math.ceil((amount * 1.25) / 10) * 10;

    normalized.push({
      id: `act-${idx}-${Date.now()}`,
      selected: true,
      type,
      description,
      amount,
      date,
      proposedCategoryName: cleanNewName,
      proposedCategoryIcon: resolveCategoryIconKey(String(raw.newCategoryIcon || 'tag')),
      proposedCategoryBudget: suggestedBudget,
      reason,
    });
  });

  return normalized;
}

export interface ApplyPilaActionsResult {
  nextMonthData: MonthData;
  createdCategoriesCount: number;
  addedExpensesCount: number;
  addedIncomesCount: number;
}

/**
 * Pure reducer that applies user-confirmed AI actions to a MonthData snapshot:
 * - Creates missing categories once (deduplicating repeated new category names)
 * - Adds expenses/refunds to matched or newly created categories
 * - Appends income entries and recalculates total month income
 */
export function applyPilaProposedActionsToMonth(
  prev: MonthData,
  actions: PilaProposedAction[],
  nowTimestamp: number = Date.now()
): ApplyPilaActionsResult {
  const confirmed = actions.filter((a) => a.selected && a.amount > 0);
  if (confirmed.length === 0) {
    return {
      nextMonthData: prev,
      createdCategoriesCount: 0,
      addedExpensesCount: 0,
      addedIncomesCount: 0,
    };
  }

  let nextCategories: Category[] = (prev.categories || []).map((c) => ({
    ...c,
    expenses: [...(c.expenses || [])],
  }));
  let nextIncomes: IncomeEntry[] = [...(prev.incomes || [])];

  // Preserve base income entry if user previously only had direct scalar income
  if (nextIncomes.length === 0 && (prev.income || 0) > 0 && confirmed.some((a) => a.type === 'income')) {
    const paddedMonth = String(prev.month).padStart(2, '0');
    nextIncomes.push({
      id: `inc-base-${nowTimestamp}`,
      name: 'Renda anterior',
      amount: prev.income,
      date: `${prev.year}-${paddedMonth}-01`,
      createdAt: nowTimestamp - 1000,
    });
  }

  const createdCategoryIdByName = new Map<string, string>();
  let createdCategoriesCount = 0;
  let addedExpensesCount = 0;
  let addedIncomesCount = 0;

  confirmed.forEach((action, index) => {
    const ts = nowTimestamp + index;
    const cleanAmount = Math.round(action.amount * 100) / 100;
    const cleanDescription =
      String(action.description || '').trim().slice(0, 80) ||
      (action.type === 'income' ? 'Entrada do extrato' : 'Lançamento');

    if (action.type === 'income') {
      nextIncomes = [
        {
          id: `inc-ai-${ts}-${index}`,
          name: cleanDescription,
          amount: cleanAmount,
          date: action.date,
          createdAt: ts,
        },
        ...nextIncomes,
      ];
      addedIncomesCount += 1;
      return;
    }

    // Expense or refund
    const kind: ExpenseKind = action.type === 'refund' ? 'refund' : 'expense';
    let targetCategory = action.targetCategoryId
      ? nextCategories.find((c) => c.id === action.targetCategoryId)
      : undefined;

    if (!targetCategory) {
      const catName = (action.proposedCategoryName || 'Outros Gastos').trim();
      const lookupKey = catName.toLowerCase();

      // Check existing categories by case-insensitive name too
      targetCategory = nextCategories.find((c) => c.name.trim().toLowerCase() === lookupKey);

      if (!targetCategory) {
        const alreadyCreatedId = createdCategoryIdByName.get(lookupKey);
        if (alreadyCreatedId) {
          targetCategory = nextCategories.find((c) => c.id === alreadyCreatedId);
        }
      }

      if (!targetCategory) {
        const newCatId = `cat-ai-${ts}-${index}`;
        const defaultBudget =
          action.proposedCategoryBudget && action.proposedCategoryBudget > 0
            ? action.proposedCategoryBudget
            : Math.ceil((cleanAmount * 1.2) / 10) * 10;

        const created: Category = {
          id: newCatId,
          name: catName,
          budgeted: Math.round(defaultBudget * 100) / 100,
          icon: resolveCategoryIconKey(action.proposedCategoryIcon || 'tag'),
          color: 'text-zinc-200',
          kind: 'budget',
          expenses: [],
        };
        nextCategories = [...nextCategories, created];
        createdCategoryIdByName.set(lookupKey, newCatId);
        createdCategoriesCount += 1;
        targetCategory = created;
      } else if (
        createdCategoryIdByName.has(lookupKey) &&
        action.type === 'expense'
      ) {
        // Ensure newly auto-created category budget accommodates stacked items from same statement
        const currentTotalSpent = targetCategory.expenses.reduce(
          (sum, e) => (e.kind === 'refund' ? sum - e.amount : sum + e.amount),
          0
        );
        const needed = currentTotalSpent + cleanAmount;
        if (needed > targetCategory.budgeted) {
          targetCategory.budgeted = Math.ceil((needed * 1.15) / 10) * 10;
        }
      }
    }

    const newExpense: Expense = {
      id: `exp-ai-${ts}-${index}`,
      amount: cleanAmount,
      description: cleanDescription,
      date: action.date,
      createdAt: ts,
      ...(kind === 'refund' ? { kind: 'refund' as const } : {}),
    };

    targetCategory.expenses = [newExpense, ...targetCategory.expenses];
    addedExpensesCount += 1;
  });

  const nextTotalIncome =
    addedIncomesCount > 0
      ? nextIncomes.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
      : prev.income;

  return {
    nextMonthData: {
      ...prev,
      income: Math.round(nextTotalIncome * 100) / 100,
      incomes: nextIncomes,
      categories: nextCategories,
      updatedAt: new Date(nowTimestamp).toISOString(),
    },
    createdCategoriesCount,
    addedExpensesCount,
    addedIncomesCount,
  };
}
