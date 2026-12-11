import { Category, CreditCard } from '../types/finance';
import { computeInvoiceMonthKey } from './creditCards';

export type QuickParsedEntryKind = 'expense' | 'income' | 'refund' | 'goal';

export interface ParsedQuickEntry {
  rawText: string;
  valid: boolean;
  kind: QuickParsedEntryKind;
  amount: number;
  description: string;
  date: string; // YYYY-MM-DD
  matchedCategoryId?: string;
  matchedCategoryName?: string;
  matchedCardId?: string;
  matchedCardName?: string;
  invoiceMonthKey?: string;
  installmentsCount: number;
  isTotalInstallmentAmount: boolean;
  isRecurring: boolean;
  needsAiHelp: boolean;
}

const INCOME_KEYWORDS = [
  'recebi',
  'ganhei',
  'salário',
  'salario',
  'pix recebido',
  'entrada',
  'freelance',
  'freela',
  'dividendos',
  'rendimento',
  'bônus',
  'bonus',
  'reembolsaram',
];

const REFUND_KEYWORDS = ['estorno', 'reembolso', 'devolução', 'devolucao', 'cashback'];

const GOAL_KEYWORDS = ['cofrinho', 'guardei', 'guardar', 'reserva', 'investi', 'aporte'];

const RECURRING_KEYWORDS = ['todo mês', 'todo mes', 'mensal', 'assinatura', 'recorrente'];

const CATEGORY_KEYWORD_MAP: Array<{ keywords: string[]; categoryHints: string[] }> = [
  { keywords: ['uber', '99', 'taxi', 'gasolina', 'combustivel', 'ônibus', 'onibus', 'metro', 'metrô', 'estacionamento', 'pedágio', 'pedagio'], categoryHints: ['transporte', 'carro', 'moto', 'mobilidade', 'uber'] },
  { keywords: ['ifood', 'rappi', 'almoço', 'almoco', 'janta', 'jantar', 'café', 'cafe', 'lanche', 'pizza', 'burger', 'restaurante', 'padaria', 'comida'], categoryHints: ['alimentação', 'alimentacao', 'delivery', 'comida', 'restaurante', 'lazer'] },
  { keywords: ['mercado', 'supermercado', 'atacadão', 'assai', 'assaí', 'carrefour', 'feira', 'hortifruti'], categoryHints: ['mercado', 'supermercado', 'casa', 'compras'] },
  { keywords: ['netflix', 'spotify', 'disney', 'max', 'prime', 'youtube', 'icloud', 'chatgpt', 'assinatura'], categoryHints: ['assinaturas', 'assinatura', 'streaming', 'lazer'] },
  { keywords: ['farmacia', 'farmácia', 'remédio', 'remedio', 'drogasil', 'médico', 'medico', 'consulta', 'exame'], categoryHints: ['saúde', 'saude', 'farmácia'] },
  { keywords: ['aluguel', 'condomínio', 'condominio', 'luz', 'energia', 'água', 'agua', 'internet', 'wifi', 'gás', 'gas'], categoryHints: ['casa', 'moradia', 'fixos', 'contas'] },
  { keywords: ['cinema', 'bar', 'rolê', 'role', 'balada', 'show', 'viagem', 'hotel', 'jogo'], categoryHints: ['rolês', 'roles', 'lazer', 'diversão'] },
];

function stripDiacritics(val: string): string {
  return val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseAmountToken(raw: string): number {
  const cleaned = raw.replace(/[R$\s]/gi, '').trim();
  if (!cleaned) return 0;

  if (cleaned.includes(',') && cleaned.includes('.')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(',', '.')) || 0;
  }
  // Single dot: treat "1.500" as thousands only when followed by 3 digits at end
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/\./g, '')) || 0;
  }
  return parseFloat(cleaned) || 0;
}

function formatIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Parses natural Brazilian Portuguese quick-entry text in <2ms on the client.
 * Examples:
 * - "uber 23,50"
 * - "mercado 180,90 nubank"
 * - "tênis 300 nubank 3x"
 * - "recebi 3000 salário"
 * - "guardar 200 reserva"
 */
