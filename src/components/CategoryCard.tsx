import React, { memo, useState } from 'react';
import { Plus, Edit2, ChevronDown, ChevronUp, Trash2, GripVertical, Repeat } from 'lucide-react';
import { formatBRL, formatShortBRDate } from '../utils/finance';
import { Category, Expense } from '../types/finance';
import { CategoryIcon } from './CategoryIcon';
import { maskMoney } from '../utils/privacy';
import { useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';

interface CategoryCardProps {
  category: Category;
  spent: number;
  percentage: number;
  totalCategoriesSpent?: number;
  cumulativeGoalSaved?: number;
  onAddExpense: (category: Category) => void;
  onEditCategory: (category: Category) => void;
  onEditExpense?: (category: Category, expense: Expense) => void;
  onDeleteExpense: (categoryId: string, expenseId: string) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  isDragging?: boolean;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
}

const EXPENSES_BATCH_SIZE = 30;

const CategoryCardComponent: React.FC<CategoryCardProps> = ({
  category,
  spent,
  percentage,
  totalCategoriesSpent = 0,
  cumulativeGoalSaved,
  onAddExpense,
  onEditCategory,
  onEditExpense,
  onDeleteExpense,
  dragHandleProps,
  isDragging = false,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
}) => {
  const [showExpenses, setShowExpenses] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(EXPENSES_BATCH_SIZE);

  const isGoal = category.kind === 'goal';
  const hasGoalTarget = isGoal && (category.goalTarget || 0) > 0;
  const totalAccumulated = isGoal
    ? cumulativeGoalSaved !== undefined
      ? cumulativeGoalSaved
      : Math.max(0, spent)
    : 0;

  const spendingSharePct =
    !isGoal && totalCategoriesSpent > 0
      ? Math.min(100, Math.round((Math.max(0, spent) / totalCategoriesSpent) * 100))
      : 0;

  const displayPercentage = isGoal
    ? hasGoalTarget
      ? Math.min(100, (totalAccumulated / category.goalTarget!) * 100)
      : percentage
    : spendingSharePct;

  const progressBg = isGoal
    ? 'bg-zinc-900 dark:bg-white'
    : 'bg-emerald-500';

  const {
    budgeted: animatedBudgeted,
    spent: animatedSpent,
    accumulated: animatedAccumulated,
  } = useCountUpGroup(
    {
      budgeted: category.budgeted,
      spent,
      accumulated: totalAccumulated,
    },
    animationsEnabled,
    resetKey
  );
  const animatedPercent = useMountProgress(displayPercentage, animationsEnabled, resetKey);

  const expensesCount = category.expenses ? category.expenses.length : 0;
  const hasRefunds = (category.expenses || []).some((e) => e.kind === 'refund');

  return (
    <article
      aria-label={`Categoria ${category.name}`}
      className={`rounded-[24px] p-4 space-y-3 transition-[border-color,box-shadow,transform] duration-150 ${
        isDragging
          ? 'liquid-glass-popover border-2 border-emerald-500/80 shadow-xl scale-[1.01] z-30'
          : 'liquid-glass-card hover:border-zinc-300/90 dark:hover:border-white/[0.15]'
      }`}
    >
      {/* Clean Single Header Row */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {dragHandleProps && (
            <div
              {...dragHandleProps}
              role="button"
              tabIndex={0}
              title="Segure e arraste para mudar a ordem"
              aria-label={`Segure e arraste para reordenar categoria ${category.name}`}
              className="p-1 -ml-1 text-zinc-300 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-300 cursor-grab active:cursor-grabbing transition touch-none select-none shrink-0"
            >
              <GripVertical className="w-4 h-4" />
            </div>
          )}

          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isGoal
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                : 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/14 dark:text-emerald-300'
            }`}
          >
            <CategoryIcon name={category.icon} className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1">
            {isGoal && (
              <span
                data-testid={`category-cofrinho-badge-${category.id}`}
                className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 leading-none mb-1 font-display"
              >
                Cofrinho
              </span>
            )}
            <h3 className="font-semibold text-xs sm:text-[13.5px] text-zinc-900 dark:text-zinc-100 leading-snug break-words tracking-tight font-display">
              {category.name}
            </h3>
            {isGoal ? (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums mt-0.5">
                Meta{' '}
                <span className="text-zinc-700 dark:text-zinc-300 font-medium font-display">
                  {maskMoney(formatBRL(animatedBudgeted), hideValues)}
                </span>
                {hasGoalTarget && (
                  <span className="text-zinc-400 dark:text-zinc-500">
                    {' '}· Obj. {maskMoney(formatBRL(category.goalTarget!), hideValues)}
                  </span>
                )}
              </p>
            ) : (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums mt-0.5">
                {expensesCount === 0
                  ? 'Sem lançamentos no mês'
                  : `${expensesCount} ${
                      hasRefunds
                        ? expensesCount === 1
                          ? 'movimentação'
                          : 'movimentações'
                        : expensesCount === 1
                        ? 'gasto no mês'
                        : 'gastos no mês'
                    }`}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onEditCategory(category)}
            aria-label={`Editar categoria ${category.name}`}
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.08] transition active:scale-95 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onAddExpense(category)}
            aria-label={
              isGoal ? `Registrar aporte em ${category.name}` : `Registrar gasto em ${category.name}`
            }
            className={`h-8 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer whitespace-nowrap ${
              isGoal
                ? 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950'
                : 'bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.3]" />
            <span>{isGoal ? 'Aporte' : 'Gasto'}</span>
          </button>
        </div>
      </div>

      {/* Slim Progress Bar & Metric Row */}
      <div className="space-y-1.5">
        <div className="w-full h-1.5 rounded-full bg-zinc-200/75 dark:bg-white/[0.07] overflow-hidden">
          <div
            data-testid={`category-progress-${category.id}`}
            className={`h-full rounded-full ${progressBg}`}
            style={{
              width: `${animatedPercent}%`,
              transition: animationsEnabled
                ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          {isGoal ? (
            <>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                Mês:{' '}
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-display">
                  {maskMoney(formatBRL(Math.max(0, animatedSpent)), hideValues)}
                </span>
              </span>
              <span className="font-semibold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                Acumulado {maskMoney(formatBRL(animatedAccumulated), hideValues)}
                {hasGoalTarget && totalAccumulated >= category.goalTarget! ? ' · Meta!' : ''}
              </span>
            </>
          ) : (
            <>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                Total gasto{' '}
                <span className="text-zinc-900 dark:text-zinc-100 font-bold font-display">
                  {maskMoney(formatBRL(animatedSpent), hideValues)}
                </span>
              </span>
              <span className="font-semibold font-display tabular-nums text-zinc-500 dark:text-zinc-400">
                {hideValues ? '••%' : `${spendingSharePct}% dos gastos`}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Quiet Inline Actions: Disclosure */}
      {expensesCount > 0 && (
        <div className="flex items-center justify-between gap-3 pt-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setShowExpenses((prev) => {
                const next = !prev;
                if (!next) setVisibleLimit(EXPENSES_BATCH_SIZE);
                return next;
              });
            }}
            aria-label={`${showExpenses ? 'Ocultar' : 'Ver'} histórico de ${category.name}`}
            aria-expanded={showExpenses}
            className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium transition cursor-pointer shrink-0 px-2 py-0.5 -ml-2 rounded-full hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]"
          >
            <span className="tabular-nums">
              {showExpenses ? 'Ocultar' : 'Ver'} {expensesCount}{' '}
              {isGoal
                ? expensesCount === 1
                  ? 'aporte'
                  : 'aportes'
                : hasRefunds
                ? 'mov.'
                : expensesCount === 1
                ? 'gasto'
                : 'gastos'}
            </span>
            {showExpenses ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      )}

      {/* Expanded Hairline-Divided Expense List */}
      <div className={`accordion-collapse ${showExpenses && expensesCount > 0 ? 'expanded' : ''}`}>
        <div className="accordion-inner">
          <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] divide-y divide-zinc-200/50 dark:divide-white/[0.05] max-h-52 overflow-y-auto">
            {showExpenses &&
              (category.expenses || []).slice(0, visibleLimit).map((exp: Expense) => {
                const isRefund = exp.kind === 'refund';
                const isPositiveRow = isGoal ? !isRefund : isRefund;
                return (
                  <div
                    key={exp.id}
                    onClick={() => onEditExpense?.(category, exp)}
                    role={onEditExpense ? 'button' : undefined}
                    tabIndex={onEditExpense ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (onEditExpense && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onEditExpense(category, exp);
                      }
                    }}
                    title={onEditExpense ? 'Toque para editar lançamento' : undefined}
                    className={`flex items-center justify-between py-2 text-xs transition ${
                      onEditExpense ? 'cursor-pointer hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.03] -mx-2 px-2 rounded-2xl' : ''
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-zinc-800 dark:text-zinc-200 font-medium truncate text-xs flex items-center gap-1">
                        <span className="truncate">
                          {exp.description ||
                            (isGoal
                              ? isRefund
                                ? 'Resgate'
                                : 'Aporte no cofrinho'
                              : isRefund
                              ? 'Reembolso'
                              : 'Gasto sem descrição')}
                        </span>
                        {exp.recurringTemplateId && (
                          <Repeat className="w-3 h-3 text-zinc-400 shrink-0" />
                        )}
                      </p>
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-display tabular-nums">
                        {formatShortBRDate(exp.date)}
                        {isGoal
                          ? isRefund
                            ? ' · Resgate'
                            : ' · Aporte'
                          : isRefund
                          ? ' · Reembolso'
                          : ''}
                        {exp.recurringTemplateId ? ' · Fixo' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`font-semibold text-xs font-display tabular-nums mr-1 ${
                          isPositiveRow
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {maskMoney(formatBRL(exp.amount), hideValues, isPositiveRow ? '+' : '-')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteExpense(category.id, exp.id);
                        }}
                        aria-label={`Excluir ${isRefund ? 'reembolso' : 'gasto'} ${exp.description || (hideValues ? 'item' : formatBRL(exp.amount))}`}
                        className="p-1.5 rounded-full text-zinc-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            {showExpenses && expensesCount > visibleLimit && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + EXPENSES_BATCH_SIZE)}
                className="w-full py-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer text-center"
              >
                Ver mais ({expensesCount - visibleLimit})
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export const CategoryCard = memo(CategoryCardComponent);
