import {
  AppData,
  Category,
  CreditCard,
  Expense,
  ExpenseKind,
  IncomeEntry,
  MonthData,
  MonthSummary,
  RecurringTemplate,
} from '../types/finance';
import { computeInvoiceMonthKey } from './creditCards';
import {
  compactAppDataForStorage,
  hydrateAppDataFromStorage,
  IDB_OVERFLOW_FLAG_KEY,
  saveOverflowAppDataToIDB,
  trimMonthsForLocalFallback,
} from './storageOptimization';

export const STORAGE_KEY = 'sempila_app_data_v1';
export const LEGACY_STORAGE_KEY = 'minhas_financas_app_data_v1';
export const DEFAULT_CATEGORIES_SEEDED_KEY = 'sempila_default_cats_seeded_v1';

export const DEFAULT_SPENDING_CATEGORIES: ReadonlyArray<{
  name: string;
  icon: string;
  color: string;
}> = [
  { name: 'Comida', icon: 'utensils', color: '#10b981' },
  { name: 'Mercado', icon: 'shopping-cart', color: '#3b82f6' },
  { name: 'Transporte', icon: 'car', color: '#06b6d4' },
  { name: 'Lazer', icon: 'wine', color: '#8b5cf6' },
  { name: 'Moradia', icon: 'home', color: '#f59e0b' },
  { name: 'Saúde', icon: 'pill', color: '#ef4444' },
  { name: 'Outros', icon: 'tag', color: '#71717a' },
];

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const SHORT_MONTH_NAMES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a number as Brazilian Real (BRL) currency
 * Example: 2000 -> "R$ 2.000,00"
 */
export function formatBRL(value: number): string {
  if (isNaN(value)) return 'R$ 0,00';
  return BRL_FORMATTER.format(value);
}

/**
 * Fast ISO date string ("YYYY-MM-DD" or ISO timestamp) -> "DD/MM/YYYY" formatter
 * without allocating Date + Intl.DateTimeFormat per row.
 */
