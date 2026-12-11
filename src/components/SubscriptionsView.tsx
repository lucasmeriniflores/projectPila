import React, { memo, useMemo, useState } from 'react';
import {
  Repeat,
  Plus,
  Pause,
  Play,
  Trash2,
  Edit2,
  CalendarClock,
} from 'lucide-react';
import { CreditCard, RecurringTemplate } from '../types/finance';
import { formatBRL } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { useCountUpGroup } from '../hooks/useCountUp';
import { SubscriptionModal } from './SubscriptionModal';

interface SubscriptionsViewProps {
  templates: RecurringTemplate[];
  creditCards: CreditCard[];
  currentMonth: number;
  currentYear: number;
  appliedIds: string[];
  hideValues?: boolean;
  animationsEnabled?: boolean;
  onAddTemplate: (tpl: Omit<RecurringTemplate, 'id'>) => void;
  onUpdateTemplate?: (
    id: string,
    updates: {
      name: string;
      amount: number;
      dayOfMonth: number;
      cardId?: string | null;
      isSubscription?: boolean;
    }
  ) => void;
  onToggleTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
}

const ICON_TONES = [
  'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
  'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
  'bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
  'bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
];

function getToneForName(label: string, isSub: boolean): string {
  if (!isSub) {
    return 'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400';
  }
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash * 31 + label.charCodeAt(i)) | 0;
  }
  return ICON_TONES[Math.abs(hash) % ICON_TONES.length];
}

