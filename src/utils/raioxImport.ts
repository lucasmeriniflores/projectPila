import { Category, CreditCard, Expense, IncomeEntry, MonthData } from '../types/finance';
import {
  MONTH_NAMES,
  createDefaultSpendingCategories,
  createEmptyMonthData,
  resolveMonthPartsFromIsoDate,
} from './finance';
import { computeInvoiceMonthKey } from './creditCards';

export interface RaioxImportEntry {
  id: string;
  selected: boolean;
  type: 'expense' | 'income' | 'refund';
  description: string;
  amount: number;
  date: string;
  suggestedCategory: string;
  suggestedIcon?: string;
  categoryId?: string;
  cardId?: string; // undefined -> use batch targetCard; '' -> cash/account; 'card-id' -> specific card
  isRecurringCandidate?: boolean;
}

export function remapDateToMonthYear(
  dateIso: string,
  targetMonth: number,
  targetYear: number
): string {
  const safeMonth = Math.min(12, Math.max(1, Math.round(targetMonth) || 1));
  const safeYear = Math.min(2100, Math.max(2000, Math.round(targetYear) || new Date().getFullYear()));
  const base = (dateIso || '').split('T')[0].trim();
  const match = /^\d{4}-\d{2}-(\d{2})$/.exec(base);
  const rawDay = match ? parseInt(match[1], 10) : 1;
  const maxDay = new Date(safeYear, safeMonth, 0).getDate();
  const clampedDay = Math.max(1, Math.min(maxDay, rawDay || 1));
  return `${safeYear}-${String(safeMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function normalizeAiRaioxDate(
  rawDate: unknown,
  fallbackMonth: number,
  fallbackYear: number,
  statementMonth?: number | null,
  statementYear?: number | null
): string {
  const str = typeof rawDate === 'string' ? rawDate.split('T')[0].trim() : '';
  const hasValidStatementPeriod =
    typeof statementMonth === 'number' &&
    statementMonth >= 1 &&
    statementMonth <= 12;
  const effectiveYear =
    typeof statementYear === 'number' && statementYear >= 2000 && statementYear <= 2100
      ? statementYear
      : fallbackYear;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!isoMatch) {
    if (hasValidStatementPeriod) {
      return `${effectiveYear}-${String(statementMonth).padStart(2, '0')}-01`;
    }
    return `${fallbackYear}-${String(fallbackMonth).padStart(2, '0')}-01`;
  }

  const parsedYear = parseInt(isoMatch[1], 10);
  const parsedMonth = parseInt(isoMatch[2], 10);
  const parsedDay = isoMatch[3];

  // Guard against AI leaking the currently viewed month (e.g. December) into a June statement
  if (
    hasValidStatementPeriod &&
    statementMonth !== fallbackMonth &&
    parsedMonth === fallbackMonth &&
    parsedYear === fallbackYear
  ) {
    return remapDateToMonthYear(`${effectiveYear}-${String(statementMonth).padStart(2, '0')}-${parsedDay}`, statementMonth!, effectiveYear);
  }

  return `${isoMatch[1]}-${isoMatch[2]}-${parsedDay}`;
}

export interface RaioxTargetMonthSummary {
  month: number;
  year: number;
  key: string;
  label: string;
  count: number;
}

export function summarizeRaioxTargetMonths(
  items: RaioxImportEntry[],
  fallbackMonth: number,
  fallbackYear: number
): RaioxTargetMonthSummary[] {
  const byKey = new Map<string, RaioxTargetMonthSummary>();

  for (const item of items) {
    if (!item.selected || item.amount <= 0) continue;
    const parts = resolveMonthPartsFromIsoDate(item.date, fallbackMonth, fallbackYear);
    const existing = byKey.get(parts.key);
    if (existing) {
      existing.count += 1;
    } else {
      const monthName = MONTH_NAMES[parts.month - 1] || String(parts.month).padStart(2, '0');
      byKey.set(parts.key, {
        month: parts.month,
        year: parts.year,
        key: parts.key,
        label: `${monthName} de ${parts.year}`,
        count: 1,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.key.localeCompare(b.key));
}

export function formatRaioxImportFeedback(
  importedCount: number,
  targetMonths: RaioxTargetMonthSummary[]
): string {
  const itemLabel = importedCount === 1 ? 'lançamento importado' : 'lançamentos importados';
  if (targetMonths.length === 0) {
    return `${importedCount} ${itemLabel}!`;
  }
  if (targetMonths.length === 1) {
    return `${importedCount} ${itemLabel} para ${targetMonths[0].label}!`;
  }
  if (targetMonths.length === 2) {
    return `${importedCount} ${itemLabel} para ${targetMonths[0].label} e ${targetMonths[1].label}!`;
  }
  return `${importedCount} ${itemLabel} distribuídos em ${targetMonths.length} meses!`;
}

export interface ApplyRaioxImportOptions {
  months: Record<string, MonthData>;
  items: RaioxImportEntry[];
  sourceCategories: Category[];
  creditCards?: CreditCard[];
  targetCard?: CreditCard;
  forcedInvoiceMonthKey?: string;
  fallbackMonth: number;
  fallbackYear: number;
  nowTs?: number;
}

/**
 * Routes each selected Raio-X item into its true transaction month (`YYYY-MM`)
 * instead of forcing everything into the currently viewed month.
 */
export function applyRaioxItemsToMonths({
  months,
  items,
  sourceCategories,
  creditCards = [],
  targetCard,
  forcedInvoiceMonthKey,
  fallbackMonth,
  fallbackYear,
  nowTs = Date.now(),
}: ApplyRaioxImportOptions): {
  months: Record<string, MonthData>;
  importedCount: number;
  targetMonths: RaioxTargetMonthSummary[];
} {
  const selected = items.filter((item) => item.selected && item.amount > 0);
  if (selected.length === 0) {
    return { months, importedCount: 0, targetMonths: [] };
  }

  const cardsById = new Map<string, CreditCard>();
  for (const c of creditCards) {
    cardsById.set(c.id, c);
  }
  if (targetCard) {
    cardsById.set(targetCard.id, targetCard);
  }

  const sourceCategoryById = new Map<string, Category>();
  for (const cat of sourceCategories) {
    sourceCategoryById.set(cat.id, cat);
  }

  const groupedByMonth = new Map<
    string,
    { month: number; year: number; items: RaioxImportEntry[] }
  >();

  for (const item of selected) {
    const parts = resolveMonthPartsFromIsoDate(item.date, fallbackMonth, fallbackYear);
    const bucket = groupedByMonth.get(parts.key);
    if (bucket) {
      bucket.items.push(item);
    } else {
      groupedByMonth.set(parts.key, {
        month: parts.month,
        year: parts.year,
        items: [item],
      });
    }
  }

  const nextMonths: Record<string, MonthData> = { ...months };
  const nowIso = new Date(nowTs).toISOString();
  let globalIdx = 0;

  for (const [targetKey, group] of groupedByMonth.entries()) {
    const existingMonth = nextMonths[targetKey] || {
      ...createEmptyMonthData(group.month, group.year, 0),
      categories: createDefaultSpendingCategories(nowTs + globalIdx),
    };

    let nextIncomes: IncomeEntry[] = [...(existingMonth.incomes || [])];
    let nextDirect: Expense[] = [...(existingMonth.directExpenses || [])];
    const nextCategories: Category[] = (existingMonth.categories || []).map((cat) => ({
      ...cat,
      expenses: [...(cat.expenses || [])],
    }));

    let incomeAdded = false;

    for (const item of group.items) {
      const idx = globalIdx++;
      const ts = nowTs + idx;
      const parts = resolveMonthPartsFromIsoDate(item.date, group.month, group.year);
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test((item.date || '').split('T')[0].trim())
        ? item.date.split('T')[0].trim()
        : `${parts.key}-01`;

      if (item.type === 'income') {
        if (!incomeAdded && nextIncomes.length === 0 && (existingMonth.income || 0) > 0) {
          nextIncomes.push({
            id: `inc-base-${ts}`,
            name: 'Renda anterior',
            amount: existingMonth.income,
            date: `${parts.key}-01`,
            createdAt: ts - 1,
          });
        }
        nextIncomes = [
          {
            id: `inc-rx-${ts}-${idx}`,
            name: item.description,
            amount: item.amount,
            date: safeDate,
            createdAt: ts,
          },
          ...nextIncomes,
        ];
        incomeAdded = true;
        continue;
      }

      const resolvedCard =
        item.cardId !== undefined
          ? item.cardId
            ? cardsById.get(item.cardId)
            : undefined
          : targetCard;

      const invoiceMonthKey = resolvedCard
        ? forcedInvoiceMonthKey || computeInvoiceMonthKey(safeDate, resolvedCard.closingDay)
        : undefined;

      const newExp: Expense = {
        id: `exp-rx-${ts}-${idx}`,
        amount: item.amount,
        description: item.description,
        date: safeDate,
        createdAt: ts,
        ...(item.type === 'refund' ? { kind: 'refund' as const } : {}),
        ...(resolvedCard ? { cardId: resolvedCard.id } : {}),
        ...(invoiceMonthKey ? { invoiceMonthKey } : {}),
      };

      let targetCat: Category | undefined;
      if (item.categoryId) {
        targetCat = nextCategories.find((c) => c.id === item.categoryId);

        if (!targetCat) {
          const sourceCat = sourceCategoryById.get(item.categoryId);
          if (sourceCat) {
            const normalizedSourceName = sourceCat.name.trim().toLowerCase();
            targetCat = nextCategories.find(
              (c) => c.kind !== 'goal' && c.name.trim().toLowerCase() === normalizedSourceName
            );

            if (!targetCat && sourceCat.kind !== 'goal') {
              const clonedCat: Category = {
                id: `cat-rx-${ts}-${idx}`,
                name: sourceCat.name,
                budgeted: sourceCat.budgeted,
                icon: sourceCat.icon,
                color: sourceCat.color,
                kind: 'budget',
                expenses: [],
              };
              nextCategories.push(clonedCat);
              targetCat = clonedCat;
            }
          }
        }
      }

      if (targetCat) {
        targetCat.expenses = [newExp, ...(targetCat.expenses || [])];
      } else {
        nextDirect = [newExp, ...nextDirect];
      }
    }

    const totalIncome = incomeAdded
      ? nextIncomes.reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
      : existingMonth.income;

    nextMonths[targetKey] = {
      ...existingMonth,
      income: totalIncome,
      incomes: nextIncomes,
      categories: nextCategories,
      directExpenses: nextDirect,
      updatedAt: nowIso,
    };
  }

  return {
    months: nextMonths,
    importedCount: selected.length,
    targetMonths: summarizeRaioxTargetMonths(selected, fallbackMonth, fallbackYear),
  };
}
