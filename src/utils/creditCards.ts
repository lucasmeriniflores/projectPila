import {
  AppData,
  Category,
  CreditCard,
  Expense,
  MonthData,
  PaidInvoiceRecord,
  RecurringTemplate,
} from '../types/finance';

export interface MonthExpenseRef {
  expense: Expense;
  category: Category | null; // null when logged directly without a category bucket
}

export interface CardInvoiceLine {
  expense: Expense;
  categoryName: string;
  categoryIcon: string;
  sourceMonthKey: string;
}

export type CardInvoiceStatus = 'open' | 'closed' | 'overdue' | 'paid';

export interface CardInvoiceSummary {
  cardId: string;
  monthKey: string;
  month: number;
  year: number;
  closingDateIso: string;
  dueDateIso: string;
  status: CardInvoiceStatus;
  total: number;
  projectedRecurringTotal: number;
  itemsCount: number;
  items: CardInvoiceLine[];
  paidRecord?: PaidInvoiceRecord;
}

export interface CreditCardOverview {
  card: CreditCard;
  usedLimit: number;
  availableLimit: number;
  usedPercent: number;
  currentMonthInvoice: CardInvoiceSummary;
  nextOpenInvoice: CardInvoiceSummary;
  invoices: CardInvoiceSummary[];
}

