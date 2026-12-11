import React, { useEffect, useRef, useState } from 'react';
import { Check, Flame, ListChecks, Trash2 } from 'lucide-react';
import { HabitItem } from '../types/finance';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';
import { ModalShell } from './ModalShell';

interface HabitModalProps {
  habit?: HabitItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string; frequencyDays: number[]; targetStreak?: number }) => void;
  onDelete?: (habitId: string) => void;
}

const DAY_INDEX_LABELS = [
  { day: 1, short: 'Seg' },
  { day: 2, short: 'Ter' },
  { day: 3, short: 'Qua' },
  { day: 4, short: 'Qui' },
  { day: 5, short: 'Sex' },
  { day: 6, short: 'Sáb' },
  { day: 0, short: 'Dom' },
];

const HABIT_SUGGESTIONS: Array<{ name: string; defaultTarget?: string }> = [
  { name: 'Beber 2L de água', defaultTarget: '21' },
  { name: 'Sem delivery hoje', defaultTarget: '14' },
  { name: 'Treinar', defaultTarget: '30' },
  { name: 'Ler 15 min', defaultTarget: '21' },
  { name: 'Dormir antes das 23h', defaultTarget: '14' },
  { name: 'Revisar gastos do dia', defaultTarget: '30' },
];

const TARGET_PRESETS = [7, 21, 30, 60];

export const HabitModal: React.FC<HabitModalProps> = ({
  habit,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const isEditing = Boolean(habit);
  const nameRef = useRef<HTMLInputElement>(null);
  const suggestionsDrag = useHorizontalDragScroll<HTMLDivElement>();

  const [name, setName] = useState('');
  const [frequencyDays, setFrequencyDays] = useState<number[]>([]);
  const [targetStreakStr, setTargetStreakStr] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (habit) {
      setName(habit.name);
      setFrequencyDays(habit.frequencyDays ? [...habit.frequencyDays] : []);
      setTargetStreakStr(habit.targetStreak ? String(habit.targetStreak) : '');
    } else {
      setName('');
      setFrequencyDays([]);
      setTargetStreakStr('');
    }
    setError('');
    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, habit]);

  if (!isRendered) return null;

  const handleToggleDayChip = (day: number) => {
    setFrequencyDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Dê um nome para o hábito.');
      nameRef.current?.focus();
      return;
    }

    const parsedTarget = parseInt(targetStreakStr, 10);
    const resolvedFrequency = frequencyDays.length === 7 ? [] : frequencyDays;
    const resolvedTarget =
      Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined;

    handleClose(() => {
      onSave({
        name: clean,
        frequencyDays: resolvedFrequency,
        targetStreak: resolvedTarget,
      });
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="habit-modal-title"
      title={isEditing ? 'Editar hábito' : 'Novo hábito'}
      subtitle="Construa consistência um dia por vez"
      icon={<ListChecks className="w-4 h-4" />}
    >

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          {!isEditing && (
            <div
              {...suggestionsDrag.dragScrollProps}
              className="flex items-center gap-1.5 overflow-x-auto touch-pan-x no-scrollbar pb-0.5 cursor-grab active:cursor-grabbing"
            >
              {HABIT_SUGGESTIONS.map((item) => {
                const selected = name.trim().toLowerCase() === item.name.toLowerCase();
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setName(item.name);
                      if (!targetStreakStr && item.defaultTarget) {
                        setTargetStreakStr(item.defaultTarget);
                      }
                      setError('');
                    }}
                    className={`px-3 h-7 rounded-full text-[11px] font-medium shrink-0 whitespace-nowrap cursor-pointer transition ${
                      selected
                        ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                        : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.11]'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="habit-modal-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
            >
              Nome do hábito
            </label>
            <input
              ref={nameRef}
              id="habit-modal-name"
              type="text"
              placeholder="Ex.: Não pedir delivery, Beber 2L de água..."
              aria-label="Nome do hábito"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full h-11 px-4 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Frequência
              </span>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {frequencyDays.length === 0
                  ? 'Todos os dias'
                  : `${frequencyDays.length} ${frequencyDays.length === 1 ? 'dia' : 'dias'}/semana`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFrequencyDays([])}
                className={`px-3.5 h-8 rounded-full text-xs font-semibold transition cursor-pointer ${
                  frequencyDays.length === 0
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                }`}
              >
                Todos os dias
              </button>
              {DAY_INDEX_LABELS.map((item) => {
                const selected = frequencyDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => handleToggleDayChip(item.day)}
                    aria-pressed={selected}
                    className={`px-3 h-8 rounded-full text-xs font-medium transition cursor-pointer ${
                      selected
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                        : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    {item.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="habit-modal-target"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>Meta de sequência (dias, opc.)</span>
            </label>

            <div className="flex items-center gap-2">
              <input
                id="habit-modal-target"
                type="number"
                min={1}
                max={365}
                placeholder="Ex.: 21"
                aria-label="Meta de sequência em dias"
                value={targetStreakStr}
                onChange={(e) => setTargetStreakStr(e.target.value)}
                className="w-28 h-10 px-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-bold font-display tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors shrink-0"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {TARGET_PRESETS.map((days) => {
                  const selected = targetStreakStr === String(days);
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() =>
                        setTargetStreakStr((prev) => (prev === String(days) ? '' : String(days)))
                      }
                      className={`px-2.5 h-8 rounded-full text-[11px] font-semibold font-display tabular-nums cursor-pointer transition ${
                        selected
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                          : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      {days}d
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            {isEditing && habit && onDelete && (
              <button
                type="button"
                onClick={() => {
                  handleClose(() => onDelete(habit.id));
                }}
                aria-label={`Excluir hábito ${habit.name}`}
                className="h-11 px-4 rounded-full bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir</span>
              </button>
            )}

            <button
              type="submit"
              className="flex-1 h-11 px-5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition active:scale-98 cursor-pointer shadow-xs"
            >
              <Check className="w-4 h-4 stroke-[2.4]" />
              <span>{isEditing ? 'Salvar alterações' : 'Salvar hábito'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
