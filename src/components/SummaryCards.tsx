import React, { memo, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, PiggyBank, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatBRL, MonthComparison } from '../utils/finance';
import { MonthSummary } from '../types/finance';
import { maskMoney } from '../utils/privacy';
import { useCountUp } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';
import { calculateDailySpendingPace } from '../utils/dailyPace';

interface SummaryCardsProps {
  summary: MonthSummary;
  currentMonth: number;
  currentYear: number;
  incomesCount?: number;
  comparison?: MonthComparison;
  onEditIncome: () => void;
  onAddIncome?: () => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
}

const SummaryCardsComponent: React.FC<SummaryCardsProps> = ({
  summary,
  currentMonth,
  currentYear,
  incomesCount = 0,
  comparison,
  onEditIncome,
  onAddIncome,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
}) => {
  const [showPlanningDetails, setShowPlanningDetails] = useState(false);

  const isFreeNegative = summary.freeMoney < 0;

  const remaining = summary.totalRemaining;
  const isRemainingNegative = remaining < 0;
  const isRemainingNearZero =
    !isRemainingNegative &&
    (remaining === 0 || remaining <= 50 || (summary.income > 0 && remaining / summary.income <= 0.05));

  const remainingTextColor = isRemainingNegative
    ? 'text-rose-600 dark:text-rose-400'
    : isRemainingNearZero
    ? 'text-amber-600 dark:text-amber-400'
    : 'text-zinc-950 dark:text-white';

  const pace = useMemo(
    () =>
      calculateDailySpendingPace({
        summary,
        month: currentMonth,
        year: currentYear,
      }),
    [summary, currentMonth, currentYear]
  );

  const spentPercentage =
    summary.income > 0 ? Math.round((summary.totalSpent / summary.income) * 100) : 0;

  const plannedPercentage =
    summary.income > 0
      ? Math.min(100, Math.round((summary.totalBudgeted / summary.income) * 100))
      : summary.totalBudgeted > 0
      ? 100
      : 0;

  const animatedIncome = useCountUp(summary.income, animationsEnabled, resetKey);
  const animatedSpent = useCountUp(summary.totalSpent, animationsEnabled, resetKey);
  const animatedRemaining = useCountUp(summary.totalRemaining, animationsEnabled, resetKey);
  const animatedBudgeted = useCountUp(summary.totalBudgeted, animationsEnabled, resetKey);
  const animatedFreeMoney = useCountUp(summary.freeMoney, animationsEnabled, resetKey);
  const animatedSavedGoals = useCountUp(summary.totalSavedGoals || 0, animationsEnabled, resetKey);
  const animatedDailyLimit = useCountUp(pace.dailyRemainingAllowance, animationsEnabled, resetKey);
  const animatedDailyAverage = useCountUp(pace.actualDailyAverage, animationsEnabled, resetKey);
  const animatedProjectedSpent = useCountUp(pace.projectedMonthSpent, animationsEnabled, resetKey);
  const animatedPlannedPercent = useMountProgress(plannedPercentage, animationsEnabled, resetKey);

  const showHeroDailyHint =
    pace.monthStatus === 'current' &&
    pace.dailyRemainingAllowance > 0 &&
    summary.income > 0 &&
    !isRemainingNegative;

  const remainingSubtitle = isRemainingNegative
    ? 'Acima da renda'
    : isRemainingNearZero && summary.income > 0
    ? 'No limite'
    : showHeroDailyHint
    ? `Até ${maskMoney(formatBRL(animatedDailyLimit), hideValues)}/dia · ${
        pace.remainingDays === 1 ? 'último dia' : `${pace.remainingDays} dias`
      }`
    : summary.totalSavedGoals > 0
    ? 'Livre após cofrinhos'
    : 'Disponível no mês';

  const handleIncomeClick = () => {
    if (onAddIncome) {
      onAddIncome();
    } else {
      onEditIncome();
    }
  };

  const hasComparison =
    comparison && comparison.hasPreviousData && (comparison.currentSpent > 0 || comparison.previousSpent > 0);
  const isSpentHigher = (comparison?.spentDelta || 0) > 0;
  const isSpentLower = (comparison?.spentDelta || 0) < 0;

  return (
    <section
      aria-label="Resumo Financeiro do Mês"
      className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden"
    >
      {/* Hero Focal Anchor: Saldo Atual + + Entrada */}
      <div className="p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block">
              Saldo atual
            </span>
            <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
              <p
                className={`text-2xl sm:text-[26px] font-bold tracking-tight font-display tabular-nums leading-tight truncate ${remainingTextColor}`}
              >
                {maskMoney(formatBRL(animatedRemaining), hideValues)}
              </p>
              {summary.totalSavedGoals > 0 && (
                <span
                  data-testid="summary-saved-goals-badge"
                  title="Dinheiro guardado nos cofrinhos"
                  aria-label={`Guardado ${maskMoney(formatBRL(animatedSavedGoals), hideValues)}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold font-display tabular-nums text-cyan-600 dark:text-cyan-400 whitespace-nowrap"
                >
                  <PiggyBank className="w-3.5 h-3.5 stroke-[2.1] shrink-0" />
                  <span>{maskMoney(formatBRL(animatedSavedGoals), hideValues)}</span>
                </span>
              )}
            </div>
            <span
              className={`mt-1 block text-[11px] ${
                isRemainingNegative ? 'text-rose-600/85 dark:text-rose-400/85' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {remainingSubtitle}
            </span>
          </div>

          <button
            type="button"
            data-tour-id="summary-income"
            onClick={handleIncomeClick}
            aria-label="Abrir e cadastrar renda ou entradas do mês"
            className="px-3.5 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Entrada</span>
          </button>
        </div>

        {/* Clean Unboxed Key Figures Strip (only Renda and Gastos) */}
        <div className="grid grid-cols-2 gap-4 pt-1">
          <button
            type="button"
            onClick={handleIncomeClick}
            aria-label="Ver ou editar entradas de renda"
            className="text-left min-w-0 group cursor-pointer focus:outline-none"
          >
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors block truncate">
              Renda
              {incomesCount > 0 && (
                <span className="text-zinc-400 dark:text-zinc-500"> · {incomesCount}</span>
              )}
            </span>
            <span className="mt-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 font-display tabular-nums block truncate">
              {maskMoney(formatBRL(animatedIncome), hideValues)}
            </span>
          </button>

          <div className="min-w-0">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
              Gastos
              {summary.income > 0 && (
                <span
                  className={`tabular-nums ${
                    spentPercentage > 100 ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {' '}· {hideValues ? '••%' : `${spentPercentage}%`}
                </span>
              )}
            </span>
            <span
              className={`mt-0.5 text-sm font-bold font-display tabular-nums block truncate ${
                summary.totalSpent > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-800 dark:text-zinc-200'
              }`}
            >
              {maskMoney(formatBRL(animatedSpent), hideValues)}
            </span>
          </div>
        </div>
      </div>

      {/* Slim Planning Bar & Expandable Details (includes month comparison inside) */}
      <div data-tour-id="summary-planning">
        <button
          type="button"
          onClick={() => setShowPlanningDetails(!showPlanningDetails)}
          aria-expanded={showPlanningDetails}
          className="w-full px-5 py-3.5 text-left hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Orçado{' '}
              <strong className="font-semibold font-display tabular-nums text-zinc-900 dark:text-zinc-100">
                {maskMoney(formatBRL(animatedBudgeted), hideValues)}
              </strong>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-[11px] font-semibold font-display tabular-nums ${
                  isFreeNegative
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isFreeNegative
                  ? `Excedeu ${maskMoney(formatBRL(Math.abs(animatedFreeMoney)), hideValues)}`
                  : `${maskMoney(formatBRL(animatedFreeMoney), hideValues)} livre`}
              </span>
              {showPlanningDetails ? (
                <ChevronUp className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
              )}
            </div>
          </div>

          <div className="mt-2 h-1 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800/80 overflow-hidden">
            <div
              data-testid="summary-planned-progress"
              className={`h-full rounded-full ${
                isFreeNegative
                  ? 'bg-rose-500'
                  : plannedPercentage >= 95
                  ? 'bg-zinc-900 dark:bg-white'
                  : 'bg-amber-400'
              }`}
              style={{
                width: `${animatedPlannedPercent}%`,
                transition: animationsEnabled
                  ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
          </div>
        </button>

        <div className={`accordion-collapse ${showPlanningDetails ? 'expanded' : ''}`}>
          <div className="accordion-inner">
            <div className="px-5 pb-4 pt-3 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>Planejado ({summary.categoriesSummary.length} categorias)</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-display tabular-nums">
                  {maskMoney(formatBRL(animatedBudgeted), hideValues)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>{isFreeNegative ? 'Excedente' : 'Saldo sem categoria'}</span>
                <span
                  className={`font-semibold font-display tabular-nums ${
                    isFreeNegative
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {maskMoney(formatBRL(animatedFreeMoney), hideValues)}
                </span>
              </div>

              {pace.paceStatus !== 'empty' && (
                <div
                  data-testid="summary-daily-pace"
                  className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-2"
                >
                  {pace.monthStatus !== 'past' && pace.dailyRemainingAllowance > 0 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>
                        Limite diário (
                        {pace.remainingDays === 1 ? 'hoje' : `${pace.remainingDays} dias`})
                      </span>
                      <span
                        className={`font-semibold font-display tabular-nums ${
                          pace.paceStatus === 'watch'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {maskMoney(formatBRL(animatedDailyLimit), hideValues)}/dia
                      </span>
                    </div>
                  )}

                  {pace.actualDailyAverage > 0 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>Média gasta/dia</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-display tabular-nums">
                        {maskMoney(formatBRL(animatedDailyAverage), hideValues)}/dia
                      </span>
                    </div>
                  )}

                  {pace.monthStatus === 'current' && summary.totalSpent > 0 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>Projeção do mês</span>
                      <span
                        className={`font-semibold font-display tabular-nums ${
                          summary.income > 0 && pace.projectedMonthSpent > summary.income
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {maskMoney(formatBRL(animatedProjectedSpent), hideValues)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {hasComparison && comparison && (
                <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                    {isSpentHigher ? (
                      <TrendingUp className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    ) : (
                      <TrendingDown
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSpentLower ? 'text-emerald-500' : 'text-zinc-400'
                        }`}
                      />
                    )}
                    <span>vs. mês anterior</span>
                  </span>
                  <span
                    className={`font-semibold font-display tabular-nums ${
                      isSpentLower
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isSpentHigher
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-zinc-500'
                    }`}
                  >
                    {hideValues
                      ? '••%'
                      : comparison.spentDeltaPercent !== null
                      ? `${comparison.spentDelta > 0 ? '+' : ''}${comparison.spentDeltaPercent}%`
                      : maskMoney(
                          formatBRL(Math.abs(comparison.spentDelta)),
                          hideValues,
                          comparison.spentDelta >= 0 ? '+' : '-'
                        )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const SummaryCards = memo(SummaryCardsComponent);
