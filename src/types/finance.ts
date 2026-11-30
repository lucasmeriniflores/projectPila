import { UserProfile } from './profile';

export type ExpenseKind = 'expense' | 'refund';
export type CategoryKind = 'budget' | 'goal';

export interface Expense {
  id: string;
  amount: number;
  description?: string;
  date: string; // ISO string or YYYY-MM-DD
  createdAt: number;
  kind?: ExpenseKind;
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
  appliedRecurringIds?: string[];
  updatedAt: string;
}

export interface AppData {
  version: number;
  months: Record<string, MonthData>; // key is "YYYY-MM"
  recurringTemplates?: RecurringTemplate[];
  profile?: UserProfile;
}

export interface MonthSummary {
  income: number;
  totalBudgeted: number;
  freeMoney: number;
  totalSpent: number;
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
