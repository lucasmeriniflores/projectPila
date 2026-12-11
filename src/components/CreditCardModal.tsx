import React, { useEffect, useRef, useState } from 'react';
import { Check, Trash2, CreditCard as CreditCardIcon } from 'lucide-react';
import { CardBrandColor, CreditCard } from '../types/finance';
import { parseBRL } from '../utils/finance';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { ModalShell } from './ModalShell';

interface CreditCardModalProps {
  card: CreditCard | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (card: Omit<CreditCard, 'id'>, existingId?: string) => void;
  onDelete?: (cardId: string) => void;
}

const CARD_COLORS: Array<{
  id: CardBrandColor;
  label: string;
  swatch: string;
}> = [
  { id: 'emerald', label: 'Esmeralda', swatch: 'bg-emerald-500' },
  { id: 'violet', label: 'Roxo', swatch: 'bg-violet-500' },
  { id: 'zinc', label: 'Grafite', swatch: 'bg-zinc-800 dark:bg-zinc-200' },
  { id: 'sky', label: 'Azul', swatch: 'bg-sky-500' },
  { id: 'amber', label: 'Âmbar', swatch: 'bg-amber-500' },
  { id: 'rose', label: 'Coral', swatch: 'bg-rose-500' },
];

export const CreditCardModal: React.FC<CreditCardModalProps> = ({
  card,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [limitStr, setLimitStr] = useState('');
  const [closingDay, setClosingDay] = useState('10');
  const [dueDay, setDueDay] = useState('17');
  const [lastDigits, setLastDigits] = useState('');
  const [color, setColor] = useState<CardBrandColor>('emerald');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (card) {
      setName(card.name);
      setLimitStr(String(card.limit || ''));
      setClosingDay(String(card.closingDay || 10));
      setDueDay(String(card.dueDay || 17));
      setLastDigits(card.lastDigits || '');
      setColor(card.color || 'emerald');
    } else {
      setName('');
      setLimitStr('');
      setClosingDay('10');
      setDueDay('17');
      setLastDigits('');
      setColor('emerald');
    }
    setError('');
    window.setTimeout(() => nameRef.current?.focus(), 80);
  }, [isOpen, card]);

  if (!isRendered) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe o nome do cartão (ex.: Nubank, Inter, Itaú).');
      nameRef.current?.focus();
      return;
    }

    const parsedLimit = Math.max(0, parseBRL(limitStr));
    if (parsedLimit <= 0) {
      setError('Informe um limite total maior que zero.');
      return;
    }

    const cDay = Math.max(1, Math.min(31, parseInt(closingDay, 10) || 10));
    const dDay = Math.max(1, Math.min(31, parseInt(dueDay, 10) || 17));
    const cleanDigits = lastDigits.replace(/\D/g, '').slice(0, 4);

    onSave(
      {
        name: trimmedName,
        limit: Math.round(parsedLimit * 100) / 100,
        closingDay: cDay,
        dueDay: dDay,
        color,
        ...(cleanDigits ? { lastDigits: cleanDigits } : {}),
      },
      card?.id
    );
    handleClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="card-modal-title"
      title={card ? 'Editar cartão' : 'Novo cartão de crédito'}
      icon={<CreditCardIcon className="w-4 h-4" />}
    >

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="card-name"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
            >
              Nome do cartão
            </label>
            <input
              ref={nameRef}
              id="card-name"
              type="text"
              placeholder="Ex.: Nubank, Inter, Itaú Black"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full h-11 px-4 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="card-limit"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Limite total (R$)
              </label>
              <input
                id="card-limit"
                type="text"
                inputMode="decimal"
                placeholder="3000,00"
                value={limitStr}
                onChange={(e) => {
                  setLimitStr(e.target.value);
                  setError('');
                }}
                className="w-full h-11 px-4 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-bold font-display tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="card-digits"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                4 dígitos finais (opc.)
              </label>
              <input
                id="card-digits"
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="1234"
                value={lastDigits}
                onChange={(e) => setLastDigits(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full h-11 px-4 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-display tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="card-closing"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Dia do fechamento
              </label>
              <input
                id="card-closing"
                type="number"
                min={1}
                max={31}
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-display tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="card-due"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Dia do vencimento
              </label>
              <input
                id="card-due"
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-display tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
              Cor do cartão
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {CARD_COLORS.map((item) => {
                const selected = color === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    onClick={() => setColor(item.id)}
                    className={`w-8 h-8 rounded-full ${item.swatch} flex items-center justify-center transition cursor-pointer ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-[#0e0e11] scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-white dark:text-zinc-950 stroke-[2.8]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            {card && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(card.id);
                  handleClose();
                }}
                aria-label={`Excluir cartão ${card.name}`}
                className="h-11 px-4 rounded-full bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir</span>
              </button>
            )}
            <button
              type="submit"
              className="flex-1 h-11 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition active:scale-98 cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.4]" />
              <span>{card ? 'Salvar cartão' : 'Cadastrar cartão'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
