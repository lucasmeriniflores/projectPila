import React, { memo, useMemo, useRef, useState } from 'react';
import {
  Upload,
  ScanLine,
  Check,
  Loader2,
  Repeat,
  CreditCard as CreditCardIcon,
  RotateCcw,
  Wallet,
  FileUp,
  Plus,
} from 'lucide-react';
import { Category, CreditCard } from '../types/finance';
import {
  analyzeStatementLines,
  createSampleStatementLines,
  DetectedSubscription,
  parseCSVContent,
  parseOFXContent,
  StatementRawLine,
} from '../utils/statementParser';
import { formatBRL, formatShortBRDate } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import {
  ChatAttachmentPayload,
  isImageFile,
  isPdfFile,
  MAX_PDF_BYTES,
  normalizePdfDataUrl,
} from '../utils/attachmentUtils';
import { compressReceiptImageToDataUrl } from '../utils/imageCompression';
import { parseRaioxApiResponse } from '../utils/raioxResponse';
import {
  formatRaioxImportFeedback,
  RaioxImportEntry,
  summarizeRaioxTargetMonths,
} from '../utils/raioxImport';
import { useMountProgress } from '../hooks/useMountProgress';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

export interface RaioxImportItem {
  id: string;
  selected: boolean;
  type: 'expense' | 'income' | 'refund';
  description: string;
  amount: number;
  date: string;
  suggestedCategory: string;
  suggestedIcon?: string;
  categoryId?: string;
  isRecurringCandidate?: boolean;
}

interface StatementRaioxViewProps {
  categories: Category[];
  creditCards: CreditCard[];
  existingSubscriptionNames?: string[];
  currentMonth: number;
  currentYear: number;
  hideValues?: boolean;
  onImportItems: (items: RaioxImportItem[], targetCardId?: string) => void;
  onCreateSubscription?: (sub: DetectedSubscription) => void;
}

const TYPE_CYCLE_META: Record<
  RaioxImportItem['type'],
  { label: string; badgeClass: string }
> = {
  expense: {
    label: 'Saída',
    badgeClass: 'bg-zinc-900/[0.05] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300',
  },
  income: {
    label: 'Entrada',
    badgeClass: 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300',
  },
  refund: {
    label: 'Estorno',
    badgeClass: 'bg-cyan-500/14 text-cyan-700 dark:text-cyan-300',
  },
};

