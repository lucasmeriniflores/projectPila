import React, { memo, useEffect, useId, useMemo } from 'react';
import {
  Award,
  ChevronRight,
  Edit2,
  Minus,
  PiggyBank,
  Plus,
  Trash2,
} from 'lucide-react';
import { Category, MonthData } from '../types/finance';
import { UserProfile } from '../types/profile';
import { formatBRL, calculateCumulativeGoalSaved } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { BADGE_DEFINITIONS } from '../utils/badges';
import { computeCofrinhoRingProgress } from '../utils/animationMath';
import { computeCofrinhoProjection } from '../utils/cofrinhos';
import { CategoryIcon } from './CategoryIcon';
import { PilaMascot } from './PilaMascot';
import { useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';

interface MetasViewProps {
  categories: Category[];
  allMonths: Record<string, MonthData>;
  currentMonth: number;
  currentYear: number;
  profile: UserProfile;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  openCreateToken?: number;
  onOpenNewCofrinho: () => void;
  onEditCofrinho: (cat: Category) => void;
  onDeleteCofrinho: (catId: string) => void;
  onOpenCofrinhoExpense: (cat: Category) => void;
  onOpenCofrinhoWithdraw?: (cat: Category) => void;
  onOpenProfile: () => void;
}

const ACTIVE_BADGE_IDS = new Set<string>(BADGE_DEFINITIONS.map((b) => b.id));
const HERO_RING_RADIUS = 78;
const HERO_RING_CIRCUMFERENCE = 2 * Math.PI * HERO_RING_RADIUS;

const CofrinhoCard: React.FC<{
  cat: Category;
  accumulated: number;
  target: number;
  pct: number | null;
  currentMonthSaved: number;
  hideValues: boolean;
  animationsEnabled: boolean;
  resetKey: string;
  onEditCofrinho: (cat: Category) => void;
  onDeleteCofrinho: (catId: string) => void;
  onOpenCofrinhoExpense: (cat: Category) => void;
  onOpenCofrinhoWithdraw?: (cat: Category) => void;
}> = memo(
  ({
    cat,
    accumulated,
    target,
    pct,
    currentMonthSaved,
    hideValues,
    animationsEnabled,
    resetKey,
    onEditCofrinho,
    onDeleteCofrinho,
    onOpenCofrinhoExpense,
    onOpenCofrinhoWithdraw,
  }) => {
    const isGoalReached = target > 0 && accumulated >= target;
    const projection = useMemo(
      () =>
        computeCofrinhoProjection({
          accumulated,
          target,
          monthlyReserve: cat.budgeted,
        }),
      [accumulated, target, cat.budgeted]
    );
    const { animatedAccumulated, animatedMonthSaved } = useCountUpGroup(
      {
        animatedAccumulated: accumulated,
        animatedMonthSaved: currentMonthSaved,
      },
      animationsEnabled,
      resetKey
    );
    const animatedPct = useMountProgress(pct ?? 0, animationsEnabled, resetKey);

    return (
      <article className="rounded-[26px] liquid-glass-card p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <CategoryIcon name={cat.icon} className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm font-bold font-display text-zinc-950 dark:text-white truncate">
                  {cat.name}
                </h2>
                {isGoalReached && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                    Atingido
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                {cat.budgeted > 0
                  ? `Reserva mensal: ${maskMoney(formatBRL(cat.budgeted), hideValues)}`
                  : 'Reserva flexível'}
                {(cat.goalInitialAmount || 0) > 0 &&
                  ` · Já tinha ${maskMoney(formatBRL(cat.goalInitialAmount!), hideValues)}`}
                {currentMonthSaved > 0 &&
                  ` · +${maskMoney(formatBRL(animatedMonthSaved), hideValues)} neste mês`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEditCofrinho(cat)}
              aria-label={`Editar cofrinho ${cat.name}`}
              title="Editar cofrinho"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.06] transition cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteCofrinho(cat.id)}
              aria-label={`Excluir cofrinho ${cat.name}`}
              title="Excluir cofrinho"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.06] transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Accumulated Progress */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-bold font-display tabular-nums text-cyan-700 dark:text-cyan-300">
              {maskMoney(formatBRL(animatedAccumulated), hideValues)}
              {target > 0 && (
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {' '}
                  / {maskMoney(formatBRL(target), hideValues)}
                </span>
              )}
            </span>
            {pct !== null && (
              <span className="text-xs font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                {pct}%
              </span>
            )}
          </div>

          {pct !== null && (
            <div className="h-2 rounded-full bg-zinc-900/[0.07] dark:bg-white/[0.06] overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  isGoalReached ? 'bg-emerald-500' : 'bg-cyan-500'
                }`}
                style={{
                  width: `${animatedPct}%`,
                  transition: animationsEnabled
                    ? 'width 650ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
              />
            </div>
          )}

          {projection.status === 'projected' && projection.estimatedMonths !== null && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              Faltam {maskMoney(formatBRL(projection.remainingToTarget), hideValues)} ·{' '}
              <span className="font-medium text-cyan-700 dark:text-cyan-300">
                ~{projection.estimatedMonths}{' '}
                {projection.estimatedMonths === 1 ? 'mês' : 'meses'} neste ritmo
              </span>
            </p>
          )}
          {projection.status === 'reached' && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              Objetivo alcançado
            </p>
          )}
        </div>

        {/* Action Footer */}
        <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenCofrinhoExpense(cat)}
              className="h-8 px-3.5 rounded-full bg-cyan-500/14 hover:bg-cyan-500/22 text-cyan-700 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.3]" />
              <span>Guardar</span>
            </button>

            {onOpenCofrinhoWithdraw && accumulated > 0 && (
              <button
                type="button"
                onClick={() => onOpenCofrinhoWithdraw(cat)}
                className="h-8 px-3 rounded-full bg-zinc-900/[0.05] hover:bg-zinc-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" />
                <span>Resgatar</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onEditCofrinho(cat)}
            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition cursor-pointer"
          >
            Ajustar meta
          </button>
        </div>
      </article>
    );
  }
);

const MetasViewComponent: React.FC<MetasViewProps> = ({
  categories,
  allMonths,
  currentMonth,
  currentYear,
  profile,
  hideValues = false,
  animationsEnabled = true,
  openCreateToken = 0,
  onOpenNewCofrinho,
  onEditCofrinho,
  onDeleteCofrinho,
  onOpenCofrinhoExpense,
  onOpenCofrinhoWithdraw,
  onOpenProfile,
}) => {
  const ringGradId = useId();

  useEffect(() => {
    if (openCreateToken > 0) {
      onOpenNewCofrinho();
    }
  }, [openCreateToken, onOpenNewCofrinho]);

  const cofrinhos = useMemo(
    () => categories.filter((c) => c.kind === 'goal'),
    [categories]
  );

  const cofrinhoBalances = useMemo(() => {
    return cofrinhos.map((cat) => {
      const accumulated = calculateCumulativeGoalSaved(
        allMonths,
        cat.name,
        currentMonth,
        currentYear
      );
      const target = cat.goalTarget || 0;
      const pct = target > 0 ? Math.min(100, Math.round((accumulated / target) * 100)) : null;
      const currentMonthSaved = (cat.expenses || []).reduce(
        (sum, exp) => sum + (exp.kind === 'refund' ? -exp.amount : exp.amount),
        0
      );
      return { cat, accumulated, target, pct, currentMonthSaved };
    });
  }, [cofrinhos, allMonths, currentMonth, currentYear]);

  const ringProgress = useMemo(
    () =>
      computeCofrinhoRingProgress(
        cofrinhoBalances.map((item) => ({
          accumulated: item.accumulated,
          target: item.target,
          monthlyReserve: item.cat.budgeted,
          monthlySaved: item.currentMonthSaved,
        }))
      ),
    [cofrinhoBalances]
  );

  const reachedTargetsCount = useMemo(
    () =>
      cofrinhoBalances.filter((item) => item.target > 0 && item.accumulated >= item.target)
        .length,
    [cofrinhoBalances]
  );

  const unlockedBadgesCount = useMemo(
    () =>
      Object.entries(profile.unlockedBadges || {}).filter(
        ([id, b]) => ACTIVE_BADGE_IDS.has(id) && b && b.highestTier > 0
      ).length,
    [profile.unlockedBadges]
  );

  const animResetKey = `${currentYear}-${currentMonth}-${cofrinhos.length}`;
  const { animatedHeroSaved, animatedHeroTarget } = useCountUpGroup(
    {
      animatedHeroSaved: ringProgress.savedAmount,
      animatedHeroTarget: ringProgress.targetAmount,
    },
    animationsEnabled,
    animResetKey
  );
  const animatedHeroPct = useMountProgress(
    ringProgress.percent,
    animationsEnabled,
    animResetKey
  );

  const strokeDashoffset =
    HERO_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, animatedHeroPct)) / 100);

  const mascotMood = useMemo(() => {
    if (reachedTargetsCount > 0 || ringProgress.savedAmount > 0) return 'happy' as const;
    if (cofrinhos.length === 0) return 'curious' as const;
    return 'normal' as const;
  }, [reachedTargetsCount, ringProgress.savedAmount, cofrinhos.length]);

  return (
    <div className="space-y-4 pb-14">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
        <div>
          <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-white leading-tight">
            Cofrinhos
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Separe reservas com objetivo e acompanhe tudo o que já guardou.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full liquid-glass-card hover:border-emerald-500/40 text-[11.5px] font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>
              Conquistas{' '}
              <span className="font-display tabular-nums text-zinc-500 dark:text-zinc-400">
                {unlockedBadgesCount}/{BADGE_DEFINITIONS.length}
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          <button
            type="button"
            onClick={onOpenNewCofrinho}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 active:scale-97 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Novo cofrinho</span>
          </button>
        </div>
      </header>

      {/* Hero Centerpiece: Large Pila in the center surrounded by a circular progress ring */}
      <section
        data-tour-id="cofrinhos-hero"
        aria-label="Resumo dos cofrinhos"
        className="relative rounded-[30px] liquid-glass-card px-5 py-6 flex flex-col items-center text-center overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full opacity-55 dark:opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.22) 0%, rgba(6, 182, 212, 0.14) 55%, transparent 78%)',
          }}
        />

        {/* Centered Pila with Filling Circular Progress Ring */}
        <div
          data-testid="cofrinhos-hero-ring"
          data-progress-percent={ringProgress.percent}
          className="relative w-[176px] h-[176px] flex items-center justify-center shrink-0"
        >
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="60%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
            </defs>

            {/* Track circle */}
            <circle
              cx="90"
              cy="90"
              r={HERO_RING_RADIUS}
              fill="none"
              strokeWidth="10"
              className="stroke-zinc-900/[0.08] dark:stroke-white/[0.08]"
            />

            {/* Progress fill arc */}
            <circle
              data-testid="cofrinhos-hero-ring-arc"
              cx="90"
              cy="90"
              r={HERO_RING_RADIUS}
              fill="none"
              stroke={`url(#${ringGradId})`}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={HERO_RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 90 90)"
              style={{
                transition: animationsEnabled
                  ? 'stroke-dashoffset 780ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
          </svg>

          <PilaMascot
            size={114}
            mood={mascotMood}
            interactive
            animationsEnabled={animationsEnabled}
            ariaLabel={`Pila dos cofrinhos: ${ringProgress.percent}% da meta`}
          />
        </div>

        {/* Clean Unboxed Progress Readout */}
        <div className="relative mt-4 space-y-1">
          <div className="flex items-baseline justify-center gap-2 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white leading-none">
              {maskMoney(formatBRL(animatedHeroSaved), hideValues)}
            </span>
            {ringProgress.targetAmount > 0 && (
              <>
                <span className="text-xs sm:text-sm font-medium font-display tabular-nums text-zinc-500 dark:text-zinc-400">
                  / {maskMoney(formatBRL(animatedHeroTarget), hideValues)}
                </span>
                <span className="text-xs sm:text-sm font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                  {ringProgress.percent}%
                </span>
              </>
            )}
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
            {ringProgress.mode === 'monthlyReserve'
              ? 'Guardado neste mês vs. reserva mensal'
              : 'Total guardado vs. objetivo dos cofrinhos'}
            {' · '}
            {cofrinhos.length}{' '}
            {cofrinhos.length === 1 ? 'cofrinho ativo' : 'cofrinhos ativos'}
            {reachedTargetsCount > 0 &&
              ` · ${reachedTargetsCount} ${
                reachedTargetsCount === 1 ? 'meta atingida' : 'metas atingidas'
              }`}
          </p>
        </div>
      </section>

      {/* Cofrinhos Grid */}
      {cofrinhoBalances.length === 0 ? (
        <section className="rounded-[26px] liquid-glass-card border-dashed p-7 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white font-display">
              Nenhum cofrinho criado ainda
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
              Crie um cofrinho para sua reserva de emergência, viagem ou próximo objetivo e guarde dinheiro mês a mês.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewCofrinho}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Criar primeiro cofrinho</span>
          </button>
        </section>
      ) : (
        <section
          aria-label="Lista de cofrinhos"
          className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {cofrinhoBalances.map(({ cat, accumulated, target, pct, currentMonthSaved }) => (
            <CofrinhoCard
              key={cat.id}
              cat={cat}
              accumulated={accumulated}
              target={target}
              pct={pct}
              currentMonthSaved={currentMonthSaved}
              hideValues={hideValues}
              animationsEnabled={animationsEnabled}
              resetKey={animResetKey}
              onEditCofrinho={onEditCofrinho}
              onDeleteCofrinho={onDeleteCofrinho}
              onOpenCofrinhoExpense={onOpenCofrinhoExpense}
              onOpenCofrinhoWithdraw={onOpenCofrinhoWithdraw}
            />
          ))}
        </section>
      )}
    </div>
  );
};

export const MetasView = memo(MetasViewComponent);
