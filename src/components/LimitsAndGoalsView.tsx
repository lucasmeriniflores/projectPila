import React, { memo, useMemo } from 'react';
import { Plus, Copy } from 'lucide-react';
import { Reorder } from 'motion/react';
import { Category, Expense, MonthSummary } from '../types/finance';
import { DEFAULT_SPENDING_CATEGORIES, formatBRL } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { CategoryIcon } from './CategoryIcon';
import { ReorderableCategoryItem } from './ReorderableCategoryItem';
import { CopyPreviousMonthBanner } from './CopyPreviousMonthBanner';
import { useCountUp } from '../hooks/useCountUp';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

interface LimitsAndGoalsViewProps {
  summary: MonthSummary;
  categories: Category[];
  prevMonth: number;
  prevYear: number;
  hasPrevCategories: boolean;
  prevCategoriesCount: number;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
  onCreateCategory: () => void;
  onAddPresetCategory?: (preset: { name: string; icon: string; color: string }) => void;
  onSeedDefaultCategories?: () => void;
  onCopyPreviousMonth: () => void;
  onReorderCategories: (nextCategories: Category[]) => void;
  onAddExpense: (category: Category) => void;
  onEditCategory: (category: Category) => void;
  onEditExpense: (category: Category, expense: Expense) => void;
  onDeleteExpense: (categoryId: string, expenseId: string) => void;
}

const LimitsAndGoalsViewComponent: React.FC<LimitsAndGoalsViewProps> = ({
  summary,
  categories,
  prevMonth,
  prevYear,
  hasPrevCategories,
  prevCategoriesCount,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
  onCreateCategory,
  onAddPresetCategory,
  onSeedDefaultCategories,
  onCopyPreviousMonth,
  onReorderCategories,
  onAddExpense,
  onEditCategory,
  onEditExpense,
  onDeleteExpense,
}) => {
  // Categorias shows strictly regular expense categories (Cofrinhos/Metas live exclusively in Metas)
  const budgetCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'goal'),
    [categories]
  );

  const goalCategories = useMemo(
    () => categories.filter((c) => c.kind === 'goal'),
    [categories]
  );

  const budgetSummaries = useMemo(
    () => summary.categoriesSummary.filter((item) => item.category.kind !== 'goal'),
    [summary.categoriesSummary]
  );

  const totalSpentCategories = useMemo(
    () => budgetSummaries.reduce((sum, item) => sum + Math.max(0, item.spent), 0),
    [budgetSummaries]
  );

  const topCategoriesShare = useMemo(() => {
    if (totalSpentCategories <= 0) return [];
    return [...budgetSummaries]
      .filter((item) => item.spent > 0)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 4)
      .map((item) => ({
        id: item.category.id,
        name: item.category.name,
        spent: item.spent,
        pct: Math.round((item.spent / totalSpentCategories) * 100),
      }));
  }, [budgetSummaries, totalSpentCategories]);

  const missingPresets = useMemo(() => {
    const existingNames = new Set(
      budgetCategories.map((c) => c.name.trim().toLowerCase())
    );
    return DEFAULT_SPENDING_CATEGORIES.filter(
      (preset) => !existingNames.has(preset.name.toLowerCase())
    );
  }, [budgetCategories]);

  const animatedTotalSpent = useCountUp(
    totalSpentCategories,
    animationsEnabled,
    resetKey
  );
  const { isDragging: isDraggingPresets, dragScrollProps: presetScrollProps } =
    useHorizontalDragScroll<HTMLDivElement>();

  const handleReorderBudget = (reorderedBudget: Category[]) => {
    onReorderCategories([...reorderedBudget, ...goalCategories]);
  };

  return (
    <div data-tour-id="categories-section" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white font-display tracking-tight">
            Categorias
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Organize para onde vai cada gasto no mês, sem tetos nem travas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasPrevCategories && budgetCategories.length > 0 && (
            <button
              type="button"
              onClick={onCopyPreviousMonth}
              className="px-3.5 h-9 rounded-full liquid-glass-card text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition active:scale-96"
            >
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden xs:inline">Copiar anterior</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateCategory}
            className="px-4 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-96 cursor-pointer shrink-0 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Nova categoria</span>
          </button>
        </div>
      </div>

      {/* Category Spending Overview Card */}
      {budgetCategories.length > 0 && (
        <section
          aria-label="Resumo das categorias no mês"
          className="rounded-[26px] liquid-glass-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                Total em categorias ({budgetCategories.length})
              </span>
              <p className="text-lg sm:text-xl font-bold font-display tabular-nums text-zinc-950 dark:text-white mt-0.5">
                {maskMoney(formatBRL(animatedTotalSpent), hideValues)}
              </p>
            </div>
            {topCategoriesShare.length > 0 && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                Maior: {topCategoriesShare[0].name}
              </span>
            )}
          </div>

          {topCategoriesShare.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {topCategoriesShare.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.06] text-[11px] text-zinc-700 dark:text-zinc-200 tabular-nums"
                >
                  <span className="font-medium truncate max-w-[110px]">{item.name}</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold font-display">
                    {hideValues ? '••%' : `${item.pct}%`}
                  </span>
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quick 1-Tap Add Pills for Missing Preset Categories */}
      {onAddPresetCategory && missingPresets.length > 0 && budgetCategories.length > 0 && (
        <div
          {...presetScrollProps}
          className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 px-0.5 scroll-px-1 touch-pan-x select-none ${
            isDraggingPresets ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0 mr-0.5">
            Adicionar rápido:
          </span>
          {missingPresets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onAddPresetCategory(preset)}
              className="h-7 px-3 rounded-full liquid-glass-card text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition active:scale-95"
            >
              <CategoryIcon name={preset.icon} className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>+ {preset.name}</span>
            </button>
          ))}
        </div>
      )}

      {budgetCategories.length === 0 ? (
        <CopyPreviousMonthBanner
          prevMonth={prevMonth}
          prevYear={prevYear}
          hasPrevCategories={hasPrevCategories}
          prevCategoriesCount={prevCategoriesCount}
          animationsEnabled={animationsEnabled}
          onCopy={onCopyPreviousMonth}
          onAddManual={onCreateCategory}
          onSeedDefaults={onSeedDefaultCategories}
          title="Nenhuma categoria neste mês"
          createLabel="+ Nova categoria"
        />
      ) : (
        <Reorder.Group
          axis="y"
          values={budgetCategories}
          onReorder={handleReorderBudget}
          className="grid grid-cols-1 md:grid-cols-2 gap-3 list-none p-0 m-0"
        >
          {budgetSummaries.map((item) => (
            <ReorderableCategoryItem
              key={item.category.id}
              category={item.category}
              spent={item.spent}
              percentage={item.percentage}
              totalCategoriesSpent={totalSpentCategories}
              onAddExpense={onAddExpense}
              onEditCategory={onEditCategory}
              onEditExpense={onEditExpense}
              onDeleteExpense={onDeleteExpense}
              hideValues={hideValues}
              animationsEnabled={animationsEnabled}
              resetKey={resetKey}
            />
          ))}
        </Reorder.Group>
      )}
    </div>
  );
};

export const LimitsAndGoalsView = memo(LimitsAndGoalsViewComponent);
