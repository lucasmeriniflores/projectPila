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
  Calendar,
} from 'lucide-react';
import { Category, CreditCard } from '../types/finance';
import {
  analyzeStatementLines,
  createSampleStatementLines,
  DetectedSubscription,
  detectStatementPeriodFromLines,
  detectStatementPeriodFromText,
  parseCSVContent,
  parseOFXContent,
  StatementRawLine,
} from '../utils/statementParser';
import { formatBRL, MONTH_NAMES } from '../utils/finance';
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
  normalizeAiRaioxDate,
  RaioxImportEntry,
  remapDateToMonthYear,
  summarizeRaioxTargetMonths,
} from '../utils/raioxImport';
import { useMountProgress } from '../hooks/useMountProgress';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

export type RaioxImportItem = RaioxImportEntry;

interface StatementRaioxViewProps {
  categories: Category[];
  creditCards: CreditCard[];
  existingSubscriptionNames?: string[];
  currentMonth: number;
  currentYear: number;
  hideValues?: boolean;
  onImportItems: (
    items: RaioxImportItem[],
    targetCardId?: string,
    forcedInvoiceMonthKey?: string
  ) => void;
  onCreateSubscription?: (sub: DetectedSubscription) => void;
}

type MonthRoutingMode = 'auto' | 'fixed';
type TypeFilter = 'all' | 'expense' | 'income' | 'refund';

interface LoadedLineExtra {
  cardId?: string;
  categoryId?: string;
}

const TYPE_STYLE_META: Record<
  RaioxImportItem['type'],
  { label: string; dotClass: string; textClass: string }
