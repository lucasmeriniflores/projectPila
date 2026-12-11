import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  RotateCcw,
  Check,
  Repeat,
  Layers,
  PiggyBank,
  CreditCard as CreditCardIcon,
  Wallet,
} from 'lucide-react';
import {
  Category,
  CategoryKind,
  CreditCard,
  Expense,
  ExpenseKind,
  MonthData,
  RecurringTemplate,
} from '../types/finance';
import {
  formatBRL,
  formatShortBRDate,
  parseBRL,
  getExpenseSignedAmount,
  getSmartDefaultDateForMonth,
  getFrequentDescriptionsForCategory,
  MONTH_NAMES,
} from '../utils/finance';
import { computeInvoiceMonthKey, parseMonthKeyParts } from '../utils/creditCards';
import { maskMoney } from '../utils/privacy';
import { CategoryIcon } from './CategoryIcon';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';
import { PilaMascot } from './PilaMascot';
import { computePilaInputDespair } from '../utils/pilaBehavior';

interface ExpenseModalProps {
  category: Category | null;
  categories?: Category[];
  directExpenses?: Expense[];
  creditCards?: CreditCard[];
  allMonths?: Record<string, MonthData>;
  recurringTemplates?: RecurringTemplate[];
  currentMonth?: number;
  currentYear?: number;
  allowCategorySelection?: boolean;
  editingExpense?: Expense | null;
  isOpen: boolean;
  onClose: () => void;
  onAddExpense: (
    categoryId: string | null,
    amount: number,
    description?: string,
    date?: string,
    kind?: ExpenseKind,
    cardId?: string
  ) => void;
  onUpdateExpense?: (
    originalCategoryId: string | null,
    expenseId: string,
    updates: {
      categoryId: string | null;
      amount: number;
      description?: string;
      date: string;
      kind: ExpenseKind;
      isRecurring?: boolean;
      cardId?: string | null;
    }
  ) => void;
  onAddInstallments?: (options: {
    baseCategory: Category | null;
    enteredAmount: number;
    isTotalAmount: boolean;
    installmentsCount: number;
    startDateStr: string;
    description?: string;
    kind: ExpenseKind;
    cardId?: string;
    closingDay?: number;
  }) => void;
  onAddRecurringExpense?: (tpl: {
    name: string;
    amount: number;
    categoryName?: string;
    categoryIcon?: string;
    categoryKind?: CategoryKind;
    goalTarget?: number;
    cardId?: string;
    isSubscription?: boolean;
    dayOfMonth: number;
    startMonth: number;
    startYear: number;
  }) => void;
  onDeleteExpense: (categoryId: string | null, expenseId: string) => void;
  onOpenCreateCategory?: () => void;
  defaultDate?: string;
  defaultKind?: ExpenseKind;
  defaultCardId?: string;
  defaultAmount?: number;
  defaultDescription?: string;
  hideValues?: boolean;
  monthlyIncome?: number;
  animationsEnabled?: boolean;
}