const StatementRaioxViewComponent: React.FC<StatementRaioxViewProps> = ({
  categories,
  creditCards,
  existingSubscriptionNames = [],
  currentMonth,
  currentYear,
  hideValues = false,
  onImportItems,
  onCreateSubscription,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [items, setItems] = useState<RaioxImportItem[]>([]);
  const [targetCardId, setTargetCardId] = useState<string>('');
  const [createdSubKeys, setCreatedSubKeys] = useState<Set<string>>(() => new Set());
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importedFeedback, setImportedFeedback] = useState<string | null>(null);

  const normalizedExistingSubNames = useMemo(
    () => new Set(existingSubscriptionNames.map((n) => n.trim().toLowerCase())),
    [existingSubscriptionNames]
  );

  const cardSelectorDrag = useHorizontalDragScroll<HTMLDivElement>();
  const barsScale = useMountProgress(100, true, `${sourceLabel}-${items.length}`);

  const activeCards = useMemo(
    () => creditCards.filter((c) => !c.archived),
    [creditCards]
  );

  const selectableCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'goal'),
    [categories]
  );

  const categoryByNormalizedName = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of selectableCategories) {
      map.set(c.name.trim().toLowerCase(), c);
    }
    return map;
  }, [selectableCategories]);

  const loadLines = (lines: StatementRawLine[], label: string) => {
    setSourceLabel(label);
    setErrorMsg(null);
    setImportedFeedback(null);
    setItems(
      lines.map((line) => {
        const matchedCat = categoryByNormalizedName.get(
          line.suggestedCategory.trim().toLowerCase()
        );
        return {
          id: line.id,
          selected: true,
          type: line.type,
          description: line.description,
          amount: line.amount,
          date: line.date,
          suggestedCategory: line.suggestedCategory,
          suggestedIcon: line.suggestedIcon,
          categoryId: matchedCat?.id,
          isRecurringCandidate: line.isLikelySubscription,
        };
      })
    );
  };

  const handleLoadSample = () => {
    const sample = createSampleStatementLines(currentMonth, currentYear);
    loadLines(sample, 'Fatura exemplo');
  };

  const prepareStatementAttachment = async (file: File): Promise<ChatAttachmentPayload> => {
    if (isPdfFile(file)) {
      if (file.size > MAX_PDF_BYTES) {
        throw new Error('O PDF ultrapassa o limite de 4 MB.');
      }
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler o PDF selecionado.'));
        reader.readAsDataURL(file);
      });
      const normalized = normalizePdfDataUrl(rawDataUrl);
      if (!normalized) {
        throw new Error('O arquivo PDF parece inválido ou corrompido.');
      }
      return {
        kind: 'pdf',
        dataUrl: normalized,
        mimeType: 'application/pdf',
        name: file.name,
        sizeBytes: file.size,
      };
    }

    if (isImageFile(file)) {
      const { dataUrl, mimeType } = await compressReceiptImageToDataUrl(file);
      return {
        kind: 'image',
        dataUrl,
        mimeType,
        name: file.name,
        sizeBytes: file.size,
      };
    }

    throw new Error('Formato não suportado. Envie CSV, OFX, TXT, PDF ou print PNG/JPG.');
  };

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setImportedFeedback(null);
    const lowerName = file.name.toLowerCase();

    // Text/OFX/CSV/TSV parsed deterministically on device in milliseconds
    if (
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.ofx') ||
      lowerName.endsWith('.qfx') ||
      lowerName.endsWith('.tsv') ||
      lowerName.endsWith('.txt') ||
      file.type.startsWith('text/')
    ) {
      try {
        const text = await file.text();
        const isOfx =
          lowerName.endsWith('.ofx') ||
          lowerName.endsWith('.qfx') ||
          /<OFX>/i.test(text);
        const parsed = isOfx
          ? parseOFXContent(text)
          : parseCSVContent(text, {
              fallbackYear: currentYear,
              assumeCardInvoiceWhenUnsigned:
                Boolean(targetCardId) || /fatura|cartao|cart[aã]o/i.test(lowerName),
            });
        if (parsed.length === 0) {
          setErrorMsg(
            'Não encontrei linhas de transação válidas nesse arquivo. Verifique se é um CSV ou OFX do banco.'
          );
          return;
        }
        loadLines(parsed, file.name);
      } catch {
        setErrorMsg('Erro ao ler o arquivo no navegador.');
      }
      return;
    }

    // PDF or screenshot image analyzed via server-side Pila AI endpoint
    setIsAnalyzingAI(true);
    try {
      const attachment = await prepareStatementAttachment(file);
      const res = await fetch('/api/pila-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'raiox',
          message:
            'Faça o Raio-X completo desta fatura ou extrato: extraia cada transação com valor, data YYYY-MM-DD, tipo e categoria em português.',
          attachment,
          monthContext: {
            month: currentMonth,
            year: currentYear,
            income: 0,
            freeMoney: 0,
            categories: categories.map((c) => ({
              id: c.id,
              name: c.name,
              icon: c.icon,
              kind: c.kind === 'goal' ? 'goal' : 'budget',
              budgeted: c.budgeted,
              spent: 0,
            })),
          },
        }),
      });
      const rawText = await res.text();
      const parsedRes = parseRaioxApiResponse(
        res.status,
        res.ok,
        res.headers.get('content-type') || '',
        rawText
      );
      if (!parsedRes.ok || !parsedRes.data) {
        setErrorMsg(
          parsedRes.errorMessage || 'Não consegui analisar este arquivo com a IA agora.'
        );
        return;
      }
      const data = parsedRes.data;

      const rawActions = Array.isArray(data.actions) ? data.actions : [];
      if (rawActions.length === 0) {
        setErrorMsg(
          data.reply || 'Não encontrei lançamentos legíveis no arquivo enviado.'
        );
        return;
      }

      const mapped: StatementRawLine[] = rawActions.map((rawAct: unknown, idx: number) => {
        const act =
          rawAct && typeof rawAct === 'object' ? (rawAct as Record<string, unknown>) : {};
        return {
          id: `raiox-ai-${idx}-${Date.now()}`,
          date: String(act.date || `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`),
          description: String(act.description || 'Lançamento').slice(0, 60),
          amount: Math.abs(Number(act.amount) || 0),
          type:
            act.type === 'income'
              ? 'income'
              : act.type === 'refund'
              ? 'refund'
              : 'expense',
          suggestedCategory: String(act.newCategoryName || 'Outros'),
          suggestedIcon: String(act.newCategoryIcon || 'tag'),
          isLikelySubscription: Boolean(act.isSubscription),
        };
      });

      const withValidAmounts = mapped.filter((m) => m.amount > 0);
      if (withValidAmounts.length === 0) {
        setErrorMsg('Nenhum lançamento com valor válido foi identificado.');
        return;
      }
      loadLines(withValidAmounts, `${file.name} (IA)`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao enviar arquivo para análise.'
      );
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAnalyzingAI) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    if (isAnalyzingAI) return;
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      await processFile(droppedFile);
    }
  };

  const analysis = useMemo(() => {
    const asLines: StatementRawLine[] = items.map((item) => ({
      id: item.id,
      date: item.date,
      description: item.description,
      amount: item.amount,
      type: item.type,
      suggestedCategory: item.suggestedCategory,
      suggestedIcon: item.suggestedIcon || 'tag',
      isLikelySubscription: Boolean(item.isRecurringCandidate),
    }));
    return analyzeStatementLines(asLines);
  }, [items]);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const selectedTargetMonths = useMemo(
    () =>
      summarizeRaioxTargetMonths(
        selectedItems as RaioxImportEntry[],
        currentMonth,
        currentYear
      ),
    [selectedItems, currentMonth, currentYear]
  );
  const allTargetMonths = useMemo(
    () =>
      summarizeRaioxTargetMonths(
        items as RaioxImportEntry[],
        currentMonth,
        currentYear
      ),
    [items, currentMonth, currentYear]
  );

  const handleToggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const handleToggleAll = () => {
    const allSelected = items.length > 0 && selectedItems.length === items.length;
    setItems((prev) => prev.map((item) => ({ ...item, selected: !allSelected })));
  };

  const handleCategoryChange = (id: string, categoryId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, categoryId: categoryId || undefined } : item
      )
    );
  };

  const handleCycleType = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextType: RaioxImportItem['type'] =
          item.type === 'expense'
            ? 'income'
            : item.type === 'income'
            ? 'refund'
            : 'expense';
        return {
          ...item,
          type: nextType,
          categoryId: nextType === 'income' ? undefined : item.categoryId,
        };
      })
    );
  };

  const handleAddDetectedSubscription = (sub: DetectedSubscription) => {
    if (!onCreateSubscription) return;
    const key = sub.name.trim().toLowerCase();
    onCreateSubscription(sub);
    setCreatedSubKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const handleConfirmImport = () => {
    if (selectedItems.length === 0) return;
    onImportItems(selectedItems, targetCardId || undefined);
    setImportedFeedback(
      formatRaioxImportFeedback(selectedItems.length, selectedTargetMonths)
    );
    setItems([]);
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.ofx,.qfx,.tsv,.txt,.pdf,image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Unified Dropzone Hero when empty OR compact switcher bar when statement loaded */}
      {items.length === 0 ? (
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-[28px] liquid-glass-card p-5 sm:p-6 transition-all ${
            isDraggingFile
              ? 'ring-2 ring-emerald-500/70 bg-emerald-500/[0.04]'
              : ''
          }`}
        >
          <div className="flex flex-col items-center text-center max-w-md mx-auto py-3 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/16 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              {isAnalyzingAI ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <ScanLine className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white font-display">
                Raio-X de Fatura & Extratos
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {isAnalyzingAI
                  ? 'Lendo seu documento e organizando cada lançamento automaticamente...'
                  : 'Descubra onde o dinheiro mais pesou, encontre assinaturas esquecidas e importe tudo em um toque.'}
              </p>
            </div>

            {!isAnalyzingAI && (
              <div className="w-full rounded-2xl border border-dashed border-zinc-300/80 dark:border-white/[0.12] bg-white/35 dark:bg-white/[0.02] px-4 py-4 space-y-3">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center justify-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Clique para selecionar ou arraste o arquivo para cá</span>
                </p>

                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isAnalyzingAI}
                    className="px-5 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition active:scale-96 shadow-xs whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Enviar fatura ou print</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="px-4 h-10 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.07] hover:bg-zinc-900/[0.1] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer transition whitespace-nowrap"
                  >
                    Ver exemplo
                  </button>
                </div>

                <p className="text-[11px] text-zinc-400 dark:text-zinc-500 tracking-tight">
                  CSV · OFX · TXT · PDF · Print PNG ou JPG
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="w-full px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs text-left">
                {errorMsg}
              </div>
            )}

            {importedFeedback && (
              <div className="w-full px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>{importedFeedback}</span>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-[26px] liquid-glass-card p-4 sm:px-5 space-y-3 transition-all ${
            isDraggingFile ? 'ring-2 ring-emerald-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <ScanLine className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-zinc-950 dark:text-white font-display truncate">
                  {sourceLabel}
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {items.length} lançamentos prontos para revisão
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleLoadSample}
                className="px-3.5 h-8 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.06] hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.11] text-zinc-700 dark:text-zinc-200 text-xs font-medium cursor-pointer transition whitespace-nowrap"
              >
                Exemplo
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzingAI}
                className="px-3.5 h-8 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isAnalyzingAI ? 'Analisando...' : 'Trocar arquivo'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setItems([]);
                  setSourceLabel('');
                  setErrorMsg(null);
                }}
                aria-label="Limpar análise atual"
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              {errorMsg}
            </div>
          )}

          {isAnalyzingAI && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-zinc-900/[0.04] dark:bg-white/[0.05] flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <Loader2 className="w-4 h-4 text-emerald-500 animate-spin shrink-0" />
              <span>Lendo documento e categorizando os lançamentos...</span>
            </div>
          )}
        </section>
      )}

      {/* Results Area */}
      {items.length > 0 && (
        <>
          {/* Summary + Top Categories Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-[28px] liquid-glass-card p-5 space-y-4">
              <div>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Total analisado · {sourceLabel}
                </span>
                <p className="text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white mt-0.5">
                  {maskMoney(formatBRL(analysis.totalSpent), hideValues)}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs pt-1">
                <div className="min-w-0">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                    Itens lidos
                  </span>
                  <span className="font-bold font-display tabular-nums text-zinc-900 dark:text-zinc-100 text-sm">
                    {items.length}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                    Assinaturas
                  </span>
                  <span className="font-bold font-display tabular-nums text-amber-600 dark:text-amber-400 text-sm">
                    {analysis.subscriptions.length}
                  </span>
                </div>
                <div className="min-w-0 col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                    Custo anual est.
                  </span>
                  <span className="font-bold font-display tabular-nums text-zinc-900 dark:text-zinc-100 text-sm">
                    {maskMoney(formatBRL(analysis.subscriptionsMonthlyTotal * 12), hideValues)}
                  </span>
                </div>
              </div>

              {analysis.subscriptions.length > 0 && (
                <div className="pt-3 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 block">
                    Possíveis assinaturas detectadas
                  </span>
                  <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.05]">
                    {analysis.subscriptions.map((sub) => {
                      const normKey = sub.name.trim().toLowerCase();
                      const alreadyTracked =
                        normalizedExistingSubNames.has(normKey) || createdSubKeys.has(normKey);
                      return (
                        <div
                          key={`${sub.name}-${sub.date}`}
                          className="py-1.5 flex items-center justify-between text-xs gap-2"
                        >
                          <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 truncate min-w-0">
                            <Repeat className="w-3 h-3 text-amber-500 shrink-0" />
                            <span className="truncate">{sub.name}</span>
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold font-display tabular-nums text-zinc-900 dark:text-zinc-100">
                              {maskMoney(formatBRL(sub.amount), hideValues)}
                            </span>
                            {onCreateSubscription && (
                              alreadyTracked ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                  <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                                  <span>Ativa</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAddDetectedSubscription(sub)}
                                  className="px-2.5 h-6 rounded-full bg-amber-500/14 hover:bg-amber-500/24 text-amber-700 dark:text-amber-300 text-[10px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                                >
                                  <Plus className="w-2.5 h-2.5 stroke-[2.4]" />
                                  <span>Assinatura</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Category Distribution Bars */}
            <section className="rounded-[28px] liquid-glass-card p-5 space-y-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Onde mais pesou
              </h3>
              <div className="space-y-3">
                {analysis.categoriesBreakdown.slice(0, 6).map((cat) => {
                  const animatedWidth = (cat.percentage * barsScale) / 100;
                  return (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {cat.name}
                        </span>
                        <span className="font-display tabular-nums text-zinc-600 dark:text-zinc-400 text-[11px]">
                          {maskMoney(formatBRL(cat.total), hideValues)} · {cat.percentage}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out"
                          style={{ width: `${Math.min(100, animatedWidth)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Selectable Transaction Checklist & 1-Click Import */}
          <section className="rounded-[28px] liquid-glass-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-zinc-200/70 dark:border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display">
                    Conferir & importar ({selectedItems.length}/{items.length})
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {(selectedTargetMonths.length > 0 ? selectedTargetMonths : allTargetMonths)
                      .length > 0 && (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Destino:{' '}
                        {(selectedTargetMonths.length > 0
                          ? selectedTargetMonths
                          : allTargetMonths
                        )
                          .map((m) => m.label)
                          .join(' · ')}{' '}
                        ·{' '}
                      </span>
                    )}
                    Vincule a uma categoria existente ou ajuste o destino antes de importar.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleToggleAll}
                    className="px-3.5 h-9 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.06] hover:bg-zinc-900/[0.1] dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    {selectedItems.length === items.length ? 'Desmarcar tudo' : 'Selecionar tudo'}
                  </button>

                  <button
                    type="button"
                    disabled={selectedItems.length === 0}
                    onClick={handleConfirmImport}
                    className="px-4 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.4]" />
                    <span>Importar {selectedItems.length}</span>
                  </button>
                </div>
              </div>

              {activeCards.length > 0 && (
                <div
                  {...cardSelectorDrag.dragScrollProps}
                  className="flex items-center gap-1.5 overflow-x-auto touch-pan-x no-scrollbar cursor-grab active:cursor-grabbing pt-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setTargetCardId('')}
                    aria-pressed={targetCardId === ''}
                    className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                      targetCardId === ''
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                        : 'bg-zinc-900/[0.045] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Saldo / Conta</span>
                  </button>

                  {activeCards.map((c) => {
                    const active = targetCardId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setTargetCardId(c.id)}
                        aria-pressed={active}
                        className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                            : 'bg-zinc-900/[0.045] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        <CreditCardIcon className="w-3.5 h-3.5" />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-xs transition ${
                    item.selected ? '' : 'opacity-45'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.selected}
                      aria-label={`Selecionar ${item.description}`}
                      onClick={() => handleToggleItem(item.id)}
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                        item.selected
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'border border-zinc-300 dark:border-white/20 bg-white/60 dark:bg-white/[0.04]'
                      }`}
                    >
                      {item.selected && <Check className="w-3 h-3 stroke-[2.8]" />}
                    </button>

                    <div
                      onClick={() => handleToggleItem(item.id)}
                      className="min-w-0 cursor-pointer"
                    >
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.description}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                        {formatShortBRDate(item.date)} · {item.suggestedCategory}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => handleCycleType(item.id)}
                      aria-label={`Alternar tipo de ${item.description}`}
                      title="Toque para alternar entre Saída, Entrada e Estorno"
                      className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                        TYPE_CYCLE_META[item.type].badgeClass
                      }`}
                    >
                      {TYPE_CYCLE_META[item.type].label}
                    </button>

                    {item.type !== 'income' && (
                      <select
                        aria-label={`Categoria para ${item.description}`}
                        value={item.categoryId || ''}
                        onChange={(e) => handleCategoryChange(item.id, e.target.value)}
                        className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer max-w-[115px] bg-zinc-900/[0.04] dark:bg-white/[0.05] rounded-full px-2.5 h-7"
                      >
                        <option value="" className="bg-white dark:bg-[#101013]">
                          Sem categoria
                        </option>
                        {selectableCategories.map((cat) => (
                          <option
                            key={cat.id}
                            value={cat.id}
                            className="bg-white dark:bg-[#101013]"
                          >
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <span
                      className={`font-bold font-display tabular-nums ${
                        item.type === 'income' || item.type === 'refund'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {maskMoney(
                        formatBRL(item.amount),
                        hideValues,
                        item.type === 'income' || item.type === 'refund' ? '+' : '-'
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export const StatementRaioxView = memo(StatementRaioxViewComponent);