> = {
  expense: {
    label: 'Saída',
    dotClass: 'bg-rose-500',
    textClass: 'text-zinc-900 dark:text-zinc-100',
  },
  income: {
    label: 'Entrada',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  refund: {
    label: 'Estorno',
    dotClass: 'bg-cyan-500',
    textClass: 'text-cyan-700 dark:text-cyan-300',
  },
};

function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function findMatchingCardId(
  hintText: string | undefined,
  cards: CreditCard[]
): string | undefined {
  const clean = (hintText || '').trim().toLowerCase();
  if (!clean) return undefined;
  const exact = cards.find((c) => c.name.trim().toLowerCase() === clean);
  if (exact) return exact.id;
  return cards.find((c) => {
    const cname = c.name.trim().toLowerCase();
    return cname.length >= 2 && (clean.includes(cname) || cname.includes(clean));
  })?.id;
}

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
  const [monthMode, setMonthMode] = useState<MonthRoutingMode>('auto');
  const [fixedMonth, setFixedMonth] = useState<number>(currentMonth);
  const [fixedYear, setFixedYear] = useState<number>(currentYear);
  const [detectedPeriodHint, setDetectedPeriodHint] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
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

  const categoryIdsSet = useMemo(
    () => new Set(selectableCategories.map((c) => c.id)),
    [selectableCategories]
  );

  const activeCardIdsSet = useMemo(
    () => new Set(activeCards.map((c) => c.id)),
    [activeCards]
  );

  const yearOptions = useMemo(() => {
    const set = new Set<number>([
      currentYear - 2,
      currentYear - 1,
      currentYear,
      currentYear + 1,
      fixedYear,
    ]);
    return Array.from(set).sort((a, b) => a - b);
  }, [currentYear, fixedYear]);

  const loadLines = (
    lines: StatementRawLine[],
    label: string,
    options?: {
      explicitPeriod?: { month: number; year: number } | null;
      defaultCardId?: string;
      extrasByIndex?: LoadedLineExtra[];
    }
  ) => {
    setSourceLabel(label);
    setErrorMsg(null);
    setImportedFeedback(null);
    setTypeFilter('all');

    const resolvedDefaultCard =
      options?.defaultCardId !== undefined ? options.defaultCardId : targetCardId;
    if (options?.defaultCardId !== undefined) {
      setTargetCardId(options.defaultCardId);
    }

    const linePeriod = detectStatementPeriodFromLines(lines);
    let dominantShare = 0;
    if (linePeriod && lines.length > 0) {
      const targetPrefix = `${linePeriod.year}-${String(linePeriod.month).padStart(2, '0')}`;
      const matchingCount = lines.filter((l) => l.date.startsWith(targetPrefix)).length;
      dominantShare = matchingCount / lines.length;
    }

    const chosenPeriod =
      options?.explicitPeriod ||
      (linePeriod && dominantShare >= 0.7 ? linePeriod : null);

    const shouldUseFixed = Boolean(
      chosenPeriod &&
        (chosenPeriod.month !== currentMonth || chosenPeriod.year !== currentYear)
    );

    if (chosenPeriod) {
      setFixedMonth(chosenPeriod.month);
      setFixedYear(chosenPeriod.year);
      if (shouldUseFixed) {
        setMonthMode('fixed');
        const monthName = MONTH_NAMES[chosenPeriod.month - 1] || String(chosenPeriod.month);
        setDetectedPeriodHint(`${monthName} de ${chosenPeriod.year}`);
      } else {
        setMonthMode('auto');
        setDetectedPeriodHint(null);
      }
    } else {
      setMonthMode('auto');
      setFixedMonth(currentMonth);
      setFixedYear(currentYear);
      setDetectedPeriodHint(null);
    }

    setItems(
      lines.map((line, index) => {
        const extra = options?.extrasByIndex?.[index];
        const matchedCat =
          extra?.categoryId && categoryIdsSet.has(extra.categoryId)
            ? extra.categoryId
            : categoryByNormalizedName.get(line.suggestedCategory.trim().toLowerCase())?.id;

        const rowCardId =
          line.type === 'income'
            ? undefined
            : extra?.cardId !== undefined
            ? extra.cardId
            : resolvedDefaultCard;

        const finalDate =
          shouldUseFixed && chosenPeriod
            ? remapDateToMonthYear(line.date, chosenPeriod.month, chosenPeriod.year)
            : line.date;

        return {
          id: line.id,
          selected: true,
          type: line.type,
          description: line.description,
          amount: line.amount,
          date: finalDate,
          suggestedCategory: line.suggestedCategory,
          suggestedIcon: line.suggestedIcon,
          categoryId: line.type === 'income' ? undefined : matchedCat,
          cardId: rowCardId,
          isRecurringCandidate: line.isLikelySubscription,
        };
      })
    );
  };

  const handleLoadSample = () => {
    const sample = createSampleStatementLines(currentMonth, currentYear);
    loadLines(sample, 'Fatura exemplo', {
      explicitPeriod: { month: currentMonth, year: currentYear },
    });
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
        const headerSample = `${file.name}\n${text.slice(0, 1500)}`;
        const textPeriod = detectStatementPeriodFromText(headerSample, currentYear);
        const inferredCardId =
          targetCardId || findMatchingCardId(headerSample, activeCards) || '';

        const isOfx =
          lowerName.endsWith('.ofx') ||
          lowerName.endsWith('.qfx') ||
          /<OFX>/i.test(text);
        const parsed = isOfx
          ? parseOFXContent(text)
          : parseCSVContent(text, {
              fallbackYear: textPeriod?.year ?? currentYear,
              assumeCardInvoiceWhenUnsigned:
                Boolean(inferredCardId) || /fatura|cartao|cart[aã]o/i.test(headerSample),
            });
        if (parsed.length === 0) {
          setErrorMsg(
            'Não encontrei linhas de transação válidas nesse arquivo. Verifique se é um CSV ou OFX do banco.'
          );
          return;
        }
        loadLines(parsed, file.name, {
          explicitPeriod: textPeriod,
          defaultCardId: inferredCardId,
        });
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
            'Faça o Raio-X completo desta fatura ou extrato: identifique statementMonth, statementYear, detectedCardName e extraia cada transação com valor, data YYYY-MM-DD real do documento, tipo, cartão e categoria em português.',
          attachment,
          monthContext: {
            month: currentMonth,
            year: currentYear,
            todayIso: getLocalTodayIso(),
            income: 0,
            freeMoney: 0,
            creditCards: activeCards.map((c) => ({
              id: c.id,
              name: c.name,
              limit: c.limit,
              closingDay: c.closingDay,
              dueDay: c.dueDay,
            })),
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

      const aiPeriod =
        typeof data.statementMonth === 'number' &&
        data.statementMonth >= 1 &&
        data.statementMonth <= 12
          ? {
              month: Math.round(data.statementMonth),
              year:
                typeof data.statementYear === 'number' &&
                data.statementYear >= 2000 &&
                data.statementYear <= 2100
                  ? Math.round(data.statementYear)
                  : currentYear,
            }
          : detectStatementPeriodFromText(
              `${file.name} ${data.reply || ''}`,
              currentYear
            );

      const inferredAiCardId =
        targetCardId ||
        findMatchingCardId(data.detectedCardName || file.name, activeCards) ||
        '';

      const mappedWithExtras: Array<{
        line: StatementRawLine;
        extra: LoadedLineExtra;
      }> = [];

      rawActions.forEach((rawAct: unknown, idx: number) => {
        const act =
          rawAct && typeof rawAct === 'object' ? (rawAct as Record<string, unknown>) : {};
        const amount = Math.abs(Number(act.amount) || 0);
        if (amount <= 0) return;

        const itemType: StatementRawLine['type'] =
          act.type === 'income'
            ? 'income'
            : act.type === 'refund'
            ? 'refund'
            : 'expense';

        const safeDate = normalizeAiRaioxDate(
          act.date,
          currentMonth,
          currentYear,
          aiPeriod?.month,
          aiPeriod?.year
        );

        const matchedCatId =
          typeof act.matchedCategoryId === 'string' && categoryIdsSet.has(act.matchedCategoryId)
            ? act.matchedCategoryId
            : undefined;
        const matchedCardId =
          typeof act.matchedCardId === 'string' && activeCardIdsSet.has(act.matchedCardId)
            ? act.matchedCardId
            : undefined;

        mappedWithExtras.push({
          line: {
            id: `raiox-ai-${idx}-${Date.now()}`,
            date: safeDate,
            description: String(act.description || 'Lançamento').slice(0, 60),
            amount,
            type: itemType,
            suggestedCategory: String(act.newCategoryName || 'Outros'),
            suggestedIcon: String(act.newCategoryIcon || 'tag'),
            isLikelySubscription: Boolean(act.isSubscription),
          },
          extra: {
            categoryId: matchedCatId,
            cardId: matchedCardId,
          },
        });
      });

      if (mappedWithExtras.length === 0) {
        setErrorMsg('Nenhum lançamento com valor válido foi identificado.');
        return;
      }

      loadLines(
        mappedWithExtras.map((entry) => entry.line),
        `${file.name} (IA)`,
        {
          explicitPeriod: aiPeriod,
          defaultCardId: inferredAiCardId,
          extrasByIndex: mappedWithExtras.map((entry) => entry.extra),
        }
      );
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

  const typeCounts = useMemo(() => {
    let expense = 0;
    let income = 0;
    let refund = 0;
    for (const item of items) {
      if (item.type === 'income') income += 1;
      else if (item.type === 'refund') refund += 1;
      else expense += 1;
    }
    return { all: items.length, expense, income, refund };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (typeFilter === 'all') return items;
    return items.filter((item) => item.type === typeFilter);
  }, [items, typeFilter]);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);

  const expenseItemsCardSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.type !== 'income') {
        set.add(item.cardId ?? '');
      }
    }
    return set;
  }, [items]);

  const batchUnifiedCardId =
    expenseItemsCardSet.size === 1 ? Array.from(expenseItemsCardSet)[0] : null;

  const forcedInvoiceMonthKey =
    monthMode === 'fixed'
      ? `${fixedYear}-${String(fixedMonth).padStart(2, '0')}`
      : undefined;

  const selectedTargetMonths = useMemo(
    () =>
      summarizeRaioxTargetMonths(
        selectedItems as RaioxImportEntry[],
        monthMode === 'fixed' ? fixedMonth : currentMonth,
        monthMode === 'fixed' ? fixedYear : currentYear
      ),
    [selectedItems, monthMode, fixedMonth, fixedYear, currentMonth, currentYear]
  );

  const allTargetMonths = useMemo(
    () =>
      summarizeRaioxTargetMonths(
        items as RaioxImportEntry[],
        monthMode === 'fixed' ? fixedMonth : currentMonth,
        monthMode === 'fixed' ? fixedYear : currentYear
      ),
    [items, monthMode, fixedMonth, fixedYear, currentMonth, currentYear]
  );

  const handleApplyBatchCard = (cardId: string) => {
    setTargetCardId(cardId);
    setItems((prev) =>
      prev.map((item) =>
        item.type === 'income' ? item : { ...item, cardId }
      )
    );
  };

  const handleSwitchMonthMode = (mode: MonthRoutingMode) => {
    setMonthMode(mode);
    if (mode === 'fixed') {
      setItems((prev) =>
        prev.map((item) => ({
          ...item,
          date: remapDateToMonthYear(item.date, fixedMonth, fixedYear),
        }))
      );
    }
  };

  const handleChangeFixedMonthYear = (nextMonth: number, nextYear: number) => {
    setMonthMode('fixed');
    setFixedMonth(nextMonth);
    setFixedYear(nextYear);
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        date: remapDateToMonthYear(item.date, nextMonth, nextYear),
      }))
    );
  };

  const handleToggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const handleToggleAll = () => {
    const allSelected = items.length > 0 && selectedItems.length === items.length;
    setItems((prev) => prev.map((item) => ({ ...item, selected: !allSelected })));
  };

  const handleTypeChange = (id: string, nextType: RaioxImportItem['type']) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          type: nextType,
          categoryId: nextType === 'income' ? undefined : item.categoryId,
          cardId:
            nextType === 'income'
              ? undefined
              : item.cardId !== undefined
              ? item.cardId
              : targetCardId,
        };
      })
    );
  };

  const handleCardChange = (id: string, cardId: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, cardId } : item))
    );
  };

  const handleCategoryChange = (id: string, categoryId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, categoryId: categoryId || undefined } : item
      )
    );
  };

  const handleDateChange = (id: string, nextDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, date: nextDate } : item))
    );
    if (monthMode === 'fixed') {
      const [yStr, mStr] = nextDate.split('-');
      const yNum = parseInt(yStr, 10);
      const mNum = parseInt(mStr, 10);
      if (yNum !== fixedYear || mNum !== fixedMonth) {
        setMonthMode('auto');
      }
    }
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
    onImportItems(selectedItems, targetCardId || undefined, forcedInvoiceMonthKey);
    setImportedFeedback(
      formatRaioxImportFeedback(selectedItems.length, selectedTargetMonths)
    );
    setItems([]);
  };

  const activeDestinationLabel = (
    selectedTargetMonths.length > 0 ? selectedTargetMonths : allTargetMonths
  )
    .map((m) => m.label)
    .join(' · ');

  const isRoutingToDifferentMonth =
    monthMode === 'fixed' && (fixedMonth !== currentMonth || fixedYear !== currentYear);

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
                  : 'Descubra onde o dinheiro mais pesou, encontre assinaturas esquecidas e importe cada item no cartão e mês certos.'}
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
                  setDetectedPeriodHint(null);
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

          {/* Selectable Transaction Review & Per-Item Configuration */}
          <section className="rounded-[28px] liquid-glass-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-zinc-200/70 dark:border-white/[0.06] space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display">
                    Conferir & importar ({selectedItems.length}/{items.length})
                  </h3>
                  {activeDestinationLabel && (
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Destino: {activeDestinationLabel}
                        {isRoutingToDifferentMonth
                          ? ` (fora de ${MONTH_NAMES[currentMonth - 1]})`
                          : ''}
                      </span>
                    </p>
                  )}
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

              {/* Batch Controls: Month Routing + Default Card */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Month / Year Target Box */}
                <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.035] border border-zinc-200/50 dark:border-white/[0.06] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Mês de cadastro
                    </span>
                    {detectedPeriodHint && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                        Detectado: {detectedPeriodHint}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleSwitchMonthMode('fixed')}
                      aria-pressed={monthMode === 'fixed'}
                      className={`h-8 px-3 rounded-full text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                        monthMode === 'fixed'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-2xs'
                          : 'bg-zinc-900/[0.05] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Mês específico
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMonthMode('auto')}
                      aria-pressed={monthMode === 'auto'}
                      className={`h-8 px-3 rounded-full text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                        monthMode === 'auto'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-2xs'
                          : 'bg-zinc-900/[0.05] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Data de cada linha
                    </button>
                  </div>

                  {monthMode === 'fixed' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="raiox-target-month"
                          className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1"
                        >
                          Mês destino
                        </label>
                        <select
                          id="raiox-target-month"
                          aria-label="Mês de destino da importação"
                          value={fixedMonth}
                          onChange={(e) =>
                            handleChangeFixedMonthYear(Number(e.target.value), fixedYear)
                          }
                          className="w-full min-w-0 h-8 px-2.5 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-zinc-200/70 dark:border-white/[0.08] text-xs font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
                        >
                          {MONTH_NAMES.map((name, idx) => (
                            <option
                              key={name}
                              value={idx + 1}
                              className="bg-white dark:bg-[#101013]"
                            >
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="raiox-target-year"
                          className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1"
                        >
                          Ano destino
                        </label>
                        <select
                          id="raiox-target-year"
                          aria-label="Ano de destino da importação"
                          value={fixedYear}
                          onChange={(e) =>
                            handleChangeFixedMonthYear(fixedMonth, Number(e.target.value))
                          }
                          className="w-full min-w-0 h-8 px-2.5 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-zinc-200/70 dark:border-white/[0.08] text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums cursor-pointer"
                        >
                          {yearOptions.map((y) => (
                            <option
                              key={y}
                              value={y}
                              className="bg-white dark:bg-[#101013]"
                            >
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      Cada lançamento será salvo automaticamente no mês da própria data da linha.
                    </p>
                  )}
                </div>

                {/* Default Card / Payment Batch Box */}
                <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.035] border border-zinc-200/50 dark:border-white/[0.06] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Cartão / método padrão (aplicar em todos)
                    </span>
                    {batchUnifiedCardId === null && activeCards.length > 0 && (
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                        Misto por item
                      </span>
                    )}
                  </div>

                  <div
                    {...cardSelectorDrag.dragScrollProps}
                    className="flex items-center gap-1.5 overflow-x-auto touch-pan-x no-scrollbar cursor-grab active:cursor-grabbing"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyBatchCard('')}
                      aria-pressed={batchUnifiedCardId === ''}
                      className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                        batchUnifiedCardId === ''
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                          : 'bg-zinc-900/[0.05] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Saldo / Conta</span>
                    </button>

                    {activeCards.map((c) => {
                      const active = batchUnifiedCardId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleApplyBatchCard(c.id)}
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                            active
                              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-2xs'
                              : 'bg-zinc-900/[0.05] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          <CreditCardIcon className="w-3.5 h-3.5" />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                    {activeCards.length > 0
                      ? 'Toque para aplicar a todos ou personalize cada item individualmente abaixo.'
                      : 'Cadastre cartões em Financeiro > Cartões para separar gastos por cartão.'}
                  </p>
                </div>
              </div>

              {/* Type Filter Row */}
              {items.length > 2 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {(
                    [
                      { key: 'all', label: 'Todos', count: typeCounts.all },
                      { key: 'expense', label: 'Saídas', count: typeCounts.expense },
                      { key: 'income', label: 'Entradas', count: typeCounts.income },
                      { key: 'refund', label: 'Estornos', count: typeCounts.refund },
                    ] as const
                  )
                    .filter((tab) => tab.key === 'all' || tab.count > 0)
                    .map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setTypeFilter(tab.key)}
                        aria-pressed={typeFilter === tab.key}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition ${
                          typeFilter === tab.key
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-zinc-900/[0.045] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="opacity-75 tabular-nums">{tab.count}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* Spaced & Clearly Separated Item Cards */}
            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {visibleItems.map((item) => {
                const styleMeta = TYPE_STYLE_META[item.type];
                const isCreditType = item.type !== 'income';

                return (
                  <article
                    key={item.id}
                    className={`p-4 sm:px-5 sm:py-4 transition ${
                      item.selected ? '' : 'opacity-50'
                    }`}
                  >
                    {/* Header: Checkbox + Title + Amount */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.selected}
                          aria-label={`Selecionar ${item.description}`}
                          onClick={() => handleToggleItem(item.id)}
                          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                            item.selected
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'border border-zinc-300 dark:border-white/25 bg-white/60 dark:bg-white/[0.04]'
                          }`}
                        >
                          {item.selected && <Check className="w-3 h-3 stroke-[2.8]" />}
                        </button>

                        <div
                          onClick={() => handleToggleItem(item.id)}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${styleMeta.dotClass}`}
                              aria-hidden="true"
                            />
                            <p className="text-[13px] font-semibold text-zinc-950 dark:text-zinc-50 leading-snug break-words">
                              {item.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              Sugestão: {item.suggestedCategory}
                            </span>
                            {item.isRecurringCandidate && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                <Repeat className="w-2.5 h-2.5 shrink-0" />
                                <span>Assinatura</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-sm font-bold font-display tabular-nums shrink-0 ${
                          item.type === 'income' || item.type === 'refund'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-950 dark:text-zinc-50'
                        }`}
                      >
                        {maskMoney(
                          formatBRL(item.amount),
                          hideValues,
                          item.type === 'income' || item.type === 'refund' ? '+' : '-'
                        )}
                      </span>
                    </div>

                    {/* Separated 4-field Metadata Grid (Mobile 2x2, Desktop 4 cols) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-zinc-200/50 dark:border-white/[0.05]">
                      {/* 1. Type */}
                      <div className="rounded-xl bg-zinc-900/[0.035] dark:bg-white/[0.04] border border-zinc-200/50 dark:border-white/[0.05] px-2.5 py-1.5 min-w-0">
                        <label
                          htmlFor={`raiox-type-${item.id}`}
                          className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5"
                        >
                          Tipo
                        </label>
                        <select
                          id={`raiox-type-${item.id}`}
                          aria-label={`Tipo de ${item.description}`}
                          value={item.type}
                          onChange={(e) =>
                            handleTypeChange(
                              item.id,
                              e.target.value as RaioxImportItem['type']
                            )
                          }
                          className={`w-full min-w-0 bg-transparent text-xs font-semibold cursor-pointer focus:outline-none ${styleMeta.textClass}`}
                        >
                          <option value="expense" className="bg-white dark:bg-[#101013] text-zinc-900 dark:text-zinc-100">
                            Saída
                          </option>
                          <option value="income" className="bg-white dark:bg-[#101013] text-zinc-900 dark:text-zinc-100">
                            Entrada
                          </option>
                          <option value="refund" className="bg-white dark:bg-[#101013] text-zinc-900 dark:text-zinc-100">
                            Estorno
                          </option>
                        </select>
                      </div>

                      {/* 2. Individual Card / Method */}
                      <div className="rounded-xl bg-zinc-900/[0.035] dark:bg-white/[0.04] border border-zinc-200/50 dark:border-white/[0.05] px-2.5 py-1.5 min-w-0">
                        <label
                          htmlFor={`raiox-card-${item.id}`}
                          className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5"
                        >
                          Cartão / Método
                        </label>
                        {isCreditType ? (
                          <select
                            id={`raiox-card-${item.id}`}
                            aria-label={`Cartão ou método de ${item.description}`}
                            value={item.cardId ?? ''}
                            onChange={(e) => handleCardChange(item.id, e.target.value)}
                            className="w-full min-w-0 bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer focus:outline-none truncate"
                          >
                            <option value="" className="bg-white dark:bg-[#101013]">
                              Saldo / Conta
                            </option>
                            {activeCards.map((card) => (
                              <option
                                key={card.id}
                                value={card.id}
                                className="bg-white dark:bg-[#101013]"
                              >
                                {card.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            id={`raiox-card-${item.id}`}
                            className="block text-xs font-medium text-emerald-700 dark:text-emerald-300 truncate"
                          >
                            Saldo / Entrada
                          </span>
                        )}
                      </div>

                      {/* 3. Category */}
                      <div className="rounded-xl bg-zinc-900/[0.035] dark:bg-white/[0.04] border border-zinc-200/50 dark:border-white/[0.05] px-2.5 py-1.5 min-w-0">
                        <label
                          htmlFor={`raiox-cat-${item.id}`}
                          className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5"
                        >
                          Categoria
                        </label>
                        {isCreditType ? (
                          <select
                            id={`raiox-cat-${item.id}`}
                            aria-label={`Categoria de ${item.description}`}
                            value={item.categoryId || ''}
                            onChange={(e) => handleCategoryChange(item.id, e.target.value)}
                            className="w-full min-w-0 bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer focus:outline-none truncate"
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
                        ) : (
                          <span
                            id={`raiox-cat-${item.id}`}
                            className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate"
                          >
                            Entrada no mês
                          </span>
                        )}
                      </div>

                      {/* 4. Date */}
                      <div className="rounded-xl bg-zinc-900/[0.035] dark:bg-white/[0.04] border border-zinc-200/50 dark:border-white/[0.05] px-2.5 py-1.5 min-w-0">
                        <label
                          htmlFor={`raiox-date-${item.id}`}
                          className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5"
                        >
                          Data
                        </label>
                        <input
                          id={`raiox-date-${item.id}`}
                          type="date"
                          aria-label={`Data de ${item.description}`}
                          value={item.date}
                          onChange={(e) => handleDateChange(item.id, e.target.value)}
                          className="w-full min-w-0 bg-transparent text-xs font-semibold tabular-nums text-zinc-800 dark:text-zinc-200 cursor-pointer focus:outline-none dark:[color-scheme:dark]"
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export const StatementRaioxView = memo(StatementRaioxViewComponent);
