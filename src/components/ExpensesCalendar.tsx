import React, { memo, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  ArrowRight,
  ArrowDownLeft,
  Search,
  X,
  RotateCcw,
  Edit2,
  PiggyBank,
} from 'lucide-react';
import { Category, Expense, MonthData, IncomeEntry } from '../types/finance';
import { formatBRL, calculateCalendarSearchTotals, calculateCalendarDaysStats } from '../utils/finance';
import { maskMoney, maskCompactMoney } from '../utils/privacy';
import { useCountUp } from '../hooks/useCountUp';
import { CategoryIcon } from './CategoryIcon';
import { PilaMascot } from './PilaMascot';

interface ExpensesCalendarProps {
  currentMonth: number; // 1-12
  currentYear: number;
  monthData: MonthData;
  onOpenExpenseModal: (category: Category, date?: string) => void;
  onOpenCategoryModal: () => void;
  onEditExpense?: (category: Category, expense: Expense) => void;
  onDeleteExpense: (categoryId: string, expenseId: string) => void;
  onOpenIncomeModal?: (date?: string) => void;
  onEditIncomeEntry?: (entry: IncomeEntry) => void;
  onDeleteIncomeEntry?: (incomeId: string) => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
  jumpToTodayToken?: number;
  onConsumeTodayToken?: () => void;
}

interface ExpenseWithCategory {
  expense: Expense;
  category: Category;
}

interface SearchResultItem {
  id: string;
  type: 'expense' | 'income' | 'refund' | 'goal';
  name: string;
  categoryName?: string;
  categoryIcon?: string;
  amount: number;
  dateStr: string;
  day: number;
  rawExpense?: { categoryId: string; expenseId: string };
  rawIncomeId?: string;
}

const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

