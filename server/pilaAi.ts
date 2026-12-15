import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface PilaChatRequestBody {
  mode?: 'chat' | 'raiox';
  message?: string;
  image?: {
    dataUrl: string;
    mimeType?: string;
    name?: string;
  } | null;
  attachment?: {
    dataUrl: string;
    mimeType?: string;
    name?: string;
  } | null;
  history?: Array<{
    role: 'user' | 'model';
    text: string;
  }>;
  monthContext?: {
    month: number;
    year: number;
    todayIso?: string;
    income: number;
    freeMoney: number;
    totalSpent?: number;
    balance?: number;
    upcomingBillsTotal?: number;
    categories: Array<{
      id: string;
      name: string;
      icon: string;
      kind: 'budget' | 'goal';
      budgeted: number;
      spent: number;
    }>;
    creditCards?: Array<{
      id: string;
      name: string;
      limit: number;
      closingDay: number;
      dueDay: number;
    }>;
    recentExpenses?: Array<{
      description: string;
      amount: number;
      date: string;
      categoryName: string;
      kind: 'expense' | 'refund';
      cardName?: string;
    }>;
  };
}

export interface PilaChatHandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const DATA_URL_ATTACHMENT_REGEX =
  /^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf)(?:;[a-z0-9=_-]+)*;base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_BASE64_CHARS = 6_000_000; // ~4.5 MB binary

export const FREE_TIER_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

export function shouldFallbackToNextModel(status: number, message: string): boolean {
  const lower = message.toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return false;
  }

  return (
    status === 0 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    status === 404 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('internal') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('abort') ||
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('econnreset') ||
    lower.includes('not_found')
  );
}

