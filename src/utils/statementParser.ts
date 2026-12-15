export interface StatementRawLine {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // Always positive magnitude
  type: 'expense' | 'income' | 'refund';
  suggestedCategory: string;
  suggestedIcon: string;
  isLikelySubscription: boolean;
}

export interface StatementCategoryBreakdown {
  name: string;
  icon: string;
  total: number;
  percentage: number;
  count: number;
}

export interface DetectedSubscription {
  name: string;
  amount: number;
  annualCost: number;
  date: string;
  icon: string;
}

export interface StatementAnalysisReport {
  lines: StatementRawLine[];
  totalSpent: number;
  totalIncome: number;
  expenseCount: number;
  dateFrom: string | null;
  dateTo: string | null;
  topCategory: StatementCategoryBreakdown | null;
  categoriesBreakdown: StatementCategoryBreakdown[];
  subscriptions: DetectedSubscription[];
  subscriptionsMonthlyTotal: number;
}

const SKIP_SUMMARY_REGEX =
  /^(?:saldo\s*(?:anterior|atual|final|do\s*dia|dispon[ií]vel)|total\s*(?:da\s*fatura|geral|parcial)|limite\s*(?:dispon[ií]vel|total)|pagamento\s*m[ií]nimo|encargos|saldo\s*anterior)/i;

const KNOWN_SUBSCRIPTION_KEYWORDS = [
  'netflix',
  'spotify',
  'disney',
  'amazon prime',
  'prime video',
  'max',
  'hbo',
  'apple.com/bill',
  'icloud',
  'google one',
  'youtube',
  'smart fit',
  'smartfit',
  'gympass',
  'wellhub',
  'totalpass',
  'globoplay',
  'deezer',
  'canva',
  'adobe',
  'chatgpt',
  'openai',
  'microsoft 365',
  'melimais',
  'meli+',
  'claro',
  'vivo',
  'tim',
];

const CATEGORY_CLASSIFIERS: Array<{ name: string; icon: string; patterns: string[] }> = [
  { name: 'Delivery & Lanches', icon: 'utensils', patterns: ['ifood', 'rappi', '99food', 'ze delivery', 'zedelivery', 'burger', 'mcdonald', 'pizza', 'padaria', 'starbucks', 'café', 'cafe'] },
  { name: 'Mercado', icon: 'shopping-cart', patterns: ['mercado', 'supermercado', 'carrefour', 'assai', 'assaí', 'atacad', 'pao de acucar', 'extra ', 'hortifruti', 'sacolao'] },
  { name: 'Transporte', icon: 'car', patterns: ['uber', '99app', '99 ', 'posto', 'shell', 'ipiranga', 'petrobras', 'estacionamento', 'sem parar', 'veloe', 'metrô', 'metro', 'bilhete'] },
  { name: 'Assinaturas', icon: 'repeat', patterns: KNOWN_SUBSCRIPTION_KEYWORDS },
  { name: 'Saúde & Farmácia', icon: 'pill', patterns: ['drogasil', 'drogaria', 'farmacia', 'farmácia', 'raia', 'pague menos', 'hospital', 'clinica', 'clínica', 'laboratorio'] },
  { name: 'Moradia & Contas', icon: 'home', patterns: ['aluguel', 'condominio', 'condomínio', 'enel', 'cemig', 'copel', 'sabesp', 'sanepar', 'comgas', 'internet', 'fibra'] },
  { name: 'Compras & Estilo', icon: 'shirt', patterns: ['mercadolivre', 'mercado livre', 'amazon', 'shopee', 'shein', 'magalu', 'magazine', 'renne', 'zara', 'nike', 'centauro'] },
  { name: 'Lazer & Rolês', icon: 'wine', patterns: ['cinema', 'cinemark', 'ingresso', 'bar ', 'pub ', 'show', 'steam', 'playstation', 'xbox', 'nintendo'] },
];

