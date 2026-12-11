import React, { memo, useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  Plus,
  CreditCard as CreditCardIcon,
  Repeat,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  RotateCcw,
  X,
} from 'lucide-react';
import { Category, CreditCard, Expense, IncomeEntry, MonthData } from '../types/finance';
import { formatBRL } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { formatIsoDateLocal, addDaysToIso } from '../utils/lifePlanner';
import { CategoryIcon } from './CategoryIcon';

export interface UnifiedLedgerRow {
  id: string;
  kind: 'income' | 'expense' | 'refund' | 'goal';
  description: string;
  amount: number;
  date: string;
  createdAt: number;
  category: Category | null;
  card?: CreditCard;
  rawExpense?: Expense;
  rawIncome?: IncomeEntry;
}

interface LedgerListProps {
  monthData: MonthData;
  creditCards: CreditCard[];
  hideValues?: boolean;
  onAddNew: () => void;
  onEditExpense: (category: Category | null, expense: Expense) => void;
  onDeleteExpense: (categoryId: string | null, expenseId: string) => void;
  onEditIncome: (entry: IncomeEntry) => void;
  onDeleteIncome: (incomeId: string) => void;
}

type LedgerFilter = 'all' | 'expenses' | 'incomes';
type PaymentSourceFilter = 'all' | 'cash' | 'card';

const formatDaySectionLabel = (dateIso: string, todayIso: string, yesterdayIso: string): string => {
  if (!dateIso) return 'Sem data';
  if (dateIso === todayIso) return 'Hoje';
  if (dateIso === yesterdayIso) return 'Ontem';
  const [y, m, d] = dateIso.split('-');
  if (!y || !m || !d) return dateIso;
  const parsed = new Date(Number(y), Number(m) - 1, Number(d));
  const weekday = parsed.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  return `${weekday}, ${d}/${m}`;
};

