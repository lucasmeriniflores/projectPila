import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  CreditCard as CreditCardIcon,
  Plus,
  Edit2,
  CheckCircle2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AppData, CardBrandColor, CreditCard, Expense } from '../types/finance';
import {
  buildCreditCardOverview,
  CardInvoiceStatus,
  CreditCardOverview,
  formatMonthKeyLocal,
  getInvoiceTimingLabel,
} from '../utils/creditCards';
import { formatBRL, formatShortBRDate, MONTH_NAMES } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { PilaMascot } from './PilaMascot';
import { useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

interface CreditCardsViewProps {
  appData: AppData;
  currentMonth: number;
  currentYear: number;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  onAddCard: () => void;
  onEditCard: (card: CreditCard) => void;
  onAddExpenseOnCard: (cardId: string) => void;
  onTogglePaidInvoice: (cardId: string, monthKey: string, total: number) => void;
  onEditExpense?: (categoryId: string | null, expense: Expense, sourceMonthKey?: string) => void;
  onDeleteExpense: (categoryId: string | null, expenseId: string, sourceMonthKey?: string) => void;
}

const BRAND_ACCENT: Record<CardBrandColor, string> = {
  emerald: 'from-emerald-600 to-teal-700',
  violet: 'from-violet-600 to-purple-800',
  zinc: 'from-zinc-800 to-zinc-950',
  sky: 'from-sky-600 to-blue-800',
  amber: 'from-amber-600 to-orange-700',
  rose: 'from-rose-600 to-pink-800',
};

const STATUS_META: Record<CardInvoiceStatus, { label: string; colorClass: string }> = {
  open: { label: 'Fatura aberta', colorClass: 'text-emerald-600 dark:text-emerald-400' },
  closed: { label: 'Fatura fechada', colorClass: 'text-amber-600 dark:text-amber-400' },
  overdue: { label: 'Vencida', colorClass: 'text-rose-600 dark:text-rose-400' },
  paid: { label: 'Paga', colorClass: 'text-zinc-500 dark:text-zinc-400' },
};

const CreditCardTile: React.FC<{
  ov: CreditCardOverview;
  isSelected: boolean;
  hideValues: boolean;
  animationsEnabled: boolean;
  resetKey: string;
  onSelect: () => void;
}> = memo(({ ov, isSelected, hideValues, animationsEnabled, resetKey, onSelect }) => {
  const gradient = BRAND_ACCENT[ov.card.color || 'emerald'];
  const { invoiceTotal, availableLimit } = useCountUpGroup(
    {
      invoiceTotal: ov.currentMonthInvoice.total,
      availableLimit: Math.max(0, ov.availableLimit),
    },
    animationsEnabled,
    resetKey
  );
  const animatedUsedPct = useMountProgress(ov.usedPercent, animationsEnabled, resetKey);

  return (
    <div
      className={`rounded-[24px] liquid-glass-card transition overflow-hidden ${
        isSelected
          ? 'border-emerald-500/80 ring-2 ring-emerald-500/20'
          : 'hover:border-zinc-300 dark:hover:border-white/[0.15]'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="w-full p-4 text-left cursor-pointer space-y-3 focus:outline-none"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full bg-gradient-to-br ${gradient} text-white flex items-center justify-center shrink-0 shadow-xs`}
            >
              <CreditCardIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-display truncate">
                {ov.card.name}
                {ov.card.lastDigits ? ` · ••${ov.card.lastDigits}` : ''}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                Fecha {ov.card.closingDay} · Vence {ov.card.dueDay}
                {ov.currentMonthInvoice.items.length > 0
                  ? ` · ${ov.currentMonthInvoice.items.length} ${
                      ov.currentMonthInvoice.items.length === 1 ? 'item' : 'itens'
                    }`
                  : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">Fatura do mês</span>
            <span className="font-bold font-display tabular-nums text-zinc-950 dark:text-white">
              {maskMoney(formatBRL(invoiceTotal), hideValues)}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full ${
                ov.usedPercent >= 90 ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              style={{
                width: `${animatedUsedPct}%`,
                transition: animationsEnabled
                  ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>Usado {ov.usedPercent}%</span>
            <span>Livre {maskMoney(formatBRL(availableLimit), hideValues)}</span>
          </div>
        </div>
      </button>
    </div>
  );
});

const CreditCardsViewComponent: React.FC<CreditCardsViewProps> = ({
  appData,
  currentMonth,
  currentYear,
  hideValues = false,
  animationsEnabled = true,
  onAddCard,
  onEditCard,
  onAddExpenseOnCard,
  onTogglePaidInvoice,
  onEditExpense,
  onDeleteExpense,
}) => {
  const cards = useMemo(
    () => (appData.creditCards || []).filter((c) => !c.archived),
    [appData.creditCards]
  );

  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [selectedInvoiceKey, setSelectedInvoiceKey] = useState<string>(() =>
    formatMonthKeyLocal(currentMonth, currentYear)
  );

  useEffect(() => {
    setSelectedInvoiceKey(formatMonthKeyLocal(currentMonth, currentYear));
  }, [currentMonth, currentYear]);

  const activeCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || cards[0] || null,
    [cards, selectedCardId]
  );

  const overviews = useMemo(
    () => cards.map((card) => buildCreditCardOverview(card, appData, currentMonth, currentYear)),
    [cards, appData, currentMonth, currentYear]
  );

  const activeOverview = useMemo(
    () => overviews.find((ov) => ov.card.id === activeCard?.id) || overviews[0] || null,
    [overviews, activeCard?.id]
  );

  const activeInvoice = useMemo(() => {
    if (!activeOverview) return null;
    const match = activeOverview.invoices.find((inv) => inv.monthKey === selectedInvoiceKey);
    return match || activeOverview.currentMonthInvoice;
  }, [activeOverview, selectedInvoiceKey]);

  const timingLabel = useMemo(
    () => (activeInvoice ? getInvoiceTimingLabel(activeInvoice) : null),
    [activeInvoice]
  );

  const totalOpenInvoicesAllCards = useMemo(
    () =>
      overviews.reduce(
        (sum, ov) =>
          sum + (ov.currentMonthInvoice.status !== 'paid' ? ov.currentMonthInvoice.total : 0),
        0
      ),
    [overviews]
  );

  const animResetKey = `${currentYear}-${currentMonth}`;
  const {
    openInvoices: animatedOpenInvoices,
    activeInvoiceTotal: animatedActiveInvoiceTotal,
    activeProjected: animatedActiveProjected,
  } = useCountUpGroup(
    {
      openInvoices: totalOpenInvoicesAllCards,
      activeInvoiceTotal: activeInvoice?.total || 0,
      activeProjected: activeInvoice?.projectedRecurringTotal || 0,
    },
    animationsEnabled,
    `${animResetKey}-${activeOverview?.card.id || 'none'}-${activeInvoice?.monthKey || ''}`
  );

  const { isDragging: isDraggingMonths, dragScrollProps: monthScrollProps } =
    useHorizontalDragScroll<HTMLDivElement>();

  if (cards.length === 0) {
    return (
      <section className="rounded-[26px] liquid-glass-card p-8 text-center space-y-4">
        <div className="flex justify-center">
          <PilaMascot
            size={48}
            mood="curious"
            animationsEnabled={animationsEnabled}
            interactive
            ariaLabel="Pila esperando seu primeiro cartão"
          />
        </div>
        <div className="space-y-1 max-w-sm mx-auto">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display">
            Seus cartões em um só lugar
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Cadastre limite, dia de fechamento e vencimento para rotear compras parceladas e
            acompanhar cada fatura automaticamente.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCard}
          className="px-5 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-96 cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
          <span>Cadastrar primeiro cartão</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header strip + Add Card */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white font-display tracking-tight">
            Cartões · {cards.length}
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            Faturas em aberto no mês:{' '}
            <strong className="text-zinc-900 dark:text-zinc-100 font-display">
              {maskMoney(formatBRL(animatedOpenInvoices), hideValues)}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCard}
          className="px-4 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-96 cursor-pointer shrink-0 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
          <span>Novo cartão</span>
        </button>
      </div>

      {/* Horizontal Card Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {overviews.map((ov) => (
          <CreditCardTile
            key={ov.card.id}
            ov={ov}
            isSelected={ov.card.id === activeOverview?.card.id}
            hideValues={hideValues}
            animationsEnabled={animationsEnabled}
            resetKey={animResetKey}
            onSelect={() => {
              setSelectedCardId(ov.card.id);
              setSelectedInvoiceKey(formatMonthKeyLocal(currentMonth, currentYear));
            }}
          />
        ))}
      </div>

      {/* Selected Card Invoice Details */}
      {activeOverview && activeInvoice && (
        <section
          aria-label={`Fatura do cartão ${activeOverview.card.name}`}
          className="rounded-[26px] liquid-glass-card overflow-hidden"
        >
          <div className="p-4 sm:p-5 border-b border-zinc-200/70 dark:border-white/[0.06] space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display">
                    {activeOverview.card.name}
                  </h3>
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      STATUS_META[activeInvoice.status].colorClass
                    }`}
                  >
                    {STATUS_META[activeInvoice.status].label}
                  </span>
                  {timingLabel && (
                    <>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {timingLabel}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                  Fechamento {formatShortBRDate(activeInvoice.closingDateIso)} · Vencimento{' '}
                  {formatShortBRDate(activeInvoice.dueDateIso)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEditCard(activeOverview.card)}
                  aria-label={`Editar cartão ${activeOverview.card.name}`}
                  className="w-9 h-9 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.07] hover:bg-zinc-900/[0.1] dark:hover:bg-white/[0.12] text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer transition"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAddExpenseOnCard(activeOverview.card.id)}
                  className="px-4 h-9 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition active:scale-96"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                  <span>Compra no cartão</span>
                </button>
              </div>
            </div>

            {/* Invoice month pills */}
            <div
              {...monthScrollProps}
              className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 px-0.5 scroll-px-1 touch-pan-x select-none ${
                isDraggingMonths ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {[...activeOverview.invoices]
                .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
                .map((inv) => {
                const active = inv.monthKey === activeInvoice.monthKey;
                const label = `${MONTH_NAMES[inv.month - 1]?.slice(0, 3)}/${String(inv.year).slice(-2)}`;
                return (
                  <button
                    key={inv.monthKey}
                    type="button"
                    onClick={() => setSelectedInvoiceKey(inv.monthKey)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition tabular-nums ${
                      active
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-2xs'
                        : 'bg-zinc-900/[0.04] dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {label} · {maskMoney(formatBRL(inv.total), hideValues)}
                  </button>
                );
              })}
            </div>

            {/* Invoice Total & Mark Paid Action */}
            <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Total da fatura ({MONTH_NAMES[activeInvoice.month - 1]} {activeInvoice.year})
                </span>
                <p className="text-lg font-bold font-display tabular-nums text-zinc-950 dark:text-white mt-0.5">
                  {maskMoney(formatBRL(animatedActiveInvoiceTotal), hideValues)}
                </p>
                {activeInvoice.projectedRecurringTotal > 0 && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
                    + {maskMoney(formatBRL(animatedActiveProjected), hideValues)} em
                    assinaturas recorrentes a vencer
                  </span>
                )}
              </div>

              {activeInvoice.total > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onTogglePaidInvoice(
                      activeOverview.card.id,
                      activeInvoice.monthKey,
                      activeInvoice.total
                    )
                  }
                  className={`px-4 h-9 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer active:scale-96 ${
                    activeInvoice.status === 'paid'
                      ? 'bg-zinc-900/[0.05] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                  }`}
                >
                  {activeInvoice.status === 'paid' ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reabrir fatura</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Marcar fatura como paga</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {activeInvoice.items.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Nenhuma compra lançada nesta fatura ainda.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
              {activeInvoice.items.map((item) => {
                const isRefund = item.expense.kind === 'refund';
                return (
                  <div
                    key={item.expense.id}
                    className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-xs hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.03] transition"
                  >
                    {onEditExpense ? (
                      <button
                        type="button"
                        onClick={() =>
                          onEditExpense(
                            item.expense.categoryId || null,
                            item.expense,
                            item.sourceMonthKey
                          )
                        }
                        className="min-w-0 flex-1 text-left cursor-pointer focus:outline-none"
                      >
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {item.expense.description || item.categoryName}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {formatShortBRDate(item.expense.date)} · {item.categoryName}
                        </p>
                      </button>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {item.expense.description || item.categoryName}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {formatShortBRDate(item.expense.date)} · {item.categoryName}
                        </p>
                      </div>
                    )}
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-bold font-display tabular-nums ${
                          isRefund
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {maskMoney(formatBRL(item.expense.amount), hideValues, isRefund ? '-' : '')}
                      </span>
                      <button
                        type="button"
                        aria-label={`Excluir ${item.expense.description || 'lançamento do cartão'}`}
                        onClick={() =>
                          onDeleteExpense(
                            item.expense.categoryId || null,
                            item.expense.id,
                            item.sourceMonthKey
                          )
                        }
                        className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export const CreditCardsView = memo(CreditCardsViewComponent);