const MONTH_NAMES = [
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

const ExpensesCalendarComponent: React.FC<ExpensesCalendarProps> = ({
  currentMonth,
  currentYear,
  monthData,
  onOpenExpenseModal,
  onOpenCategoryModal,
  onEditExpense,
  onDeleteExpense,
  onOpenIncomeModal,
  onEditIncomeEntry,
  onDeleteIncomeEntry,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
  jumpToTodayToken = 0,
  onConsumeTodayToken,
}) => {
  const today = useMemo(() => new Date(), []);
  const isCurrentActiveMonth =
    today.getMonth() + 1 === currentMonth && today.getFullYear() === currentYear;

  const [searchQuery, setSearchQuery] = useState('');
  const [visibleSearchLimit, setVisibleSearchLimit] = useState(40);
  const [visibleDayEntriesLimit, setVisibleDayEntriesLimit] = useState(40);

  const { expensesByDate, goalDepositsByDate, refundsByDate } = useMemo(() => {
    const expMap = new Map<string, ExpenseWithCategory[]>();
    const goalMap = new Map<string, ExpenseWithCategory[]>();
    const refMap = new Map<string, ExpenseWithCategory[]>();

    (monthData.categories || []).forEach((cat) => {
      const isGoalCat = cat.kind === 'goal';
      (cat.expenses || []).forEach((exp) => {
        const rawDate = exp.date ? exp.date.split('T')[0] : '';
        if (!rawDate) return;

        const targetMap =
          exp.kind === 'refund' ? refMap : isGoalCat ? goalMap : expMap;
        const currentList = targetMap.get(rawDate) || [];
        currentList.push({
          expense: exp,
          category: cat,
        });
        targetMap.set(rawDate, currentList);
      });
    });

    return {
      expensesByDate: expMap,
      goalDepositsByDate: goalMap,
      refundsByDate: refMap,
    };
  }, [monthData.categories]);

  const incomesByDate = useMemo(() => {
    const map = new Map<string, IncomeEntry[]>();

    (monthData.incomes || []).forEach((inc) => {
      const rawDate = inc.date ? inc.date.split('T')[0] : '';
      if (!rawDate) return;

      const currentList = map.get(rawDate) || [];
      currentList.push(inc);
      map.set(rawDate, currentList);
    });

    return map;
  }, [monthData.incomes]);

  const daysInMonth = useMemo(() => {
    return new Date(currentYear, currentMonth, 0).getDate();
  }, [currentYear, currentMonth]);

  const firstDayOfWeek = useMemo(() => {
    return new Date(currentYear, currentMonth - 1, 1).getDay();
  }, [currentYear, currentMonth]);

  const [selectedDay, setSelectedDay] = useState<number>(() => {
    if (isCurrentActiveMonth) {
      return Math.min(today.getDate(), daysInMonth);
    }
    return 1;
  });

  React.useEffect(() => {
    if (jumpToTodayToken > 0) {
      setSearchQuery('');
      setSelectedDay(Math.min(today.getDate(), daysInMonth));
      onConsumeTodayToken?.();
    }
  }, [jumpToTodayToken, today, daysInMonth, onConsumeTodayToken]);

  const safeSelectedDay = Math.min(Math.max(1, selectedDay), daysInMonth);

  React.useEffect(() => {
    setVisibleSearchLimit(40);
  }, [searchQuery]);

  React.useEffect(() => {
    setVisibleDayEntriesLimit(40);
  }, [safeSelectedDay, currentMonth, currentYear]);

  const selectedDateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(
    safeSelectedDay
  ).padStart(2, '0')}`;

  const selectedDayExpenses = expensesByDate.get(selectedDateStr) || [];
  const selectedDayGoalDeposits = goalDepositsByDate.get(selectedDateStr) || [];
  const selectedDayRefunds = refundsByDate.get(selectedDateStr) || [];
  const selectedDayIncomes = incomesByDate.get(selectedDateStr) || [];

  const totalSpentOnSelectedDay = selectedDayExpenses.reduce(
    (sum, item) => sum + item.expense.amount,
    0
  );

  const totalSavedOnSelectedDay = selectedDayGoalDeposits.reduce(
    (sum, item) => sum + item.expense.amount,
    0
  );

  const totalRefundedOnSelectedDay = selectedDayRefunds.reduce(
    (sum, item) => sum + item.expense.amount,
    0
  );

  const totalEarnedOnSelectedDay = selectedDayIncomes.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const hasAnyActivityOnSelectedDay =
    totalEarnedOnSelectedDay > 0 ||
    totalSavedOnSelectedDay > 0 ||
    totalRefundedOnSelectedDay > 0 ||
    totalSpentOnSelectedDay > 0;

  const calendarStats = useMemo(() => {
    return calculateCalendarDaysStats(monthData);
  }, [monthData]);

  const animatedPeakAmount = useCountUp(
    calendarStats.peakSpendingAmount,
    animationsEnabled,
    resetKey
  );

  const allSearchableItems = useMemo(() => {
    const list: SearchResultItem[] = [];

    (monthData.categories || []).forEach((cat) => {
      const isGoalCat = cat.kind === 'goal';
      (cat.expenses || []).forEach((exp) => {
        const rawDate = exp.date ? exp.date.split('T')[0] : '';
        const day = rawDate ? parseInt(rawDate.split('-')[2], 10) : 0;
        const isRefund = exp.kind === 'refund';
        const itemType: SearchResultItem['type'] = isRefund
          ? 'refund'
          : isGoalCat
          ? 'goal'
          : 'expense';
        list.push({
          id: `exp-${exp.id}`,
          type: itemType,
          name:
            exp.description ||
            (isRefund
              ? `Reembolso - ${cat.name}`
              : isGoalCat
              ? `Aporte - ${cat.name}`
              : cat.name),
          categoryName: cat.name,
          categoryIcon: cat.icon,
          amount: exp.amount,
          dateStr: rawDate,
          day,
          rawExpense: { categoryId: cat.id, expenseId: exp.id },
        });
      });
    });

    (monthData.incomes || []).forEach((inc) => {
      const rawDate = inc.date ? inc.date.split('T')[0] : '';
      const day = rawDate ? parseInt(rawDate.split('-')[2], 10) : 0;
      list.push({
        id: `inc-${inc.id}`,
        type: 'income',
        name: inc.name,
        amount: inc.amount,
        dateStr: rawDate,
        day,
        rawIncomeId: inc.id,
      });
    });

    return list;
  }, [monthData]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredItems = useMemo(() => {
    if (!isSearching) return [];

    const cleanNumQuery = normalizedQuery
      .replace(/^r\$\s*/, '')
      .replace(/\./g, '')
      .replace(',', '.')
      .trim();
    const numQuery = parseFloat(cleanNumQuery);
    const hasValidNum = !isNaN(numQuery) && numQuery > 0;

    return allSearchableItems.filter((item) => {
      const nameMatch = item.name.toLowerCase().includes(normalizedQuery);
      const catMatch = item.categoryName
        ? item.categoryName.toLowerCase().includes(normalizedQuery)
        : false;
      const kindMatch =
        (item.type === 'refund' && 'reembolso'.includes(normalizedQuery)) ||
        (item.type === 'goal' &&
          ('guardado'.includes(normalizedQuery) ||
            'cofrinho'.includes(normalizedQuery) ||
            'aporte'.includes(normalizedQuery) ||
            'investido'.includes(normalizedQuery)));
      const amountStr = String(item.amount);
      const formattedAmount = formatBRL(item.amount).toLowerCase();
      const amountMatch =
        amountStr.includes(normalizedQuery) ||
        formattedAmount.includes(normalizedQuery) ||
        (hasValidNum && Math.abs(item.amount - numQuery) < 0.01);

      return nameMatch || catMatch || kindMatch || amountMatch;
    });
  }, [allSearchableItems, normalizedQuery, isSearching]);

  const searchTotals = useMemo(() => {
    return calculateCalendarSearchTotals(filteredItems);
  }, [filteredItems]);

  const matchingDaysSet = useMemo(() => {
    if (!isSearching) return new Set<number>();
    const set = new Set<number>();
    filteredItems.forEach((item) => {
      if (item.day >= 1) set.add(item.day);
    });
    return set;
  }, [filteredItems, isSearching]);

  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);

  const handleStartAddExpense = () => {
    if (!monthData.categories || monthData.categories.length === 0) {
      onOpenCategoryModal();
      return;
    }
    if (monthData.categories.length === 1) {
      onOpenExpenseModal(monthData.categories[0], selectedDateStr);
      return;
    }
    setIsCategoryPickerOpen(true);
  };

  const handleStartAddIncome = () => {
    if (onOpenIncomeModal) {
      onOpenIncomeModal(selectedDateStr);
    }
  };

  const selectedDayDateObj = useMemo(() => {
    return new Date(currentYear, currentMonth - 1, safeSelectedDay);
  }, [currentYear, currentMonth, safeSelectedDay]);

  const selectedDayOfWeekName = useMemo(() => {
    return selectedDayDateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
  }, [selectedDayDateObj]);

  // Unified chronological list of movements for the selected day (eliminates 4 separate nested sub-boxes)
  const unifiedDayEntries = useMemo(() => {
    type DayEntry = {
      key: string;
      kind: 'income' | 'refund' | 'goal' | 'expense';
      title: string;
      subtitle: string;
      amount: number;
      iconName?: string;
      incomeEntry?: IncomeEntry;
      expensePair?: ExpenseWithCategory;
    };

    const items: DayEntry[] = [];

    selectedDayIncomes.forEach((inc) => {
      items.push({
        key: `inc-${inc.id}`,
        kind: 'income',
        title: inc.name,
        subtitle: 'Entrada',
        amount: inc.amount,
        incomeEntry: inc,
      });
    });

    selectedDayRefunds.forEach(({ expense, category }) => {
      items.push({
        key: `ref-${category.id}-${expense.id}`,
        kind: 'refund',
        title: expense.description || `Reembolso · ${category.name}`,
        subtitle: `Reembolso em ${category.name}`,
        amount: expense.amount,
        iconName: category.icon,
        expensePair: { expense, category },
      });
    });

    selectedDayGoalDeposits.forEach(({ expense, category }) => {
      items.push({
        key: `goal-${category.id}-${expense.id}`,
        kind: 'goal',
        title: expense.description || category.name,
        subtitle: `Guardado em ${category.name}`,
        amount: expense.amount,
        iconName: category.icon,
        expensePair: { expense, category },
      });
    });

    selectedDayExpenses.forEach(({ expense, category }) => {
      items.push({
        key: `exp-${category.id}-${expense.id}`,
        kind: 'expense',
        title: expense.description || category.name,
        subtitle: category.name,
        amount: expense.amount,
        iconName: category.icon,
        expensePair: { expense, category },
      });
    });

    return items;
  }, [selectedDayIncomes, selectedDayRefunds, selectedDayGoalDeposits, selectedDayExpenses]);

  const hasSavedTotals = calendarStats.totalSaved > 0;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Bar: Search + Unified Calm Summary Strip */}
      <div className="space-y-3">
        <section aria-label="Busca de movimentações no calendário" className="w-full">
          <div className="relative flex items-center bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-full px-4 py-2.5 transition-colors focus-within:border-zinc-400 dark:focus-within:border-white/30">
            <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 mr-2.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar lançamentos ou valor..."
              className="w-full bg-transparent border-0 outline-none ring-0 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 font-sans tracking-tight focus:outline-none focus:ring-0 focus:border-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="p-1 text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-white rounded-full hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* Single Clean Unboxed Summary Strip */}
        {!isSearching ? (
          <section
            aria-label="Resumo de dias no calendário"
            className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] px-4 py-3.5"
          >
            <div className={`grid gap-4 ${hasSavedTotals ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Gasto no mês
                </span>
                <span
                  className={`mt-0.5 text-sm font-bold font-display tabular-nums block truncate ${
                    calendarStats.totalSpent > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {maskMoney(formatBRL(calendarStats.totalSpent), hideValues)}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Sem gastar
                </span>
                <span className="mt-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 font-display tabular-nums block truncate">
                  {calendarStats.daysWithoutSpending}{' '}
                  {calendarStats.daysWithoutSpending === 1 ? 'dia' : 'dias'}
                </span>
              </div>

              <button
                type="button"
                disabled={!calendarStats.peakSpendingDay}
                onClick={() => {
                  if (calendarStats.peakSpendingDay) {
                    setSelectedDay(calendarStats.peakSpendingDay);
                  }
                }}
                className={`text-left min-w-0 transition ${
                  calendarStats.peakSpendingDay ? 'cursor-pointer group' : 'cursor-default'
                }`}
              >
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors block truncate">
                  Maior dia
                  {calendarStats.peakSpendingDay ? ` · ${calendarStats.peakSpendingDay}` : ''}
                </span>
                <span
                  className={`mt-0.5 text-sm font-bold font-display tabular-nums block truncate ${
                    calendarStats.peakSpendingAmount > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {maskMoney(formatBRL(animatedPeakAmount), hideValues)}
                </span>
              </button>

              {hasSavedTotals && (
                <button
                  type="button"
                  disabled={!calendarStats.peakSavingDay}
                  onClick={() => {
                    if (calendarStats.peakSavingDay) {
                      setSelectedDay(calendarStats.peakSavingDay);
                    }
                  }}
                  className={`text-left min-w-0 transition ${
                    calendarStats.peakSavingDay ? 'cursor-pointer group' : 'cursor-default'
                  }`}
                >
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors block truncate">
                    Guardado
                    {calendarStats.peakSavingDay ? ` · ${calendarStats.peakSavingDay}` : ''}
                  </span>
                  <span className="mt-0.5 text-sm font-bold text-cyan-600 dark:text-cyan-400 font-display tabular-nums block truncate">
                    {maskMoney(formatBRL(calendarStats.totalSaved), hideValues)}
                  </span>
                </button>
              )}
            </div>
          </section>
        ) : (
          filteredItems.length > 0 && (
            <section
              aria-label="Totais da busca"
              className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] px-4 py-3 animate-in fade-in duration-150"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                {searchTotals.earnedCount > 0 && (
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                      Entrou · {searchTotals.earnedCount}
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-display tabular-nums">
                      {maskMoney(formatBRL(searchTotals.totalEarned), hideValues, '+')}
                    </span>
                  </div>
                )}
                {searchTotals.savedCount > 0 && (
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                      Guardado · {searchTotals.savedCount}
                    </span>
                    <span className="font-bold text-cyan-600 dark:text-cyan-400 font-display tabular-nums">
                      {maskMoney(formatBRL(searchTotals.totalSaved), hideValues, '+')}
                    </span>
                  </div>
                )}
                {searchTotals.spentCount > 0 && (
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                      Gastou · {searchTotals.spentCount}
                    </span>
                    <span className="font-bold text-rose-600 dark:text-rose-400 font-display tabular-nums">
                      {maskMoney(formatBRL(searchTotals.totalSpent), hideValues, '-')}
                    </span>
                  </div>
                )}
                {searchTotals.earnedCount > 0 && searchTotals.spentCount > 0 && (
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                      Saldo da busca
                    </span>
                    <span
                      className={`font-bold font-display tabular-nums ${
                        searchTotals.net >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {maskMoney(
                        formatBRL(Math.abs(searchTotals.net)),
                        hideValues,
                        searchTotals.net >= 0 ? '+' : '-'
                      )}
                    </span>
                  </div>
                )}
              </div>
            </section>
          )
        )}
      </div>

      {/* Desktop 2-Column Split: Calendar Grid | Day Details or Search Results */}
      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[1.12fr_1fr] lg:gap-6 lg:items-start">
        {/* Calendar Board */}
        <section
          data-tour-id="calendar-board"
          aria-label={`Calendário de ${MONTH_NAMES[currentMonth - 1]} de ${currentYear}`}
          className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 font-display tracking-tight truncate">
              {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </h2>

            <div className="flex items-center gap-3 text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                <span>Entrou</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400" />
                <span>Guardado</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
                <span>Gastou</span>
              </span>
            </div>
          </div>

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 text-center border-b border-zinc-200/60 dark:border-white/[0.06] pb-2">
            {WEEKDAYS.map((w, idx) => (
              <span
                key={w}
                className={`text-[10px] font-semibold tracking-wider font-display ${
                  idx === 0 || idx === 6
                    ? 'text-zinc-400 dark:text-zinc-500'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {w}
              </span>
            ))}
          </div>

          {/* Serene Minimalist Day Grid */}
          <div className="grid grid-cols-7 gap-1 pt-0.5">
            {Array.from({ length: firstDayOfWeek }).map((_, index) => (
              <div
                key={`empty-start-${index}`}
                className="min-h-[52px] sm:min-h-[58px] pointer-events-none opacity-0"
                aria-hidden="true"
              />
            ))}

            {Array.from({ length: daysInMonth }).map((_, index) => {
              const day = index + 1;
              const dateStr = `${currentYear}-${String(currentMonth).padStart(
                2,
                '0'
              )}-${String(day).padStart(2, '0')}`;

              const exps = expensesByDate.get(dateStr) || [];
              const goals = goalDepositsByDate.get(dateStr) || [];
              const refs = refundsByDate.get(dateStr) || [];
              const incs = incomesByDate.get(dateStr) || [];

              const hasExpenses = exps.length > 0;
              const hasGoals = goals.length > 0;
              const hasIncomes = incs.length > 0 || refs.length > 0;

              const daySpent = exps.reduce((acc, curr) => acc + curr.expense.amount, 0);
              const daySaved = goals.reduce((acc, curr) => acc + curr.expense.amount, 0);
              const dayEarned =
                incs.reduce((acc, curr) => acc + curr.amount, 0) +
                refs.reduce((acc, curr) => acc + curr.expense.amount, 0);

              const isToday = isCurrentActiveMonth && day === today.getDate();
              const isSelected = day === safeSelectedDay;
              const isMatchDay = matchingDaysSet.has(day);
              const hasAny = hasIncomes || hasGoals || hasExpenses;

              let cellStyle =
                'bg-transparent hover:bg-zinc-100/80 dark:hover:bg-white/[0.04] border border-transparent';

              if (isSearching) {
                if (isMatchDay) {
                  cellStyle = isSelected
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border border-zinc-900 dark:border-white'
                    : 'bg-zinc-100 dark:bg-white/[0.08] border border-zinc-300 dark:border-white/25';
                } else {
                  cellStyle = 'opacity-25 border border-transparent';
                }
              } else if (isSelected) {
                cellStyle =
                  'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border border-zinc-900 dark:border-white shadow-xs';
              } else if (isToday) {
                cellStyle =
                  'bg-zinc-100/90 dark:bg-white/[0.07] border border-zinc-300/80 dark:border-white/[0.14]';
              } else if (hasAny) {
                cellStyle =
                  'bg-zinc-50/70 dark:bg-white/[0.02] hover:bg-zinc-100 dark:hover:bg-white/[0.05] border border-transparent';
              }

              const formatCompactCell = (val: number) =>
                val >= 1000
                  ? `${(val / 1000).toFixed(1).replace('.0', '')}k`
                  : `${Math.round(val)}`;

              // Single primary figure per day tile to keep calendar ultra-scannable
              const primaryLabel = hasExpenses
                ? maskCompactMoney(formatCompactCell(daySpent), hideValues, '-')
                : hasIncomes
                ? maskCompactMoney(formatCompactCell(dayEarned), hideValues, '+')
                : hasGoals
                ? maskCompactMoney(formatCompactCell(daySaved), hideValues, '+')
                : '';

              const primaryTone = isSelected && !isSearching
                ? 'text-white/85 dark:text-zinc-800'
                : isSelected && isSearching
                ? 'text-white/85 dark:text-zinc-800'
                : hasExpenses
                ? 'text-rose-600 dark:text-rose-400'
                : hasIncomes
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-cyan-600 dark:text-cyan-400';

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  aria-label={`Dia ${day} de ${MONTH_NAMES[currentMonth - 1]}.${
                    hasIncomes ? (hideValues ? ' Com entrada.' : ` Entrou ${formatBRL(dayEarned)}.`) : ''
                  }${hasGoals ? (hideValues ? ' Com aporte guardado.' : ` Guardado ${formatBRL(daySaved)}.`) : ''}${
                    hasExpenses ? (hideValues ? ' Com gasto.' : ` Gastou ${formatBRL(daySpent)}.`) : ''
                  }`}
                  aria-pressed={isSelected}
                  className={`min-h-[52px] sm:min-h-[58px] rounded-xl flex flex-col items-center justify-between py-1.5 px-1 transition-all duration-150 select-none cursor-pointer relative ${cellStyle}`}
                >
                  <span
                    className={`text-xs font-semibold font-display leading-none tabular-nums ${
                      isSelected
                        ? 'text-white dark:text-zinc-950 font-bold'
                        : isToday
                        ? 'text-zinc-950 dark:text-white font-bold'
                        : hasAny
                        ? 'text-zinc-800 dark:text-zinc-200'
                        : 'text-zinc-500 dark:text-zinc-500'
                    }`}
                  >
                    {day}
                  </span>

                  <div className="w-full flex flex-col items-center justify-end gap-0.5">
                    {hasAny && (
                      <>
                        <div className="flex items-center justify-center gap-0.5">
                          {hasIncomes && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                          )}
                          {hasGoals && (
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400" />
                          )}
                          {hasExpenses && (
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
                          )}
                        </div>
                        <span
                          className={`text-[8px] sm:text-[9px] font-semibold font-display tracking-tight truncate max-w-full leading-none tabular-nums ${primaryTone}`}
                        >
                          {primaryLabel}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Panel: Search Results OR Selected Day Details */}
        {isSearching ? (
          <section
            aria-label="Resultados da busca"
            className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden animate-in fade-in duration-200"
          >
            <div className="px-4 py-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 font-display truncate">
                  {filteredItems.length}{' '}
                  {filteredItems.length === 1 ? 'resultado' : 'resultados'} para "{searchQuery}"
                </h3>
                <span className="text-[11px] text-zinc-500 block mt-0.5">
                  Toque para ir até o dia
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white px-3 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] transition cursor-pointer shrink-0"
              >
                Limpar
              </button>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <div className="flex justify-center">
                  <PilaMascot
                    size={44}
                    mood="searching"
                    animationsEnabled={animationsEnabled}
                    interactive
                    ariaLabel="Pila procurando resultados"
                  />
                </div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 font-display">
                  Nenhum resultado
                </p>
                <p className="text-[11px] text-zinc-500 max-w-xs mx-auto">
                  Nada encontrado para "{searchQuery}" em {MONTH_NAMES[currentMonth - 1]}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05] max-h-96 overflow-y-auto px-4">
                {filteredItems.slice(0, visibleSearchLimit).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (item.day >= 1) setSelectedDay(item.day);
                    }}
                    className="py-3 hover:bg-zinc-50/60 dark:hover:bg-white/[0.02] -mx-2 px-2 rounded-lg transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-zinc-100 dark:bg-white/[0.05] ${
                          item.type === 'income' || item.type === 'refund'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.type === 'goal'
                            ? 'text-cyan-600 dark:text-cyan-400'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {item.type === 'income' ? (
                          <ArrowDownLeft className="w-4 h-4 stroke-[1.75]" />
                        ) : item.type === 'refund' ? (
                          <RotateCcw className="w-4 h-4 stroke-[1.75]" />
                        ) : item.type === 'goal' ? (
                          <PiggyBank className="w-4 h-4 stroke-[1.75]" />
                        ) : (
                          <CategoryIcon name={item.categoryIcon || 'tag'} className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 block truncate">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-zinc-500 block truncate">
                          Dia {item.day}
                          {' · '}
                          {item.type === 'income'
                            ? 'Entrada'
                            : item.type === 'refund'
                            ? `Reembolso em ${item.categoryName}`
                            : item.type === 'goal'
                            ? `Guardado em ${item.categoryName}`
                            : item.categoryName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-xs font-semibold font-display tabular-nums mr-1 ${
                          item.type === 'income' || item.type === 'refund'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.type === 'goal'
                            ? 'text-cyan-600 dark:text-cyan-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {maskMoney(
                          formatBRL(item.amount),
                          hideValues,
                          item.type === 'income' || item.type === 'refund' || item.type === 'goal'
                            ? '+'
                            : '-'
                        )}
                      </span>
                      {(item.type === 'expense' || item.type === 'refund' || item.type === 'goal') &&
                        item.rawExpense && (
                          <>
                            {onEditExpense && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const cat = (monthData.categories || []).find(
                                    (c) => c.id === item.rawExpense!.categoryId
                                  );
                                  const exp = cat?.expenses?.find(
                                    (ex) => ex.id === item.rawExpense!.expenseId
                                  );
                                  if (cat && exp) onEditExpense(cat, exp);
                                }}
                                aria-label="Editar lançamento"
                                className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteExpense(item.rawExpense!.categoryId, item.rawExpense!.expenseId);
                              }}
                              aria-label={
                                item.type === 'refund'
                                  ? 'Excluir reembolso'
                                  : item.type === 'goal'
                                  ? 'Excluir aporte'
                                  : 'Excluir gasto'
                              }
                              className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      {item.type === 'income' && item.rawIncomeId && (
                        <>
                          {onEditIncomeEntry && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const inc = (monthData.incomes || []).find(
                                  (i) => i.id === item.rawIncomeId
                                );
                                if (inc) onEditIncomeEntry(inc);
                              }}
                              aria-label="Editar entrada"
                              className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteIncomeEntry && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteIncomeEntry(item.rawIncomeId!);
                              }}
                              aria-label="Excluir entrada"
                              className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {filteredItems.length > visibleSearchLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleSearchLimit((prev) => prev + 40)}
                    className="w-full py-2.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer text-center"
                  >
                    Mostrar mais ({filteredItems.length - visibleSearchLimit})
                  </button>
                )}
              </div>
            )}
          </section>
        ) : (
          /* Selected Day Details Card */
          <section
            aria-label={`Detalhes de ${selectedDateStr}`}
            className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden"
          >
            {/* Header Row */}
            <div className="p-4 sm:px-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display truncate">
                  {safeSelectedDay} de {MONTH_NAMES[currentMonth - 1]}
                  {isCurrentActiveMonth && safeSelectedDay === today.getDate() && (
                    <span className="text-zinc-400 dark:text-zinc-500 font-medium"> · Hoje</span>
                  )}
                </h3>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 capitalize block mt-0.5">
                  {selectedDayOfWeekName}
                </span>
              </div>

              <div className="text-right space-y-0.5 shrink-0 font-display tabular-nums text-xs">
                {totalEarnedOnSelectedDay + totalRefundedOnSelectedDay > 0 && (
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {maskMoney(
                      formatBRL(totalEarnedOnSelectedDay + totalRefundedOnSelectedDay),
                      hideValues,
                      '+'
                    )}
                  </p>
                )}
                {totalSavedOnSelectedDay > 0 && (
                  <p className="font-semibold text-cyan-600 dark:text-cyan-400">
                    {maskMoney(formatBRL(totalSavedOnSelectedDay), hideValues, '+')}
                  </p>
                )}
                {totalSpentOnSelectedDay > 0 && (
                  <p className="font-semibold text-rose-600 dark:text-rose-400">
                    {maskMoney(formatBRL(totalSpentOnSelectedDay), hideValues, '-')}
                  </p>
                )}
                {!hasAnyActivityOnSelectedDay && (
                  <p className="text-zinc-400 dark:text-zinc-500 font-medium">
                    {maskMoney('R$\u00A00,00', hideValues)}
                  </p>
                )}
              </div>
            </div>

            {/* Unified Hairline-Divided Transactions OR Empty State */}
            {unifiedDayEntries.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <div className="flex justify-center">
                  <PilaMascot
                    size={48}
                    mood="nap"
                    animationsEnabled={animationsEnabled}
                    interactive
                    ariaLabel="Pila dormindo em dia sem gastos"
                  />
                </div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 font-display">
                  Nenhum lançamento
                </p>
                <p className="text-[11px] text-zinc-500 max-w-xs mx-auto">
                  O Pila está tirando um cochilo porque não houve movimentação no dia {safeSelectedDay}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05] max-h-80 overflow-y-auto px-4 sm:px-5">
                {unifiedDayEntries.slice(0, visibleDayEntriesLimit).map((entry) => {
                  const isPositive = entry.kind !== 'expense';
                  const handleEdit = () => {
                    if (entry.incomeEntry && onEditIncomeEntry) {
                      onEditIncomeEntry(entry.incomeEntry);
                    } else if (entry.expensePair && onEditExpense) {
                      onEditExpense(entry.expensePair.category, entry.expensePair.expense);
                    }
                  };

                  return (
                    <div
                      key={entry.key}
                      onClick={handleEdit}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleEdit();
                        }
                      }}
                      className="py-3 -mx-2 px-2 rounded-lg hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] flex items-center justify-between gap-2.5 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/[0.05] flex items-center justify-center shrink-0 ${
                            entry.kind === 'income' || entry.kind === 'refund'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : entry.kind === 'goal'
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {entry.kind === 'income' ? (
                            <ArrowDownLeft className="w-4 h-4 stroke-[1.75]" />
                          ) : entry.kind === 'refund' ? (
                            <RotateCcw className="w-4 h-4 stroke-[1.75]" />
                          ) : (
                            <CategoryIcon name={entry.iconName || 'tag'} className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 block truncate">
                            {entry.title}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                            {entry.subtitle}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-xs font-semibold font-display tabular-nums mr-1 ${
                            entry.kind === 'income' || entry.kind === 'refund'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : entry.kind === 'goal'
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {maskMoney(formatBRL(entry.amount), hideValues, isPositive ? '+' : '-')}
                        </span>

                        {entry.incomeEntry && onDeleteIncomeEntry && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteIncomeEntry(entry.incomeEntry!.id);
                            }}
                            aria-label={`Excluir entrada ${entry.title}`}
                            className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {entry.expensePair && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteExpense(
                                entry.expensePair!.category.id,
                                entry.expensePair!.expense.id
                              );
                            }}
                            aria-label={`Excluir lançamento ${entry.title}`}
                            className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {unifiedDayEntries.length > visibleDayEntriesLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleDayEntriesLimit((prev) => prev + 40)}
                    className="w-full py-2.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer text-center"
                  >
                    Mostrar mais ({unifiedDayEntries.length - visibleDayEntriesLimit})
                  </button>
                )}
              </div>
            )}

            {/* Quick Day Action Footer */}
            <div className="p-4 sm:px-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleStartAddExpense}
                className="py-2.5 px-3 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-98 text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-rose-500" />
                <span>Registrar Gasto</span>
              </button>

              <button
                type="button"
                onClick={handleStartAddIncome}
                className="py-2.5 px-3 rounded-full bg-zinc-900 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 active:scale-98 text-xs font-semibold text-white dark:text-zinc-950 flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar Entrada</span>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Category Picker Sheet */}
      {isCategoryPickerOpen &&
        (() => {
          const sheetNode = (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-modal-backdrop"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsCategoryPickerOpen(false);
              }}
            >
              <div className="w-full max-w-sm sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#0e0e11] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-2xl animate-modal-sheet max-h-[80vh] flex flex-col">
                <div className="p-5 pb-3.5 border-b border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 font-display">
                      Em qual categoria você gastou?
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      Dia {safeSelectedDay} de {MONTH_NAMES[currentMonth - 1]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCategoryPickerOpen(false)}
                    aria-label="Fechar"
                    className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05] overflow-y-auto px-5 py-1">
                  {monthData.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setIsCategoryPickerOpen(false);
                        onOpenExpenseModal(cat, selectedDateStr);
                      }}
                      className="w-full py-3 -mx-2 px-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-white/[0.03] text-left transition flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/[0.05] flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0">
                          <CategoryIcon name={cat.icon} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block truncate">
                            {cat.name}
                          </span>
                          <span className="text-[11px] text-zinc-500 block">
                            Orçado {maskMoney(formatBRL(cat.budgeted), hideValues)}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
          return typeof document !== 'undefined' ? createPortal(sheetNode, document.body) : sheetNode;
        })()}
    </div>
  );
};

export const ExpensesCalendar = memo(ExpensesCalendarComponent);
