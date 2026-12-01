import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2, Check, Repeat } from 'lucide-react';
import {
  MONTH_NAMES,
  parseBRL,
  formatBRL,
  getSmartDefaultDateForMonth,
} from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { IncomeEntry, RecurringTemplate } from '../types/finance';
import { PilaMascot } from './PilaMascot';
import { computePilaInputDespair } from '../utils/pilaBehavior';

interface IncomeModalProps {
  currentIncome: number;
  incomes?: IncomeEntry[];
  recurringTemplates?: RecurringTemplate[];
  month: number;
  year: number;
  isOpen: boolean;
  editingIncome?: IncomeEntry | null;
  onClose: () => void;
  onAddIncomeEntry: (name: string, amount: number, date?: string) => void;
  onUpdateIncomeEntry?: (
    incomeId: string,
    updates: { name: string; amount: number; date?: string; isRecurring?: boolean }
  ) => void;
  onAddRecurringIncome?: (tpl: {
    name: string;
    amount: number;
    dayOfMonth: number;
    startMonth: number;
    startYear: number;
  }) => void;
  onDeleteIncomeEntry: (incomeId: string) => void;
  onSaveDirectIncome: (income: number) => void;
  defaultDate?: string;
  hideValues?: boolean;
  animationsEnabled?: boolean;
}

const QUICK_INCOME_TAGS = [
  'Pix',
  'Salário',
  'Freelance',
  'Transferência',
  'Venda',
  'Extra',
];