const TemplateRowActions: React.FC<{
  tpl: RecurringTemplate;
  compact?: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}> = ({ tpl, compact = false, canEdit, onEdit, onToggle, onDelete }) => {
  const btnSize = compact ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-8 h-8';
  return (
    <>
      {canEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Editar ${tpl.name}`}
          title="Editar recorrência"
          className={`${btnSize} rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer`}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={onToggle}
        aria-label={tpl.active ? `Pausar ${tpl.name}` : `Ativar ${tpl.name}`}
        title={tpl.active ? 'Pausar recorrência' : 'Reativar recorrência'}
        className={`${btnSize} rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer`}
      >
        {tpl.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Excluir ${tpl.name}`}
        className={`${btnSize} rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </>
  );
};

const SubscriptionsViewComponent: React.FC<SubscriptionsViewProps> = ({
  templates,
  creditCards,
  currentMonth,
  currentYear,
  appliedIds,
  hideValues = false,
  animationsEnabled = true,
  onAddTemplate,
  onUpdateTemplate,
  onToggleTemplate,
  onDeleteTemplate,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RecurringTemplate | null>(null);

  const cardsById = useMemo(
    () => new Map(creditCards.map((c) => [c.id, c])),
    [creditCards]
  );

  const appliedSet = useMemo(() => new Set(appliedIds), [appliedIds]);

  const expenseTemplates = useMemo(
    () => templates.filter((t) => t.type === 'expense'),
    [templates]
  );
  const filteredExpenseTemplates = useMemo(() => {
    if (statusFilter === 'active') return expenseTemplates.filter((t) => t.active);
    if (statusFilter === 'paused') return expenseTemplates.filter((t) => !t.active);
    return expenseTemplates;
  }, [expenseTemplates, statusFilter]);
  const incomeTemplates = useMemo(
    () => templates.filter((t) => t.type === 'income'),
    [templates]
  );

  const activeExpenses = expenseTemplates.filter((t) => t.active);
  const monthlyTotal = activeExpenses.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const yearlyTotal = monthlyTotal * 12;

  const { monthly: animatedMonthlyTotal, yearly: animatedYearlyTotal } = useCountUpGroup(
    { monthly: monthlyTotal, yearly: yearlyTotal },
    animationsEnabled,
    `${currentYear}-${currentMonth}`
  );

  const openCreateModal = () => {
    setEditingTemplate(null);
    setIsModalOpen(true);
  };

  const openEditModal = (tpl: RecurringTemplate) => {
    setEditingTemplate(tpl);
    setIsModalOpen(true);
  };

  const handleSaveModal = (data: {
    name: string;
    amount: number;
    dayOfMonth: number;
    cardId?: string | null;
    isSubscription: boolean;
  }) => {
    if (editingTemplate && onUpdateTemplate) {
      onUpdateTemplate(editingTemplate.id, {
        name: data.name,
        amount: data.amount,
        dayOfMonth: data.dayOfMonth,
        ...(editingTemplate.type === 'expense'
          ? {
              cardId: data.cardId ?? null,
              isSubscription: data.isSubscription,
            }
          : {}),
      });
      return;
    }

    onAddTemplate({
      type: 'expense',
      name: data.name,
      amount: data.amount,
      dayOfMonth: data.dayOfMonth,
      startMonth: currentMonth,
      startYear: currentYear,
      active: true,
      isSubscription: data.isSubscription,
      ...(data.cardId ? { cardId: data.cardId } : {}),
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Overview */}
      <section className="rounded-[28px] liquid-glass-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Assinaturas & contas fixas
            </span>
            <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
              <p className="text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white">
                {maskMoney(formatBRL(animatedMonthlyTotal), hideValues)}
                <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400"> /mês</span>
              </p>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                · {maskMoney(formatBRL(animatedYearlyTotal), hideValues)} /ano
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
              {activeExpenses.length}{' '}
              {activeExpenses.length === 1 ? 'recorrência ativa' : 'recorrências ativas'}
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-96 cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Nova assinatura</span>
          </button>
        </div>
      </section>

      {/* Subscriptions & Fixed Bills List */}
      <section className="rounded-[28px] liquid-glass-card overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Contas e assinaturas ({expenseTemplates.length})
          </h3>

          {expenseTemplates.length > 0 && (
            <div
              role="tablist"
              aria-label="Filtrar contas e assinaturas"
              className="inline-flex items-center p-1 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.03] text-[11px]"
            >
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'active', label: 'Ativas' },
                  { id: 'paused', label: 'Pausadas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 rounded-full font-semibold cursor-pointer transition ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredExpenseTemplates.length === 0 ? (
          <div className="px-5 py-9 text-center space-y-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {expenseTemplates.length === 0
                ? 'Nenhuma assinatura ou conta fixa cadastrada ainda.'
                : 'Nenhuma recorrência neste filtro.'}
            </p>
            {expenseTemplates.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar primeira assinatura</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
            {filteredExpenseTemplates.map((tpl) => {
              const linkedCard = tpl.cardId ? cardsById.get(tpl.cardId) : undefined;
              const isApplied = appliedSet.has(tpl.id);
              const isSub = tpl.isSubscription !== false;
              const toneClass = getToneForName(tpl.name, isSub);

              return (
                <div
                  key={tpl.id}
                  className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-xs transition-colors hover:bg-white/35 dark:hover:bg-white/[0.02] ${
                    tpl.active ? '' : 'opacity-55'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${toneClass}`}
                    >
                      {isSub ? (
                        <Repeat className="w-4 h-4" />
                      ) : (
                        <CalendarClock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate text-[13px]">
                        {tpl.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 leading-snug">
                        <span>Dia {tpl.dayOfMonth}</span>
                        <span> · {linkedCard ? linkedCard.name : 'Saldo'}</span>
                        {tpl.active && (
                          <span
                            className={
                              isApplied
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : 'text-amber-600 dark:text-amber-400 font-medium'
                            }
                          >
                            {isApplied ? ' · Lançado' : ' · A vencer'}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <span className="font-bold font-display tabular-nums text-zinc-900 dark:text-zinc-100 mr-1 text-[13px]">
                      {maskMoney(formatBRL(tpl.amount), hideValues)}
                    </span>
                    <TemplateRowActions
                      tpl={tpl}
                      compact
                      canEdit={Boolean(onUpdateTemplate)}
                      onEdit={() => openEditModal(tpl)}
                      onToggle={() => onToggleTemplate(tpl.id)}
                      onDelete={() => {
                        if (editingTemplate?.id === tpl.id) {
                          setEditingTemplate(null);
                          setIsModalOpen(false);
                        }
                        onDeleteTemplate(tpl.id);
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recurring Income Entries if present */}
      {incomeTemplates.length > 0 && (
        <section className="rounded-[28px] liquid-glass-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.06]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Entradas fixas ({incomeTemplates.length})
            </h3>
          </div>
          <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
            {incomeTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {tpl.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Todo dia {tpl.dayOfMonth}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400 mr-1">
                    {maskMoney(formatBRL(tpl.amount), hideValues, '+')}
                  </span>
                  <TemplateRowActions
                    tpl={tpl}
                    canEdit={Boolean(onUpdateTemplate)}
                    onEdit={() => openEditModal(tpl)}
                    onToggle={() => onToggleTemplate(tpl.id)}
                    onDelete={() => {
                      if (editingTemplate?.id === tpl.id) {
                        setEditingTemplate(null);
                        setIsModalOpen(false);
                      }
                      onDeleteTemplate(tpl.id);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <SubscriptionModal
        template={editingTemplate}
        creditCards={creditCards}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTemplate(null);
        }}
        onSave={handleSaveModal}
        onDelete={onDeleteTemplate}
      />
    </div>
  );
};

export const SubscriptionsView = memo(SubscriptionsViewComponent);