export function classifyMerchantDescription(description: string): {
  category: string;
  icon: string;
  isLikelySubscription: boolean;
} {
  const lower = (description || '').toLowerCase();
  const isLikelySubscription = KNOWN_SUBSCRIPTION_KEYWORDS.some((kw) => lower.includes(kw));

  for (const rule of CATEGORY_CLASSIFIERS) {
    if (rule.patterns.some((p) => lower.includes(p))) {
      return {
        category: rule.name,
        icon: rule.icon,
        isLikelySubscription: isLikelySubscription || rule.name === 'Assinaturas',
      };
    }
  }

  return {
    category: 'Outros Gastos',
    icon: 'tag',
    isLikelySubscription,
  };
}

const PT_MONTH_MAP: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  'março': 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

function parsePtMonthToken(token: string): number | null {
  const clean = (token || '').trim().toLowerCase();
  return PT_MONTH_MAP[clean] ?? null;
}

function normalizeStatementDate(raw: string, fallbackYear: number = new Date().getFullYear()): string | null {
  const clean = (raw || '').trim();
  // OFX YYYYMMDD...
  const ofxMatch = /^(\d{4})(\d{2})(\d{2})/.exec(clean);
  if (ofxMatch) {
    return `${ofxMatch[1]}-${ofxMatch[2]}-${ofxMatch[3]}`;
  }
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(clean);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const brFull = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/.exec(clean);
  if (brFull) {
    const y = brFull[3].length === 2 ? `20${brFull[3]}` : brFull[3];
    return `${y}-${brFull[2].padStart(2, '0')}-${brFull[1].padStart(2, '0')}`;
  }
  const brShort = /^(\d{1,2})[/-](\d{1,2})$/.exec(clean);
  if (brShort) {
    return `${fallbackYear}-${brShort[2].padStart(2, '0')}-${brShort[1].padStart(2, '0')}`;
  }
  // Portuguese textual dates: "10 JUN", "10 JUN 2026", "10/jun", "10 de junho de 2026"
  const ptTextMatch = /^(\d{1,2})(?:\s*(?:de|\/|-|\s)\s*)([a-zç]+)(?:\s*(?:de|\/|-|\s)\s*(\d{2,4}))?/i.exec(clean);
  if (ptTextMatch) {
    const monthNum = parsePtMonthToken(ptTextMatch[2]);
    if (monthNum) {
      const dayNum = Math.max(1, Math.min(31, parseInt(ptTextMatch[1], 10) || 1));
      const rawYear = ptTextMatch[3];
      const y = rawYear
        ? rawYear.length === 2
          ? `20${rawYear}`
          : rawYear
        : String(fallbackYear);
      return `${y}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }
  }
  return null;
}

export function detectStatementPeriodFromText(
  text: string,
  fallbackYear: number = new Date().getFullYear()
): { month: number; year: number } | null {
  const clean = (text || '').replace(/_/g, ' ').trim();
  if (!clean) return null;

  const monthNamesPattern = Object.keys(PT_MONTH_MAP).join('|');
  const namedMonthRegex = new RegExp(
    `\\b(${monthNamesPattern})\\b(?:\\s*(?:de|\\/|-)\\s*(20\\d{2}|\\d{2}))?`,
    'i'
  );
  const yearFallbackMatch = /(?<![.,\d])\b(20\d{2})\b(?![.,]\d)/.exec(clean);
  const resolvedYearFromText = yearFallbackMatch ? parseInt(yearFallbackMatch[1], 10) : fallbackYear;

  const namedMatch = namedMonthRegex.exec(clean);
  if (namedMatch) {
    const monthNum = parsePtMonthToken(namedMatch[1]);
    if (monthNum) {
      const rawY = namedMatch[2];
      const yearNum = rawY
        ? rawY.length === 2
          ? 2000 + parseInt(rawY, 10)
          : parseInt(rawY, 10)
        : resolvedYearFromText;
      return { month: monthNum, year: yearNum };
    }
  }

  const numericMonthYear = /\b(0?[1-9]|1[0-2])[/-](20\d{2})\b/.exec(clean);
  if (numericMonthYear) {
    return {
      month: parseInt(numericMonthYear[1], 10),
      year: parseInt(numericMonthYear[2], 10),
    };
  }

  return null;
}

export function detectStatementPeriodFromLines(
  lines: Array<Pick<StatementRawLine, 'date'>>
): { month: number; year: number } | null {
  const counts = new Map<string, number>();
  for (const line of lines) {
    const match = /^(\d{4})-(\d{2})-\d{2}/.exec((line.date || '').trim());
    if (!match) continue;
    const key = `${match[1]}-${match[2]}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (counts.size === 0) return null;
  let bestKey = '';
  let bestCount = -1;
  for (const [key, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && key > bestKey)) {
      bestKey = key;
      bestCount = count;
    }
  }
  const [yStr, mStr] = bestKey.split('-');
  const year = parseInt(yStr || '', 10);
  const month = parseInt(mStr || '', 10);
  if (!year || !month) return null;
  return { month, year };
}

function parseStatementNumericValue(raw: string): { value: number; isNegative: boolean } | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const isNegative =
    trimmed.startsWith('-') ||
    trimmed.startsWith('(') ||
    /\bD$/i.test(trimmed);
  let numStr = trimmed.replace(/[^\d.,]/g, '');
  if (!numStr) return null;

  const lastComma = numStr.lastIndexOf(',');
  const lastDot = numStr.lastIndexOf('.');
  if (lastComma > lastDot) {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma && lastComma !== -1) {
    numStr = numStr.replace(/,/g, '');
  } else {
    numStr = numStr.replace(/,/g, '');
  }

  const parsed = parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  return { value: Math.round(parsed * 100) / 100, isNegative };
}

function splitCsvRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses OFX/QFX bank & credit card statement content into normalized rows.
 */
export function parseOFXContent(content: string): StatementRawLine[] {
  const lines: StatementRawLine[] = [];
  const blocks = content.split(/<STMTTRN>/i).slice(1);

  blocks.forEach((block, index) => {
    const endIdx = block.search(/<\/STMTTRN>/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;

    const getTag = (tag: string): string => {
      const m = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i').exec(body);
      return m ? m[1].trim() : '';
    };

    const rawDate = getTag('DTPOSTED');
    const rawAmt = getTag('TRNAMT');
    const rawName = getTag('MEMO') || getTag('NAME') || 'Lançamento';
    const trnType = getTag('TRNTYPE').toUpperCase();

    const parsedAmt = parseStatementNumericValue(rawAmt);
    const isoDate = normalizeStatementDate(rawDate);
    if (!parsedAmt || !isoDate || SKIP_SUMMARY_REGEX.test(rawName)) return;

    const cleanDesc = rawName.replace(/\s+/g, ' ').trim().slice(0, 70);
    const isPaymentCredit = /pagamento recebido|pagamento de fatura/i.test(cleanDesc);
    if (isPaymentCredit) return;

    const type: StatementRawLine['type'] =
      parsedAmt.isNegative || trnType === 'DEBIT' || trnType === 'PAYMENT'
        ? 'expense'
        : /estorno|reembolso|devol/i.test(cleanDesc)
        ? 'refund'
        : 'income';

    const cls = classifyMerchantDescription(cleanDesc);
    lines.push({
      id: `ofx-${index}-${isoDate}`,
      date: isoDate,
      description: cleanDesc,
      amount: parsedAmt.value,
      type,
      suggestedCategory: cls.category,
      suggestedIcon: cls.icon,
      isLikelySubscription: type === 'expense' && cls.isLikelySubscription,
    });
  });

  return lines;
}

/**
 * Parses CSV or TSV exported bank / credit card statement text (Nubank, Inter, Itaú, Bradesco, C6, XP).
 * When `mode === 'card_invoice'`, positive amounts are treated as credit card expenses unless marked as estorno/pagamento.
 */
export function parseCSVContent(
  content: string,
  options: { assumeCardInvoiceWhenUnsigned?: boolean; fallbackYear?: number } = {}
): StatementRawLine[] {
  const rawRows = content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawRows.length === 0) return [];

  // Detect delimiter from first 5 rows
  const sample = rawRows.slice(0, 5).join('\n');
  const semiCount = (sample.match(/;/g) || []).length;
  const tabCount = (sample.match(/\t/g) || []).length;
  const commaCount = (sample.match(/,/g) || []).length;
  const delimiter = tabCount > semiCount && tabCount > commaCount ? '\t' : semiCount >= commaCount ? ';' : ',';

  const parsedGrid = rawRows.map((row) => splitCsvRow(row, delimiter));

  // Find header row index
  let headerIdx = -1;
  let dateCol = -1;
  let descCol = -1;
  let amountCol = -1;

  for (let i = 0; i < Math.min(10, parsedGrid.length); i++) {
    const lowerCols = parsedGrid[i].map((c) => c.toLowerCase());
    const dIdx = lowerCols.findIndex((c) => /^(data|date|dt|lançamento|movimento)$/.test(c) || c.includes('data'));
    const aIdx = lowerCols.findIndex((c) => /(valor|amount|quantia|preço|preco|total)/.test(c));
    const descIdx = lowerCols.findIndex((c) => /(descri|t[ií]tulo|title|estabelecimento|hist[óo]rico|memo|lançamento|nome)/.test(c));
    if (dIdx >= 0 && aIdx >= 0) {
      headerIdx = i;
      dateCol = dIdx;
      amountCol = aIdx;
      descCol = descIdx >= 0 ? descIdx : lowerCols.findIndex((_, idx) => idx !== dIdx && idx !== aIdx);
      break;
    }
  }

  const metadataRows = headerIdx > 0 ? rawRows.slice(0, headerIdx) : rawRows.slice(0, 6);
  const inferredYearMatch = /(?<![.,\d])\b(20\d{2})\b(?![.,]\d)/.exec(metadataRows.join(' '));
  const resolvedFallbackYear =
    (inferredYearMatch ? parseInt(inferredYearMatch[1], 10) : undefined) ??
    options.fallbackYear ??
    new Date().getFullYear();

  const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
  const lines: StatementRawLine[] = [];

  for (let r = startRow; r < parsedGrid.length; r++) {
    const cols = parsedGrid[r];
    if (cols.length < 2) continue;

    let rowDate: string | null = null;
    let rowAmount: { value: number; isNegative: boolean } | null = null;
    let rowDesc = '';

    if (dateCol >= 0 && amountCol >= 0) {
      rowDate = normalizeStatementDate(cols[dateCol] || '', resolvedFallbackYear);
      rowAmount = parseStatementNumericValue(cols[amountCol] || '');
      rowDesc = (cols[descCol >= 0 ? descCol : 1] || '').trim();
    } else {
      // Heuristic column detection
      for (const cell of cols) {
        if (!rowDate) {
          const d = normalizeStatementDate(cell, resolvedFallbackYear);
          if (d) {
            rowDate = d;
            continue;
          }
        }
        const a = parseStatementNumericValue(cell);
        if (a && !rowAmount) {
          rowAmount = a;
          continue;
        }
        if (cell.length > rowDesc.length) {
          rowDesc = cell;
        }
      }
    }

    if (!rowDate || !rowAmount) continue;
    const cleanDesc = (rowDesc || 'Lançamento').replace(/\s+/g, ' ').trim().slice(0, 70);
    if (!cleanDesc || SKIP_SUMMARY_REGEX.test(cleanDesc)) continue;
    if (/pagamento recebido|pagamento de fatura/i.test(cleanDesc)) continue;

    const isRefund = /estorno|reembolso|devol|cashback/i.test(cleanDesc);
    const isExplicitIncome =
      !rowAmount.isNegative &&
      /\b(?:sal[aá]rio|proventos|remunera[çc][aã]o|rendimento|dividendos)\b|pix\s+recebido|transfer[eê]ncia\s+recebida/i.test(
        cleanDesc
      );
    const type: StatementRawLine['type'] = isRefund
      ? 'refund'
      : rowAmount.isNegative
      ? 'expense'
      : isExplicitIncome
      ? 'income'
      : options.assumeCardInvoiceWhenUnsigned
      ? 'expense'
      : 'income';

    const cls = classifyMerchantDescription(cleanDesc);
    lines.push({
      id: `csv-${r}-${rowDate}`,
      date: rowDate,
      description: cleanDesc,
      amount: rowAmount.value,
      type,
      suggestedCategory: cls.category,
      suggestedIcon: cls.icon,
      isLikelySubscription: type === 'expense' && cls.isLikelySubscription,
    });
  }

  return lines;
}

