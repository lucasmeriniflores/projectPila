import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Flame,
  Plus,
  Trash2,
} from 'lucide-react';
import { HabitItem } from '../types/finance';
import {
  addDaysToIso,
  computeHabitBestStreak,
  computeHabitStreak,
  computeTodayHabitsProgress,
  computeWeeklyHabitsConsistency,
  formatIsoDateLocal,
  getWeekDatesAroundIso,
  isHabitScheduledForDate,
} from '../utils/lifePlanner';
import { PilaMascot } from './PilaMascot';
import { HabitModal } from './HabitModal';

interface RoutineViewProps {
  habits: HabitItem[];
  animationsEnabled?: boolean;
  openCreateToken?: number;
  onAddHabit: (habit: Omit<HabitItem, 'id' | 'createdAt' | 'completedDates'>) => void;
  onUpdateHabit?: (
    habitId: string,
    updates: { name: string; frequencyDays: number[]; targetStreak?: number }
  ) => void;
  onToggleHabitDate: (habitId: string, dateIso: string) => void;
  onDeleteHabit: (habitId: string) => void;
}

const WEEKDAY_LABELS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
const DAY_INDEX_LABELS = [
  { day: 1, short: 'Seg' },
  { day: 2, short: 'Ter' },
  { day: 3, short: 'Qua' },
  { day: 4, short: 'Qui' },
  { day: 5, short: 'Sex' },
  { day: 6, short: 'Sáb' },
  { day: 0, short: 'Dom' },
];

const formatShortDayMonth = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
};