export function formatMonthKeyLocal(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function parseMonthKeyParts(key: string): { month: number; year: number } {
  const [yStr, mStr] = key.split('-');
  return {
    year: parseInt(yStr, 10) || new Date().getFullYear(),
    month: parseInt(mStr, 10) || 1,
  };
}

export function stepMonth(month: number, year: number, delta: number): { month: number; year: number } {
  const zeroBased = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = ((zeroBased % 12) + 12) % 12 + 1;
  return { month: nextMonth, year: nextYear };
}

export function clampDayInMonth(day: number, month: number, year: number): number {
  const maxDay = new Date(year, month, 0).getDate();
  return Math.max(1, Math.min(maxDay, Math.round(day) || 1));
}

export function formatIsoForMonthDay(day: number, month: number, year: number): string {
  const clamped = clampDayInMonth(day, month, year);
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Computes which credit card invoice month ("YYYY-MM") a purchase on `purchaseDateIso` belongs to.
 * Purchases on or before `closingDay` enter the same month's invoice; purchases after `closingDay`
 * roll cleanly into the following month's invoice.
 */
export function computeInvoiceMonthKey(purchaseDateIso: string, closingDay: number): string {
  const base = (purchaseDateIso || '').split('T')[0].trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(base);
  const now = new Date();
  const year = match ? parseInt(match[1], 10) : now.getFullYear();
  const month = match ? parseInt(match[2], 10) : now.getMonth() + 1;
  const day = match ? parseInt(match[3], 10) : now.getDate();

  const safeClosing = Math.max(1, Math.min(31, Math.round(closingDay) || 1));
  if (day > safeClosing) {
    const next = stepMonth(month, year, 1);
    return formatMonthKeyLocal(next.month, next.year);
  }
  return formatMonthKeyLocal(month, year);
}

export function getCardInvoicePaidKey(cardId: string, monthKey: string): string {
  return `${cardId}:${monthKey}`;
}

/**
 * Returns all expenses/refunds in a MonthData across both directExpenses and categories.
 */
export function getAllMonthExpensesWithMeta(monthData: MonthData | undefined): MonthExpenseRef[] {
  if (!monthData) return [];
  const list: MonthExpenseRef[] = [];

  for (const exp of monthData.directExpenses || []) {
    list.push({ expense: exp, category: null });
  }
  for (const cat of monthData.categories || []) {
    for (const exp of cat.expenses || []) {
      list.push({ expense: exp, category: cat });
    }
  }
  return list;
}

function getSignedExpenseVal(exp: Pick<Expense, 'amount' | 'kind'>): number {
  const amt = Number(exp.amount) || 0;
  return exp.kind === 'refund' ? -amt : amt;
}

/**
 * Builds monthly invoices and credit limit utilization for a single CreditCard across all stored months.
 */
export function buildCreditCardOverview(
  card: CreditCard,
  appData: Pick<AppData, 'months' | 'paidInvoices' | 'recurringTemplates'>,
  viewMonth: number,
  viewYear: number,
  today: Date = new Date()
): CreditCardOverview {
  const byInvoiceMonth = new Map<string, CardInvoiceLine[]>();
  const paidInvoices = appData.paidInvoices || {};

  for (const [sourceMonthKey, monthData] of Object.entries(appData.months || {})) {
    const refs = getAllMonthExpensesWithMeta(monthData);
    for (const { expense, category } of refs) {
      if (expense.cardId !== card.id) continue;
      const invoiceKey =
        expense.invoiceMonthKey ||
        computeInvoiceMonthKey(expense.date || `${sourceMonthKey}-01`, card.closingDay);
      const list = byInvoiceMonth.get(invoiceKey) || [];
      list.push({
        expense,
        categoryName: category?.name || 'Avulso',
        categoryIcon: category?.icon || 'credit-card',
        sourceMonthKey,
      });
      byInvoiceMonth.set(invoiceKey, list);
    }
  }

  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  // Ensure at least the viewed month and the open invoice month are represented
  const viewKey = formatMonthKeyLocal(viewMonth, viewYear);
  const openKey = computeInvoiceMonthKey(todayIso, card.closingDay);

  const allKeys = new Set<string>([viewKey, openKey, ...byInvoiceMonth.keys()]);
  const sortedKeys = Array.from(allKeys).sort((a, b) => b.localeCompare(a));

  const activeCardRecurring = (appData.recurringTemplates || []).filter(
    (t) => t.active && t.type === 'expense' && t.cardId === card.id
  );

  const buildInvoice = (monthKey: string): CardInvoiceSummary => {
    const { month, year } = parseMonthKeyParts(monthKey);
    const items = [...(byInvoiceMonth.get(monthKey) || [])].sort((a, b) =>
      (b.expense.date || '').localeCompare(a.expense.date || '') ||
      (b.expense.createdAt || 0) - (a.expense.createdAt || 0)
    );

    const rawTotal = items.reduce((sum, item) => sum + getSignedExpenseVal(item.expense), 0);
    const total = Math.max(0, Math.round(rawTotal * 100) / 100);

    // Due date falls in target invoice month (or next month if dueDay <= closingDay? Standard Brazilian card: invoice labeled by due month)
    const closingDateIso = formatIsoForMonthDay(card.closingDay, month, year);
    const dueDateIso = formatIsoForMonthDay(card.dueDay, month, year);

    const paidKey = getCardInvoicePaidKey(card.id, monthKey);
    const paidRecord = paidInvoices[paidKey];

    // Check unapplied recurring subscriptions tied to this card for open invoice projections
    const monthApplied = new Set(appData.months?.[monthKey]?.appliedRecurringIds || []);
    let projectedRecurringTotal = 0;
    for (const tpl of activeCardRecurring) {
      const startSerial = tpl.startYear * 12 + tpl.startMonth;
      const targetSerial = year * 12 + month;
      if (targetSerial >= startSerial && !monthApplied.has(tpl.id)) {
        projectedRecurringTotal += Number(tpl.amount) || 0;
      }
    }
    projectedRecurringTotal = Math.round(projectedRecurringTotal * 100) / 100;

    let status: CardInvoiceStatus = 'open';
    if (paidRecord) {
      status = 'paid';
    } else if (todayIso > dueDateIso && total > 0) {
      status = 'overdue';
    } else if (todayIso > closingDateIso) {
      status = 'closed';
    }

    return {
      cardId: card.id,
      monthKey,
      month,
      year,
      closingDateIso,
      dueDateIso,
      status,
      total,
      projectedRecurringTotal,
      itemsCount: items.length,
      items,
      paidRecord,
    };
  };

  const invoices = sortedKeys.map(buildInvoice);

  // Used limit sums every unpaid invoice balance across open + future + closed invoices
  const usedLimit = Math.round(
    invoices
      .filter((inv) => inv.status !== 'paid')
      .reduce((sum, inv) => sum + inv.total, 0) * 100
  ) / 100;

  const limit = Math.max(0, Number(card.limit) || 0);
  const availableLimit = Math.round((limit - usedLimit) * 100) / 100;
  const usedPercent = limit > 0 ? Math.min(100, Math.round((usedLimit / limit) * 100)) : 0;

  const currentMonthInvoice = invoices.find((inv) => inv.monthKey === viewKey) || buildInvoice(viewKey);
  const nextOpenInvoice = invoices.find((inv) => inv.monthKey === openKey) || buildInvoice(openKey);

  return {
    card,
    usedLimit,
    availableLimit,
    usedPercent,
    currentMonthInvoice,
    nextOpenInvoice,
    invoices,
  };
}

/**
 * Computes total unpaid credit card invoices due in `month/year` across all active cards.
 */
export function computeUnpaidInvoicesTotalForMonth(
  appData: Pick<AppData, 'creditCards' | 'months' | 'paidInvoices' | 'recurringTemplates'>,
  month: number,
  year: number,
  today: Date = new Date()
): number {
  const cards = (appData.creditCards || []).filter((c) => !c.archived);
  if (cards.length === 0) return 0;

  let total = 0;
  for (const card of cards) {
    const overview = buildCreditCardOverview(card, appData, month, year, today);
    if (overview.currentMonthInvoice.status !== 'paid') {
      total += overview.currentMonthInvoice.total;
    }
  }
  return Math.round(total * 100) / 100;
}

/**
 * Computes upcoming bills/subscriptions + unpaid card invoices ("A sair") for the active month.
 */
export function computeUpcomingOutflowForMonth(
  appData: Pick<AppData, 'creditCards' | 'months' | 'paidInvoices' | 'recurringTemplates'>,
  month: number,
  year: number,
  today: Date = new Date()
): {
  unpaidInvoices: number;
  pendingRecurringBills: number;
  totalUpcoming: number;
  pendingTemplates: RecurringTemplate[];
} {
  const key = formatMonthKeyLocal(month, year);
  const monthData = appData.months?.[key];
  const applied = new Set(monthData?.appliedRecurringIds || []);
  const targetSerial = year * 12 + month;

  const pendingTemplates = (appData.recurringTemplates || []).filter((tpl) => {
    if (!tpl.active || tpl.type !== 'expense') return false;
    // Card-linked subscriptions already project inside card invoice totals when billed
    const startSerial = tpl.startYear * 12 + tpl.startMonth;
    if (targetSerial < startSerial) return false;
    return !applied.has(tpl.id);
  });

  const pendingRecurringBills = Math.round(
    pendingTemplates.reduce((sum, t) => sum + (Number(t.amount) || 0), 0) * 100
  ) / 100;

  const unpaidInvoices = computeUnpaidInvoicesTotalForMonth(appData, month, year, today);
  const totalUpcoming = Math.round((unpaidInvoices + pendingRecurringBills) * 100) / 100;

  return {
    unpaidInvoices,
    pendingRecurringBills,
    totalUpcoming,
    pendingTemplates,
  };
}

function diffIsoCalendarDays(fromIso: string, toIso: string): number | null {
  const parse = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };
  const a = parse(fromIso);
  const b = parse(toIso);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Returns a human-readable countdown string for an invoice (closing or due date),
 * or null if already paid or empty far in the past/future.
 */
export function getInvoiceTimingLabel(
  invoice: Pick<CardInvoiceSummary, 'status' | 'closingDateIso' | 'dueDateIso'>,
  today: Date = new Date()
): string | null {
  if (invoice.status === 'paid') return null;

  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  if (invoice.status === 'open') {
    const daysToClose = diffIsoCalendarDays(todayIso, invoice.closingDateIso);
    if (daysToClose === 0) return 'Fecha hoje';
    if (daysToClose === 1) return 'Fecha amanhã';
    if (daysToClose !== null && daysToClose > 1 && daysToClose <= 31) {
      return `Fecha em ${daysToClose} dias`;
    }
    return null;
  }

  const daysToDue = diffIsoCalendarDays(todayIso, invoice.dueDateIso);
  if (daysToDue === null) return null;
  if (daysToDue === 0) return 'Vence hoje';
  if (daysToDue === 1) return 'Vence amanhã';
  if (daysToDue > 1 && daysToDue <= 31) return `Vence em ${daysToDue} dias`;
  if (daysToDue < 0) {
    const absDays = Math.abs(daysToDue);
    return absDays === 1 ? 'Venceu há 1 dia' : `Venceu há ${absDays} dias`;
  }
  return null;
}

