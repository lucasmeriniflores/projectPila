import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  CreditCard as CreditCardIcon,
  Repeat,
  Trash2,
  Wallet,
} from 'lucide-react';
import { CreditCard, RecurringTemplate } from '../types/finance';
import { parseBRL } from '../utils/finance';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';
import { ModalShell } from './ModalShell';

interface SubscriptionModalProps {
  template?: RecurringTemplate | null;
  creditCards: CreditCard[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    amount: number;
    dayOfMonth: number;
    cardId?: string | null;
    isSubscription: boolean;
  }) => void;
  onDelete?: (id: string) => void;
}

const QUICK_SUBSCRIPTION_PRESETS: Array<{
  label: string;
  isSubscription: boolean;
  defaultDay: string;
}> = [
  { label: 'Spotify', isSubscription: true, defaultDay: '10' },
  { label: 'Netflix', isSubscription: true, defaultDay: '15' },
  { label: 'iCloud+', isSubscription: true, defaultDay: '5' },
  { label: 'Amazon Prime', isSubscription: true, defaultDay: '12' },
  { label: 'Academia', isSubscription: true, defaultDay: '5' },
  { label: 'Internet', isSubscription: false, defaultDay: '10' },
  { label: 'Aluguel', isSubscription: false, defaultDay: '5' },
];

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  template,
  creditCards,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const isEditing = Boolean(template);
  const isIncomeTemplate = template?.type === 'income';
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const presetStripDrag = useHorizontalDragScroll<HTMLDivElement>();
  const paymentStripDrag = useHorizontalDragScroll<HTMLDivElement>();

  const activeCards = useMemo(
    () => creditCards.filter((c) => !c.archived),
    [creditCards]
  );

  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('10');
  const [cardId, setCardId] = useState('');
  const [isSubscription, setIsSubscription] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (template) {
      setName(template.name);
      setAmountStr(String(template.amount).replace('.', ','));
      setDayOfMonth(String(template.dayOfMonth || 10));
      setCardId(template.cardId || '');
      setIsSubscription(template.isSubscription !== false);
    } else {
      setName('');
      setAmountStr('');
      setDayOfMonth('10');
      setCardId('');
      setIsSubscription(true);
    }
    setError('');
    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, template]);

  if (!isRendered) return null;

  const applyPreset = (preset: (typeof QUICK_SUBSCRIPTION_PRESETS)[number]) => {
    setName(preset.label);
    setIsSubscription(preset.isSubscription);
    setDayOfMonth(preset.defaultDay);
    setError('');
    window.setTimeout(() => amountRef.current?.focus(), 30);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const amount = parseBRL(amountStr);
    if (!trimmed) {
      setError('Informe o nome da assinatura ou conta (ex.: Spotify, Aluguel).');
      nameRef.current?.focus();
      return;
    }
    if (amount <= 0) {
      setError('Informe um valor mensal maior que zero.');
      amountRef.current?.focus();
      return;
    }

    const clampedDay = Math.max(1, Math.min(31, parseInt(dayOfMonth, 10) || 10));
    handleClose(() => {
      onSave({
        name: trimmed,
        amount: Math.round(amount * 100) / 100,
        dayOfMonth: clampedDay,
        cardId: cardId || null,
        isSubscription,
      });
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="subscription-modal-title"
      title={
        isEditing
          ? isIncomeTemplate
            ? 'Editar entrada fixa'
            : 'Editar recorrência'
          : 'Nova assinatura'
      }
      subtitle="Lançado automaticamente todo mês no dia escolhido"
      icon={
        isSubscription ? (
          <Repeat className="w-4 h-4" />
        ) : (
          <CalendarClock className="w-4 h-4" />
        )
      }
    >

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          {!isIncomeTemplate && (
            <div
              role="tablist"
              aria-label="Tipo de recorrência"
              className="grid grid-cols-2 gap-1 p-1 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.04] border border-zinc-200/60 dark:border-white/[0.07]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isSubscription}
                onClick={() => setIsSubscription(true)}
                className={`py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  isSubscription
                    ? 'bg-white/95 dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Assinatura</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isSubscription}
                onClick={() => setIsSubscription(false)}
                className={`py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  !isSubscription
                    ? 'bg-white/95 dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Conta fixa</span>
              </button>
            </div>
          )}

          {!isEditing && (
            <div
              {...presetStripDrag.dragScrollProps}
              className="flex items-center gap-1.5 overflow-x-auto touch-pan-x no-scrollbar pb-0.5 cursor-grab active:cursor-grabbing"
            >
              {QUICK_SUBSCRIPTION_PRESETS.map((preset) => {
                const selected = name.trim().toLowerCase() === preset.label.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`px-3 h-7 rounded-full text-[11px] font-medium shrink-0 whitespace-nowrap cursor-pointer transition ${
                      selected
                        ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                        : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.11]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="sub-modal-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
            >
              Serviço ou conta
            </label>
            <input
              ref={nameRef}
              id="sub-modal-name"
              type="text"
              placeholder="Ex.: Netflix, Academia, Energia"
              aria-label="Nome da assinatura"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full h-11 px-4 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="sub-modal-amount"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Valor mensal
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-xs font-semibold text-zinc-400 dark:text-zinc-500 pointer-events-none">
                  R$
                </span>
                <input
                  ref={amountRef}
                  id="sub-modal-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="49,90"
                  aria-label="Valor mensal"
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    setError('');
                  }}
                  className="w-full h-11 pl-9 pr-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-bold font-display tabular-nums text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sub-modal-day"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Dia de cobrança
              </label>
              <input
                id="sub-modal-day"
                type="number"
                min={1}
                max={31}
                placeholder="10"
                aria-label="Dia de cobrança"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-bold font-display tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {!isIncomeTemplate && (
            <div className="space-y-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5">
                Onde é cobrado
              </span>
              <div
                {...paymentStripDrag.dragScrollProps}
                className="flex items-center gap-1.5 overflow-x-auto touch-pan-x no-scrollbar cursor-grab active:cursor-grabbing"
              >
                <button
                  type="button"
                  onClick={() => setCardId('')}
                  aria-pressed={cardId === ''}
                  className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                    cardId === ''
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                      : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 opacity-80" />
                  <span>Saldo / Pix</span>
                </button>

                {activeCards.map((c) => {
                  const active = cardId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCardId(c.id)}
                      aria-pressed={active}
                      className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                          : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      <CreditCardIcon className="w-3.5 h-3.5 opacity-80" />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center gap-2">
            {isEditing && template && onDelete && (
              <button
                type="button"
                onClick={() => {
                  handleClose(() => onDelete(template.id));
                }}
                aria-label={`Excluir ${template.name}`}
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
              <span>{isEditing ? 'Salvar alterações' : 'Salvar'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