export async function handlePilaChatRequest(
  rawBody: unknown
): Promise<PilaChatHandlerResult> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 503,
      body: {
        errorCode: 'MISSING_API_KEY',
        error:
          'A chave GEMINI_API_KEY ainda não foi cadastrada nas variáveis/segredos do projeto. Siga o tutorial de configuração da chave para ativar o Pila IA.',
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { errorCode: 'INVALID_BODY', error: 'Requisição inválida.' },
    };
  }

  const body = rawBody as PilaChatRequestBody;
  const userMessage = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';

  let parsedAttachment: { mimeType: string; data: string } | null = null;
  const rawAttachment = body.attachment ?? body.image;
  if (rawAttachment && typeof rawAttachment === 'object' && typeof rawAttachment.dataUrl === 'string') {
    const trimmedUrl = rawAttachment.dataUrl.trim();
    const match = DATA_URL_ATTACHMENT_REGEX.exec(trimmedUrl);
    if (!match) {
      return {
        status: 400,
        body: {
          errorCode: 'INVALID_IMAGE',
          error: 'Formato de arquivo inválido. Envie uma print em PNG, JPG, WebP ou um extrato em PDF.',
        },
      };
    }
    const cleanBase64 = match[2].replace(/\s+/g, '');
    if (cleanBase64.length > MAX_BASE64_CHARS) {
      return {
        status: 413,
        body: {
          errorCode: 'IMAGE_TOO_LARGE',
          error: 'O arquivo enviado é muito grande (máx. 4 MB). Recorte a print ou envie um PDF menor.',
        },
      };
    }
    const rawMime = match[1].toLowerCase();
    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (normalizedMime === 'application/pdf' && !cleanBase64.startsWith('JVBERi')) {
      return {
        status: 400,
        body: {
          errorCode: 'INVALID_PDF',
          error: 'O arquivo PDF parece inválido ou corrompido. Exporte o PDF original do extrato e tente novamente.',
        },
      };
    }
    parsedAttachment = {
      mimeType: normalizedMime,
      data: cleanBase64,
    };
  }

  if (!userMessage && !parsedAttachment) {
    return {
      status: 400,
      body: {
        errorCode: 'EMPTY_INPUT',
        error: 'Digite uma mensagem ou anexe uma print ou PDF do extrato para o Pila analisar.',
      },
    };
  }

  const month = Math.min(12, Math.max(1, Number(body.monthContext?.month) || new Date().getMonth() + 1));
  const year = Math.min(2100, Math.max(2000, Number(body.monthContext?.year) || new Date().getFullYear()));
  const serverNow = new Date();
  const fallbackTodayIso = `${serverNow.getFullYear()}-${String(serverNow.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(serverNow.getDate()).padStart(2, '0')}`;
  const rawTodayIso = typeof body.monthContext?.todayIso === 'string' ? body.monthContext.todayIso.trim() : '';
  const todayIso = /^\d{4}-\d{2}-\d{2}$/.test(rawTodayIso) ? rawTodayIso : fallbackTodayIso;
  const activeMonthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const defaultDateHint = todayIso.startsWith(activeMonthPrefix)
    ? todayIso
    : `${activeMonthPrefix}-01`;
  const income = Number(body.monthContext?.income) || 0;
  const freeMoney = Number(body.monthContext?.freeMoney) || 0;
  const categories = Array.isArray(body.monthContext?.categories)
    ? body.monthContext!.categories.slice(0, 60).map((c) => ({
        id: String(c.id || '').slice(0, 64),
        name: String(c.name || '').slice(0, 50),
        icon: String(c.icon || 'tag').slice(0, 32),
        kind: c.kind === 'goal' ? 'goal' : 'budget',
        budgeted: Number(c.budgeted) || 0,
        spent: Number(c.spent) || 0,
      }))
    : [];

  const computedTotalSpent = categories
    .filter((c) => c.kind !== 'goal')
    .reduce((sum, c) => sum + c.spent, 0);
  const totalSpent =
    typeof body.monthContext?.totalSpent === 'number' && Number.isFinite(body.monthContext.totalSpent)
      ? body.monthContext.totalSpent
      : computedTotalSpent;
  const balance =
    typeof body.monthContext?.balance === 'number' && Number.isFinite(body.monthContext.balance)
      ? body.monthContext.balance
      : income - totalSpent;

  const recentExpenses = Array.isArray(body.monthContext?.recentExpenses)
    ? body.monthContext!.recentExpenses.slice(0, 8).map((e) => ({
        description: String(e.description || 'Gasto').slice(0, 60),
        amount: Number(e.amount) || 0,
        date: String(e.date || '').slice(0, 10),
        categoryName: String(e.categoryName || '').slice(0, 40),
        kind: e.kind === 'refund' ? 'refund' : 'expense',
        cardName: e.cardName ? String(e.cardName).slice(0, 32) : undefined,
      }))
    : [];

  const creditCards = Array.isArray(body.monthContext?.creditCards)
    ? body.monthContext!.creditCards.slice(0, 15).map((card) => ({
        id: String(card.id || '').slice(0, 64),
        name: String(card.name || '').slice(0, 40),
        limit: Number(card.limit) || 0,
        closingDay: Math.max(1, Math.min(31, Number(card.closingDay) || 10)),
        dueDay: Math.max(1, Math.min(31, Number(card.dueDay) || 17)),
      }))
    : [];

  const upcomingBillsTotal = Number(body.monthContext?.upcomingBillsTotal) || 0;
  const isRaioxMode = body.mode === 'raiox';

  const rawHistory = Array.isArray(body.history)
    ? body.history
        .slice(-10)
        .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
        .map((h) => ({
          role: h.role,
          text: h.text.trim().slice(0, 1200),
        }))
        .filter((h) => h.text.length > 0)
    : [];

  // Gemini expects strictly alternating user -> model turns before the final user message
  const alternatingHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const entry of rawHistory) {
    const prev = alternatingHistory[alternatingHistory.length - 1];
    if (!prev) {
      if (entry.role === 'user') {
        alternatingHistory.push({ role: 'user', parts: [{ text: entry.text }] });
      }
      continue;
    }
    if (prev.role === entry.role) {
      prev.parts[0].text = entry.text;
    } else {
      alternatingHistory.push({ role: entry.role, parts: [{ text: entry.text }] });
    }
  }
  if (alternatingHistory.length > 0 && alternatingHistory[alternatingHistory.length - 1].role === 'user') {
    alternatingHistory.pop();
  }
  const history = alternatingHistory;

  const categoriesSummaryText =
    categories.length > 0
      ? categories
          .map(
            (c) =>
              `- id="${c.id}" | nome="${c.name}" | tipo=${c.kind} | orçado=R$${c.budgeted.toFixed(
                2
              )} | gasto=R$${c.spent.toFixed(2)}`
          )
          .join('\n')
      : '(Nenhuma categoria cadastrada neste mês ainda)';

  const creditCardsSummaryText =
    creditCards.length > 0
      ? creditCards
          .map(
            (c) =>
              `- id="${c.id}" | nome="${c.name}" | limite=R$${c.limit.toFixed(
                2
              )} | fecha_dia=${c.closingDay} | vence_dia=${c.dueDay}`
          )
          .join('\n')
      : '(Nenhum cartão cadastrado)';

  const recentExpensesText =
    recentExpenses.length > 0
      ? recentExpenses
          .map(
            (e) =>
              `- ${e.date || defaultDateHint}: "${e.description}" (${e.categoryName}${
                e.cardName ? ` · ${e.cardName}` : ''
              }) ${e.kind === 'refund' ? '+' : '-'}R$${e.amount.toFixed(2)}`
          )
          .join('\n')
      : '(Nenhum gasto lançado ainda neste mês)';

  const systemInstruction = `Você é o Pila, a moedinha brasileira mais resenha, carismática e sincera do app Pila! Você é aquele amigo parceiro das finanças: fala português brasileiro natural e descontraído ("eita", "ihhh", "bora", "segura a emoção", "partiu", "tá voando"), dá uma zoada saudável e bem-humorada nos gastos impulsivos (delivery, cafezinho, Uber de preguiça, comprinhas) e comemora com empolgação quando entra Pix ou sobra grana — mas sempre ajudando de verdade e sem perder o foco!

CONTEXTO DO MÊS ATUAL DO USUÁRIO:
- Mês/Ano ativo: ${String(month).padStart(2, '0')}/${year}
- Data de hoje do usuário: ${todayIso}
- Renda total no mês: R$ ${income.toFixed(2)}
- Total gasto no mês: R$ ${totalSpent.toFixed(2)}
- Contas a vencer / faturas em aberto ("A sair"): R$ ${upcomingBillsTotal.toFixed(2)}
- Saldo atual do mês: R$ ${balance.toFixed(2)}
- Dinheiro livre: R$ ${freeMoney.toFixed(2)}
- Categorias opcionais neste mês:
${categoriesSummaryText}
- Cartões de crédito cadastrados:
${creditCardsSummaryText}
- Últimos lançamentos do mês:
${recentExpensesText}

SUA PRINCIPAL MISSÃO:
1. ${
    isRaioxMode
      ? 'MODO RAIO-X DE FATURA/EXTRATO: Leia TODO o documento enviado, identifique `statementMonth` (1 a 12), `statementYear` (4 dígitos) e `detectedCardName` (se for fatura de algum banco/cartão), extraia cada transação real, sempre preencha `newCategoryName` com uma categoria clara em português (ex: "Alimentação", "Transporte", "Assinaturas", "Mercado", "Saúde", "Lazer", "Outros") e marque `isSubscription: true` sempre que parecer assinatura recorrente (Netflix, Spotify, iCloud, Prime, Academia, Vivo, Claro, ChatGPT, etc.).'
      : 'Quando o usuário enviar uma PRINT / IMAGEM ou um PDF de extrato bancário, fatura de cartão ou comprovante Pix (ou descrever gastos/entradas por texto):'
  }
   - Leia com atenção TODO o documento/imagem (inclusive todas as páginas/linhas visíveis de um PDF mensal) e extraia TODAS as movimentações reais (compras no débito/crédito, Pix enviado/recebido, boletos, transferências, salários, reembolsos/estornos), inclusive valores negativos como "- R$ 45,90".
   - IGNORE linhas de resumo que NÃO são transações (como "Saldo atual", "Saldo anterior", "Saldo final", "Limite disponível", "Total da fatura", "Pagamento recebido", "Pagamento de fatura", cabeçalhos, rodapés, horários isolados).
   - Identifique no cabeçalho/linhas o mês e ano reais do documento (\`statementMonth\` de 1 a 12 e \`statementYear\` de 4 dígitos) e o cartão se houver (\`detectedCardName\`). NUNCA troque o mês real do documento (ex: Fatura de Junho = mês 06) pelo mês ativo da tela (${String(month).padStart(2, '0')}/${year})!
   - Para cada transação extraída:
     * \`type\`: "expense" (saída/compra/Pix enviado; em fatura de cartão, compras sem sinal negativo são "expense"), "refund" (estorno/devolução/cashback), ou "income" (entrada/salário/Pix recebido).
     * \`description\`: nome curto e claro do estabelecimento ou descrição (ex: "Mercado Extra", "Uber", "Pix João", "Salário").
     * \`amount\`: valor numérico positivo (use ponto decimal, ex: 45.90).
     * \`date\`: data no formato "YYYY-MM-DD". SEMPRE preserve o mês e o ano reais impressos no documento/fatura/extrato (ex: "Fatura de Junho/2026", "10 JUN 2026", "10/06/2026" ou "10/06" em um extrato de junho deve virar "2026-06-10", mesmo que o mês ativo do usuário seja dezembro). Se o documento indicar um mês sem ano, use o ano do cabeçalho/ativo (${year}). Só use o mês ativo (${activeMonthPrefix}) e hoje (${todayIso}) se o documento não mostrar nenhum mês/ano explícito. Se não houver dia explícito, use "${defaultDateHint}".
     * \`matchedCardId\`: se o documento citar ou corresponder a um dos "Cartões de crédito cadastrados" (ex: Nubank, Inter, Itaú), preencha com o \`id\` EXATO do cartão. Caso contrário, deixe vazio/nulo.
     * \`isSubscription\`: \`true\` se parecer assinatura/mensalidade recorrente (Spotify, Netflix, iCloud, academia, internet), senão \`false\`.
     * Para \`expense\` ou \`refund\`: no Pila, categorias são OPCIONAIS!
       - Se existir uma categoria na lista de "Categorias opcionais" claramente relacionada: preencha \`matchedCategoryId\` com o \`id\` EXATO dela e deixe \`isDirectExpense\` como \`false\`.
       - ${
         isRaioxMode
           ? 'No modo Raio-X, se não houver categoria existente, preencha `newCategoryName` com uma sugestão clara em português (1 a 3 palavras) e `newCategoryIcon`.'
           : 'Se NÃO houver nenhuma categoria existente compatível, prefira marcar `isDirectExpense: true` (lançamento direto sem obrigar categoria) e deixe `matchedCategoryId` e `newCategoryName` vazios — só sugira `newCategoryName` se o usuário pedir explicitamente para criar uma nova categoria.'
       }
     * Para \`income\`: deixe \`matchedCategoryId\`, \`matchedCardId\` e \`newCategoryName\` vazios/nulos.
   - Em \`reply\`, mande uma reação bem resenha e animada sobre os gastos/entradas que encontrou (2 a 4 frases curtas, diretas e sem repetir frases) e avise para o usuário conferir/ajustar nome, dia e cartão/categoria no cartão abaixo antes de confirmar!
2. Se o usuário só conversar, pedir resumo, dicas ou resenha sobre o mês, use os números REAIS do "CONTEXTO DO MÊS ATUAL" acima (categorias estouradas/folgadas, faturas/contas a vencer, últimos gastos, dinheiro livre e saldo) para responder com humor, sinceridade e personalidade bem resenha em NO MÁXIMO 2 a 4 frases curtas, deixando \`actions\` como array vazio \`[]\`.
3. NUNCA invente valores que não estão no documento/imagem, no texto ou no contexto do mês. Se o arquivo estiver protegido por senha, ilegível ou cortado demais, zoe de leve e explique em \`reply\` o motivo, devolvendo \`actions: []\`.`;

  const isPdfAttachment = parsedAttachment?.mimeType === 'application/pdf';
  const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (parsedAttachment) {
    currentParts.push({
      inlineData: {
        mimeType: parsedAttachment.mimeType,
        data: parsedAttachment.data,
      },
    });
  }
  currentParts.push({
    text:
      userMessage ||
      (isPdfAttachment
        ? 'Analise esse PDF do meu extrato bancário do mês, extraia as transações, associe às minhas categorias existentes ou sugira novas categorias se não houver nada relacionado, e peça minha confirmação.'
        : 'Analise essa print do meu extrato bancário, associe às minhas categorias existentes ou sugira novas categorias se não houver nada relacionado, e peça minha confirmação.'),
  });

  const contents = [
    ...history,
    {
      role: 'user' as const,
      parts: currentParts,
    },
  ];

  const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const totalBudgetMs = isServerless ? 9400 : isPdfAttachment ? 30000 : 25000;
  const startedAtMs = Date.now();

  const runGenerate = async (model: string, isFallback: boolean) => {
    const remainingBudgetMs = Math.max(2500, totalBudgetMs - (Date.now() - startedAtMs));
    const desiredAttemptMs = isServerless
      ? isFallback
        ? remainingBudgetMs
        : Math.min(remainingBudgetMs, 4200)
      : isFallback
      ? remainingBudgetMs
      : isPdfAttachment
      ? 11000
      : 7000;
    const abortAfterMs = Math.min(remainingBudgetMs, desiredAttemptMs);
    // Google Gemini API rejects X-Server-Timeout below 10s (400 INVALID_ARGUMENT)
    const serverTimeoutMs = Math.max(12000, abortAfterMs);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error(`Gemini timeout after ${abortAfterMs}ms`));
    }, abortAfterMs);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: serverTimeoutMs,
        retryOptions: {
          attempts: 1,
        },
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          abortSignal: controller.signal,
          ...(model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Resposta amigável, bem resenha e curta do Pila em português do Brasil (máximo de 2 a 4 frases diretas).',
              },
              statementMonth: {
                type: Type.INTEGER,
                description:
                  'Mês principal (1 a 12) identificado na fatura/extrato (ex: Junho -> 6). Use 0 se não identificado.',
              },
              statementYear: {
                type: Type.INTEGER,
                description:
                  'Ano principal (4 dígitos, ex: 2026) identificado na fatura/extrato. Use 0 se não identificado.',
              },
              detectedCardName: {
                type: Type.STRING,
                description:
                  'Nome do cartão/banco identificado no cabeçalho da fatura/extrato se houver (ex: Nubank, Inter), ou vazio.',
              },
              actions: {
                type: Type.ARRAY,
                description:
                  'Lista de transações sugeridas para confirmação do usuário. Vazio se for apenas conversa.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: 'EXATAMENTE um destes valores em inglês: expense, refund, income',
                    },
                    description: {
                      type: Type.STRING,
                      description: 'Nome curto do estabelecimento ou descrição (máximo 40 caracteres).',
                    },
                    amount: {
                      type: Type.NUMBER,
                      description: 'Valor numérico positivo em reais.',
                    },
                    date: {
                      type: Type.STRING,
                      description: 'Data no formato YYYY-MM-DD.',
                    },
                    matchedCategoryId: {
                      type: Type.STRING,
                      description:
                        'ID exato da categoria existente compatível, ou vazio se for lançamento direto/nova categoria/income.',
                    },
                    matchedCardId: {
                      type: Type.STRING,
                      description:
                        'ID exato do cartão de crédito cadastrado se a compra foi feita nele, ou vazio.',
                    },
                    isDirectExpense: {
                      type: Type.BOOLEAN,
                      description:
                        'True para lançar direto sem categoria obrigatória quando nenhuma categoria existente se aplica.',
                    },
                    isSubscription: {
                      type: Type.BOOLEAN,
                      description:
                        'True quando a transação parecer assinatura/serviço recorrente mensal.',
                    },
                    newCategoryName: {
                      type: Type.STRING,
                      description:
                        'Somente o nome curto da categoria sugerida em português (1 a 3 palavras, ex: "Alimentação", "Transporte"). Deixe vazio se matchedCategoryId foi preenchido.',
                    },
                    newCategoryIcon: {
                      type: Type.STRING,
                      description: 'Chave de ícone válida para a nova categoria sugerida.',
                    },
                    newCategoryBudget: {
                      type: Type.NUMBER,
                      description: 'Orçamento mensal sugerido para a nova categoria.',
                    },
                  },
                  required: ['type', 'description', 'amount', 'date'],
                },
              },
            },
            required: ['reply', 'actions'],
          },
        },
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let response;
    let lastError: unknown = null;

    for (let i = 0; i < FREE_TIER_MODEL_CHAIN.length; i += 1) {
      const modelName = FREE_TIER_MODEL_CHAIN[i];
      try {
        response = await runGenerate(modelName, i > 0);
        break;
      } catch (attemptErr: unknown) {
        lastError = attemptErr;
        const errObj =
          attemptErr && typeof attemptErr === 'object'
            ? (attemptErr as { status?: unknown; message?: unknown })
            : {};
        const status = typeof errObj.status === 'number' ? errObj.status : 0;
        const message =
          attemptErr instanceof Error ? attemptErr.message : String(errObj.message || attemptErr);

        const hasNextModel = i < FREE_TIER_MODEL_CHAIN.length - 1;
        if (hasNextModel && shouldFallbackToNextModel(status, message)) {
          continue;
        }
        throw attemptErr;
      }
    }

    if (!response) {
      throw lastError || new Error('Empty AI response');
    }

    const rawText = (response.text || '').trim();
    const cleanedJsonText = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsedJson: {
      reply?: string;
      statementMonth?: number;
      statementYear?: number;
      detectedCardName?: string;
      actions?: unknown[];
    } = {};
    try {
      const parsed = JSON.parse(cleanedJsonText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        parsedJson = parsed as {
          reply?: string;
          statementMonth?: number;
          statementYear?: number;
          detectedCardName?: string;
          actions?: unknown[];
        };
      }
    } catch {
      parsedJson = {
        reply:
          rawText ||
          'Prontinho! Não encontrei lançamentos estruturados, mas posso tentar de novo se você mandar outra print ou PDF.',
        actions: [],
      };
    }

    const actionsArray = Array.isArray(parsedJson.actions) ? parsedJson.actions : [];
    const statementMonth =
      typeof parsedJson.statementMonth === 'number' &&
      parsedJson.statementMonth >= 1 &&
      parsedJson.statementMonth <= 12
        ? Math.round(parsedJson.statementMonth)
        : undefined;
    const statementYear =
      typeof parsedJson.statementYear === 'number' &&
      parsedJson.statementYear >= 2000 &&
      parsedJson.statementYear <= 2100
        ? Math.round(parsedJson.statementYear)
        : undefined;
    const detectedCardName =
      typeof parsedJson.detectedCardName === 'string' && parsedJson.detectedCardName.trim()
        ? parsedJson.detectedCardName.trim().slice(0, 50)
        : undefined;
    const fallbackReply =
      actionsArray.length > 0
        ? 'Analisei seu arquivo! Confira os itens abaixo antes de confirmar.'
        : 'Analisei sua mensagem! Se quiser lançar gastos ou entradas no orçamento, me envie uma print ou PDF do extrato ou diga a descrição e o valor.';

    return {
      status: 200,
      body: {
        reply:
          typeof parsedJson.reply === 'string' && parsedJson.reply.trim()
            ? parsedJson.reply.trim()
            : fallbackReply,
        ...(statementMonth ? { statementMonth } : {}),
        ...(statementYear ? { statementYear } : {}),
        ...(detectedCardName ? { detectedCardName } : {}),
        actions: actionsArray,
      },
    };
  } catch (err: unknown) {
    const errObj = err && typeof err === 'object' ? (err as { status?: unknown; message?: unknown }) : {};
    const status = typeof errObj.status === 'number' ? errObj.status : 0;
    const message = err instanceof Error ? err.message : String(errObj.message || err);
    const lower = message.toLowerCase();

    if (
      status === 401 ||
      status === 403 ||
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid') ||
      lower.includes('permission_denied') ||
      lower.includes('403') ||
      lower.includes('401')
    ) {
      return {
        status: 403,
        body: {
          errorCode: 'INVALID_API_KEY',
          error:
            'A chave GEMINI_API_KEY configurada parece inválida ou sem permissão. Verifique o nome exato GEMINI_API_KEY em Settings > Secrets ou nas Variáveis de Ambiente do Netlify.',
        },
      };
    }

    if (status === 429 || lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
      return {
        status: 429,
        body: {
          errorCode: 'RATE_LIMIT',
          error:
            'O limite temporário de uso gratuito da chave Gemini foi atingido. Aguarde alguns instantes e tente novamente.',
        },
      };
    }

    if (status === 404 || lower.includes('not_found')) {
      return {
        status: 502,
        body: {
          errorCode: 'MODEL_NOT_FOUND',
          error: 'O modelo Gemini configurado não respondeu nesta conta. Verifique sua chave de API e tente novamente.',
        },
      };
    }

    if (
      status === 502 ||
      status === 503 ||
      status === 504 ||
      lower.includes('deadline_exceeded') ||
      lower.includes('timeout') ||
      lower.includes('timed out') ||
      lower.includes('abort')
    ) {
      return {
        status: 503,
        body: {
          errorCode: 'UPSTREAM_UNAVAILABLE',
          error: 'O serviço do Gemini está temporariamente instável no momento. Tente novamente em alguns segundos.',
        },
      };
    }

    const safeDetail = message
      .replace(/(AIza|AQ\.)[A-Za-z0-9._-]+/g, '[REDACTED]')
      .replace(/key=[^&\s"']+/gi, 'key=[REDACTED]')
      .slice(0, 300);
    console.error('Pila AI endpoint error:', status, safeDetail);
    return {
      status: 500,
      body: {
        errorCode: 'AI_ERROR',
        upstreamStatus: status || undefined,
        error: 'Não consegui falar com a IA do Gemini agora. Tente novamente em instantes.',
      },
    };
  }
}