export function analyzeStatementLines(lines: StatementRawLine[]): StatementAnalysisReport {
  let totalSpent = 0;
  let totalIncome = 0;
  let expenseCount = 0;
  let dateFrom: string | null = null;
  let dateTo: string | null = null;

  const catTotals = new Map<string, { icon: string; total: number; count: number }>();
  const subsMap = new Map<string, DetectedSubscription>();

  for (const line of lines) {
    if (!dateFrom || line.date < dateFrom) dateFrom = line.date;
    if (!dateTo || line.date > dateTo) dateTo = line.date;

    if (line.type === 'income') {
      totalIncome += line.amount;
      continue;
    }
    if (line.type === 'refund') {
      totalSpent = Math.max(0, totalSpent - line.amount);
      continue;
    }

    totalSpent += line.amount;
    expenseCount += 1;

    const existing = catTotals.get(line.suggestedCategory) || {
      icon: line.suggestedIcon,
      total: 0,
      count: 0,
    };
    existing.total += line.amount;
    existing.count += 1;
    catTotals.set(line.suggestedCategory, existing);

    if (line.isLikelySubscription) {
      const subKey = line.description.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || line.description;
      if (!subsMap.has(subKey)) {
        subsMap.set(subKey, {
          name: line.description,
          amount: line.amount,
          annualCost: Math.round(line.amount * 12 * 100) / 100,
          date: line.date,
          icon: line.suggestedIcon,
        });
      }
    }
  }

  const categoriesBreakdown: StatementCategoryBreakdown[] = Array.from(catTotals.entries())
    .map(([name, info]) => ({
      name,
      icon: info.icon,
      total: Math.round(info.total * 100) / 100,
      percentage: totalSpent > 0 ? Math.round((info.total / totalSpent) * 100) : 0,
      count: info.count,
    }))
    .sort((a, b) => b.total - a.total);

  const subscriptions = Array.from(subsMap.values()).sort((a, b) => b.amount - a.amount);
  const subscriptionsMonthlyTotal = Math.round(
    subscriptions.reduce((sum, s) => sum + s.amount, 0) * 100
  ) / 100;

  return {
    lines,
    totalSpent: Math.round(totalSpent * 100) / 100,
    totalIncome: Math.round(totalIncome * 100) / 100,
    expenseCount,
    dateFrom,
    dateTo,
    topCategory: categoriesBreakdown[0] || null,
    categoriesBreakdown,
    subscriptions,
    subscriptionsMonthlyTotal,
  };
}