export function parseQuickEntryText(
  rawText: string,
  options: {
    categories?: Category[];
    cards?: CreditCard[];
    month: number;
    year: number;
    today?: Date;
  }
): ParsedQuickEntry {
  const trimmed = (rawText || '').trim();
  const today = options.today || new Date();
  const isViewedCurrentMonth =
    options.month === today.getMonth() + 1 && options.year === today.getFullYear();
  const defaultDate = isViewedCurrentMonth
    ? formatIso(today)
    : `${options.year}-${String(options.month).padStart(2, '0')}-01`;

  if (!trimmed) {
    return {
      rawText: '',
      valid: false,
      kind: 'expense',
      amount: 0,
      description: '',
      date: defaultDate,
      installmentsCount: 1,
      isTotalInstallmentAmount: true,
      isRecurring: false,
      needsAiHelp: false,
    };
  }

  let working = trimmed;
  const lowerNormalized = stripDiacritics(working);

  // Detect multiple amounts (suggest AI assistant if compound sentence like "50 almoço e 20 uber")
  const amountMatches = Array.from(
    working.matchAll(/(?:R\$\s*)?([+-]?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|[+-]?\d+(?:[.,]\d{1,2})?)/gi)
  ).filter((m) => {
    const idx = m.index ?? 0;
    const after = working.slice(idx + m[0].length, idx + m[0].length + 2).toLowerCase();
    // Skip installment multiplier like "3x" or date digits "12/12"
    if (after.startsWith('x')) return false;
    const before = working.slice(Math.max(0, idx - 1), idx);
    if (before === '/' || after.startsWith('/')) return false;
    return true;
  });

  if (amountMatches.length === 0) {
    return {
      rawText: trimmed,
      valid: false,
      kind: 'expense',
      amount: 0,
      description: trimmed,
      date: defaultDate,
      installmentsCount: 1,
      isTotalInstallmentAmount: true,
      isRecurring: false,
      needsAiHelp: trimmed.length >= 4,
    };
  }

  // Prefer the first monetary token (flag if >1 amounts so user can ask AI)
  const chosenMatch = amountMatches[0];
  const rawToken = chosenMatch[1];
  const explicitPlus = rawToken.startsWith('+');
  const amount = Math.round(Math.abs(parseAmountToken(rawToken)) * 100) / 100;

  if (amount <= 0) {
    return {
      rawText: trimmed,
      valid: false,
      kind: 'expense',
      amount: 0,
      description: trimmed,
      date: defaultDate,
      installmentsCount: 1,
      isTotalInstallmentAmount: true,
      isRecurring: false,
      needsAiHelp: true,
    };
  }

  // Remove monetary token from working text
  working = (
    working.slice(0, chosenMatch.index || 0) +
    ' ' +
    working.slice((chosenMatch.index || 0) + chosenMatch[0].length)
  ).trim();

  // Extract installments e.g. "3x", "em 10x", "12 parcelas"
  let installmentsCount = 1;
  const instMatch = /\b(?:em\s+)?(\d{1,2})\s*(?:x|vezes|parcelas?)\b/i.exec(working);
  if (instMatch) {
    const count = parseInt(instMatch[1], 10);
    if (count >= 2 && count <= 36) {
      installmentsCount = count;
      working = working.replace(instMatch[0], ' ').trim();
    }
  }

  // Extract date keywords ("ontem", "hoje", "DD/MM")
  let date = defaultDate;
  if (/\bontem\b/i.test(lowerNormalized)) {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    date = formatIso(yesterday);
    working = working.replace(/\bontem\b/gi, ' ').trim();
  } else if (/\bhoje\b/i.test(lowerNormalized)) {
    date = formatIso(today);
    working = working.replace(/\bhoje\b/gi, ' ').trim();
  } else {
    const dateMatch = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(working);
    if (dateMatch) {
      const d = dateMatch[1].padStart(2, '0');
      const m = dateMatch[2].padStart(2, '0');
      const y = dateMatch[3]
        ? dateMatch[3].length === 2
          ? `20${dateMatch[3]}`
          : dateMatch[3]
        : String(options.year);
      date = `${y}-${m}-${d}`;
      working = working.replace(dateMatch[0], ' ').trim();
    }
  }

  // Detect recurring keyword
  let isRecurring = false;
  for (const kw of RECURRING_KEYWORDS) {
    if (lowerNormalized.includes(stripDiacritics(kw))) {
      isRecurring = true;
      working = working.replace(new RegExp(kw, 'gi'), ' ').trim();
    }
  }

  // Detect entry kind
  let kind: QuickParsedEntryKind = 'expense';
  if (explicitPlus || INCOME_KEYWORDS.some((kw) => lowerNormalized.includes(stripDiacritics(kw)))) {
    kind = 'income';
  } else if (REFUND_KEYWORDS.some((kw) => lowerNormalized.includes(stripDiacritics(kw)))) {
    kind = 'refund';
  } else if (GOAL_KEYWORDS.some((kw) => lowerNormalized.includes(stripDiacritics(kw)))) {
    kind = 'goal';
  }

  // Match Credit Card (active only)
  const cards = (options.cards || []).filter((c) => !c.archived);
  let matchedCard: CreditCard | undefined;
  for (const card of cards) {
    const cardNorm = stripDiacritics(card.name);
    if (cardNorm && lowerNormalized.includes(cardNorm)) {
      matchedCard = card;
      // Remove card prepositions like "no nubank" / "cartão nubank"
      const escaped = card.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      working = working.replace(new RegExp(`\\b(?:no|na|cartao|cartão|do|da)?\\s*${escaped}\\b`, 'gi'), ' ').trim();
      break;
    }
  }
  // If user mentioned "credito" / "cartão" and there's exactly 1 card, default to it
  if (!matchedCard && cards.length === 1 && /\b(?:credito|crédito|cartao|cartão)\b/i.test(working)) {
    matchedCard = cards[0];
    working = working.replace(/\b(?:no|na)?\s*(?:credito|crédito|cartao|cartão)\b/gi, ' ').trim();
  }

  const invoiceMonthKey = matchedCard
    ? computeInvoiceMonthKey(date, matchedCard.closingDay)
    : undefined;

  // Match Category (or Goal category if kind === 'goal')
  const categories = options.categories || [];
  let matchedCat: Category | undefined;
  if (kind === 'goal') {
    const goalCats = categories.filter((c) => c.kind === 'goal');
    matchedCat =
      goalCats.find((c) => lowerNormalized.includes(stripDiacritics(c.name))) || goalCats[0];
  } else if (kind === 'expense' || kind === 'refund') {
    const budgetCats = categories.filter((c) => c.kind !== 'goal');
    matchedCat = budgetCats.find((c) => lowerNormalized.includes(stripDiacritics(c.name)));
    if (!matchedCat) {
      for (const mapping of CATEGORY_KEYWORD_MAP) {
        if (mapping.keywords.some((kw) => lowerNormalized.includes(stripDiacritics(kw)))) {
          matchedCat = budgetCats.find((c) =>
            mapping.categoryHints.some((hint) => stripDiacritics(c.name).includes(hint))
          );
          if (matchedCat) break;
        }
      }
    }
  }

  // Clean leftover connector words at start/end of description
  working = working
    .replace(/^(?:de|do|da|em|no|na|com|para|pra|recebi|gastei|paguei|guardei|guardar|cofrinho)\b\s*/i, '')
    .replace(/\s+(?:de|no|na|em)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  const description = working
    ? working.charAt(0).toUpperCase() + working.slice(1)
    : kind === 'income'
    ? 'Entrada'
    : kind === 'goal'
    ? matchedCat?.name || 'Cofrinho'
    : matchedCat?.name || 'Gasto rápido';

  return {
    rawText: trimmed,
    valid: true,
    kind,
    amount,
    description: description.slice(0, 70),
    date,
    matchedCategoryId: matchedCat?.id,
    matchedCategoryName: matchedCat?.name,
    matchedCardId: matchedCard?.id,
    matchedCardName: matchedCard?.name,
    invoiceMonthKey,
    installmentsCount,
    isTotalInstallmentAmount: true,
    isRecurring,
    needsAiHelp: amountMatches.length > 1,
  };
}

/**
 * Filters selectable categories for QuickEntryBar so expense/refund flows never list savings goals ("Cofrinhos"),
 * while goal flows show only goal categories.
 */
export function getSelectableCategoriesForQuickEntry(
  categories: Category[],
  kind: QuickParsedEntryKind
): Category[] {
  if (kind === 'income') return [];
  if (kind === 'goal') {
    return categories.filter((c) => c.kind === 'goal');
  }
  return categories.filter((c) => c.kind !== 'goal');
}