const LedgerListComponent: React.FC<LedgerListProps> = ({
  monthData,
  creditCards,
  hideValues = false,
  onAddNew,
  onEditExpense,
  onDeleteExpense,
  onEditIncome,
  onDeleteIncome,
}) => {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentSourceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(30);

  const todayIso = useMemo(() => formatIsoDateLocal(), []);
  const yesterdayIso = useMemo(() => addDaysToIso(todayIso, -1), [todayIso]);

  const cardsById = useMemo(
    () => new Map(creditCards.map((c) => [c.id, c])),
    [creditCards]
  );

  const rows = useMemo<UnifiedLedgerRow[]>(() => {
    const items: UnifiedLedgerRow[] = [];

    for (const inc of monthData.incomes || []) {
      items.push({
        id: `inc-${inc.id}`,
        kind: 'income',
        description: inc.name || 'Entrada',
        amount: Number(inc.amount) || 0,
        date: inc.date ? inc.date.split('T')[0] : '',
        createdAt: Number(inc.createdAt) || 0,
        category: null,
        rawIncome: inc,
      });
    }

    for (const exp of monthData.directExpenses || []) {
      const isRefund = exp.kind === 'refund';
      items.push({
        id: `dir-${exp.id}`,
        kind: isRefund ? 'refund' : 'expense',
        description: exp.description || (isRefund ? 'Reembolso' : 'Gasto avulso'),
        amount: Number(exp.amount) || 0,
        date: exp.date ? exp.date.split('T')[0] : '',
        createdAt: Number(exp.createdAt) || 0,
        category: null,
        card: exp.cardId ? cardsById.get(exp.cardId) : undefined,
        rawExpense: exp,
      });
    }

    for (const cat of monthData.categories || []) {
      const isGoal = cat.kind === 'goal';
      for (const exp of cat.expenses || []) {
        const isRefund = exp.kind === 'refund';
        items.push({
          id: `cat-${cat.id}-${exp.id}`,
          kind: isRefund ? 'refund' : isGoal ? 'goal' : 'expense',
          description:
            exp.description ||
            (isRefund
              ? `Reembolso · ${cat.name}`
              : isGoal
              ? `Aporte · ${cat.name}`
              : cat.name),
          amount: Number(exp.amount) || 0,
          date: exp.date ? exp.date.split('T')[0] : '',
          createdAt: Number(exp.createdAt) || 0,
          category: cat,
          card: exp.cardId ? cardsById.get(exp.cardId) : undefined,
          rawExpense: exp,
        });
      }
    }

    items.sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return b.createdAt - a.createdAt;
    });

    return items;
  }, [monthData.incomes, monthData.directExpenses, monthData.categories, cardsById]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      if (row.category) {
        map.set(row.category.id, row.category.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows]);

  const hasCardRows = useMemo(() => rows.some((r) => Boolean(r.card)), [rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'incomes' && row.kind !== 'income' && row.kind !== 'refund') {
        return false;
      }
      if (filter === 'expenses' && (row.kind === 'income' || row.kind === 'refund')) {
        return false;
      }
      if (paymentFilter === 'card' && !row.card) {
        return false;
      }
      if (paymentFilter === 'cash' && (Boolean(row.card) || row.kind === 'income')) {
        return false;
      }
      if (categoryFilter !== 'all' && row.category?.id !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.description.toLowerCase().includes(q) ||
        (row.category?.name.toLowerCase().includes(q) ?? false) ||
        (row.card?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rows, filter, paymentFilter, categoryFilter, query]);

  const filteredSummary = useMemo(() => {
    let inflows = 0;
    let outflows = 0;
    for (const row of filteredRows) {
      if (row.kind === 'income' || row.kind === 'refund') {
        inflows += row.amount;
      } else {
        outflows += row.amount;
      }
    }
    return { inflows, outflows };
  }, [filteredRows]);

  const groupedSections = useMemo(() => {
    const slice = filteredRows.slice(0, visibleLimit);
    const map = new Map<string, { dateKey: string; label: string; net: number; items: UnifiedLedgerRow[] }>();

    for (const row of slice) {
      const dateKey = row.date || 'sem-data';
      let bucket = map.get(dateKey);
      if (!bucket) {
        bucket = {
          dateKey,
          label: formatDaySectionLabel(row.date, todayIso, yesterdayIso),
          net: 0,
          items: [],
        };
        map.set(dateKey, bucket);
      }
      const signed = row.kind === 'income' || row.kind === 'refund' ? row.amount : -row.amount;
      bucket.net += signed;
      bucket.items.push(row);
    }

    return Array.from(map.values());
  }, [filteredRows, visibleLimit, todayIso, yesterdayIso]);

  return (
    <section
      aria-label="Movimentações do mês"
      className="rounded-[26px] liquid-glass-card overflow-hidden"
    >
      {/* Top Header & Quick Summary Pills */}
      <div className="p-4 sm:p-5 border-b border-zinc-200/70 dark:border-white/[0.06] space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white font-display tracking-tight">
              Movimentações
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              {rows.length === 0
                ? 'Tudo que entra e sai aparece organizado por dia'
                : `${filteredRows.length} ${
                    filteredRows.length === 1 ? 'registro no filtro' : 'registros no filtro'
                  }`}
            </p>
          </div>

          <button
            type="button"
            onClick={onAddNew}
            className="px-4 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-96 cursor-pointer shrink-0 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Novo</span>
          </button>
        </div>

        {filteredRows.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {filteredSummary.inflows > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold font-display tabular-nums">
                <span>Entradas</span>
                <span>{maskMoney(formatBRL(filteredSummary.inflows), hideValues, '+')}</span>
              </span>
            )}
            {filteredSummary.outflows > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-semibold font-display tabular-nums">
                <span>Saídas</span>
                <span>{maskMoney(formatBRL(filteredSummary.outflows), hideValues, '-')}</span>
              </span>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar..."
              aria-label="Buscar movimentações"
              className="w-full h-9 pl-9 pr-8 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200/70 dark:border-white/[0.07] text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-500 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filtrar movimentações"
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200/60 dark:border-white/[0.06] shrink-0"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'expenses', label: 'Saídas' },
                { id: 'incomes', label: 'Entradas' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  filter === opt.id
                    ? 'bg-white dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {(hasCardRows || categoryOptions.length > 0) && (
          <div className="flex items-center gap-2 flex-wrap">
            {hasCardRows && (
              <select
                aria-label="Filtrar por meio de pagamento"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as PaymentSourceFilter)}
                className="h-7 px-3 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.05] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer focus:outline-none"
              >
                <option value="all" className="bg-white dark:bg-[#101013]">
                  Pagamento: Todos
                </option>
                <option value="cash" className="bg-white dark:bg-[#101013]">
                  Somente Saldo / Pix
                </option>
                <option value="card" className="bg-white dark:bg-[#101013]">
                  Somente Cartão
                </option>
              </select>
            )}

            {categoryOptions.length > 0 && (
              <select
                aria-label="Filtrar por categoria"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-7 px-3 rounded-full bg-zinc-900/[0.04] dark:bg-white/[0.05] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer max-w-[175px] focus:outline-none"
              >
                <option value="all" className="bg-white dark:bg-[#101013]">
                  Categoria: Todas
                </option>
                {categoryOptions.map((cat) => (
                  <option key={cat.id} value={cat.id} className="bg-white dark:bg-[#101013]">
                    {cat.name}
                  </option>
                ))}
              </select>
            )}

            {(paymentFilter !== 'all' || categoryFilter !== 'all' || filter !== 'all' || query) && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setPaymentFilter('all');
                  setCategoryFilter('all');
                  setQuery('');
                }}
                className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline px-1 cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </div>

      {filteredRows.length === 0 ? (
        <div className="px-6 py-12 text-center space-y-2">
          <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-display">
            {rows.length === 0
              ? 'Nenhuma movimentação neste mês ainda.'
              : 'Nenhum lançamento encontrado para este filtro.'}
          </p>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 max-w-xs mx-auto">
            Lance direto em Meu dia pela barra rápida (ex.: &ldquo;mercado 120&rdquo;) ou toque em + Novo acima.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05]">
          {groupedSections.map((group) => (
            <div key={group.dateKey} className="py-2">
              {/* Chronological Date Group Header */}
              <div className="px-4 sm:px-5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-display capitalize">
                  {group.label}
                </span>
                <span
                  className={`text-[11px] font-semibold font-display tabular-nums ${
                    group.net >= 0
                      ? 'text-emerald-600/90 dark:text-emerald-400/90'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {maskMoney(
                    formatBRL(Math.abs(group.net)),
                    hideValues,
                    group.net >= 0 ? '+' : '-'
                  )}
                </span>
              </div>

              <div className="px-2 sm:px-3 space-y-0.5">
                {group.items.map((row) => {
                  const isPositive = row.kind === 'income' || row.kind === 'refund';
                  const isGoal = row.kind === 'goal';
                  const signPrefix = isPositive ? '+' : '-';
                  const amountColor = isPositive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isGoal
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-zinc-950 dark:text-white';

                  const FallbackIcon =
                    row.kind === 'income'
                      ? ArrowDownLeft
                      : row.kind === 'refund'
                      ? RotateCcw
                      : isGoal
                      ? PiggyBank
                      : ArrowUpRight;

                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.04] transition"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (row.rawIncome) {
                            onEditIncome(row.rawIncome);
                          } else if (row.rawExpense) {
                            onEditExpense(row.category, row.rawExpense);
                          }
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer focus:outline-none"
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            isPositive
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : isGoal
                              ? 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400'
                              : row.category
                              ? 'bg-zinc-900/[0.05] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-200'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {row.category && !isPositive && !isGoal ? (
                            <CategoryIcon name={row.category.icon} className="w-4 h-4" />
                          ) : (
                            <FallbackIcon className="w-4 h-4 stroke-[2]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
                            <span className="truncate">{row.description}</span>
                            {(row.rawExpense?.recurringTemplateId ||
                              row.rawIncome?.recurringTemplateId) && (
                              <Repeat className="w-3 h-3 text-zinc-400 shrink-0" />
                            )}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              {row.kind === 'income'
                                ? 'Entrada'
                                : row.category
                                ? row.category.name
                                : 'Sem categoria'}
                            </span>
                            {row.card && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.07] text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                                <CreditCardIcon className="w-2.5 h-2.5 shrink-0" />
                                <span>{row.card.name}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-xs sm:text-[13px] font-bold font-display tabular-nums ${amountColor}`}
                        >
                          {maskMoney(formatBRL(row.amount), hideValues, signPrefix)}
                        </span>

                        <button
                          type="button"
                          aria-label={`Excluir ${row.description}`}
                          onClick={() => {
                            if (row.rawIncome) {
                              onDeleteIncome(row.rawIncome.id);
                            } else if (row.rawExpense) {
                              onDeleteExpense(row.category?.id || null, row.rawExpense.id);
                            }
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredRows.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 30)}
              className="w-full py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer"
            >
              Mostrar mais ({filteredRows.length - visibleLimit})
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export const LedgerList = memo(LedgerListComponent);