export const IncomeModal: React.FC<IncomeModalProps> = ({
  currentIncome,
  incomes = [],
  recurringTemplates = [],
  month,
  year,
  isOpen,
  editingIncome = null,
  onClose,
  onAddIncomeEntry,
  onUpdateIncomeEntry,
  onAddRecurringIncome,
  onDeleteIncomeEntry,
  onSaveDirectIncome,
  defaultDate,
  hideValues = false,
  animationsEnabled = true,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const smartDefaultDate = useMemo(
    () => getSmartDefaultDateForMonth(month, year, new Date()),
    [month, year]
  );
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [localEditingId, setLocalEditingId] = useState<string | null>(null);
  const [entryAmountStr, setEntryAmountStr] = useState('');
  const [entryName, setEntryName] = useState('');
  const [entryDate, setEntryDate] = useState(defaultDate || smartDefaultDate);
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [showDirectInput, setShowDirectInput] = useState(false);
  const [directIncomeStr, setDirectIncomeStr] = useState('');
  const [visibleIncomesLimit, setVisibleIncomesLimit] = useState(30);

  const wasOpenRef = useRef(false);
  const lastEditingIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currEditingId = editingIncome?.id || null;
    if (!isOpen) {
      wasOpenRef.current = false;
      lastEditingIdRef.current = null;
      setVisibleIncomesLimit(30);
      return;
    }

    const justOpened = !wasOpenRef.current;
    const editingTargetChanged = currEditingId !== lastEditingIdRef.current;
    wasOpenRef.current = true;
    lastEditingIdRef.current = currEditingId;

    if (!justOpened && !editingTargetChanged) return;

    if (editingIncome) {
      const hasActiveRecurring = Boolean(
        editingIncome.recurringTemplateId &&
          (recurringTemplates.length === 0 ||
            recurringTemplates.some(
              (t) => t.id === editingIncome.recurringTemplateId && t.active
            ))
      );
      setLocalEditingId(editingIncome.id);
      setEntryAmountStr(String(editingIncome.amount));
      setEntryName(editingIncome.name);
      setEntryDate(
        editingIncome.date
          ? editingIncome.date.split('T')[0]
          : defaultDate || smartDefaultDate
      );
      setIsRecurring(hasActiveRecurring);
    } else {
      setLocalEditingId(null);
      setEntryAmountStr('');
      setEntryName('');
      setEntryDate(defaultDate || smartDefaultDate);
      setIsRecurring(false);
    }
    setError('');
    setSuccessMsg('');
    setDirectIncomeStr(currentIncome > 0 ? String(currentIncome) : '');
    setShowDirectInput(false);

    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 100);
  }, [isOpen, currentIncome, smartDefaultDate, defaultDate, editingIncome]);

  if (!isRendered) return null;

  const monthName = MONTH_NAMES[month - 1];
  const isEditing = !!localEditingId;
  const editingIncomeObj = localEditingId
    ? incomes.find((i) => i.id === localEditingId) || editingIncome
    : null;
  const parsedEntryAmount = parseBRL(entryAmountStr);
  const inputReaction = computePilaInputDespair(parsedEntryAmount, { kind: 'income' });

  const startInlineEdit = (entry: IncomeEntry) => {
    const hasActiveRecurring = Boolean(
      entry.recurringTemplateId &&
        (recurringTemplates.length === 0 ||
          recurringTemplates.some((t) => t.id === entry.recurringTemplateId && t.active))
    );
    setLocalEditingId(entry.id);
    setEntryAmountStr(String(entry.amount));
    setEntryName(entry.name);
    setEntryDate(entry.date ? entry.date.split('T')[0] : smartDefaultDate);
    setIsRecurring(hasActiveRecurring);
    setError('');
    setSuccessMsg('');
    setTimeout(() => amountInputRef.current?.focus(), 60);
  };

  const cancelInlineEdit = () => {
    setLocalEditingId(null);
    setEntryAmountStr('');
    setEntryName('');
    setEntryDate(defaultDate || smartDefaultDate);
    setIsRecurring(false);
    setError('');
  };

  const handleAddEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseBRL(entryAmountStr);

    if (parsedAmount <= 0) {
      setError('Informe um valor maior que zero.');
      amountInputRef.current?.focus();
      return;
    }

    const finalName = entryName.trim() || 'Entrada';
    const finalDate = entryDate || smartDefaultDate;

    if (isEditing && localEditingId && onUpdateIncomeEntry) {
      onUpdateIncomeEntry(localEditingId, {
        name: finalName,
        amount: parsedAmount,
        date: finalDate,
        isRecurring,
      });
      setLocalEditingId(null);
      setEntryAmountStr('');
      setEntryName('');
      setEntryDate(defaultDate || smartDefaultDate);
      setIsRecurring(false);
      setError('');
      setSuccessMsg('Entrada atualizada!');
      setTimeout(() => setSuccessMsg(''), 2000);
      return;
    }

    if (isRecurring && onAddRecurringIncome) {
      const [yStr, mStr, dStr] = finalDate.split('-');
      onAddRecurringIncome({
        name: finalName,
        amount: parsedAmount,
        dayOfMonth: parseInt(dStr, 10) || 1,
        startMonth: parseInt(mStr, 10) || month,
        startYear: parseInt(yStr, 10) || year,
      });
      setEntryAmountStr('');
      setEntryName('');
      setEntryDate(defaultDate || smartDefaultDate);
      setIsRecurring(false);
      setError('');
      setSuccessMsg(`+ ${formatBRL(parsedAmount)} fixo mensal salvo`);
      setTimeout(() => setSuccessMsg(''), 2200);
      amountInputRef.current?.focus();
      return;
    }

    onAddIncomeEntry(finalName, parsedAmount, finalDate);
    setEntryAmountStr('');
    setEntryName('');
    setEntryDate(defaultDate || smartDefaultDate);
    setError('');
    setSuccessMsg(`+ ${formatBRL(parsedAmount)} adicionado`);
    setTimeout(() => setSuccessMsg(''), 2000);

    amountInputRef.current?.focus();
  };

  const handleSaveDirectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseBRL(directIncomeStr);
    if (val < 0) {
      setError('A renda não pode ser negativa.');
      return;
    }
    onSaveDirectIncome(val);
    setShowDirectInput(false);
    setSuccessMsg('Renda atualizada!');
    setTimeout(() => setSuccessMsg(''), 2000);
  };

  const handleSetYesterday = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const y = yesterday.getFullYear();
    const m = String(yesterday.getMonth() + 1).padStart(2, '0');
    const d = String(yesterday.getDate()).padStart(2, '0');
    setEntryDate(`${y}-${m}-${d}`);
  };

  const dayOfSelectedDate = parseInt((entryDate || smartDefaultDate).split('-')[2] || '1', 10) || 1;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="income-modal-title"
      className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/80 backdrop-blur-sm p-0 sm:p-4 ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#0e0e11] border border-zinc-200 dark:border-white/[0.08] p-5 shadow-2xl text-zinc-900 dark:text-zinc-100 max-h-[90vh] overflow-y-auto no-scrollbar ${
          isClosing ? 'animate-modal-sheet-out' : 'animate-modal-sheet'
        }`}
      >
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700/60 rounded-full mx-auto sm:hidden -mt-2 mb-3" />

        {/* Clean Header with inline total summary */}
        <div className="flex items-start justify-between pb-3.5 border-b border-zinc-200/60 dark:border-white/[0.06] gap-2">
          <div className="min-w-0">
            <h2 id="income-modal-title" className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display tracking-tight">
              {isEditing ? 'Editar Entrada' : 'Entradas do Mês'}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-display mt-0.5 tabular-nums truncate">
              {monthName} {year}
              {' · '}
              <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {maskMoney(formatBRL(currentIncome), hideValues)}
              </strong>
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

        {error && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5 animate-in fade-in duration-200">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleAddEntrySubmit} className="mt-4 space-y-3.5">
          {isEditing && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
              <span className="font-medium truncate">Editando entrada existente</span>
              <button
                type="button"
                onClick={cancelInlineEdit}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Amount + Pila */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
              <label htmlFor="income-entry-amount" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Valor
              </label>
              {inputReaction.level > 0 && (
                <span
                  data-testid="income-pila-label"
                  className={`text-[10px] font-bold font-display transition-colors ${
                    inputReaction.polarity === 'joy'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {inputReaction.label}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400 font-bold text-sm font-display select-none">
                  R$
                </span>
                <input
                  ref={amountInputRef}
                  id="income-entry-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={entryAmountStr}
                  onChange={(e) => {
                    setEntryAmountStr(e.target.value);
                    setError('');
                  }}
                  required
                  className="w-full pl-10 pr-3.5 h-12 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] text-lg font-bold text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition font-display tabular-nums"
                />
              </div>
              <div data-testid="income-pila-reaction" className="shrink-0 flex items-center justify-center">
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

          {/* Origem + Quick Tags */}
          <div className="space-y-2">
            <label htmlFor="income-entry-name" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 px-0.5">
              Origem
            </label>
            <input
              id="income-entry-name"
              type="text"
              placeholder="Ex: Pix, Salário, Transferência..."
              value={entryName}
              onChange={(e) => {
                setEntryName(e.target.value);
                setError('');
              }}
              required
              className="w-full px-3.5 h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition"
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_INCOME_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setEntryName(tag);
                    setError('');
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-full transition cursor-pointer active:scale-95 select-none ${
                    entryName === tag
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <label htmlFor="income-entry-date" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Data
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEntryDate(smartDefaultDate)}
                  className={`text-[10px] px-2 py-0.5 rounded-full transition cursor-pointer ${
                    entryDate === smartDefaultDate
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Início / Hoje
                </button>
                <button
                  type="button"
                  onClick={handleSetYesterday}
                  className="text-[10px] px-2 py-0.5 rounded-full text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition cursor-pointer"
                >
                  Ontem
                </button>
              </div>
            </div>
            <input
              id="income-entry-date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full px-3.5 h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition font-display"
            />
          </div>

          {/* Recurring */}
          {(onAddRecurringIncome || isEditing) && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setIsRecurring((prev) => !prev)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer active:scale-97 ${
                  isRecurring
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Repetir todo mês (Fixo)</span>
              </button>
              {isRecurring && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-0.5">
                  Cairá automaticamente todo dia <strong className="text-zinc-900 dark:text-zinc-200">{dayOfSelectedDate}</strong> nos próximos meses.
                </p>
              )}
              {isEditing && editingIncomeObj?.recurringTemplateId && !isRecurring && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 px-0.5">
                  A repetição mensal fixa será removida ao salvar.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            className="w-full h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 active:scale-98 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer font-display"
          >
            {isEditing ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Salvar Alterações</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{isRecurring ? 'Salvar Entrada Fixa' : 'Adicionar Entrada'}</span>
              </>
            )}
          </button>
        </form>

        {/* Hairline-Divided Incomes List */}
        {incomes.length > 0 && (
          <div className="mt-5 pt-3.5 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <h4 className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 font-display uppercase tracking-wider">
                Entradas · {incomes.length}
              </h4>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold font-display tabular-nums">
                {maskMoney(formatBRL(currentIncome), hideValues)}
              </span>
            </div>

            <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05] max-h-44 overflow-y-auto no-scrollbar">
              {incomes.slice(0, visibleIncomesLimit).map((entry) => {
                const dateDisplay = entry.date ? entry.date.split('-').reverse().join('/') : '';
                const isBeingEdited = localEditingId === entry.id;
                return (
                  <div
                    key={entry.id}
                    onClick={() => startInlineEdit(entry)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        startInlineEdit(entry);
                      }
                    }}
                    className={`py-2.5 px-1.5 -mx-1.5 rounded-lg flex items-center justify-between gap-2 transition cursor-pointer ${
                      isBeingEdited
                        ? 'bg-amber-50/70 dark:bg-amber-950/20'
                        : 'hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate flex items-center gap-1">
                        <span className="truncate">{entry.name}</span>
                        {entry.recurringTemplateId && (
                          <Repeat className="w-3 h-3 text-zinc-400 shrink-0" />
                        )}
                      </span>
                      {dateDisplay && (
                        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block font-display tabular-nums">
                          {dateDisplay}
                          {entry.recurringTemplateId ? ' · Fixo' : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 font-display whitespace-nowrap tabular-nums mr-1">
                        {maskMoney(formatBRL(entry.amount), hideValues, '+')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (localEditingId === entry.id) cancelInlineEdit();
                          onDeleteIncomeEntry(entry.id);
                        }}
                        aria-label={`Excluir entrada ${entry.name}`}
                        className="p-1.5 rounded-full text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {incomes.length > visibleIncomesLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleIncomesLimit((prev) => prev + 30)}
                  className="w-full py-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer text-center"
                >
                  Mostrar mais ({incomes.length - visibleIncomesLimit})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Direct Override Link */}
        <div className="mt-4 pt-3 border-t border-zinc-200/60 dark:border-white/[0.06]">
          {!showDirectInput ? (
            <button
              type="button"
              onClick={() => setShowDirectInput(true)}
              className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition underline underline-offset-2 block mx-auto cursor-pointer"
            >
              Definir renda fixa mensal
            </button>
          ) : (
            <form onSubmit={handleSaveDirectSubmit} className="space-y-2.5 pt-1 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                  Renda fixa mensal
                </span>
                <button
                  type="button"
                  onClick={() => setShowDirectInput(false)}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-semibold font-display">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={directIncomeStr}
                    onChange={(e) => setDirectIncomeStr(e.target.value)}
                    className="w-full pl-9 pr-3 h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-white font-display focus:outline-none focus:border-zinc-900 dark:focus:border-white tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold transition cursor-pointer shrink-0"
                >
                  Salvar
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
