import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Clock, StickyNote, Trash2 } from 'lucide-react';
import { AppointmentItem } from '../types/finance';
import { parseBRL } from '../utils/finance';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';
import { ModalShell } from './ModalShell';

interface AppointmentModalProps {
  appointment?: AppointmentItem | null;
  defaultDate: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    title: string;
    date: string;
    time?: string;
    estimatedAmount?: number;
    notes?: string;
  }) => void;
  onDelete?: (id: string) => void;
}

const QUICK_APPOINTMENT_SUGGESTIONS = [
  'Reunião',
  'Consulta médica',
  'Pagar boleto',
  'Dentista',
  'Mercado',
  'Revisão carro',
];

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  appointment,
  defaultDate,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const isEditing = Boolean(appointment);
  const titleRef = useRef<HTMLInputElement>(null);
  const suggestionsDrag = useHorizontalDragScroll<HTMLDivElement>();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (appointment) {
      setTitle(appointment.title);
      setDate(appointment.date || defaultDate);
      setTime(appointment.time || '');
      setAmountStr(
        appointment.estimatedAmount && appointment.estimatedAmount > 0
          ? String(appointment.estimatedAmount).replace('.', ',')
          : ''
      );
      setNotes(appointment.notes || '');
    } else {
      setTitle('');
      setDate(defaultDate);
      setTime('');
      setAmountStr('');
      setNotes('');
    }
    setError('');
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, appointment, defaultDate]);

  if (!isRendered) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Informe o título do compromisso.');
      titleRef.current?.focus();
      return;
    }

    const parsedAmount = amountStr.trim() ? parseBRL(amountStr) : 0;
    if (parsedAmount < 0) {
      setError('O valor estimado não pode ser negativo.');
      return;
    }

    handleClose(() => {
      onSave({
        title: cleanTitle,
        date: date || defaultDate,
        ...(time.trim() ? { time: time.trim() } : {}),
        ...(parsedAmount > 0 ? { estimatedAmount: Math.round(parsedAmount * 100) / 100 } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
    });
  };

  const formattedPreviewDate = (() => {
    if (!date || !date.includes('-')) return '';
    const [, m, d] = date.split('-');
    return `${d}/${m}`;
  })();

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="appointment-modal-title"
      title={isEditing ? 'Editar compromisso' : 'Agendar compromisso'}
      subtitle={
        formattedPreviewDate
          ? `Na agenda para ${formattedPreviewDate}${time ? ` às ${time}` : ''}`
          : 'Compromisso ou lembrete financeiro'
      }
      icon={<CalendarDays className="w-4 h-4" />}
      iconToneClassName="bg-indigo-500/12 dark:bg-indigo-500/18 text-indigo-600 dark:text-indigo-400"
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
              {QUICK_APPOINTMENT_SUGGESTIONS.map((item) => {
                const selected = title.trim().toLowerCase() === item.toLowerCase();
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setTitle(item);
                      setError('');
                    }}
                    className={`px-3 h-7 rounded-full text-[11px] font-medium shrink-0 whitespace-nowrap cursor-pointer transition ${
                      selected
                        ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                        : 'bg-zinc-900/[0.045] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.11]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="apt-modal-title-input"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
            >
              Compromisso
            </label>
            <input
              ref={titleRef}
              id="apt-modal-title-input"
              type="text"
              placeholder="Ex.: Consulta médica, pagar boleto, reunião..."
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              className="w-full h-11 px-4 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="apt-modal-date"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Data
              </label>
              <input
                id="apt-modal-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-xs sm:text-sm font-medium text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="apt-modal-time"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Horário (opc.)
              </label>
              <div className="relative flex items-center">
                <Clock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-3.5 pointer-events-none" />
                <input
                  id="apt-modal-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-xs sm:text-sm font-medium font-display tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="apt-modal-amount"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Valor previsto (opc.)
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-xs font-semibold text-zinc-400 dark:text-zinc-500 pointer-events-none">
                  R$
                </span>
                <input
                  id="apt-modal-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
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
                htmlFor="apt-modal-notes"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-0.5"
              >
                Observação (opc.)
              </label>
              <div className="relative flex items-center">
                <StickyNote className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-3.5 pointer-events-none" />
                <input
                  id="apt-modal-notes"
                  type="text"
                  placeholder="Local, link ou nota..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-11 pl-9 pr-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-zinc-200/75 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            {isEditing && appointment && onDelete && (
              <button
                type="button"
                onClick={() => {
                  handleClose(() => onDelete(appointment.id));
                }}
                aria-label={`Excluir compromisso ${appointment.title}`}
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
              <span>{isEditing ? 'Salvar alterações' : 'Salvar compromisso'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