const RoutineViewComponent: React.FC<RoutineViewProps> = ({
  habits,
  animationsEnabled = true,
  openCreateToken = 0,
  onAddHabit,
  onUpdateHabit,
  onToggleHabitDate,
  onDeleteHabit,
}) => {
  const todayIso = useMemo(() => formatIsoDateLocal(), []);
  const [selectedDayIso, setSelectedDayIso] = useState<string>(todayIso);
  const [weekAnchorIso, setWeekAnchorIso] = useState<string>(todayIso);
  const [viewFilter, setViewFilter] = useState<'day' | 'all'>('day');
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);

  useEffect(() => {
    if (openCreateToken > 0) {
      setEditingHabit(null);
      setIsHabitModalOpen(true);
    }
  }, [openCreateToken]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const weekDates = useMemo(() => getWeekDatesAroundIso(weekAnchorIso), [weekAnchorIso]);

  const dayProgress = useMemo(
    () => computeTodayHabitsProgress(activeHabits, selectedDayIso),
    [activeHabits, selectedDayIso]
  );

  const weeklyConsistency = useMemo(
    () => computeWeeklyHabitsConsistency(activeHabits, weekDates, todayIso),
    [activeHabits, weekDates, todayIso]
  );

  const overallBestCurrentStreak = useMemo(
    () =>
      activeHabits.reduce((max, h) => Math.max(max, computeHabitStreak(h, todayIso)), 0),
    [activeHabits, todayIso]
  );

  const overallRecordStreak = useMemo(
    () =>
      activeHabits.reduce((max, h) => Math.max(max, computeHabitBestStreak(h)), 0),
    [activeHabits]
  );

  const scheduledForSelectedDay = useMemo(
    () => activeHabits.filter((h) => isHabitScheduledForDate(h, selectedDayIso)),
    [activeHabits, selectedDayIso]
  );

  const displayedHabits = useMemo(
    () => (viewFilter === 'all' ? activeHabits : scheduledForSelectedDay),
    [viewFilter, activeHabits, scheduledForSelectedDay]
  );

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dayProgress.pct / 100);

  const handleOpenNewHabit = () => {
    setEditingHabit(null);
    setIsHabitModalOpen(true);
  };

  const handleStartEditHabit = (habit: HabitItem) => {
    setEditingHabit(habit);
    setIsHabitModalOpen(true);
  };

  const handleSaveHabitModal = (data: {
    name: string;
    frequencyDays: number[];
    targetStreak?: number;
  }) => {
    if (editingHabit && onUpdateHabit) {
      onUpdateHabit(editingHabit.id, data);
      return;
    }
    onAddHabit({
      name: data.name,
      frequencyDays: data.frequencyDays,
      ...(data.targetStreak ? { targetStreak: data.targetStreak } : {}),
    });
  };

  return (
    <div className="space-y-3.5 pb-16">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div>
          <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-white leading-tight">
            Rotina
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Hábitos diários que ajudam no seu ritmo e nos gastos
          </p>
        </div>
      </div>

      {/* Top Progress Summary Card */}
      <section
        aria-label="Progresso de hoje na rotina"
        className="rounded-[26px] liquid-glass-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                strokeWidth="5"
                className="stroke-zinc-200/80 dark:stroke-white/[0.08]"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="stroke-emerald-500"
                style={{
                  transition: animationsEnabled
                    ? 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
              />
            </svg>
            <span className="absolute text-xs font-bold font-display tabular-nums text-zinc-900 dark:text-white">
              {dayProgress.pct}%
            </span>
          </div>

          <div className="min-w-0">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block">
              {selectedDayIso === todayIso
                ? 'Progresso de hoje'
                : `Dia ${formatShortDayMonth(selectedDayIso)}`}
            </span>
            <p className="text-xl sm:text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white mt-0.5">
              {dayProgress.completed}{' '}
              <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                / {dayProgress.total} {dayProgress.total === 1 ? 'hábito' : 'hábitos'}
              </span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {dayProgress.total === 0
                ? 'O que você quer acompanhar todos os dias?'
                : dayProgress.completed === dayProgress.total
                ? 'Tudo concluído por aqui!'
                : 'Toque nos hábitos abaixo para marcar'}
            </p>
          </div>
        </div>

        {/* Clean 3 Metric Blocks */}
        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="rounded-[18px] bg-white/60 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] px-3 py-2.5 min-w-[82px]">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-500 shrink-0" />
              <span>Sequência</span>
            </span>
            <span className="text-xs sm:text-sm font-bold font-display tabular-nums text-zinc-900 dark:text-white mt-1 block">
              {overallBestCurrentStreak} {overallBestCurrentStreak === 1 ? 'dia' : 'dias'}
            </span>
          </div>

          <div className="rounded-[18px] bg-white/60 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] px-3 py-2.5 min-w-[82px]">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">Recorde</span>
            <span className="text-xs sm:text-sm font-bold font-display tabular-nums text-zinc-900 dark:text-white mt-1 block">
              {overallRecordStreak} {overallRecordStreak === 1 ? 'dia' : 'dias'}
            </span>
          </div>

          <div className="rounded-[18px] bg-white/60 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] px-3 py-2.5 min-w-[78px]">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">Semana</span>
            <span className="text-xs sm:text-sm font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 block">
              {weeklyConsistency.pct === null ? '—' : `${weeklyConsistency.pct}%`}
            </span>
          </div>
        </div>
      </section>

      {/* Weekly Selector Strip */}
      <section
        aria-label="Semana da rotina"
        className="rounded-[26px] liquid-glass-card p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
              Semana
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {formatShortDayMonth(weekDates[0])} a {formatShortDayMonth(weekDates[6])}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekAnchorIso(addDaysToIso(weekAnchorIso, -7))}
              aria-label="Semana anterior"
              className="w-8 h-8 rounded-full border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-white/[0.06] transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekAnchorIso(todayIso);
                setSelectedDayIso(todayIso);
              }}
              className="px-3 h-8 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-400 text-[11px] font-semibold transition cursor-pointer"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchorIso(addDaysToIso(weekAnchorIso, 7))}
              aria-label="Próxima semana"
              className="w-8 h-8 rounded-full border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-white/[0.06] transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDates.map((iso, idx) => {
            const isSelected = iso === selectedDayIso;
            const isToday = iso === todayIso;
            const dayProg = computeTodayHabitsProgress(activeHabits, iso);
            const dayNum = iso.split('-')[2];
            const isComplete = dayProg.total > 0 && dayProg.completed === dayProg.total;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDayIso(iso)}
                aria-pressed={isSelected}
                className={`rounded-2xl py-2.5 px-1 flex flex-col items-center gap-1 border transition cursor-pointer active:scale-97 ${
                  isSelected
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white shadow-xs'
                    : isToday
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-zinc-900 dark:text-white'
                    : 'bg-zinc-50/70 dark:bg-white/[0.03] border-zinc-200/60 dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="text-[10px] font-semibold opacity-70">{WEEKDAY_LABELS[idx]}</span>
                <span className="text-sm font-bold font-display tabular-nums leading-none">
                  {parseInt(dayNum, 10)}
                </span>
                <span
                  className={`w-5 h-0.5 rounded-full mt-0.5 ${
                    isComplete
                      ? 'bg-emerald-500'
                      : isSelected
                      ? 'bg-white/30 dark:bg-zinc-950/30'
                      : 'bg-zinc-300/70 dark:bg-white/10'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Habits List */}
      <section
        aria-label="Seus hábitos"
        className="rounded-[26px] liquid-glass-card overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200/60 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13.5px] font-bold font-display text-zinc-900 dark:text-zinc-100">
              Seus hábitos
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Toque em um hábito para marcar ou desmarcar
            </p>
          </div>

          {activeHabits.length > 0 && (
            <div
              role="tablist"
              aria-label="Filtrar hábitos"
              className="inline-flex items-center p-1 rounded-full bg-zinc-100 dark:bg-white/[0.03] text-[11px] shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewFilter === 'day'}
                onClick={() => setViewFilter('day')}
                className={`px-3 py-1 rounded-full font-semibold cursor-pointer transition ${
                  viewFilter === 'day'
                    ? 'bg-white dark:bg-white/15 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Dia ({scheduledForSelectedDay.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewFilter === 'all'}
                onClick={() => setViewFilter('all')}
                className={`px-3 py-1 rounded-full font-semibold cursor-pointer transition ${
                  viewFilter === 'all'
                    ? 'bg-white dark:bg-white/15 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Todos ({activeHabits.length})
              </button>
            </div>
          )}
        </div>

        {activeHabits.length === 0 ? (
          <div className="px-4 sm:px-5 py-6 flex items-center gap-3.5">
            <PilaMascot
              size={36}
              mood="curious"
              animationsEnabled={animationsEnabled}
              ariaLabel=""
              className="shrink-0"
            />
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Comece com algo pequeno, como beber água ou evitar delivery. Use{' '}
              <button
                type="button"
                onClick={handleOpenNewHabit}
                className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                + Novo hábito
              </button>{' '}
              para cadastrar.
            </p>
          </div>
        ) : displayedHabits.length === 0 ? (
          <div className="px-5 py-6 text-center space-y-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Nenhum hábito agendado para este dia da semana.
            </p>
            <button
              type="button"
              onClick={() => setViewFilter('all')}
              className="px-3 py-1 rounded-full bg-emerald-500/12 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition cursor-pointer"
            >
              Ver todos os {activeHabits.length} hábitos
            </button>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
            {displayedHabits.map((habit) => {
              const isDone = (habit.completedDates || []).includes(selectedDayIso);
              const streak = computeHabitStreak(habit, todayIso);
              const targetPct = habit.targetStreak
                ? Math.min(100, Math.round((streak / habit.targetStreak) * 100))
                : null;
              const freqLabel =
                !habit.frequencyDays || habit.frequencyDays.length === 0
                  ? 'Diário'
                  : habit.frequencyDays
                      .map((d) => DAY_INDEX_LABELS.find((x) => x.day === d)?.short)
                      .filter(Boolean)
                      .join(', ');

              return (
                <div
                  key={habit.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-white/[0.025] transition"
                >
                  <button
                    type="button"
                    onClick={() => onToggleHabitDate(habit.id, selectedDayIso)}
                    aria-pressed={isDone}
                    aria-label={`${habit.name} — ${isDone ? 'concluído' : 'marcar como feito'}`}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center border transition shrink-0 ${
                        isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                          : 'border-zinc-300 dark:border-white/20 text-transparent hover:border-emerald-500/60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <span
                        className={`text-sm font-medium block truncate ${
                          isDone
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {habit.name}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums block truncate">
                        {freqLabel} · {streak} {streak === 1 ? 'dia' : 'dias'}
                        {habit.targetStreak ? ` / ${habit.targetStreak}d` : ''}
                      </span>
                      {targetPct !== null && (
                        <div className="mt-1.5 h-1.5 max-w-[160px] rounded-full bg-zinc-200/80 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${targetPct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {onUpdateHabit && (
                      <button
                        type="button"
                        onClick={() => handleStartEditHabit(habit)}
                        aria-label={`Editar hábito ${habit.name}`}
                        className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (editingHabit?.id === habit.id) {
                          setEditingHabit(null);
                          setIsHabitModalOpen(false);
                        }
                        onDeleteHabit(habit.id);
                      }}
                      aria-label={`Excluir hábito ${habit.name}`}
                      className="p-2 rounded-full text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom "+ Novo hábito" trigger inside Seus hábitos */}
        <div className="px-4 sm:px-5 py-3 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between">
          <button
            type="button"
            onClick={handleOpenNewHabit}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Novo hábito</span>
          </button>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
            {activeHabits.length} {activeHabits.length === 1 ? 'cadastrado' : 'cadastrados'}
          </span>
        </div>
      </section>

      <HabitModal
        habit={editingHabit}
        isOpen={isHabitModalOpen}
        onClose={() => {
          setIsHabitModalOpen(false);
          setEditingHabit(null);
        }}
        onSave={handleSaveHabitModal}
        onDelete={onDeleteHabit}
      />
    </div>
  );
};

export const RoutineView = memo(RoutineViewComponent);