export function formatShortBRDate(rawDate?: string): string {
  if (!rawDate) return '';
  const base = rawDate.split('T')[0].trim();
  if (base.length === 10 && base[4] === '-' && base[7] === '-') {
    return `${base.slice(8, 10)}/${base.slice(5, 7)}/${base.slice(0, 4)}`;
  }
  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/**
 * Parses user input string to number. Handles both "1.500,50", "1500.50", "1500", etc.
 */
export function parseBRL(input: string | number): number {
  if (typeof input === 'number') return isNaN(input) ? 0 : input;
  if (!input) return 0;
  
  const clean = input
    .replace(/[R$\s]/g, '')
    .trim();
  
  if (!clean) return 0;

  // If format is like 1.234,56 (BR format)
  if (clean.includes(',') && clean.includes('.')) {
    const normalized = clean.replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  }
  
  // If format has only comma: 1234,56
  if (clean.includes(',')) {
    const normalized = clean.replace(',', '.');
    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  }

  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Creates month key string e.g. "2026-10"
 */
export function getMonthKey(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Extracts { month, year, key } from an ISO date ("YYYY-MM-DD"), falling back cleanly if invalid.
 */
export function resolveMonthPartsFromIsoDate(
  rawDate: string | undefined,
  fallbackMonth: number,
  fallbackYear: number
): { month: number; year: number; key: string } {
  const clean = (rawDate || '').split('T')[0].trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    if (year >= 1970 && year <= 2200 && month >= 1 && month <= 12) {
      return { month, year, key: getMonthKey(month, year) };
    }
  }
  return {
    month: fallbackMonth,
    year: fallbackYear,
    key: getMonthKey(fallbackMonth, fallbackYear),
  };
}

export function parseMonthKey(key: string): { month: number; year: number } {
  const [yearStr, monthStr] = key.split('-');
  return {
    year: parseInt(yearStr, 10),
    month: parseInt(monthStr, 10),
  };
}

export function getPreviousMonth(month: number, year: number): { month: number; year: number } {
  if (month === 1) {
    return { month: 12, year: year - 1 };
  }
  return { month: month - 1, year };
}

export function getNextMonth(month: number, year: number): { month: number; year: number } {
  if (month === 12) {
    return { month: 1, year: year + 1 };
  }
  return { month: month + 1, year };
}

/**
 * Returns signed expense amount (+amount for regular expenses, -amount for category refunds)
 */
export function getExpenseSignedAmount(exp: Pick<Expense, 'amount' | 'kind'>): number {
  const amount = Number(exp.amount) || 0;
  return exp.kind === 'refund' ? -amount : amount;
}

/**
 * Calculates financial summary for a month
 */
export function calculateMonthSummary(monthData: MonthData): MonthSummary {
  const entriesTotal = (monthData.incomes || []).reduce(
    (acc, inc) => acc + (Number(inc.amount) || 0),
    0
  );
  // Se houver entradas registradas de dinheiro que entrou, a renda do mês reflete essas entradas
  const income =
    monthData.incomes && monthData.incomes.length > 0
      ? entriesTotal
      : Number(monthData.income) || 0;

  let totalBudgeted = 0;
  let totalSpent = 0;
  let cashSpent = 0;
  let directSpent = 0;
  let creditCardSpent = 0;
  let totalSavedGoals = 0;

  for (const exp of monthData.directExpenses || []) {
    const signed = getExpenseSignedAmount(exp);
    directSpent += signed;
    totalSpent += signed;
    if (exp.cardId) {
      creditCardSpent += signed;
    } else {
      cashSpent += signed;
    }
  }

  const categoriesSummary = (monthData.categories || []).map((cat) => {
    const isGoal = cat.kind === 'goal';
    const budgeted = Number(cat.budgeted) || 0;
    let spent = 0;
    for (const exp of cat.expenses || []) {
      const signed = getExpenseSignedAmount(exp);
      spent += signed;
      if (!isGoal) {
        if (exp.cardId) {
          creditCardSpent += signed;
        } else {
          cashSpent += signed;
        }
      }
    }
    const remaining = budgeted - spent;
    const rawPercentage = budgeted > 0 ? (spent / budgeted) * 100 : spent > 0 ? 100 : 0;
    const isOverBudget = isGoal ? false : spent > budgeted;

    totalBudgeted += budgeted;
    if (isGoal) {
      totalSavedGoals += Math.max(0, spent);
    } else {
      totalSpent += spent;
    }

    return {
      category: cat,
      spent,
      remaining,
      percentage: Math.max(0, Math.min(rawPercentage, 100)),
      isOverBudget,
    };
  });

  const freeMoney = income - totalBudgeted;
  const totalRemaining = income - totalSpent - totalSavedGoals;

  return {
    income,
    totalBudgeted,
    freeMoney,
    totalSpent,
    cashSpent,
    directSpent,
    creditCardSpent,
    totalSavedGoals,
    totalRemaining,
    categoriesSummary,
  };
}

/**
 * Initial example data according to user specification
 * Uses clean icon keys and minimalist neutral styling
 */
export function createExampleMonthData(month: number, year: number): MonthData {
  return {
    month,
    year,
    income: 2000,
    categories: [
      {
        id: 'cat-assinaturas',
        name: 'Assinaturas',
        budgeted: 300,
        icon: 'smartphone',
        expenses: [],
      },
      {
        id: 'cat-cabelo',
        name: 'Cabelo',
        budgeted: 60,
        icon: 'scissors',
        expenses: [],
      },
      {
        id: 'cat-roles',
        name: 'Rolês',
        budgeted: 400,
        icon: 'wine',
        expenses: [],
      },
      {
        id: 'cat-investimentos',
        name: 'Investimentos',
        budgeted: 300,
        icon: 'trending-up',
        expenses: [],
      },
      {
        id: 'cat-moto',
        name: 'Moto',
        budgeted: 500,
        icon: 'bike',
        expenses: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Creates empty month data
 */
export function createEmptyMonthData(month: number, year: number, income: number = 0): MonthData {
  return {
    month,
    year,
    income,
    incomes: [],
    categories: [],
    directExpenses: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Pre-creates ready-to-use default spending categories without fixed limits (budgeted: 0)
 */
export function createDefaultSpendingCategories(seedTs: number = Date.now()): Category[] {
  return DEFAULT_SPENDING_CATEGORIES.map((preset, idx) => ({
    id: `cat-def-${idx}-${seedTs}`,
    name: preset.name,
    budgeted: 0,
    icon: preset.icon,
    color: preset.color,
    kind: 'budget',
    expenses: [],
  }));
}

/**
 * Ensures a MonthData has default spending categories if it has none yet (preserving any Cofrinho/goal categories)
 */
export function ensureDefaultSpendingCategoriesInMonth(
  monthData: MonthData,
  seedTs: number = Date.now()
): { monthData: MonthData; changed: boolean } {
  const existingCats = monthData.categories || [];
  const hasSpendingCategories = existingCats.some((c) => c.kind !== 'goal');
  if (hasSpendingCategories) {
    return { monthData, changed: false };
  }
  const defaults = createDefaultSpendingCategories(seedTs);
  return {
    changed: true,
    monthData: {
      ...monthData,
      categories: [...defaults, ...existingCats],
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Copies categories from a previous month into target month data without expenses
 */
export function copyCategoriesFromPreviousMonth(
  previousData: MonthData,
  targetMonth: number,
  targetYear: number,
  existingIncome?: number
): MonthData {
  const clonedCategories: Category[] = previousData.categories.map((c) => ({
    id: `cat-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    name: c.name,
    budgeted: c.budgeted,
    icon: c.icon,
    color: c.color,
    ...(c.kind ? { kind: c.kind } : {}),
    ...(c.goalTarget !== undefined ? { goalTarget: c.goalTarget } : {}),
    ...(c.goalInitialAmount !== undefined ? { goalInitialAmount: c.goalInitialAmount } : {}),
    expenses: [], // Reset expenses for new month
  }));

  return {
    month: targetMonth,
    year: targetYear,
    income: existingIncome !== undefined && existingIncome > 0 ? existingIncome : previousData.income,
    incomes: [],
    categories: clonedCategories,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * LocalStorage load - Starts with completely clean state (no money, no categories)
 */
export function loadAppData(): AppData {
  if (typeof window === 'undefined') {
    return { version: 2, months: {} };
  }

  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        raw = legacy;
      }
    }

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const currentKey = getMonthKey(currentMonth, currentYear);

    if (!raw) {
      // First time user: initialize clean with 0 income and default pre-created categories (no limits)
      const cleanMonth: MonthData = {
        ...createEmptyMonthData(currentMonth, currentYear, 0),
        categories: createDefaultSpendingCategories(),
      };
      const initialAppData: AppData = {
        version: 2,
        months: {
          [currentKey]: cleanMonth,
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialAppData));
      localStorage.setItem(DEFAULT_CATEGORIES_SEEDED_KEY, 'true');
      return initialAppData;
    }

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.months) {
      // If data is from old version 1, reset to clean state with default categories
      if (!parsed.version || parsed.version < 2) {
        const cleanMonth: MonthData = {
          ...createEmptyMonthData(currentMonth, currentYear, 0),
          categories: createDefaultSpendingCategories(),
        };
        const resetAppData: AppData = {
          version: 2,
          months: {
            [currentKey]: cleanMonth,
          },
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(resetAppData));
        localStorage.setItem(DEFAULT_CATEGORIES_SEEDED_KEY, 'true');
        return resetAppData;
      }
      const hydrated = hydrateAppDataFromStorage(parsed as AppData);
      if (localStorage.getItem(DEFAULT_CATEGORIES_SEEDED_KEY) !== 'true') {
        const baseMonth =
          hydrated.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
        const seeded = ensureDefaultSpendingCategoriesInMonth(baseMonth);
        localStorage.setItem(DEFAULT_CATEGORIES_SEEDED_KEY, 'true');
        if (seeded.changed) {
          const updated: AppData = {
            ...hydrated,
            months: {
              ...hydrated.months,
              [currentKey]: seeded.monthData,
            },
          };
          saveAppData(updated);
          return updated;
        }
      }
      return hydrated;
    }
  } catch (err) {
    console.error('Failed to parse localStorage data:', err);
  }

  const now = new Date();
  const currentKey = getMonthKey(now.getMonth() + 1, now.getFullYear());
  return {
    version: 2,
    months: {
      [currentKey]: {
        ...createEmptyMonthData(now.getMonth() + 1, now.getFullYear(), 0),
        categories: createDefaultSpendingCategories(),
      },
    },
  };
}

/**
 * LocalStorage save with Compaction, Quota Protection, and IndexedDB Overflow
 */
export function saveAppData(data: AppData): void {
  if (typeof window === 'undefined') return;
  const compacted = compactAppDataForStorage(data, { stripAvatar: true });
  const serialized = JSON.stringify(compacted);

  try {
    localStorage.setItem(STORAGE_KEY, serialized);
    if (localStorage.getItem(IDB_OVERFLOW_FLAG_KEY) === '1') {
      localStorage.removeItem(IDB_OVERFLOW_FLAG_KEY);
    }
    // Proactively mirror large datasets (> 256 KB) into IndexedDB as an extra safety net
    if (serialized.length > 256 * 1024) {
      void saveOverflowAppDataToIDB(compacted);
    }
  } catch (err) {
    console.warn('Failed to save to localStorage, spilling to IndexedDB & compacting:', err);
    // 1. Spill full compacted dataset to IndexedDB first
    void saveOverflowAppDataToIDB(compacted).then((savedToIDB) => {
      if (savedToIDB) {
        try {
          localStorage.setItem(IDB_OVERFLOW_FLAG_KEY, '1');
        } catch {
          // ignore
        }
      }
    });

    // 2. Free oversized custom avatar from profile key if present, then retry localStorage
    try {
      const profileRaw = localStorage.getItem('sempila_user_profile_v1');
      if (profileRaw) {
        const parsed = JSON.parse(profileRaw);
        if (parsed?.customAvatarUrl) {
          delete parsed.customAvatarUrl;
          parsed.avatarId = 'avatar-1';
          localStorage.setItem('sempila_user_profile_v1', JSON.stringify(parsed));
        }
      }
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // 3. If still over localStorage quota, store recent 3 months as fast-boot cache in localStorage
      // while full history stays safely in IndexedDB.
      try {
        const recentCache = trimMonthsForLocalFallback(compacted, 3);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(recentCache));
        localStorage.setItem(IDB_OVERFLOW_FLAG_KEY, '1');
      } catch (criticalErr) {
        console.error('Critical failure saving localStorage fallback:', criticalErr);
      }
    }
  }
}

/**
 * JSON Export (compacts redundant fields and minifies large multi-year backups)
 */
export function exportDataAsJSON(data: AppData): string {
  const compacted = compactAppDataForStorage(data, { stripAvatar: false });
  const monthCount = Object.keys(compacted.months || {}).length;
  const compactJson = JSON.stringify(compacted);
  if (monthCount > 12 || compactJson.length > 256 * 1024) {
    return compactJson;
  }
  return JSON.stringify(compacted, null, 2);
}

/**
 * JSON Import validation
 */
export function validateAndParseImportJSON(jsonText: string): {
  success: boolean;
  data?: AppData;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { success: false, error: 'O arquivo JSON não contém um objeto válido.' };
    }

    if (!parsed.months || typeof parsed.months !== 'object') {
      return { success: false, error: 'Estrutura inválida: campo "months" não encontrado.' };
    }

    // Basic structure validation
    for (const [key, month] of Object.entries(parsed.months)) {
      const m = month as MonthData;
      if (typeof m.month !== 'number' || typeof m.year !== 'number' || !Array.isArray(m.categories)) {
        return { success: false, error: `Dados corrompidos no mês ${key}.` };
      }
    }

    const appData = hydrateAppDataFromStorage({
      version: parsed.version || 2,
      months: parsed.months,
      ...(Array.isArray(parsed.recurringTemplates)
        ? { recurringTemplates: parsed.recurringTemplates }
        : {}),
      ...(Array.isArray(parsed.creditCards)
        ? { creditCards: parsed.creditCards }
        : {}),
      ...(parsed.paidInvoices && typeof parsed.paidInvoices === 'object'
        ? { paidInvoices: parsed.paidInvoices }
        : {}),
      profile: parsed.profile,
    });

    return { success: true, data: appData };
  } catch (e: any) {
    return { success: false, error: `Erro ao ler arquivo: ${e.message}` };
  }
}

export interface CalendarSearchTotals {
  totalEarned: number;
  totalSpent: number;
  totalSaved: number;
  earnedCount: number;
  spentCount: number;
  savedCount: number;
  net: number;
}

/**
 * Calculates total income, total expenses, total saved (Cofrinho), counts, and net balance
 * for filtered calendar search items. Goal (Cofrinho) deposits are kept separate from spending.
 */
export function calculateCalendarSearchTotals(
  items: Array<{ type: 'income' | 'expense' | 'refund' | 'goal'; amount: number }>
): CalendarSearchTotals {
  let totalEarned = 0;
  let totalSpent = 0;
  let totalSaved = 0;
  let earnedCount = 0;
  let spentCount = 0;
  let savedCount = 0;

  for (const item of items) {
    if (item.type === 'income' || item.type === 'refund') {
      totalEarned += item.amount;
      earnedCount += 1;
    } else if (item.type === 'goal') {
      totalSaved += item.amount;
      savedCount += 1;
    } else {
      totalSpent += item.amount;
      spentCount += 1;
    }
  }

  return {
    totalEarned,
    totalSpent,
    totalSaved,
    earnedCount,
    spentCount,
    savedCount,
    net: totalEarned - totalSpent,
  };
}

export interface CalendarDaysStats {
  daysInMonth: number;
  daysWithSpending: number;
  daysWithoutSpending: number;
  daysWithIncome: number;
  daysWithSaving: number;
  peakSpendingDay: number | null;
  peakSpendingAmount: number;
  peakSavingDay: number | null;
  peakSavingAmount: number;
  totalSpent: number;
  totalSaved: number;
  dailyAverageOnSpendingDays: number;
}

/**
 * Computes day-level activity statistics for a month's calendar view.
 * Goal (Cofrinho) deposits are tracked separately from spending so investments/savings
 * never inflate daily spending or peak spending day.
 */
export function calculateCalendarDaysStats(monthData: MonthData): CalendarDaysStats {
  const daysInMonth = new Date(monthData.year, monthData.month, 0).getDate();
  const monthPrefix = `${monthData.year}-${String(monthData.month).padStart(2, '0')}-`;

  const rawSpentByDay = new Map<number, number>();
  const rawSavedByDay = new Map<number, number>();

  for (const exp of monthData.directExpenses || []) {
    const rawDate = exp.date ? exp.date.split('T')[0].trim() : '';
    if (!rawDate.startsWith(monthPrefix)) continue;
    const day = parseInt(rawDate.split('-')[2], 10);
    if (isNaN(day) || day < 1 || day > daysInMonth) continue;
    const signedAmount = getExpenseSignedAmount(exp);
    if (signedAmount !== 0) {
      rawSpentByDay.set(day, (rawSpentByDay.get(day) || 0) + signedAmount);
    }
  }

  for (const cat of monthData.categories || []) {
    const isGoal = cat.kind === 'goal';
    const targetMap = isGoal ? rawSavedByDay : rawSpentByDay;
    for (const exp of cat.expenses || []) {
      const rawDate = exp.date ? exp.date.split('T')[0].trim() : '';
      if (!rawDate.startsWith(monthPrefix)) continue;
      const day = parseInt(rawDate.split('-')[2], 10);
      if (isNaN(day) || day < 1 || day > daysInMonth) continue;
      const signedAmount = getExpenseSignedAmount(exp);
      if (signedAmount !== 0) {
        targetMap.set(day, (targetMap.get(day) || 0) + signedAmount);
      }
    }
  }

  const spentByDay = new Map<number, number>();
  let totalSpent = 0;
  for (const [day, net] of rawSpentByDay.entries()) {
    if (net > 0) {
      spentByDay.set(day, net);
      totalSpent += net;
    }
  }

  const savedByDay = new Map<number, number>();
  let totalSaved = 0;
  for (const [day, net] of rawSavedByDay.entries()) {
    if (net > 0) {
      savedByDay.set(day, net);
      totalSaved += net;
    }
  }

  const incomeDaysSet = new Set<number>();
  for (const inc of monthData.incomes || []) {
    const rawDate = inc.date ? inc.date.split('T')[0].trim() : '';
    if (!rawDate.startsWith(monthPrefix)) continue;
    const day = parseInt(rawDate.split('-')[2], 10);
    if (!isNaN(day) && day >= 1 && day <= daysInMonth && (Number(inc.amount) || 0) > 0) {
      incomeDaysSet.add(day);
    }
  }

  let peakSpendingDay: number | null = null;
  let peakSpendingAmount = 0;

  for (const [day, amount] of spentByDay.entries()) {
    if (amount > peakSpendingAmount) {
      peakSpendingAmount = amount;
      peakSpendingDay = day;
    }
  }

  let peakSavingDay: number | null = null;
  let peakSavingAmount = 0;

  for (const [day, amount] of savedByDay.entries()) {
    if (amount > peakSavingAmount) {
      peakSavingAmount = amount;
      peakSavingDay = day;
    }
  }

  const daysWithSpending = spentByDay.size;

  return {
    daysInMonth,
    daysWithSpending,
    daysWithoutSpending: Math.max(0, daysInMonth - daysWithSpending),
    daysWithIncome: incomeDaysSet.size,
    daysWithSaving: savedByDay.size,
    peakSpendingDay,
    peakSpendingAmount,
    peakSavingDay,
    peakSavingAmount,
    totalSpent,
    totalSaved,
    dailyAverageOnSpendingDays: daysWithSpending > 0 ? totalSpent / daysWithSpending : 0,
  };
}

function escapeCSVField(value: string | number): string {
  const str = String(value).replace(/\u00a0/g, ' ');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatCSVDate(rawDate: string | undefined, fallbackMonth: number, fallbackYear: number): {
  sortKey: string;
  display: string;
} {
  const clean = rawDate ? rawDate.split('T')[0].trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-');
    return {
      sortKey: clean,
      display: `${d}/${m}/${y}`,
    };
  }
  const mm = String(fallbackMonth).padStart(2, '0');
  return {
    sortKey: `${fallbackYear}-${mm}-01`,
    display: `01/${mm}/${fallbackYear}`,
  };
}

/**
 * Exports the current month's financial summary as a UTF-8 BOM CSV string,
 * containing all expenses and incomes organized by date and category.
 */
export function exportMonthSummaryAsCSV(monthData: MonthData): string {
  const summary = calculateMonthSummary(monthData);
  const monthLabel = MONTH_NAMES[monthData.month - 1] || String(monthData.month);

  interface CSVRow {
    sortKey: string;
    dateDisplay: string;
    type: 'Receita' | 'Despesa' | 'Reembolso';
    category: string;
    description: string;
    amount: number;
  }

  const rows: CSVRow[] = [];

  // Receitas (entradas registradas ou renda fixa mensal)
  if (monthData.incomes && monthData.incomes.length > 0) {
    for (const inc of monthData.incomes) {
      const { sortKey, display } = formatCSVDate(inc.date, monthData.month, monthData.year);
      rows.push({
        sortKey,
        dateDisplay: display,
        type: 'Receita',
        category: 'Renda',
        description: inc.name || 'Entrada de dinheiro',
        amount: Number(inc.amount) || 0,
      });
    }
  } else if (Number(monthData.income) > 0) {
    const { sortKey, display } = formatCSVDate(undefined, monthData.month, monthData.year);
    rows.push({
      sortKey,
      dateDisplay: display,
      type: 'Receita',
      category: 'Renda',
      description: 'Renda fixa mensal',
      amount: Number(monthData.income) || 0,
    });
  }

  // Despesas e reembolsos diretos (sem categoria obrigatória)
  for (const exp of monthData.directExpenses || []) {
    const { sortKey, display } = formatCSVDate(exp.date, monthData.month, monthData.year);
    const isRefund = exp.kind === 'refund';
    rows.push({
      sortKey,
      dateDisplay: display,
      type: isRefund ? 'Reembolso' : 'Despesa',
      category: 'Sem categoria',
      description: exp.description?.trim() || (isRefund ? 'Reembolso avulso' : 'Gasto avulso'),
      amount: Number(exp.amount) || 0,
    });
  }

  // Despesas e reembolsos por categoria
  for (const cat of monthData.categories || []) {
    for (const exp of cat.expenses || []) {
      const { sortKey, display } = formatCSVDate(exp.date, monthData.month, monthData.year);
      const isRefund = exp.kind === 'refund';
      rows.push({
        sortKey,
        dateDisplay: display,
        type: isRefund ? 'Reembolso' : 'Despesa',
        category: cat.name,
        description: exp.description?.trim() || (isRefund ? `Reembolso em ${cat.name}` : cat.name),
        amount: Number(exp.amount) || 0,
      });
    }
  }

  const typeOrder: Record<CSVRow['type'], number> = {
    Receita: 0,
    Despesa: 1,
    Reembolso: 2,
  };

  // Organiza por data (crescente) e categoria (ordem alfabética), depois tipo e descrição
  rows.sort((a, b) => {
    const dateCmp = a.sortKey.localeCompare(b.sortKey);
    if (dateCmp !== 0) return dateCmp;

    const catCmp = a.category.localeCompare(b.category, 'pt-BR');
    if (catCmp !== 0) return catCmp;

    if (a.type !== b.type) return typeOrder[a.type] - typeOrder[b.type];

    return a.description.localeCompare(b.description, 'pt-BR');
  });

  const lines: string[] = [];

  // Cabeçalho principal das movimentações
  lines.push(['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor (R$)'].map(escapeCSVField).join(','));

  if (rows.length === 0) {
    lines.push(
      ['-', '-', '-', 'Nenhuma movimentação registrada neste mês', formatBRL(0)]
        .map(escapeCSVField)
        .join(',')
    );
  } else {
    for (const row of rows) {
      lines.push(
        [
          row.dateDisplay,
          row.type,
          row.category,
          row.description,
          formatBRL(row.amount),
        ]
          .map(escapeCSVField)
          .join(',')
      );
    }
  }

  // Seção de Resumo do Mês
  lines.push('');
  lines.push(
    [`Resumo de ${monthLabel} de ${monthData.year}`, 'Valor (R$)']
      .map(escapeCSVField)
      .join(',')
  );
  lines.push(['Total de Receitas', formatBRL(summary.income)].map(escapeCSVField).join(','));
  lines.push(['Total de Despesas', formatBRL(summary.totalSpent)].map(escapeCSVField).join(','));
  lines.push(['Saldo do Mês', formatBRL(summary.totalRemaining)].map(escapeCSVField).join(','));
  lines.push(['Total Separado em Categorias', formatBRL(summary.totalBudgeted)].map(escapeCSVField).join(','));
  lines.push(['Dinheiro Livre', formatBRL(summary.freeMoney)].map(escapeCSVField).join(','));

  // Resumo por Categoria
  if (summary.categoriesSummary.length > 0) {
    lines.push('');
    lines.push(
      ['Resumo por Categoria', 'Orçado (R$)', 'Gasto (R$)', 'Restante (R$)']
        .map(escapeCSVField)
        .join(',')
    );
    const sortedCategories = [...summary.categoriesSummary].sort((a, b) =>
      a.category.name.localeCompare(b.category.name, 'pt-BR')
    );
    for (const item of sortedCategories) {
      lines.push(
        [
          item.category.name,
          formatBRL(item.category.budgeted),
          formatBRL(item.spent),
          formatBRL(item.remaining),
        ]
          .map(escapeCSVField)
          .join(',')
      );
    }
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function formatLocalDateYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns today's local YYYY-MM-DD when viewing the real current month/year,
 * or the 1st day of the viewed month when browsing past/future months.
 */
export function getSmartDefaultDateForMonth(
  month: number,
  year: number,
  today: Date = new Date()
): string {
  if (month === today.getMonth() + 1 && year === today.getFullYear()) {
    return formatLocalDateYYYYMMDD(today);
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/**
 * Computes top frequent expense/refund descriptions for a category across saved months.
 */
export function getFrequentDescriptionsForCategory(
  categoryName: string,
  months: Record<string, MonthData>,
  limit: number = 5
): string[] {
  const targetName = categoryName.trim().toLowerCase();
  if (!targetName) return [];

  const counts = new Map<string, { label: string; count: number; latestCreatedAt: number }>();

  for (const monthData of Object.values(months || {})) {
    for (const cat of monthData.categories || []) {
      if (cat.name.trim().toLowerCase() !== targetName) continue;
      for (const exp of cat.expenses || []) {
        const raw = exp.description?.trim();
        if (!raw) continue;
        // Strip installment suffix like " (1/4)" when suggesting reusable base names
        const cleaned = raw.replace(/\s*\(\d+\/\d+\)\s*$/, '').trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        const existing = counts.get(key);
        if (existing) {
          existing.count += 1;
          if ((exp.createdAt || 0) > existing.latestCreatedAt) {
            existing.latestCreatedAt = exp.createdAt || 0;
            existing.label = cleaned;
          }
        } else {
          counts.set(key, {
            label: cleaned,
            count: 1,
            latestCreatedAt: exp.createdAt || 0,
          });
        }
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.latestCreatedAt - a.latestCreatedAt;
    })
    .slice(0, limit)
    .map((item) => item.label);
}

/**
 * Sums net saved amounts across all months up to (upToYear, upToMonth) for a goal category.
 */
export function calculateCumulativeGoalSaved(
  months: Record<string, MonthData>,
  categoryName: string,
  upToMonth: number,
  upToYear: number
): number {
  const targetName = categoryName.trim().toLowerCase();
  const limitSerial = upToYear * 12 + upToMonth;
  let depositsTotal = 0;
  let latestInitialAmount = 0;

  const sortedMonths = Object.values(months || {})
    .filter((m) => m.year * 12 + m.month <= limitSerial)
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));

  for (const monthData of sortedMonths) {
    for (const cat of monthData.categories || []) {
      if (cat.kind === 'goal' && cat.name.trim().toLowerCase() === targetName) {
        if (cat.goalInitialAmount !== undefined) {
          latestInitialAmount = Math.max(0, Number(cat.goalInitialAmount) || 0);
        }
        for (const exp of cat.expenses || []) {
          depositsTotal += getExpenseSignedAmount(exp);
        }
      }
    }
  }

  return Math.max(0, latestInitialAmount + depositsTotal);
}

export interface InstallmentGenerationOptions {
  baseCategory?: Category | null;
  enteredAmount: number;
  isTotalAmount: boolean;
  installmentsCount: number;
  startDateStr: string;
  description?: string;
  kind?: ExpenseKind;
  cardId?: string;
  closingDay?: number;
}

/**
 * Distributes an expense across `installmentsCount` consecutive months, creating target
 * month records, cloned categories (when a category is targeted) or directExpenses.
 */
export function applyInstallmentsAcrossMonths(
  months: Record<string, MonthData>,
  options: InstallmentGenerationOptions
): Record<string, MonthData> {
  const count = Math.max(2, Math.min(36, Math.round(options.installmentsCount)));
  const cleanAmount = Math.max(0, Number(options.enteredAmount) || 0);
  if (cleanAmount <= 0) return months;

  const [yStr, mStr, dStr] = (options.startDateStr || '').split('-');
  const startYear = parseInt(yStr, 10) || new Date().getFullYear();
  const startMonth = parseInt(mStr, 10) || new Date().getMonth() + 1;
  const startDay = parseInt(dStr, 10) || 1;

  // Compute exact cent-balanced amounts per installment
  let perInstallmentCents: number[];
  if (options.isTotalAmount) {
    const totalCents = Math.round(cleanAmount * 100);
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents - baseCents * count;
    perInstallmentCents = Array.from({ length: count }, (_, idx) =>
      idx === 0 ? baseCents + remainder : baseCents
    );
  } else {
    const singleCents = Math.round(cleanAmount * 100);
    perInstallmentCents = Array.from({ length: count }, () => singleCents);
  }

  const groupId = `inst-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const nextMonths: Record<string, MonthData> = { ...months };
  const baseDesc = options.description?.trim() || options.baseCategory?.name || 'Compra parcelada';
  const nowIso = new Date().toISOString();

  let targetMonth = startMonth;
  let targetYear = startYear;

  for (let i = 0; i < count; i++) {
    const key = getMonthKey(targetMonth, targetYear);
    const existingMonth =
      nextMonths[key] || createEmptyMonthData(targetMonth, targetYear, 0);

    const daysInTargetMonth = new Date(targetYear, targetMonth, 0).getDate();
    const clampedDay = Math.min(Math.max(1, startDay), daysInTargetMonth);
    const formattedDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(
      clampedDay
    ).padStart(2, '0')}`;

    const amountBRL = perInstallmentCents[i] / 100;
    const invoiceMonthKey = options.cardId
      ? computeInvoiceMonthKey(formattedDate, options.closingDay ?? 25)
      : undefined;
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
      amount: amountBRL,
      description: `${baseDesc} (${i + 1}/${count})`,
      date: formattedDate,
      createdAt: Date.now() + i,
      ...(options.kind === 'refund' ? { kind: 'refund' as const } : {}),
      ...(options.cardId ? { cardId: options.cardId } : {}),
      ...(invoiceMonthKey ? { invoiceMonthKey } : {}),
      installmentGroupId: groupId,
      installmentIndex: i + 1,
      installmentTotal: count,
    };

    if (!options.baseCategory) {
      nextMonths[key] = {
        ...existingMonth,
        directExpenses: [newExpense, ...(existingMonth.directExpenses || [])],
        updatedAt: nowIso,
      };
    } else {
      const categories = existingMonth.categories || [];
      const matchedCatIndex = categories.findIndex(
        (c) =>
          c.id === options.baseCategory!.id ||
          c.name.trim().toLowerCase() === options.baseCategory!.name.trim().toLowerCase()
      );

      let updatedCategories: Category[];
      if (matchedCatIndex >= 0) {
        updatedCategories = categories.map((cat, idx) =>
          idx === matchedCatIndex
            ? { ...cat, expenses: [newExpense, ...(cat.expenses || [])] }
            : cat
        );
      } else {
        const clonedCategory: Category = {
          id: `cat-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
          name: options.baseCategory.name,
          budgeted: options.baseCategory.budgeted,
          icon: options.baseCategory.icon,
          color: options.baseCategory.color,
          ...(options.baseCategory.kind ? { kind: options.baseCategory.kind } : {}),
          ...(options.baseCategory.goalTarget !== undefined
            ? { goalTarget: options.baseCategory.goalTarget }
            : {}),
          expenses: [newExpense],
        };
        updatedCategories = [...categories, clonedCategory];
      }

      nextMonths[key] = {
        ...existingMonth,
        categories: updatedCategories,
        updatedAt: nowIso,
      };
    }

    const next = getNextMonth(targetMonth, targetYear);
    targetMonth = next.month;
    targetYear = next.year;
  }

  return nextMonths;
}

/**
 * Applies active recurring income/expense templates to a target MonthData once per template.
 */
export function applyRecurringTemplatesToMonth(
  monthData: MonthData,
  templates: RecurringTemplate[],
  cards: CreditCard[] = []
): { monthData: MonthData; changed: boolean } {
  if (!templates || templates.length === 0) {
    return { monthData, changed: false };
  }

  const targetSerial = monthData.year * 12 + monthData.month;
  const applied = new Set(monthData.appliedRecurringIds || []);
  const daysInMonth = new Date(monthData.year, monthData.month, 0).getDate();
  const cardsById = new Map(cards.map((c) => [c.id, c]));

  let updatedIncomes = [...(monthData.incomes || [])];
  let updatedCategories = [...(monthData.categories || [])];
  let updatedDirectExpenses = [...(monthData.directExpenses || [])];
  let changed = false;

  for (const tpl of templates) {
    if (!tpl.active) continue;
    const startSerial = tpl.startYear * 12 + tpl.startMonth;
    if (targetSerial < startSerial) continue;
    if (applied.has(tpl.id)) continue;

    const clampedDay = Math.min(Math.max(1, tpl.dayOfMonth || 1), daysInMonth);
    const dateStr = `${monthData.year}-${String(monthData.month).padStart(2, '0')}-${String(
      clampedDay
    ).padStart(2, '0')}`;

    if (tpl.type === 'income') {
      const entry: IncomeEntry = {
        id: `inc-rec-${tpl.id}-${monthData.year}${String(monthData.month).padStart(2, '0')}`,
        name: tpl.name,
        amount: tpl.amount,
        date: dateStr,
        createdAt: Date.now(),
        recurringTemplateId: tpl.id,
      };
      updatedIncomes = [entry, ...updatedIncomes];
      applied.add(tpl.id);
      changed = true;
    } else if (tpl.type === 'expense') {
      const card = tpl.cardId ? cardsById.get(tpl.cardId) : undefined;
      const invoiceMonthKey = card
        ? computeInvoiceMonthKey(dateStr, card.closingDay)
        : undefined;

      const expense: Expense = {
        id: `exp-rec-${tpl.id}-${monthData.year}${String(monthData.month).padStart(2, '0')}`,
        amount: tpl.amount,
        description: tpl.name,
        date: dateStr,
        createdAt: Date.now(),
        recurringTemplateId: tpl.id,
        ...(tpl.cardId ? { cardId: tpl.cardId } : {}),
        ...(invoiceMonthKey ? { invoiceMonthKey } : {}),
      };

      const rawCatName = (tpl.categoryName || '').trim();
      const catName =
        rawCatName && rawCatName.toLowerCase() !== 'sem categoria' ? rawCatName : '';

      if (!catName) {
        updatedDirectExpenses = [expense, ...updatedDirectExpenses];
      } else {
        const catIndex = updatedCategories.findIndex(
          (c) => c.name.trim().toLowerCase() === catName.toLowerCase()
        );
        if (catIndex >= 0) {
          const existingCat = updatedCategories[catIndex];
          updatedCategories[catIndex] = {
            ...existingCat,
            expenses: [expense, ...(existingCat.expenses || [])],
          };
        } else {
          updatedCategories.push({
            id: `cat-rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            name: catName,
            budgeted: tpl.categoryKind === 'goal' ? tpl.amount : 0,
            icon: tpl.categoryIcon || 'repeat',
            color: '#71717a',
            ...(tpl.categoryKind ? { kind: tpl.categoryKind } : {}),
            ...(tpl.goalTarget !== undefined ? { goalTarget: tpl.goalTarget } : {}),
            expenses: [expense],
          });
        }
      }
      applied.add(tpl.id);
      changed = true;
    }
  }

  if (!changed) {
    return { monthData, changed: false };
  }

  const totalIncome =
    updatedIncomes.length > 0
      ? updatedIncomes.reduce((acc, item) => acc + (Number(item.amount) || 0), 0)
      : Number(monthData.income) || 0;

  return {
    changed: true,
    monthData: {
      ...monthData,
      income: totalIncome,
      incomes: updatedIncomes,
      categories: updatedCategories,
      directExpenses: updatedDirectExpenses,
      appliedRecurringIds: Array.from(applied),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Removes auto-generated entries belonging to `templateId` from `fromMonth/fromYear` onward
 * and clears `templateId` from `appliedRecurringIds` so pausing immediately stops counting
 * and resuming can re-apply cleanly without leaving duplicates.
 */
export function pauseRecurringTemplateInMonths(
  months: Record<string, MonthData>,
  templateId: string,
  fromMonth: number,
  fromYear: number
): Record<string, MonthData> {
  const fromSerial = fromYear * 12 + fromMonth;
  const nextMonths: Record<string, MonthData> = { ...months };
  const nowIso = new Date().toISOString();

  for (const [key, m] of Object.entries(nextMonths)) {
    const serial = m.year * 12 + m.month;
    if (serial < fromSerial) continue;

    const prevIncomes = m.incomes || [];
    const nextIncomes = prevIncomes.filter((i) => i.recurringTemplateId !== templateId);
    const incomesChanged = nextIncomes.length !== prevIncomes.length;

    const prevDirect = m.directExpenses || [];
    const nextDirect = prevDirect.filter((e) => e.recurringTemplateId !== templateId);
    const directChanged = nextDirect.length !== prevDirect.length;

    let catsChanged = false;
    const nextCategories = (m.categories || []).map((c) => {
      const prevExps = c.expenses || [];
      const nextExps = prevExps.filter((e) => e.recurringTemplateId !== templateId);
      if (nextExps.length !== prevExps.length) {
        catsChanged = true;
        return { ...c, expenses: nextExps };
      }
      return c;
    });

    const prevApplied = m.appliedRecurringIds || [];
    const nextApplied = prevApplied.filter((id) => id !== templateId);
    const appliedChanged = nextApplied.length !== prevApplied.length;

    if (!incomesChanged && !directChanged && !catsChanged && !appliedChanged) continue;

    const nextTotalIncome = incomesChanged
      ? nextIncomes.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
      : m.income;

    nextMonths[key] = {
      ...m,
      income: nextTotalIncome,
      incomes: nextIncomes,
      directExpenses: nextDirect,
      categories: nextCategories,
      appliedRecurringIds: nextApplied,
      updatedAt: nowIso,
    };
  }

  return nextMonths;
}

/**
 * Propagates edits on a recurring template to already-generated entries from `fromMonth/fromYear` onward.
 */
export function syncRecurringTemplateInMonths(
  months: Record<string, MonthData>,
  template: RecurringTemplate,
  fromMonth: number,
  fromYear: number,
  cards: CreditCard[] = []
): Record<string, MonthData> {
  const fromSerial = fromYear * 12 + fromMonth;
  const nextMonths: Record<string, MonthData> = { ...months };
  const nowIso = new Date().toISOString();
  const cardsById = new Map(cards.map((c) => [c.id, c]));

  for (const [key, m] of Object.entries(nextMonths)) {
    const serial = m.year * 12 + m.month;
    if (serial < fromSerial) continue;

    const daysInMonth = new Date(m.year, m.month, 0).getDate();
    const clampedDay = Math.min(Math.max(1, template.dayOfMonth || 1), daysInMonth);
    const nextDate = `${m.year}-${String(m.month).padStart(2, '0')}-${String(clampedDay).padStart(
      2,
      '0'
    )}`;

    if (template.type === 'income') {
      let changed = false;
      const nextIncomes = (m.incomes || []).map((inc) => {
        if (inc.recurringTemplateId !== template.id) return inc;
        changed = true;
        return {
          ...inc,
          name: template.name,
          amount: template.amount,
          date: nextDate,
        };
      });
      if (!changed) continue;
      const totalIncome = nextIncomes.reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
      nextMonths[key] = {
        ...m,
        income: totalIncome,
        incomes: nextIncomes,
        updatedAt: nowIso,
      };
    } else {
      let movedExpense: Expense | null = null;
      let changed = false;
      const card = template.cardId ? cardsById.get(template.cardId) : undefined;
      const nextInvoiceKey = card ? computeInvoiceMonthKey(nextDate, card.closingDay) : undefined;

      const rawTargetCat = (template.categoryName || '').trim();
      const targetCatName =
        rawTargetCat && rawTargetCat.toLowerCase() !== 'sem categoria' ? rawTargetCat : '';

      const applyTemplateFields = (existing: Expense): Expense => {
        const nextExp: Expense = {
          ...existing,
          amount: template.amount,
          description: template.name,
          date: nextDate,
        };
        if (template.cardId) {
          nextExp.cardId = template.cardId;
          if (nextInvoiceKey) nextExp.invoiceMonthKey = nextInvoiceKey;
        } else {
          delete nextExp.cardId;
          delete nextExp.invoiceMonthKey;
        }
        return nextExp;
      };

      let nextDirectExpenses = [...(m.directExpenses || [])];
      const directIdx = nextDirectExpenses.findIndex((e) => e.recurringTemplateId === template.id);
      if (directIdx >= 0) {
        changed = true;
        const updatedExp = applyTemplateFields(nextDirectExpenses[directIdx]);
        if (!targetCatName) {
          nextDirectExpenses[directIdx] = updatedExp;
        } else {
          movedExpense = updatedExp;
          nextDirectExpenses = nextDirectExpenses.filter((_, i) => i !== directIdx);
        }
      }

      let nextCategories = (m.categories || []).map((cat) => {
        const idxExp = (cat.expenses || []).findIndex(
          (e) => e.recurringTemplateId === template.id
        );
        if (idxExp < 0) return cat;
        changed = true;
        const updatedExp = applyTemplateFields(cat.expenses[idxExp]);
        if (targetCatName && cat.name.trim().toLowerCase() === targetCatName.toLowerCase()) {
          return {
            ...cat,
            expenses: cat.expenses.map((e, i) => (i === idxExp ? updatedExp : e)),
          };
        }
        movedExpense = updatedExp;
        return {
          ...cat,
          expenses: cat.expenses.filter((_, i) => i !== idxExp),
        };
      });

      if (!changed) continue;

      if (movedExpense) {
        if (!targetCatName) {
          nextDirectExpenses = [movedExpense, ...nextDirectExpenses];
        } else {
          const destIdx = nextCategories.findIndex(
            (c) => c.name.trim().toLowerCase() === targetCatName.toLowerCase()
          );
          if (destIdx >= 0) {
            nextCategories = nextCategories.map((c, idx) =>
              idx === destIdx ? { ...c, expenses: [movedExpense!, ...(c.expenses || [])] } : c
            );
          } else {
            nextCategories = [
              ...nextCategories,
              {
                id: `cat-rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                name: targetCatName,
                budgeted: template.categoryKind === 'goal' ? template.amount : 0,
                icon: template.categoryIcon || 'repeat',
                color: '#71717a',
                ...(template.categoryKind ? { kind: template.categoryKind } : {}),
                ...(template.goalTarget !== undefined ? { goalTarget: template.goalTarget } : {}),
                expenses: [movedExpense],
              },
            ];
          }
        }
      }

      nextMonths[key] = {
        ...m,
        directExpenses: nextDirectExpenses,
        categories: nextCategories,
        updatedAt: nowIso,
      };
    }
  }

  return nextMonths;
}

/**
 * Keeps the edited entry in `currentMonth/currentYear` without `recurringTemplateId`
 * (converting it to a one-off entry) while removing auto-generated future entries (> currentMonth).
 */
export function detachRecurringTemplateFromMonths(
  months: Record<string, MonthData>,
  templateId: string,
  currentMonth: number,
  currentYear: number
): Record<string, MonthData> {
  const currentSerial = currentYear * 12 + currentMonth;
  const nextMonths: Record<string, MonthData> = { ...months };
  const nowIso = new Date().toISOString();

  for (const [key, m] of Object.entries(nextMonths)) {
    const serial = m.year * 12 + m.month;
    if (serial < currentSerial) continue;

    if (serial === currentSerial) {
      const nextIncomes = (m.incomes || []).map((inc) => {
        if (inc.recurringTemplateId !== templateId) return inc;
        const { recurringTemplateId: _removed, ...rest } = inc;
        return rest;
      });
      const nextDirect = (m.directExpenses || []).map((exp) => {
        if (exp.recurringTemplateId !== templateId) return exp;
        const { recurringTemplateId: _removed, ...rest } = exp;
        return rest;
      });
      const nextCategories = (m.categories || []).map((cat) => ({
        ...cat,
        expenses: (cat.expenses || []).map((exp) => {
          if (exp.recurringTemplateId !== templateId) return exp;
          const { recurringTemplateId: _removed, ...rest } = exp;
          return rest;
        }),
      }));
      const nextApplied = (m.appliedRecurringIds || []).filter((id) => id !== templateId);

      nextMonths[key] = {
        ...m,
        incomes: nextIncomes,
        directExpenses: nextDirect,
        categories: nextCategories,
        appliedRecurringIds: nextApplied,
        updatedAt: nowIso,
      };
    } else {
      const prevIncomes = m.incomes || [];
      const nextIncomes = prevIncomes.filter((i) => i.recurringTemplateId !== templateId);
      const nextDirect = (m.directExpenses || []).filter(
        (e) => e.recurringTemplateId !== templateId
      );
      const nextCategories = (m.categories || []).map((c) => ({
        ...c,
        expenses: (c.expenses || []).filter((e) => e.recurringTemplateId !== templateId),
      }));
      const nextApplied = (m.appliedRecurringIds || []).filter((id) => id !== templateId);
      const nextTotalIncome =
        nextIncomes.length !== prevIncomes.length
          ? nextIncomes.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
          : m.income;

      nextMonths[key] = {
        ...m,
        income: nextTotalIncome,
        incomes: nextIncomes,
        directExpenses: nextDirect,
        categories: nextCategories,
        appliedRecurringIds: nextApplied,
        updatedAt: nowIso,
      };
    }
  }

  return nextMonths;
}

export interface MonthComparison {
  hasPreviousData: boolean;
  currentSpent: number;
  previousSpent: number;
  spentDelta: number;
  spentDeltaPercent: number | null;
  currentIncome: number;
  previousIncome: number;
  topCategory: { name: string; spent: number } | null;
  topGrowingCategory: { name: string; delta: number } | null;
}

/**
 * Compares current month spending/income against the previous month.
 */
export function calculateMonthComparison(
  currentMonthData: MonthData,
  previousMonthData?: MonthData
): MonthComparison {
  const currSummary = calculateMonthSummary(currentMonthData);
  const prevSummary = previousMonthData ? calculateMonthSummary(previousMonthData) : null;

  const previousSpent = prevSummary ? prevSummary.totalSpent : 0;
  const previousIncome = prevSummary ? prevSummary.income : 0;
  const hasPreviousData = !!prevSummary && (previousSpent > 0 || previousIncome > 0);
  const spentDelta = currSummary.totalSpent - previousSpent;
  const spentDeltaPercent =
    previousSpent > 0 ? Math.round((spentDelta / previousSpent) * 100) : null;

  const currBudgetItems = currSummary.categoriesSummary.filter(
    (item) => item.category.kind !== 'goal' && item.spent > 0
  );
  currBudgetItems.sort((a, b) => b.spent - a.spent);
  const topCategory = currBudgetItems[0]
    ? { name: currBudgetItems[0].category.name, spent: currBudgetItems[0].spent }
    : null;

  let topGrowingCategory: { name: string; delta: number } | null = null;
  if (prevSummary) {
    const prevMap = new Map<string, number>();
    for (const item of prevSummary.categoriesSummary) {
      if (item.category.kind === 'goal') continue;
      const key = item.category.name.trim().toLowerCase();
      prevMap.set(key, (prevMap.get(key) || 0) + item.spent);
    }

    for (const item of currSummary.categoriesSummary) {
      if (item.category.kind === 'goal') continue;
      const key = item.category.name.trim().toLowerCase();
      const prevAmt = prevMap.get(key) || 0;
      const delta = item.spent - prevAmt;
      if (delta > 0 && (!topGrowingCategory || delta > topGrowingCategory.delta)) {
        topGrowingCategory = { name: item.category.name, delta };
      }
    }
  }

  return {
    hasPreviousData,
    currentSpent: currSummary.totalSpent,
    previousSpent,
    spentDelta,
    spentDeltaPercent,
    currentIncome: currSummary.income,
    previousIncome,
    topCategory,
    topGrowingCategory,
  };
}

/**
 * Counts saved months up to the real current month/year, ignoring future pre-generated
 * or empty unedited months so merely browsing months never inflates the count.
 */
export function countSavedMonths(
  months: Record<string, MonthData> | undefined,
  referenceDate: Date = new Date()
): number {
  if (!months) return 0;
  const currentSerial = referenceDate.getFullYear() * 12 + (referenceDate.getMonth() + 1);

  return Object.values(months).filter((m) => {
    if (!m || typeof m.month !== 'number' || typeof m.year !== 'number') return false;
    const serial = m.year * 12 + m.month;
    if (serial > currentSerial) return false;
    if (serial === currentSerial) return true;
    const hasData =
      (Number(m.income) || 0) > 0 ||
      (m.incomes || []).length > 0 ||
      (m.categories || []).length > 0 ||
      (m.directExpenses || []).length > 0;
    return hasData;
  }).length;
}

/**
 * Determines whether viewing `(targetMonth, targetYear)` should auto-persist recurring templates
 * into `months` (only allowed up to the real current month, never pre-saving browsed future months).
 */
export function shouldAutoApplyRecurringToMonth(
  targetMonth: number,
  targetYear: number,
  existingMonths: Record<string, MonthData> | undefined,
  referenceDate: Date = new Date()
): boolean {
  const realSerial = referenceDate.getFullYear() * 12 + (referenceDate.getMonth() + 1);
  const targetSerial = targetYear * 12 + targetMonth;
  if (targetSerial > realSerial) return false;
  if (targetSerial === realSerial) return true;
  const key = getMonthKey(targetMonth, targetYear);
  return Boolean(existingMonths && existingMonths[key]);
}
