import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  PenLine,
  ArrowRight,
  CreditCard as CreditCardIcon,
  Check,
  X,
  ChevronDown,
  Wallet,
  Tag,
} from 'lucide-react';
import { Category, CreditCard } from '../types/finance';
import {
  getSelectableCategoriesForQuickEntry,
  parseQuickEntryText,
  QuickParsedEntryKind,
} from '../utils/quickEntryParser';
import { computeInvoiceMonthKey } from '../utils/creditCards';
import { formatBRL, formatShortBRDate, MONTH_NAMES } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { CategoryIcon } from './CategoryIcon';

export interface QuickEntryDraft {
  kind: QuickParsedEntryKind;
  amount: number;
  description: string;
  date: string;
  categoryId?: string;
  cardId?: string;
  invoiceMonthKey?: string;
  installments: number;
  isRecurring: boolean;
}

interface QuickEntryBarProps {
  categories: Category[];
  creditCards: CreditCard[];
  currentMonth: number;
  currentYear: number;
  hideValues?: boolean;
  onSubmitDraft: (draft: QuickEntryDraft) => void;
}

const CARD_DOT_BG: Record<string, string> = {
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  zinc: 'bg-zinc-500',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
};

const QuickEntryBarComponent: React.FC<QuickEntryBarProps> = ({
  categories,
  creditCards,
  currentMonth,
  currentYear,
  hideValues = false,
  onSubmitDraft,
}) => {
  const [text, setText] = useState('');
  const [overrideCategoryId, setOverrideCategoryId] = useState<string | null>(null);
  const [overrideCardId, setOverrideCardId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<'card' | 'category' | null>(null);
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const activeCards = useMemo(
    () => creditCards.filter((c) => !c.archived),
    [creditCards]
  );

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    return parseQuickEntryText(text, {
      categories,
      cards: creditCards,
      month: currentMonth,
      year: currentYear,
    });
  }, [text, categories, creditCards, currentMonth, currentYear]);

  const selectableCategories = useMemo(
    () =>
      parsed?.valid
        ? getSelectableCategoriesForQuickEntry(categories, parsed.kind)
        : [],
    [categories, parsed]
  );

  const effectiveDraft: QuickEntryDraft | null = useMemo(() => {
    if (!parsed || !parsed.valid) return null;
    const rawCatId =
      overrideCategoryId !== null
        ? overrideCategoryId || undefined
        : parsed.matchedCategoryId;
    const validCatId =
      rawCatId && selectableCategories.some((c) => c.id === rawCatId)
        ? rawCatId
        : undefined;
    const cardId =
      parsed.kind === 'goal'
        ? undefined
        : overrideCardId !== null
        ? overrideCardId || undefined
        : parsed.matchedCardId;
    const selectedCard = cardId
      ? activeCards.find((c) => c.id === cardId)
      : undefined;
    const invoiceMonthKey = selectedCard
      ? computeInvoiceMonthKey(parsed.date, selectedCard.closingDay)
      : undefined;

    return {
      kind: parsed.kind,
      amount: parsed.amount,
      description: parsed.description,
      date: parsed.date,
      categoryId: validCatId,
      cardId: selectedCard?.id,
      invoiceMonthKey,
      installments: parsed.installmentsCount || 1,
      isRecurring: parsed.isRecurring,
    };
  }, [parsed, overrideCategoryId, overrideCardId, activeCards, selectableCategories]);

  const matchedCategory = useMemo(
    () => selectableCategories.find((c) => c.id === effectiveDraft?.categoryId),
    [selectableCategories, effectiveDraft?.categoryId]
  );

  const matchedCard = useMemo(
    () => activeCards.find((c) => c.id === effectiveDraft?.cardId),
    [activeCards, effectiveDraft?.cardId]
  );

  const canConfirm = Boolean(effectiveDraft && effectiveDraft.amount > 0);

  const [missingAmountHint, setMissingAmountHint] = useState(false);

  const handleConfirm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!effectiveDraft || effectiveDraft.amount <= 0) {
      if (text.trim()) {
        setMissingAmountHint(true);
        window.setTimeout(() => setMissingAmountHint(false), 2600);
      }
      return;
    }
    setMissingAmountHint(false);

    onSubmitDraft(effectiveDraft);
    const label = `${effectiveDraft.description} · ${formatBRL(effectiveDraft.amount)}`;
    setText('');
    setOverrideCategoryId(null);
    setOverrideCardId(null);
    setOpenMenu(null);
    setSavedFeedback(label);
    window.setTimeout(() => setSavedFeedback(null), 2400);
  };

  const typeLabel =
    effectiveDraft?.kind === 'income'
      ? 'Entrada'
      : effectiveDraft?.kind === 'refund'
      ? 'Reembolso'
      : effectiveDraft?.kind === 'goal'
      ? 'Cofrinho'
      : 'Saída';

  const typeAccent =
    effectiveDraft?.kind === 'income' || effectiveDraft?.kind === 'refund'
      ? 'text-emerald-600 dark:text-emerald-400'
      : effectiveDraft?.kind === 'goal'
      ? 'text-cyan-600 dark:text-cyan-400'
      : 'text-rose-600 dark:text-rose-400';

  const invoiceBadgeText = useMemo(() => {
    if (!effectiveDraft?.invoiceMonthKey) return null;
    const [y, m] = effectiveDraft.invoiceMonthKey.split('-').map(Number);
    const shortM = MONTH_NAMES[(m || 1) - 1]?.slice(0, 3) || m;
    return `Fatura ${shortM}/${String(y || '').slice(-2)}`;
  }, [effectiveDraft?.invoiceMonthKey]);

  return (
    <section
      ref={containerRef}
      aria-label="Registro rápido por texto"
      className={`relative ${openMenu ? 'z-50' : 'z-30'} rounded-[26px] liquid-glass-card focus-within:border-emerald-500/60 focus-within:ring-4 focus-within:ring-emerald-500/10 transition-[border-color,box-shadow]`}
    >
      <form onSubmit={handleConfirm} className="px-3.5 py-2 sm:px-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-emerald-500/12 dark:bg-emerald-500/16 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <PenLine className="w-3.5 h-3.5" />
          </span>

          <input
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOverrideCategoryId(null);
              setOverrideCardId(null);
              setMissingAmountHint(false);
              if (!e.target.value.trim()) setOpenMenu(null);
            }}
            placeholder="Ex.: uber 23,50 · mercado 360..."
            aria-label="Registro rápido por texto"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none py-1.5"
          />

          {text.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setText('');
                setOverrideCategoryId(null);
                setOverrideCardId(null);
                setMissingAmountHint(false);
                setOpenMenu(null);
              }}
              aria-label="Limpar texto rápido"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="submit"
            disabled={!canConfirm}
            aria-label="Confirmar lançamento rápido"
            className={`px-3.5 h-8.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition shrink-0 ${
              canConfirm
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-96 cursor-pointer shadow-xs'
                : 'bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-400 dark:text-zinc-500 cursor-default'
            }`}
          >
            <span>Lançar</span>
            <ArrowRight className="w-3 h-3 stroke-[2.3]" />
          </button>
        </div>

        {missingAmountHint && !canConfirm && (
          <p className="mt-1.5 pl-10 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Inclua também o valor no texto (ex.: almoço 32,00)
          </p>
        )}

        {/* Live parsed preview strip when an amount is recognized */}
        {canConfirm && effectiveDraft && (
          <div
            data-testid="quick-entry-preview"
            className="mt-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0">
              <span className={`font-semibold ${typeAccent}`}>{typeLabel}</span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="font-bold font-display tabular-nums text-zinc-900 dark:text-white">
                {maskMoney(formatBRL(effectiveDraft.amount), hideValues)}
              </span>
              {effectiveDraft.installments > 1 && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
                    {effectiveDraft.installments}x de{' '}
                    {maskMoney(
                      formatBRL(effectiveDraft.amount / effectiveDraft.installments),
                      hideValues
                    )}
                  </span>
                </>
              )}
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="text-zinc-700 dark:text-zinc-300 font-medium truncate max-w-[160px]">
                {effectiveDraft.description}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatShortBRDate(effectiveDraft.date)}
              </span>
              {effectiveDraft.isRecurring && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Fixo mensal
                  </span>
                </>
              )}
            </div>

            {effectiveDraft.kind !== 'income' && (
              <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto">
                {/* Styled Payment Method Picker (hidden for Cofrinho deposits) */}
                {effectiveDraft.kind !== 'goal' && activeCards.length > 0 && (
                  <button
                    type="button"
                    aria-label="Forma de pagamento do lançamento rápido"
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === 'card'}
                    onClick={() => setOpenMenu((prev) => (prev === 'card' ? null : 'card'))}
                    className={`h-7.5 px-3 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer max-w-full ${
                      matchedCard
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/14 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-white/60 dark:bg-white/[0.05] border-white/80 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-200 hover:bg-white/80 dark:hover:bg-white/[0.09]'
                    }`}
                  >
                    {matchedCard ? (
                      <>
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            CARD_DOT_BG[matchedCard.color || 'emerald'] || 'bg-emerald-500'
                          }`}
                        />
                        <CreditCardIcon className="w-3 h-3 shrink-0" />
                        <span className="max-w-[125px] truncate">
                          {matchedCard.name}
                          {invoiceBadgeText ? ` · ${invoiceBadgeText}` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <Wallet className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span>Saldo / Débito</span>
                      </>
                    )}
                    <ChevronDown
                      className={`w-3 h-3 text-zinc-400 transition-transform shrink-0 ${
                        openMenu === 'card' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}

                {/* Styled Category / Cofrinho Picker */}
                {(effectiveDraft.kind !== 'goal' || selectableCategories.length > 0) && (
                  <button
                    type="button"
                    aria-label={
                      effectiveDraft.kind === 'goal'
                        ? 'Cofrinho do lançamento rápido'
                        : 'Categoria opcional do lançamento rápido'
                    }
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === 'category'}
                    onClick={() =>
                      setOpenMenu((prev) => (prev === 'category' ? null : 'category'))
                    }
                    className={`h-7.5 px-3 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer max-w-full ${
                      matchedCategory
                        ? matchedCategory.kind === 'goal'
                          ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-300'
                          : 'bg-white/80 dark:bg-white/[0.12] border-white/90 dark:border-white/[0.18] text-zinc-900 dark:text-white'
                        : 'bg-white/60 dark:bg-white/[0.05] border-white/80 dark:border-white/[0.12] text-zinc-600 dark:text-zinc-300 hover:bg-white/80 dark:hover:bg-white/[0.09]'
                    }`}
                  >
                    {matchedCategory ? (
                      <>
                        <CategoryIcon name={matchedCategory.icon} className="w-3 h-3 shrink-0" />
                        <span className="max-w-[115px] truncate">{matchedCategory.name}</span>
                      </>
                    ) : (
                      <>
                        <Tag className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span>Sem categoria</span>
                      </>
                    )}
                    <ChevronDown
                      className={`w-3 h-3 text-zinc-400 transition-transform shrink-0 ${
                        openMenu === 'category' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Viewport-safe Card Picker Popover anchored inside section container */}
        {canConfirm && effectiveDraft && effectiveDraft.kind !== 'income' && openMenu === 'card' && activeCards.length > 0 && (
          <div
            role="listbox"
            aria-label="Selecionar forma de pagamento"
            className="absolute left-2 right-2 sm:left-auto sm:right-3.5 sm:w-64 top-[calc(100%+6px)] z-50 max-h-56 overflow-y-auto rounded-[22px] liquid-glass-popover p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="option"
              aria-selected={!matchedCard}
              onClick={() => {
                setOverrideCardId('');
                setOpenMenu(null);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[11.5px] text-left cursor-pointer transition-colors ${
                !matchedCard
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Wallet className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate">Saldo / Débito</span>
              </span>
              {!matchedCard && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
            </button>

            {activeCards.map((card) => {
              const selected = matchedCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOverrideCardId(card.id);
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[11.5px] text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        CARD_DOT_BG[card.color || 'emerald'] || 'bg-emerald-500'
                      }`}
                    />
                    <span className="truncate">{card.name}</span>
                  </span>
                  {selected && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Viewport-safe Category Picker Popover anchored inside section container */}
        {canConfirm && effectiveDraft && effectiveDraft.kind !== 'income' && openMenu === 'category' && (
          <div
            role="listbox"
            aria-label="Selecionar categoria"
            className="absolute left-2 right-2 sm:left-auto sm:right-3.5 sm:w-64 top-[calc(100%+6px)] z-50 max-h-56 overflow-y-auto rounded-[22px] liquid-glass-popover p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="option"
              aria-selected={!matchedCategory}
              onClick={() => {
                setOverrideCategoryId('');
                setOpenMenu(null);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[11.5px] text-left cursor-pointer transition-colors ${
                !matchedCategory
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Tag className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate">Sem categoria</span>
              </span>
              {!matchedCategory && (
                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
              )}
            </button>

            {selectableCategories.map((cat) => {
              const selected = matchedCategory?.id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOverrideCategoryId(cat.id);
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[11.5px] text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <CategoryIcon
                      name={cat.icon}
                      className={`w-3.5 h-3.5 shrink-0 ${
                        cat.kind === 'goal'
                          ? 'text-cyan-500'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  {selected && (
                    <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {savedFeedback && (
          <div
            role="status"
            className="mt-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Salvo: {savedFeedback}</span>
          </div>
        )}
      </form>
    </section>
  );
};

export const QuickEntryBar = memo(QuickEntryBarComponent);
