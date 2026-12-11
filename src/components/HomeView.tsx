import React, { memo, useMemo } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CreditCard as CreditCardIcon,
  Flame,
  ListChecks,
  PiggyBank,
  Plus,
  ScanLine,
  Wallet,
} from 'lucide-react';
import {
  AppointmentItem,
  Category,
  CreditCard,
  HabitItem,
  MonthData,
  MonthSummary,
} from '../types/finance';
import { calculateCumulativeGoalSaved, formatBRL, formatShortBRDate } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { useCountUp, useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';
import {
  computeHabitStreak,
  computeTodayHabitsProgress,
  formatIsoDateLocal,
  getUpcomingAppointments,
  isHabitScheduledForDate,
} from '../utils/lifePlanner';
import { QuickEntryBar, QuickEntryDraft } from './QuickEntryBar';
import { FinanceSubTab } from './FinanceSubTabs';
import { PilaMascot } from './PilaMascot';
import { PilaContextInput, getPilaMoodFromContext } from '../utils/pilaBehavior';
import { CategoryIcon } from './CategoryIcon';

interface HomeViewProps {
  monthData: MonthData;
  creditCards: CreditCard[];
  summary: MonthSummary;
  unpaidInvoicesTotal: number;
  pendingBillsTotal: number;
  habits: HabitItem[];
  appointments: AppointmentItem[];
  allMonths: Record<string, MonthData>;
  currentMonth: number;
  currentYear: number;
  hideValues: boolean;
  animationsEnabled?: boolean;
  pilaContext: PilaContextInput;
  onQuickEntrySubmit: (draft: QuickEntryDraft) => void;
  onToggleHabitDate: (habitId: string, dateIso: string) => void;
  onToggleAppointment: (id: string) => void;
  onLaunchAppointmentExpense?: (apt: AppointmentItem) => void;
  onDepositCofrinho?: (cat: Category) => void;
  onQuickCreateCofrinho?: () => void;
  onQuickCreateAppointment?: () => void;
  onQuickCreateHabit?: () => void;
  onOpenFinance: (subTab?: FinanceSubTab) => void;
  onOpenAgenda: () => void;
  onOpenRoutine: () => void;
  onOpenGoals: () => void;
}

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

const MONTHS_PT_LOWER = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const HomeCofrinhoRow: React.FC<{
  cat: Category;
  accumulated: number;
  target: number;
  pct: number | null;
  hideValues: boolean;
  animationsEnabled: boolean;
  resetKey: string;
  onClick?: () => void;
}> = memo(({ cat, accumulated, target, pct, hideValues, animationsEnabled, resetKey, onClick }) => {
  const animatedAccumulated = useCountUp(accumulated, animationsEnabled, resetKey);
  const animatedPct = useMountProgress(pct ?? 0, animationsEnabled, resetKey);

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left space-y-1 rounded-xl p-1 -mx-1 hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-100 truncate">
          <CategoryIcon
            name={cat.icon}
            className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0"
          />
          <span className="truncate">{cat.name}</span>
        </span>
        <span className="font-bold font-display tabular-nums text-cyan-600 dark:text-cyan-400 shrink-0">
          {maskMoney(formatBRL(animatedAccumulated), hideValues)}
          {target > 0 && pct !== null ? ` · ${pct}%` : ''}
        </span>
      </div>
      {pct !== null && (
        <div className="h-1.5 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-cyan-500"
            style={{
              width: `${animatedPct}%`,
              transition: animationsEnabled
                ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
          />
        </div>
      )}
    </button>
  );
});

const HomeViewComponent: React.FC<HomeViewProps> = ({
  monthData,
  creditCards,
  summary,
  unpaidInvoicesTotal,
  pendingBillsTotal,
  habits,
  appointments,
  allMonths,
  currentMonth,
  currentYear,
  hideValues,
  animationsEnabled = true,
  pilaContext,
  onQuickEntrySubmit,
  onToggleHabitDate,
  onToggleAppointment,
  onLaunchAppointmentExpense,
  onDepositCofrinho,
  onQuickCreateCofrinho,
  onQuickCreateAppointment,
  onQuickCreateHabit,
  onOpenFinance,
  onOpenAgenda,
  onOpenRoutine,
  onOpenGoals,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatIsoDateLocal(today), [today]);

  const formattedTodayLabel = useMemo(() => {
    const weekday = WEEKDAYS_PT[today.getDay()];
    const day = today.getDate();
    const monthName = MONTHS_PT_LOWER[today.getMonth()];
    return `${weekday}, ${day} de ${monthName}`;
  }, [today]);

  const mood = useMemo(() => getPilaMoodFromContext(pilaContext), [pilaContext]);

  const todayAppointments = useMemo(() => {
    return appointments
      .filter((apt) => apt.date === todayIso)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  }, [appointments, todayIso]);

  const upcomingAppointments = useMemo(() => {
    if (todayAppointments.length > 0) return [];
    return getUpcomingAppointments(appointments, todayIso, 4);
  }, [appointments, todayAppointments.length, todayIso]);

  const todayHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledForDate(h, todayIso)),
    [habits, todayIso]
  );

  const habitsProgress = useMemo(
    () => computeTodayHabitsProgress(habits, todayIso),
    [habits, todayIso]
  );

  const cofrinhos = useMemo(
    () => monthData.categories.filter((c) => c.kind === 'goal'),
    [monthData.categories]
  );

  const cofrinhoItems = useMemo(() => {
    return cofrinhos.map((cat) => {
      const accumulated = calculateCumulativeGoalSaved(
        allMonths,
        cat.name,
        currentMonth,
        currentYear
      );
      const target = cat.goalTarget || 0;
      const pct = target > 0 ? Math.min(100, Math.round((accumulated / target) * 100)) : null;
      return { cat, accumulated, target, pct };
    });
  }, [cofrinhos, allMonths, currentMonth, currentYear]);

  const cofrinhosTotalSaved = useMemo(
    () => cofrinhoItems.reduce((acc, item) => acc + item.accumulated, 0),
    [cofrinhoItems]
  );

  const totalUpcomingOutflow = unpaidInvoicesTotal + pendingBillsTotal;
  const visibleAppointments = todayAppointments.length > 0 ? todayAppointments : upcomingAppointments;
  const showingTodayOnly = todayAppointments.length > 0;
  const animResetKey = `${currentYear}-${currentMonth}`;

  const {
    remaining: animatedRemaining,
    income: animatedIncome,
    spent: animatedSpent,
    outflow: animatedOutflow,
    cofrinhosTotal: animatedCofrinhosTotal,
  } = useCountUpGroup(
    {
      remaining: summary.totalRemaining,
      income: summary.income,
      spent: summary.totalSpent,
      outflow: totalUpcomingOutflow,
      cofrinhosTotal: cofrinhosTotalSaved,
    },
    animationsEnabled,
    animResetKey
  );

  return (
    <div className="space-y-3.5">
      {/* Clean Daily Greeting Header */}
      <header className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-white leading-tight">
            Meu dia
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {formattedTodayLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenFinance('overview')}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-white/60 dark:hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
        >
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 dark:text-zinc-500 block leading-none">
              Livre no mês
            </span>
            <span
              className={`text-xs sm:text-[13px] font-bold font-display tabular-nums ${
                summary.totalRemaining < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {maskMoney(formatBRL(animatedRemaining), hideValues)}
            </span>
          </div>
          <PilaMascot
            size={22}
            mood={mood}
            animationsEnabled={animationsEnabled}
            ariaLabel=""
            className="shrink-0"
          />
        </button>
      </header>

      {/* Natural Language Quick Capture */}
      <QuickEntryBar
        categories={monthData.categories}
        creditCards={creditCards}
        currentMonth={currentMonth}
        currentYear={currentYear}
        hideValues={hideValues}
        onSubmitDraft={onQuickEntrySubmit}
      />

      {/* Clean 2-Column Daily Cockpit: Pulso do mês & Cofrinhos first, then Agenda & Hábitos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Card 1: Pulso financeiro do mês */}
        <section
          aria-label="Pulso financeiro do mês"
          className="rounded-[26px] liquid-glass-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-white">
                Pulso do mês
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenFinance('overview')}
              className="text-[11.5px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer px-2 py-1 rounded-full hover:bg-white/60 dark:hover:bg-white/[0.06]"
            >
              <span>Abrir Financeiro</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-3">
            <div className="min-w-0">
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 block">
                Entradas
              </span>
              <span className="text-sm font-bold font-display tabular-nums text-zinc-950 dark:text-white block">
                {maskMoney(formatBRL(animatedIncome), hideValues)}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 block">
                Gastos
              </span>
              <span className="text-sm font-bold font-display tabular-nums text-rose-600 dark:text-rose-400 block">
                {maskMoney(formatBRL(animatedSpent), hideValues)}
              </span>
            </div>
            <div className="min-w-0 col-span-2 sm:col-span-1">
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 block">
                {totalUpcomingOutflow > 0 ? 'A vencer' : 'Saldo'}
              </span>
              <span
                className={`text-sm font-bold font-display tabular-nums block ${
                  totalUpcomingOutflow > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : summary.totalRemaining < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {maskMoney(
                  formatBRL(totalUpcomingOutflow > 0 ? animatedOutflow : animatedRemaining),
                  hideValues
                )}
              </span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenFinance('cards')}
              className="h-8 px-3 rounded-full bg-white/65 hover:bg-white/85 dark:bg-white/[0.03] dark:hover:bg-white/[0.07] border border-white/80 dark:border-white/[0.07] text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CreditCardIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Cartões ({creditCards.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenFinance('raiox')}
              className="h-8 px-3 rounded-full bg-white/65 hover:bg-white/85 dark:bg-white/[0.03] dark:hover:bg-white/[0.07] border border-white/80 dark:border-white/[0.07] text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ScanLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Raio-X da fatura</span>
            </button>
          </div>
        </section>

        {/* Card 2: Cofrinhos em foco */}
        <section
          aria-label="Cofrinhos"
          className="rounded-[26px] liquid-glass-card p-4 sm:p-5 flex flex-col justify-between gap-2.5"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PiggyBank className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-white truncate">
                  Cofrinhos
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onQuickCreateCofrinho && (
                  <button
                    type="button"
                    onClick={onQuickCreateCofrinho}
                    aria-label="Novo cofrinho"
                    title="Novo cofrinho"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/12 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenGoals}
                  className="text-[11.5px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 px-2 py-1 rounded-full hover:bg-white/60 dark:hover:bg-white/[0.06]"
                >
                  <span>Ver cofrinhos</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {cofrinhoItems.length === 0 ? (
              <div className="py-4 px-3 text-center border border-dashed border-zinc-200/80 dark:border-white/[0.08] rounded-2xl space-y-2">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Crie um Cofrinho para guardar suas reservas mês a mês.
                </p>
                {onQuickCreateCofrinho && (
                  <button
                    type="button"
                    onClick={onQuickCreateCofrinho}
                    className="h-7.5 px-3 rounded-full bg-cyan-500/14 hover:bg-cyan-500/22 text-cyan-700 dark:text-cyan-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3 stroke-[2.4]" />
                    <span>Criar cofrinho</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
                  <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                    {cofrinhoItems.length} cofrinho{cofrinhoItems.length > 1 ? 's' : ''} ativo
                    {cofrinhoItems.length > 1 ? 's' : ''}
                  </span>
                  <span className="font-bold font-display tabular-nums text-cyan-600 dark:text-cyan-400">
                    {maskMoney(formatBRL(animatedCofrinhosTotal), hideValues)}
                  </span>
                </div>

                <div className="space-y-2">
                  {cofrinhoItems.slice(0, 2).map(({ cat, accumulated, target, pct }) => (
                    <HomeCofrinhoRow
                      key={cat.id}
                      cat={cat}
                      accumulated={accumulated}
                      target={target}
                      pct={pct}
                      hideValues={hideValues}
                      animationsEnabled={animationsEnabled}
                      resetKey={animResetKey}
                      onClick={() =>
                        onDepositCofrinho ? onDepositCofrinho(cat) : onOpenGoals()
                      }
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Card 3: Agenda de hoje */}
        <section
          aria-label="Agenda de hoje"
          className="rounded-[26px] liquid-glass-card p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-white truncate">
                  {showingTodayOnly ? 'Agenda de hoje' : 'Próximos na agenda'}
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onQuickCreateAppointment && (
                  <button
                    type="button"
                    onClick={onQuickCreateAppointment}
                    aria-label="Agendar compromisso"
                    title="Agendar compromisso"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/12 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAgenda}
                  className="text-[11.5px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 px-2 py-1 rounded-full hover:bg-white/60 dark:hover:bg-white/[0.06]"
                >
                  <span>Ver agenda</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {visibleAppointments.length === 0 ? (
              <div className="py-4 px-3 text-center border border-dashed border-zinc-200/80 dark:border-white/[0.08] rounded-2xl space-y-2">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Dia livre por aqui. Nenhum compromisso agendado.
                </p>
                {onQuickCreateAppointment && (
                  <button
                    type="button"
                    onClick={onQuickCreateAppointment}
                    className="h-7.5 px-3 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3 stroke-[2.4]" />
                    <span>Agendar</span>
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                {visibleAppointments.slice(0, 4).map((apt) => (
                  <li key={apt.id} className="py-2 first:pt-0.5 last:pb-0 flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleAppointment(apt.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          apt.done
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-zinc-300 dark:border-white/20 group-hover:border-emerald-500/60'
                        }`}
                      >
                        {apt.done && <Check className="w-3 h-3 stroke-[2.8]" />}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`text-xs font-medium block truncate ${
                            apt.done
                              ? 'line-through text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-800 dark:text-zinc-100'
                          }`}
                        >
                          {apt.title}
                        </span>
                        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                          {showingTodayOnly
                            ? apt.time || 'Hoje'
                            : `${formatShortBRDate(apt.date)}${apt.time ? ` · ${apt.time}` : ''}`}
                        </span>
                      </div>
                    </button>

                    {typeof apt.estimatedAmount === 'number' && apt.estimatedAmount > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-semibold font-display tabular-nums text-zinc-600 dark:text-zinc-300">
                          {maskMoney(formatBRL(apt.estimatedAmount), hideValues)}
                        </span>
                        {onLaunchAppointmentExpense && (
                          <button
                            type="button"
                            onClick={() => onLaunchAppointmentExpense(apt)}
                            aria-label={`Lançar gasto de ${apt.title}`}
                            title="Lançar valor no Financeiro"
                            className="h-6 px-2 rounded-full bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold transition-colors cursor-pointer"
                          >
                            Lançar
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Card 4: Hábitos de hoje */}
        <section
          aria-label="Hábitos de hoje"
          className="rounded-[26px] liquid-glass-card p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ListChecks className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-white truncate">
                  Hábitos de hoje
                </h2>
                {habitsProgress.total > 0 && (
                  <span className="text-[11px] font-semibold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                    {habitsProgress.completed}/{habitsProgress.total}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onQuickCreateHabit && (
                  <button
                    type="button"
                    onClick={onQuickCreateHabit}
                    aria-label="Novo hábito"
                    title="Novo hábito"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/12 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenRoutine}
                  className="text-[11.5px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 px-2 py-1 rounded-full hover:bg-white/60 dark:hover:bg-white/[0.06]"
                >
                  <span>Ver rotina</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {todayHabits.length === 0 ? (
              <div className="py-4 px-3 text-center border border-dashed border-zinc-200/80 dark:border-white/[0.08] rounded-2xl space-y-2">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Sem hábitos configurados para hoje.
                </p>
                {onQuickCreateHabit && (
                  <button
                    type="button"
                    onClick={onQuickCreateHabit}
                    className="h-7.5 px-3 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3 stroke-[2.4]" />
                    <span>Criar hábito</span>
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                {todayHabits.slice(0, 5).map((habit) => {
                  const done = (habit.completedDates || []).includes(todayIso);
                  const streak = computeHabitStreak(habit, todayIso);
                  return (
                    <li key={habit.id} className="py-2 first:pt-0.5 last:pb-0 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleHabitDate(habit.id, todayIso)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                      >
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-zinc-300 dark:border-white/20 group-hover:border-emerald-500/60'
                          }`}
                        >
                          {done && <Check className="w-3 h-3 stroke-[2.8]" />}
                        </span>
                        <span
                          className={`text-xs font-medium truncate ${
                            done
                              ? 'line-through text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-800 dark:text-zinc-100'
                          }`}
                        >
                          {habit.name}
                        </span>
                      </button>

                      {streak > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold font-display tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                          <Flame className="w-3 h-3" />
                          <span>{streak}d</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export const HomeView = memo(HomeViewComponent);