const FALLBACK_EXPENSE_TAGS = ['Mercado', 'Almoço', 'Uber', 'Café'];
const FALLBACK_REFUND_TAGS = ['Pix dos amigos', 'Racha', 'Estorno'];
const FALLBACK_GOAL_TAGS = ['Aporte mensal', 'Reserva extra', 'Economia'];

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  category,
  categories = [],
  directExpenses = [],
  creditCards = [],
  allMonths,
  recurringTemplates = [],
  currentMonth,
  currentYear,
  allowCategorySelection = false,
  editingExpense = null,
  isOpen,
  onClose,
  onAddExpense,
  onUpdateExpense,
  onAddInstallments,
  onAddRecurringExpense,
  onDeleteExpense,
  onOpenCreateCategory,
  defaultDate,
  defaultKind = 'expense',
  defaultCardId = '',
  defaultAmount,
  defaultDescription = '',
  hideValues = false,
  monthlyIncome = 0,
  animationsEnabled = true,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const amountInputRef = useRef<HTMLInputElement>(null);
  const { isDragging: isDraggingCategories, dragScrollProps: categoryScrollProps } =
    useHorizontalDragScroll<HTMLDivElement>();
  const { isDragging: isDraggingTags, dragScrollProps: tagScrollProps } =
    useHorizontalDragScroll<HTMLDivElement>();

  const activeCards = useMemo(
    () => creditCards.filter((c) => !c.archived),
    [creditCards]
  );

  const smartDefaultDate = useMemo(() => {
    const now = new Date();
    const m = currentMonth || now.getMonth() + 1;
    const y = currentYear || now.getFullYear();
    return getSmartDefaultDateForMonth(m, y, now);
  }, [currentMonth, currentYear]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [localEditing, setLocalEditing] = useState<{
    expense: Expense;
    originalCategoryId: string | null;
  } | null>(null);
  const [kind, setKind] = useState<ExpenseKind>(defaultKind);
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate || smartDefaultDate);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [repeatMode, setRepeatMode] = useState<'none' | 'installments' | 'recurring'>('none');
  const [installmentsCount, setInstallmentsCount] = useState<number>(2);
  const [isTotalInstallmentAmount, setIsTotalInstallmentAmount] = useState<boolean>(true);
  const [visibleExpensesLimit, setVisibleExpensesLimit] = useState<number>(30);

  const wasOpenRef = useRef(false);
  const lastEditingIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currEditingId = editingExpense?.id || null;
    if (!isOpen) {
      wasOpenRef.current = false;
      lastEditingIdRef.current = null;
      setVisibleExpensesLimit(30);
      return;
    }

    const justOpened = !wasOpenRef.current;
    const editingTargetChanged = currEditingId !== lastEditingIdRef.current;
    wasOpenRef.current = true;
    lastEditingIdRef.current = currEditingId;

    if (!justOpened && !editingTargetChanged) return;

    const targetCatId = category?.id || '';
    setSelectedCategoryId(targetCatId);
    setError('');
    setSuccessMsg('');
    setRepeatMode('none');
    setInstallmentsCount(2);
    setIsTotalInstallmentAmount(true);

    if (editingExpense) {
      const hasActiveRecurring = Boolean(
        editingExpense.recurringTemplateId &&
          (recurringTemplates.length === 0 ||
            recurringTemplates.some(
              (t) => t.id === editingExpense.recurringTemplateId && t.active
            ))
      );
      setLocalEditing({
        expense: editingExpense,
        originalCategoryId: category ? category.id : null,
      });
      setKind(editingExpense.kind === 'refund' ? 'refund' : 'expense');
      setAmountStr(String(editingExpense.amount));
      setDescription(editingExpense.description || '');
      setSelectedCardId(editingExpense.cardId || '');
      setDate(
        editingExpense.date
          ? editingExpense.date.split('T')[0]
          : defaultDate || smartDefaultDate
      );
      setRepeatMode(hasActiveRecurring ? 'recurring' : 'none');
    } else {
      setLocalEditing(null);
      setKind(defaultKind);
      setDate(defaultDate || smartDefaultDate);
      setSelectedCardId(defaultCardId || '');
      setAmountStr(defaultAmount && defaultAmount > 0 ? String(defaultAmount) : '');
      setDescription(defaultDescription || '');
    }

    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 90);
  }, [
    isOpen,
    defaultDate,
    defaultKind,
    defaultCardId,
    defaultAmount,
    defaultDescription,
    smartDefaultDate,
    category,
    editingExpense,
    recurringTemplates,
  ]);

  const selectableCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'goal'),
    [categories]
  );

  const activeCategory: Category | null = useMemo(() => {
    if (!selectedCategoryId) return null;
    if (categories.length > 0) {
      const found = categories.find((c) => c.id === selectedCategoryId);
      if (found) return found;
    }
    if (category && category.id === selectedCategoryId) {
      return category;
    }
    return null;
  }, [selectedCategoryId, categories, category]);

  const selectedCard: CreditCard | null = useMemo(() => {
    if (!selectedCardId) return null;
    return activeCards.find((c) => c.id === selectedCardId) || null;
  }, [selectedCardId, activeCards]);

  const targetInvoiceLabel = useMemo(() => {
    if (!selectedCard || kind === 'refund') return null;
    const invoiceKey = computeInvoiceMonthKey(date || smartDefaultDate, selectedCard.closingDay);
    const { month, year } = parseMonthKeyParts(invoiceKey);
    return `Fatura ${MONTH_NAMES[month - 1]?.slice(0, 3) || month}/${String(year).slice(-2)}`;
  }, [selectedCard, date, smartDefaultDate, kind]);

  const frequentTags = useMemo(() => {
    if (kind === 'refund') return FALLBACK_REFUND_TAGS;
    if (!activeCategory) return FALLBACK_EXPENSE_TAGS;
    const learned = allMonths
      ? getFrequentDescriptionsForCategory(activeCategory.name, allMonths, 4)
      : [];
    const isGoalCat = activeCategory.kind === 'goal';
    if (learned.length > 0) return learned;
    return isGoalCat ? FALLBACK_GOAL_TAGS : FALLBACK_EXPENSE_TAGS;
  }, [activeCategory, allMonths, kind]);

  if (!isRendered) return null;

  const isGoalCategory = activeCategory?.kind === 'goal';
  const isRefundMode = kind === 'refund';
  const isEditing = !!localEditing;

  const displayedExpenses = activeCategory ? activeCategory.expenses || [] : directExpenses;
  const currentSpent = displayedExpenses.reduce((acc, e) => acc + getExpenseSignedAmount(e), 0);
  const remaining = activeCategory ? activeCategory.budgeted - currentSpent : 0;

  const parsedPreviewAmount = parseBRL(amountStr);
  const inputReaction = computePilaInputDespair(parsedPreviewAmount, {
    kind,
    isGoalCategory: Boolean(isGoalCategory),
    categoryRemaining: activeCategory ? remaining : Math.max(0, monthlyIncome),
    monthlyIncome,
  });

  const installmentPreviewEach =
    installmentsCount >= 2 && parsedPreviewAmount > 0
      ? isTotalInstallmentAmount
        ? parsedPreviewAmount / installmentsCount
        : parsedPreviewAmount
      : 0;
  const installmentPreviewTotal =
    installmentsCount >= 2 && parsedPreviewAmount > 0
      ? isTotalInstallmentAmount
        ? parsedPreviewAmount
        : parsedPreviewAmount * installmentsCount
      : 0;

  const dayOfSelectedDate = parseInt((date || smartDefaultDate).split('-')[2] || '1', 10) || 1;
  const showCategoryPicker =
    !isGoalCategory && (allowCategorySelection || !category || !!localEditing);

  const startInlineEdit = (exp: Expense) => {
    const hasActiveRecurring = Boolean(
      exp.recurringTemplateId &&
        (recurringTemplates.length === 0 ||
          recurringTemplates.some((t) => t.id === exp.recurringTemplateId && t.active))
    );
    setLocalEditing({
      expense: exp,
      originalCategoryId: activeCategory ? activeCategory.id : null,
    });
    setKind(exp.kind === 'refund' ? 'refund' : 'expense');
    setAmountStr(String(exp.amount));
    setDescription(exp.description || '');
    setSelectedCardId(exp.cardId || '');
    setDate(exp.date ? exp.date.split('T')[0] : smartDefaultDate);
    setRepeatMode(hasActiveRecurring ? 'recurring' : 'none');
    setError('');
    setSuccessMsg('');
    setTimeout(() => amountInputRef.current?.focus(), 60);
  };

  const cancelInlineEdit = () => {
    setLocalEditing(null);
    setKind(defaultKind);
    setAmountStr('');
    setDescription('');
    setSelectedCardId(defaultCardId || '');
    setDate(defaultDate || smartDefaultDate);
    setRepeatMode('none');
    setError('');
  };

  const saveFormAction = (closeAfter: boolean) => {
    const parsedAmount = parseBRL(amountStr);

    if (parsedAmount <= 0) {
      setError('Por favor, informe um valor maior que zero.');
      amountInputRef.current?.focus();
      return;
    }

    const effectiveCardId = !isGoalCategory && selectedCard ? selectedCard.id : undefined;

    if (isEditing && localEditing && onUpdateExpense) {
      onUpdateExpense(localEditing.originalCategoryId, localEditing.expense.id, {
        categoryId: activeCategory ? activeCategory.id : null,
        amount: parsedAmount,
        description: description.trim() || undefined,
        date: date || smartDefaultDate,
        kind,
        isRecurring: kind !== 'refund' && repeatMode === 'recurring',
        cardId: effectiveCardId || null,
      });
      setLocalEditing(null);
      setRepeatMode('none');
      if (closeAfter) {
        handleClose();
      } else {
        setAmountStr('');
        setDescription('');
        setSuccessMsg('Lançamento atualizado!');
        setTimeout(() => setSuccessMsg(''), 2200);
      }
      return;
    }

    if (repeatMode === 'installments' && onAddInstallments && !isGoalCategory && !isRefundMode) {
      onAddInstallments({
        baseCategory: activeCategory,
        enteredAmount: parsedAmount,
        isTotalAmount: isTotalInstallmentAmount,
        installmentsCount,
        startDateStr: date || smartDefaultDate,
        description: description.trim() || undefined,
        kind,
        ...(effectiveCardId ? { cardId: effectiveCardId, closingDay: selectedCard?.closingDay } : {}),
      });
      if (closeAfter) {
        handleClose();
      } else {
        setAmountStr('');
        setDescription('');
        setRepeatMode('none');
        setSuccessMsg(`${installmentsCount}x parcelado lançado!`);
        setTimeout(() => setSuccessMsg(''), 2400);
      }
      return;
    }

    if (repeatMode === 'recurring' && onAddRecurringExpense && !isRefundMode) {
      const [yStr, mStr, dStr] = (date || smartDefaultDate).split('-');
      onAddRecurringExpense({
        name: description.trim() || activeCategory?.name || 'Assinatura / Conta fixa',
        amount: parsedAmount,
        ...(activeCategory
          ? {
              categoryName: activeCategory.name,
              categoryIcon: activeCategory.icon,
              categoryKind: activeCategory.kind,
              goalTarget: activeCategory.goalTarget,
            }
          : {}),
        ...(effectiveCardId ? { cardId: effectiveCardId } : {}),
        isSubscription: Boolean(effectiveCardId) || !activeCategory,
        dayOfMonth: parseInt(dStr, 10) || 1,
        startMonth: parseInt(mStr, 10) || currentMonth || new Date().getMonth() + 1,
        startYear: parseInt(yStr, 10) || currentYear || new Date().getFullYear(),
      });
      if (closeAfter) {
        handleClose();
      } else {
        setAmountStr('');
        setDescription('');
        setRepeatMode('none');
        setSuccessMsg('Recorrência salva!');
        setTimeout(() => setSuccessMsg(''), 2400);
      }
      return;
    }

    onAddExpense(
      activeCategory ? activeCategory.id : null,
      parsedAmount,
      description.trim() || undefined,
      date || smartDefaultDate,
      kind,
      effectiveCardId
    );

    if (closeAfter) {
      handleClose();
    } else {
      setAmountStr('');
      setDescription('');
      setDate(defaultDate || smartDefaultDate);
      setError('');
      setSuccessMsg(
        activeCategory
          ? `${formatBRL(parsedAmount)} salvo em ${activeCategory.name}`
          : `${formatBRL(parsedAmount)} lançado!`
      );
      setTimeout(() => setSuccessMsg(''), 2200);
      amountInputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveFormAction(true);
  };

  const modalTitle = isEditing
    ? 'Editar Lançamento'
    : isGoalCategory
    ? isRefundMode
      ? 'Resgatar do Cofrinho'
      : 'Registrar Aporte'
    : isRefundMode
    ? 'Registrar Reembolso'
    : 'Lançar Gasto';

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/80 p-0 sm:p-4 ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-t-[28px] sm:rounded-[28px] liquid-glass-popover p-5 shadow-2xl text-zinc-900 dark:text-zinc-100 max-h-[92vh] overflow-y-auto no-scrollbar ${
          isClosing ? 'animate-modal-sheet-out' : 'animate-modal-sheet'
        }`}
      >
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700/60 rounded-full mx-auto sm:hidden -mt-2 mb-3" />

        {/* Clean Header with inline status subtitle */}
        <div className="flex items-start justify-between pb-3.5 border-b border-zinc-200/60 dark:border-white/[0.06] gap-2">
          <div className="min-w-0">
            <h2
              id="expense-modal-title"
              className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display tracking-tight"
            >
              {modalTitle}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
              {activeCategory ? (
                <>
                  {isGoalCategory ? (
                    <PiggyBank className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  ) : (
                    <CategoryIcon name={activeCategory.icon} className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                      {activeCategory.name}
                    </strong>
                    {' · '}
                    {isGoalCategory ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                        Guardado {maskMoney(formatBRL(Math.max(0, currentSpent)), hideValues)}
                      </span>
                    ) : (
                      <span className="font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
                        Gasto no mês {maskMoney(formatBRL(Math.max(0, currentSpent)), hideValues)}
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <Wallet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Lançamento direto ·{' '}
                    {selectedCard ? targetInvoiceLabel || selectedCard.name : 'Saldo do mês'}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleClose()}
            aria-label="Fechar"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Category Picker Chips ("Sem categoria" + user categories) */}
        {showCategoryPicker && (
          <div className="mt-3.5 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Categoria (opcional)
              </span>
              {onOpenCreateCategory && (
                <button
                  type="button"
                  onClick={() => handleClose(() => onOpenCreateCategory())}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  + Nova categoria
                </button>
              )}
            </div>
            <div
              {...categoryScrollProps}
              role="radiogroup"
              aria-label="Selecionar categoria opcional para o lançamento"
              className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 px-5 -mx-5 scroll-px-5 touch-pan-x select-none ${
                isDraggingCategories ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={!selectedCategoryId}
                onClick={() => {
                  setSelectedCategoryId('');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 active:scale-97 ${
                  !selectedCategoryId
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-zinc-100 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.07]'
                }`}
              >
                <span className="whitespace-nowrap">Sem categoria</span>
              </button>

              {selectableCategories.map((cat) => {
                const isSelected = cat.id === activeCategory?.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setError('');
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 active:scale-97 ${
                      isSelected
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                        : 'bg-zinc-100 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <CategoryIcon name={cat.icon} className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode Selector */}
        <div
          role="tablist"
          aria-label="Tipo de lançamento"
          className="mt-3.5 grid grid-cols-2 gap-1 p-1 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.025] border border-zinc-200/50 dark:border-white/[0.06]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isRefundMode}
            onClick={() => {
              setKind('expense');
              setError('');
            }}
            className={`py-1.5 px-3 rounded-full text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1 ${
              !isRefundMode
                ? 'bg-white/90 dark:bg-white/15 text-zinc-900 dark:text-white shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
            }`}
          >
            <span>{isGoalCategory ? 'Aporte' : 'Gasto'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRefundMode}
            onClick={() => {
              setKind('refund');
              setRepeatMode('none');
              setError('');
            }}
            className={`py-1.5 px-3 rounded-full text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              isRefundMode
                ? 'bg-white/90 dark:bg-white/15 text-zinc-900 dark:text-white shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isGoalCategory ? 'Resgate' : 'Reembolso'}</span>
          </button>
        </div>

        {isEditing && (
          <div className="mt-3 px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
            <span className="font-medium truncate">Editando lançamento</span>
            <button
              type="button"
              onClick={cancelInlineEdit}
              className="font-semibold underline shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        )}

        {successMsg && (
          <div className="mt-3 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5 animate-in fade-in duration-200">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          {/* Hero Amount Input + Pila */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
              <label
                htmlFor="expense-amount"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                {isGoalCategory
                  ? isRefundMode
                    ? 'Valor do resgate'
                    : 'Valor do aporte'
                  : isRefundMode
                  ? 'Valor do reembolso'
                  : 'Valor'}
              </label>
              {inputReaction.level > 0 && (
                <span
                  data-testid="pila-despair-label"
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
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-zinc-400 dark:text-zinc-500 font-display">
                  R$
                </span>
                <input
                  ref={amountInputRef}
                  id="expense-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    setError('');
                  }}
                  required
                  className={`w-full pl-10 pr-3.5 h-12 rounded-2xl bg-white/70 dark:bg-white/[0.05] border text-lg font-bold text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none transition font-display tabular-nums ${
                    inputReaction.polarity === 'despair' && inputReaction.level >= 4
                      ? 'border-rose-400 dark:border-rose-500/60 focus:border-rose-500'
                      : 'border-zinc-200/75 dark:border-white/[0.1] focus:border-emerald-500'
                  }`}
                />
              </div>
              <div
                data-testid="expense-pila-reaction"
                className="shrink-0 flex items-center justify-center"
              >
                <PilaMascot
                  size={44}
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

          {/* Description + Quick Tags */}
          <div className="space-y-2">
            <label
              htmlFor="expense-desc"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 px-0.5"
            >
              Descrição (opcional)
            </label>
            <input
              id="expense-desc"
              type="text"
              placeholder={
                isGoalCategory
                  ? 'Ex: Aporte do salário, Reserva...'
                  : isRefundMode
                  ? 'Ex: Pix dos amigos, Estorno...'
                  : 'Ex: Almoço, Gasolina, Uber...'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 h-10 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition"
            />
            {frequentTags.length > 0 && (
              <div
                {...tagScrollProps}
                className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 px-5 -mx-5 scroll-px-5 touch-pan-x select-none ${
                  isDraggingTags ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                {frequentTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setDescription(tag)}
                    className={`text-[11px] px-2.5 py-1 rounded-full transition cursor-pointer shrink-0 whitespace-nowrap active:scale-95 select-none ${
                      description === tag
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                        : 'bg-zinc-100 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date + Payment Method Row */}
          <div className={`grid gap-3 ${!isGoalCategory && activeCards.length > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label
                htmlFor="expense-date"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5"
              >
                Data
              </label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 h-10 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-emerald-500 transition font-display"
              />
            </div>

            {!isGoalCategory && activeCards.length > 0 && (
              <div>
                <label
                  htmlFor="expense-card"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 px-0.5"
                >
                  Pagamento
                </label>
                <div className="relative flex items-center h-10 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] px-3 focus-within:border-emerald-500">
                  <CreditCardIcon className="w-3.5 h-3.5 text-zinc-400 mr-1.5 shrink-0" />
                  <select
                    id="expense-card"
                    value={selectedCardId}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                    className="w-full bg-transparent text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="" className="bg-white dark:bg-[#101013]">
                      Saldo / Pix
                    </option>
                    {activeCards.map((c) => (
                      <option key={c.id} value={c.id} className="bg-white dark:bg-[#101013]">
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {selectedCard && targetInvoiceLabel && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 px-0.5 tabular-nums">
              Entra na {targetInvoiceLabel} do {selectedCard.name} (fecha dia{' '}
              {selectedCard.closingDay}).
            </p>
          )}

          {/* Repeat / Installments Pills */}
          {!isRefundMode && (onAddInstallments || onAddRecurringExpense || isEditing) && (
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {!isEditing && !isGoalCategory && onAddInstallments && (
                  <button
                    type="button"
                    onClick={() =>
                      setRepeatMode((prev) => (prev === 'installments' ? 'none' : 'installments'))
                    }
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer active:scale-97 ${
                      repeatMode === 'installments'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Parcelado (Nx)</span>
                  </button>
                )}
                {(onAddRecurringExpense || isEditing) && (
                  <button
                    type="button"
                    onClick={() =>
                      setRepeatMode((prev) => (prev === 'recurring' ? 'none' : 'recurring'))
                    }
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer active:scale-97 ${
                      repeatMode === 'recurring'
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                        : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>{isGoalCategory ? 'Aporte fixo mensal' : 'Assinatura / Fixo mensal'}</span>
                  </button>
                )}
              </div>

              {!isEditing && repeatMode === 'installments' && (
                <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.08] space-y-2.5 animate-accordion">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      Número de parcelas
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInstallmentsCount((c) => Math.max(2, c - 1))}
                        className="w-7 h-7 rounded-full bg-white/80 dark:bg-white/[0.08] border border-zinc-200/70 dark:border-white/10 text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-9 text-center text-xs font-bold font-display tabular-nums">
                        {installmentsCount}x
                      </span>
                      <button
                        type="button"
                        onClick={() => setInstallmentsCount((c) => Math.min(36, c + 1))}
                        className="w-7 h-7 rounded-full bg-white/80 dark:bg-white/[0.08] border border-zinc-200/70 dark:border-white/10 text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {[2, 3, 6, 10, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setInstallmentsCount(n)}
                        className={`flex-1 py-1 rounded-full text-[10px] font-bold font-display cursor-pointer transition ${
                          installmentsCount === n
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                            : 'bg-white/75 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setIsTotalInstallmentAmount(true)}
                      className={`py-1 rounded-full text-[10px] font-semibold cursor-pointer transition ${
                        isTotalInstallmentAmount
                          ? 'bg-white/95 dark:bg-white/18 text-zinc-900 dark:text-white shadow-2xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      Valor total
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsTotalInstallmentAmount(false)}
                      className={`py-1 rounded-full text-[10px] font-semibold cursor-pointer transition ${
                        !isTotalInstallmentAmount
                          ? 'bg-white/95 dark:bg-white/18 text-zinc-900 dark:text-white shadow-2xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      Valor da parcela
                    </button>
                  </div>

                  {parsedPreviewAmount > 0 && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-300 font-display text-center tabular-nums">
                      {installmentsCount}x de{' '}
                      <strong>{maskMoney(formatBRL(installmentPreviewEach), hideValues)}</strong> · Total{' '}
                      {maskMoney(formatBRL(installmentPreviewTotal), hideValues)}
                    </p>
                  )}
                </div>
              )}

              {repeatMode === 'recurring' && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-0.5">
                  Será lançado automaticamente todo dia{' '}
                  <strong className="text-zinc-900 dark:text-zinc-200">{dayOfSelectedDate}</strong>{' '}
                  nos próximos meses.
                </p>
              )}

              {isEditing && localEditing?.expense.recurringTemplateId && repeatMode !== 'recurring' && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 px-0.5">
                  A repetição mensal fixa será removida ao salvar.
                </p>
              )}
            </div>
          )}

          {/* Submit Buttons */}
          {isEditing ? (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={cancelInlineEdit}
                className="py-3 px-4 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-300 font-semibold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-3 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white active:scale-98 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Salvar Alterações</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => saveFormAction(false)}
                className="py-3 px-4 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] active:scale-98 text-zinc-700 dark:text-zinc-300 font-semibold text-xs transition cursor-pointer shrink-0"
              >
                Salvar e outro
              </button>
              <button
                type="submit"
                className="flex-1 py-3 px-4 rounded-full active:scale-98 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {isRefundMode ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Salvar e fechar</span>
              </button>
            </div>
          )}
        </form>

        {/* Hairline-Divided Existing Expenses List */}
        {displayedExpenses.length > 0 && (
          <div className="mt-5 pt-3.5 border-t border-zinc-200/60 dark:border-white/[0.06]">
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <h3 className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                {activeCategory
                  ? `Lançamentos · ${displayedExpenses.length}`
                  : `Lançamentos diretos · ${displayedExpenses.length}`}
              </h3>
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium font-display tabular-nums">
                {maskMoney(formatBRL(currentSpent), hideValues)}
              </span>
            </div>

            <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05] max-h-40 overflow-y-auto no-scrollbar">
              {displayedExpenses.slice(0, visibleExpensesLimit).map((exp: Expense) => {
                const isRefund = exp.kind === 'refund';
                const isPositiveRow = isGoalCategory ? !isRefund : isRefund;
                const isBeingEdited = localEditing?.expense.id === exp.id;
                const cardObj = exp.cardId
                  ? activeCards.find((c) => c.id === exp.cardId)
                  : undefined;

                return (
                  <div
                    key={exp.id}
                    onClick={() => startInlineEdit(exp)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        startInlineEdit(exp);
                      }
                    }}
                    className={`flex items-center justify-between py-2.5 px-2 -mx-2 rounded-2xl text-xs transition cursor-pointer ${
                      isBeingEdited
                        ? 'bg-amber-50/70 dark:bg-amber-950/20'
                        : 'hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-zinc-800 dark:text-zinc-200 font-medium truncate text-xs flex items-center gap-1">
                        <span className="truncate">
                          {exp.description ||
                            (isGoalCategory
                              ? isRefund
                                ? 'Resgate'
                                : 'Aporte'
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
                        {cardObj ? ` · ${cardObj.name}` : ''}
                        {isRefund && !isGoalCategory ? ' · Reembolso' : ''}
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
                          if (localEditing?.expense.id === exp.id) {
                            cancelInlineEdit();
                          }
                          onDeleteExpense(activeCategory ? activeCategory.id : null, exp.id);
                        }}
                        aria-label={isRefund ? 'Excluir reembolso' : 'Excluir gasto'}
                        className="p-1.5 rounded-full text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {displayedExpenses.length > visibleExpensesLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleExpensesLimit((prev) => prev + 30)}
                  className="w-full py-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer text-center"
                >
                  Mostrar mais ({displayedExpenses.length - visibleExpensesLimit})
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
