import React, { memo, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, PiggyBank, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatBRL, MonthComparison } from '../utils/finance';
import { MonthSummary } from '../types/finance';
import { maskMoney } from '../utils/privacy';
import { useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';
import { calculateDailySpendingPace } from '../utils/dailyPace';

interface SummaryCardsProps {
  summary: MonthSummary;
  currentMonth: number;
  currentYear: number;
  incomesCount?: number;
  unpaidInvoicesTotal?: number;
  pendingBillsTotal?: number;
  comparison?: MonthComparison;
  onEditIncome: () => void;
  onAddIncome?: () => void;
  onAddExpense?: () => void;
  onOpenCards?: () => void;
  onOpenSubscriptions?: () => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
}

const SummaryCardsComponent: React.FC<SummaryCardsProps> = ({
  summary,
  currentMonth,
  currentYear,
  incomesCount = 0,
  unpaidInvoicesTotal = 0,
  pendingBillsTotal = 0,
  comparison,
  onEditIncome,
  onAddIncome,
  onAddExpense,
  onOpenCards,
  onOpenSubscriptions,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
}) => {
  const [showPlanningDetails, setShowPlanningDetails] = useState(false);

  const upcomingOutflow = Math.max(0, pendingBillsTotal);
  const freeAfterAll = summary.totalRemaining - upcomingOutflow;
  const isFreeNegative = freeAfterAll < 0;

  const remaining = summary.totalRemaining;
  const isRemainingNegative = remaining < 0;
  const isRemainingNearZero =
    !isRemainingNegative &&
    (remaining === 0 ||
      remaining <= 50 ||
      (summary.income > 0 && remaining / summary.income <= 0.05));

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

  const barBase = Math.max(
    summary.income,
    summary.totalSpent + upcomingOutflow + (summary.totalSavedGoals || 0),
    1
  );
  const spentBarPct = Math.min(100, Math.round((summary.totalSpent / barBase) * 100));
  const upcomingBarPct = Math.min(
    Math.max(0, 100 - spentBarPct),
    Math.round((upcomingOutflow / barBase) * 100)
  );
  const freeBarPct = Math.max(0, 100 - spentBarPct - upcomingBarPct);

  const {
    income: animatedIncome,
    spent: animatedSpent,
    remaining: animatedRemaining,
    invoices: animatedInvoices,
    upcoming: animatedUpcoming,
    freeMoney: animatedFreeMoney,
    savedGoals: animatedSavedGoals,
    dailyLimit: animatedDailyLimit,
    dailyAverage: animatedDailyAverage,
    projectedSpent: animatedProjectedSpent,
  } = useCountUpGroup(
    {
      income: summary.income,
      spent: summary.totalSpent,
      remaining: summary.totalRemaining,
      invoices: unpaidInvoicesTotal,
      upcoming: upcomingOutflow,
      freeMoney: freeAfterAll,
      savedGoals: summary.totalSavedGoals || 0,
      dailyLimit: pace.dailyRemainingAllowance,
      dailyAverage: pace.actualDailyAverage,
      projectedSpent: pace.projectedMonthSpent,
    },
    animationsEnabled,
    resetKey
  );

  const animSpentPct = useMountProgress(spentBarPct, animationsEnabled, resetKey);
  const animUpcomingPct = useMountProgress(upcomingBarPct, animationsEnabled, resetKey);
  const animFreePct = useMountProgress(freeBarPct, animationsEnabled, resetKey);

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
    comparison &&
    comparison.hasPreviousData &&
    (comparison.currentSpent > 0 || comparison.previousSpent > 0);
  const isSpentHigher = (comparison?.spentDelta || 0) > 0;
  const isSpentLower = (comparison?.spentDelta || 0) < 0;

  return (
    <section
      aria-label="Resumo Financeiro do Mês"
      className="rounded-[26px] liquid-glass-card divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden"
    >
      {/* Hero Focal Anchor */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block">
              Saldo do mês
            </span>
            <div className="mt-0.5 flex items-baseline gap-2.5 flex-wrap">
              <p
                className={`text-xl sm:text-2xl font-bold tracking-tight font-display tabular-nums leading-tight ${remainingTextColor}`}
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
                isRemainingNegative
                  ? 'text-rose-600/85 dark:text-rose-400/85'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {remainingSubtitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-tour-id="summary-income"
              onClick={handleIncomeClick}
              aria-label="Abrir e cadastrar renda ou entradas do mês"
              className="px-3.5 h-9 rounded-full bg-zinc-900/[0.05] hover:bg-zinc-900/[0.1] text-zinc-900 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-zinc-100 text-xs font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
              <span>Entrada</span>
            </button>
            {onAddExpense && (
              <button
                type="button"
                onClick={onAddExpense}
                aria-label="Registrar novo gasto ou saída"
                className="px-3.5 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Lançar</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean 4-metric Bento Strip (Entradas · Saídas · Faturas · A sair) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={handleIncomeClick}
            aria-label="Ver ou editar entradas de renda"
            className="text-left min-w-0 group cursor-pointer focus:outline-none rounded-[18px] bg-zinc-900/[0.025] dark:bg-white/[0.02] hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.04] border border-zinc-200/50 dark:border-white/[0.05] px-3 py-2.5 transition-colors"
          >
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors block truncate">
              Entradas
              {incomesCount > 0 && (
                <span className="text-zinc-400 dark:text-zinc-500"> · {incomesCount}</span>
              )}
            </span>
            <span className="mt-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 font-display tabular-nums block truncate">
              {maskMoney(formatBRL(animatedIncome), hideValues)}
            </span>
          </button>

          <div className="min-w-0 rounded-[18px] bg-zinc-900/[0.025] dark:bg-white/[0.02] border border-zinc-200/50 dark:border-white/[0.05] px-3 py-2.5">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
              Saídas
              {summary.income > 0 && (
                <span
                  className={`tabular-nums ${
                    spentPercentage > 100
                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {' '}
                  · {hideValues ? '••%' : `${spentPercentage}%`}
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

          <button
            type="button"
            onClick={onOpenCards}
            className={`text-left min-w-0 rounded-[18px] bg-zinc-900/[0.025] dark:bg-white/[0.02] border border-zinc-200/50 dark:border-white/[0.05] px-3 py-2.5 transition-colors ${
              onOpenCards
                ? 'cursor-pointer group hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.04]'
                : 'cursor-default'
            }`}
          >
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors inline-flex items-center gap-0.5 truncate">
              <span>Faturas</span>
              {onOpenCards && (
                <ChevronRight className="w-3 h-3 opacity-60 group-hover:translate-x-0.5 transition-transform" />
              )}
            </span>
            <span className="mt-0.5 text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display tabular-nums block truncate">
              {maskMoney(formatBRL(animatedInvoices), hideValues)}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSubscriptions}
            className={`text-left min-w-0 rounded-[18px] bg-zinc-900/[0.025] dark:bg-white/[0.02] border border-zinc-200/50 dark:border-white/[0.05] px-3 py-2.5 transition-colors ${
              onOpenSubscriptions
                ? 'cursor-pointer group hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.04]'
                : 'cursor-default'
            }`}
          >
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors inline-flex items-center gap-0.5 truncate">
              <span>A sair</span>
              {onOpenSubscriptions && (
                <ChevronRight className="w-3 h-3 opacity-60 group-hover:translate-x-0.5 transition-transform" />
              )}
            </span>
            <span className="mt-0.5 text-sm font-bold text-amber-600 dark:text-amber-400 font-display tabular-nums block truncate">
              {maskMoney(formatBRL(animatedUpcoming), hideValues)}
            </span>
          </button>
        </div>
      </div>

      {/* 3-Segment Dinheiro Livre Bar (Gasto · A sair · Livre) + Expandable Details */}
      <div data-tour-id="summary-planning">
        <button
          type="button"
          onClick={() => setShowPlanningDetails(!showPlanningDetails)}
          aria-expanded={showPlanningDetails}
          className="w-full px-4 sm:px-5 py-3.5 text-left hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02] transition cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Dinheiro livre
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
                  ? `Faltam ${maskMoney(formatBRL(Math.abs(animatedFreeMoney)), hideValues)}`
                  : `${maskMoney(formatBRL(animatedFreeMoney), hideValues)} livre`}
              </span>
              {showPlanningDetails ? (
                <ChevronUp className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
              )}
            </div>
          </div>

          <div
            data-testid="summary-planned-progress"
            className="mt-2 h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800/80 overflow-hidden flex"
          >
            <div
              className="h-full bg-rose-500"
              style={{
                width: `${animSpentPct}%`,
                transition: animationsEnabled
                  ? 'width 520ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
            <div
              className="h-full bg-amber-400"
              style={{
                width: `${animUpcomingPct}%`,
                transition: animationsEnabled
                  ? 'width 520ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
            <div
              className="h-full bg-emerald-500"
              style={{
                width: `${animFreePct}%`,
                transition: animationsEnabled
                  ? 'width 520ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
          </div>

          <div className="mt-2 flex items-center gap-3 text-[10px] text-zinc-500 dark:text-zinc-400 flex-wrap tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Gasto
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              A sair
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Livre
            </span>
          </div>
        </button>

        <div className={`accordion-collapse ${showPlanningDetails ? 'expanded' : ''}`}>
          <div className="accordion-inner">
            <div className="px-5 pb-4 pt-3 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>No saldo / Pix</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-display tabular-nums">
                  {maskMoney(formatBRL(summary.cashSpent || 0), hideValues)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>No crédito</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-display tabular-nums">
                  {maskMoney(formatBRL(summary.creditCardSpent || 0), hideValues)}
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
