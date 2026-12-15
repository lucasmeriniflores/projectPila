import React, { useState, useEffect } from 'react';
import { Trash2, AlertTriangle, PiggyBank, Tag } from 'lucide-react';
import { Category, CategoryKind } from '../types/finance';
import { parseBRL } from '../utils/finance';
import { AVAILABLE_ICON_KEYS, CategoryIcon } from './CategoryIcon';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { PilaMascot } from './PilaMascot';
import { computePilaInputDespair } from '../utils/pilaBehavior';
import { ModalShell } from './ModalShell';

interface CategoryModalProps {
  category?: Category | null;
  lockedKind?: CategoryKind;
  isOpen: boolean;
  onClose: () => void;
  onSave: (catData: {
    name: string;
    budgeted: number;
    icon: string;
    color: string;
    kind?: CategoryKind;
    goalTarget?: number;
    goalInitialAmount?: number;
  }) => void;
  onDelete?: (categoryId: string) => void;
  animationsEnabled?: boolean;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  category,
  lockedKind,
  isOpen,
  onClose,
  onSave,
  onDelete,
  animationsEnabled = true,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const isEditing = !!category;
  const effectiveLockedKind: CategoryKind | undefined =
    lockedKind || (category ? (category.kind === 'goal' ? 'goal' : 'budget') : undefined);

