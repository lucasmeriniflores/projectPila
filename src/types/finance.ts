import { UserProfile } from './profile';

export type ExpenseKind = 'expense' | 'refund';
export type CategoryKind = 'budget' | 'goal';
export type CardBrandColor = 'emerald' | 'zinc' | 'violet' | 'sky' | 'amber' | 'rose';

export interface CreditCard {
  id: string;
  name: string;
  limit: number;
  closingDay: number; // 1-31
  dueDay: number; // 1-31
  color: CardBrandColor;
  lastDigits?: string;
  archived?: boolean;
}

export interface PaidInvoiceRecord {
  paidAt: string;
  amount: number;
}

export interface Expense {
  id: string;
  amount: number;
  description?: string;
  date: string; // ISO string or YYYY-MM-DD
  createdAt: number;
  kind?: ExpenseKind;
  categoryId?: string;
  cardId?: string;
  invoiceMonthKey?: string; // "YYYY-MM" for credit card statement cycle
  installmentGroupId?: string;
  installmentIndex?: number;
  installmentTotal?: number;
  recurringTemplateId?: string;
}

export interface Category {
  id: string;
  name: string;
  budgeted: number;
  icon: string;
  color?: string;
  kind?: CategoryKind;
  goalTarget?: number;
  goalInitialAmount?: number;
  expenses: Expense[];
}

export interface IncomeEntry {
  id: string;
  name: string;
  amount: number;
  date?: string; // ISO string or YYYY-MM-DD
  createdAt: number;
  recurringTemplateId?: string;
}

export interface RecurringTemplate {
  id: string;
  type: 'income' | 'expense';
  name: string;
  amount: number;
  categoryName?: string;
  categoryIcon?: string;
  categoryKind?: CategoryKind;
  goalTarget?: number;
  cardId?: string;
  isSubscription?: boolean;
  dayOfMonth: number;
  startMonth: number;
  startYear: number;
  active: boolean;
}

export interface MonthData {
  month: number; // 1-12
  year: number; // e.g. 2026
  income: number;
  incomes?: IncomeEntry[];
  categories: Category[];
  directExpenses?: Expense[]; // Uncategorized / direct expenses without mandatory category bucket
  appliedRecurringIds?: string[];
  updatedAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  frequencyDays: number[]; // 0 (Dom) - 6 (Sáb), empty or 7 items = daily
  reminderTime?: string; // "HH:mm"
  targetStreak?: number; // Optional sequence goal (e.g., 21 days)
  completedDates: string[]; // "YYYY-MM-DD"
  createdAt: number;
  archived?: boolean;
}

export interface AppointmentItem {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  time?: string; // "HH:mm"
  notes?: string;
  estimatedAmount?: number;
  done?: boolean;
  createdAt: number;
}

export interface PersonalGoal {
  id: string;
  title: string;
  targetAmount?: number;
  savedAmount?: number;
  deadlineDate?: string; // "YYYY-MM-DD"
  linkedCategoryName?: string; // Links progress to a Cofrinho category
  linkedHabitId?: string; // Links sequence discipline to a Rotina habit
  habitTargetStreak?: number;
  notes?: string;
  completed?: boolean;
  createdAt: number;
}

export interface AppData {
  version: number;
  months: Record<string, MonthData>; // key is "YYYY-MM"
  recurringTemplates?: RecurringTemplate[];
  creditCards?: CreditCard[];
  paidInvoices?: Record<string, PaidInvoiceRecord>; // key is "${cardId}:${YYYY-MM}"
  habits?: HabitItem[];
  appointments?: AppointmentItem[];
  goals?: PersonalGoal[];
  profile?: UserProfile;
}

export interface MonthSummary {
  income: number;
  totalBudgeted: number;
  freeMoney: number;
  totalSpent: number;
  cashSpent: number;
  directSpent: number;
  creditCardSpent: number;
  totalSavedGoals: number;
  totalRemaining: number;
  categoriesSummary: {
    category: Category;
    spent: number;
    remaining: number;
    percentage: number;
    isOverBudget: boolean;
  }[];
}