export function createSampleStatementLines(month: number, year: number): StatementRawLine[] {
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  const raw = [
    { date: `${ym}-02`, description: 'Smart Fit Academia', amount: 119.9, type: 'expense' as const },
    { date: `${ym}-03`, description: 'iFood *Burger Place', amount: 68.5, type: 'expense' as const },
    { date: `${ym}-04`, description: 'Supermercado Assaí', amount: 312.4, type: 'expense' as const },
    { date: `${ym}-05`, description: 'Netflix.com', amount: 55.9, type: 'expense' as const },
    { date: `${ym}-06`, description: 'Uber *Viagem Centro', amount: 29.8, type: 'expense' as const },
    { date: `${ym}-07`, description: 'Spotify Brasil', amount: 21.9, type: 'expense' as const },
    { date: `${ym}-08`, description: 'iFood *Japa Delivery', amount: 94.2, type: 'expense' as const },
    { date: `${ym}-09`, description: 'Drogasil Farmácia', amount: 64.0, type: 'expense' as const },
    { date: `${ym}-10`, description: 'Amazon Prime', amount: 19.9, type: 'expense' as const },
    { date: `${ym}-12`, description: 'Posto Shell Combustível', amount: 185.0, type: 'expense' as const },
    { date: `${ym}-14`, description: 'Disney Plus', amount: 43.9, type: 'expense' as const },
    { date: `${ym}-15`, description: 'Uber *Retorno Trabalho', amount: 34.9, type: 'expense' as const },
  ];

  return raw.map((item, idx) => {
    const cls = classifyMerchantDescription(item.description);
    return {
      id: `sample-${idx}`,
      ...item,
      suggestedCategory: cls.category,
      suggestedIcon: cls.icon,
      isLikelySubscription: cls.isLikelySubscription,
    };
  });
}