  const [kind, setKind] = useState<CategoryKind>(effectiveLockedKind || 'budget');
  const [name, setName] = useState('');
  const [budgetedStr, setBudgetedStr] = useState('');
  const [goalTargetStr, setGoalTargetStr] = useState('');
  const [goalInitialStr, setGoalInitialStr] = useState('');
  const [icon, setIcon] = useState('tag');
  const [error, setError] = useState('');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const nextKind: CategoryKind =
        lockedKind || (category?.kind === 'goal' ? 'goal' : 'budget');
      setKind(nextKind);
      setName(category ? category.name : '');
      setBudgetedStr(category && category.budgeted > 0 ? String(category.budgeted) : '');
      setGoalTargetStr(
        category && category.goalTarget && category.goalTarget > 0
          ? String(category.goalTarget)
          : ''
      );
      setGoalInitialStr(
        category && category.goalInitialAmount && category.goalInitialAmount > 0
          ? String(category.goalInitialAmount)
          : ''
      );
      setIcon(category ? category.icon : nextKind === 'goal' ? 'piggy-bank' : 'tag');
      setError('');
      setIsConfirmingDelete(false);
    }
  }, [isOpen, category, lockedKind]);

  if (!isRendered) return null;

  const isGoal = kind === 'goal';
  const inputReaction = computePilaInputDespair(parseBRL(budgetedStr), {
    kind: 'budget',
    isGoalCategory: isGoal,
  });

  const handleSelectKind = (nextKind: CategoryKind) => {
    setKind(nextKind);
    setError('');
    if (!isEditing) {
      if (nextKind === 'goal' && icon === 'tag') {
        setIcon('piggy-bank');
      } else if (nextKind === 'budget' && icon === 'piggy-bank') {
        setIcon('tag');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Por favor, informe o nome da categoria.');
      return;
    }

    const numValue = isGoal ? parseBRL(budgetedStr) : 0;
    if (numValue < 0) {
      setError('O valor não pode ser negativo.');
      return;
    }

    const parsedTarget = goalTargetStr.trim() ? parseBRL(goalTargetStr) : 0;
    if (parsedTarget < 0) {
      setError('O objetivo final não pode ser negativo.');
      return;
    }

    const parsedInitial = goalInitialStr.trim() ? parseBRL(goalInitialStr) : 0;
    if (parsedInitial < 0) {
      setError('O valor já guardado não pode ser negativo.');
      return;
    }

    handleClose(() => {
      onSave({
        name: cleanName,
        budgeted: numValue,
        icon,
        color: isGoal ? '#ffffff' : '#71717a',
        kind,
        ...(isGoal && parsedTarget > 0 ? { goalTarget: parsedTarget } : { goalTarget: undefined }),
        ...(isGoal && parsedInitial > 0
          ? { goalInitialAmount: parsedInitial }
          : { goalInitialAmount: undefined }),
      });
    });
  };

  const handleConfirmDelete = () => {
    if (!category || !onDelete) return;
    handleClose(() => {
      onDelete(category.id);
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="category-modal-title"
      title={
        isEditing
          ? isGoal
            ? 'Editar Cofrinho'
            : 'Editar Categoria'
          : isGoal
          ? 'Novo Cofrinho'
          : 'Nova Categoria'
      }
      subtitle={isGoal ? 'Meta de reserva mensal' : 'Organize seus gastos por área, sem limites'}
    >

        {isConfirmingDelete ? (
          <div className="mt-4 p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 space-y-3 animate-accordion">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Excluir "{category?.name}"?
                </h3>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  A categoria e seus lançamentos serão apagados deste mês.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
                className="flex-1 py-2.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] text-xs font-medium text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition cursor-pointer"
              >
                Sim, excluir
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {error && (
              <div className="px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
                {error}
              </div>
            )}

            {!effectiveLockedKind && (
              <div
                role="tablist"
                aria-label="Tipo da categoria"
                className="grid grid-cols-2 gap-1 p-1 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.05] border border-zinc-200/50 dark:border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isGoal}
                  onClick={() => handleSelectKind('budget')}
                  className={`py-1.5 px-3 rounded-full text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    !isGoal
                      ? 'bg-white/90 dark:bg-white/15 text-zinc-900 dark:text-white shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>Gastos</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isGoal}
                  onClick={() => handleSelectKind('goal')}
                  className={`py-1.5 px-3 rounded-full text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    isGoal
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                  }`}
                >
                  <PiggyBank className="w-3.5 h-3.5" />
                  <span>Cofrinho / Meta</span>
                </button>
              </div>
            )}

            {isGoal && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-0.5 leading-snug">
                Aportes acumulam mês a mês e não contam como gasto.
              </p>
            )}

            <div>
              <label htmlFor="cat-name" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5">
                {isGoal ? 'Nome do cofrinho' : 'Nome da categoria'}
              </label>
              <input
                id="cat-name"
                type="text"
                placeholder={isGoal ? 'Ex: Reserva, Viagem, Moto...' : 'Ex: Comida, Mercado, Pets, Assinaturas...'}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                required
                autoFocus
                className="w-full px-4 h-11 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition"
              />
            </div>

            {isGoal && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="cat-goal-target"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5"
                    >
                      Objetivo final (opcional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-semibold font-display">
                        R$
                      </span>
                      <input
                        id="cat-goal-target"
                        type="text"
                        inputMode="decimal"
                        placeholder="Ex: 5000,00"
                        value={goalTargetStr}
                        onChange={(e) => {
                          setGoalTargetStr(e.target.value);
                          setError('');
                        }}
                        className="w-full pl-10 pr-3.5 h-11 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition font-display tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cat-goal-initial"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5"
                    >
                      Já tenho guardado (opcional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-semibold font-display">
                        R$
                      </span>
                      <input
                        id="cat-goal-initial"
                        type="text"
                        inputMode="decimal"
                        placeholder="Ex: 500,00"
                        value={goalInitialStr}
                        onChange={(e) => {
                          setGoalInitialStr(e.target.value);
                          setError('');
                        }}
                        className="w-full pl-10 pr-3.5 h-11 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition font-display tabular-nums"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-0.5 leading-snug">
                  O valor inicial já conta na meta e não desconta do saldo livre deste mês.
                </p>
              </div>
            )}

            {isGoal && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
                  <label htmlFor="cat-budget" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Meta mensal de aporte (opcional)
                  </label>
                  {inputReaction.level > 0 && (
                    <span
                      className={`text-[10px] font-bold font-display transition-colors ${
                        inputReaction.polarity === 'joy'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : inputReaction.level >= 4
                          ? 'text-rose-600 dark:text-rose-400'
                          : inputReaction.level === 3
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {inputReaction.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1 min-w-0">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-semibold font-display">
                      R$
                    </span>
                    <input
                      id="cat-budget"
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={budgetedStr}
                      onChange={(e) => {
                        setBudgetedStr(e.target.value);
                        setError('');
                      }}
                      className="w-full pl-10 pr-3.5 h-11 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-base font-bold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition font-display tabular-nums"
                    />
                  </div>
                  <div className="shrink-0 flex items-center justify-center">
                    <PilaMascot
                      size={42}
                      mood={
                        inputReaction.level === 0
                          ? 'curious'
                          : inputReaction.polarity === 'joy'
                          ? 'happy'
                          : 'normal'
                      }
                      despairLevel={inputReaction.level}
                      despairIntensity={inputReaction.intensity}
                      reactionPolarity={inputReaction.polarity}
                      lookTarget={{ x: -3.4, y: 0.3 }}
                      animationsEnabled={animationsEnabled}
                      ariaLabel={`Pila reagindo ao valor: ${inputReaction.label}`}
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5">
                Ícone
              </label>
              <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 p-2 bg-white/60 dark:bg-white/[0.04] border border-zinc-200/60 dark:border-white/[0.08] rounded-2xl max-h-36 overflow-y-auto no-scrollbar">
                {AVAILABLE_ICON_KEYS.map((key) => {
                  const isSelected = icon === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setIcon(key)}
                      aria-label={`Selecionar ícone ${key}`}
                      className={`h-9 rounded-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <CategoryIcon name={key} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(true)}
                  aria-label="Excluir categoria"
                  className="py-3 px-4 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-medium text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir</span>
                </button>
              )}

              <button
                type="submit"
                className="flex-1 py-3 px-4 rounded-full font-semibold text-xs transition active:scale-98 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {isEditing
                  ? 'Salvar Alterações'
                  : isGoal
                  ? 'Criar Cofrinho'
                  : 'Criar Categoria'}
              </button>
            </div>
          </form>
        )}
    </ModalShell>
  );
};
