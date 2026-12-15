export interface ParsedRaioxApiResponse {
  ok: boolean;
  data?: {
    reply?: string;
    statementMonth?: number;
    statementYear?: number;
    detectedCardName?: string;
    actions?: unknown[];
    error?: string;
    errorCode?: string;
  };
  errorMessage?: string;
}

/**
 * Safely parses responses from `/api/pila-chat` without crashing with
 * `SyntaxError: Unexpected token '<', "<!doctype ..."` if a gateway, CDN,
 * or static fallback returns HTML instead of JSON.
 */
export function parseRaioxApiResponse(
  status: number,
  ok: boolean,
  contentType: string,
  rawText: string
): ParsedRaioxApiResponse {
  const trimmed = (rawText || '').trim();
  const looksLikeHtml =
    /^\s*</.test(trimmed) ||
    /<!doctype\s+html/i.test(trimmed) ||
    contentType.toLowerCase().includes('text/html');

  if (trimmed && !looksLikeHtml) {
    try {
      const parsed = JSON.parse(trimmed) as {
        reply?: string;
        statementMonth?: number;
        statementYear?: number;
        detectedCardName?: string;
        actions?: unknown[];
        error?: string;
        errorCode?: string;
      };
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if (!ok) {
          return {
            ok: false,
            data: parsed,
            errorMessage:
              parsed.error ||
              'Não consegui analisar este arquivo com a IA agora. Tente novamente em instantes.',
          };
        }
        return { ok: true, data: parsed };
      }
    } catch {
      // Fall through to structured non-JSON error handling
    }
  }

  if (status === 413) {
    return {
      ok: false,
      errorMessage:
        'A imagem ou PDF ficou grande demais para envio. Tente recortar apenas a área dos lançamentos ou enviar CSV/OFX.',
    };
  }

  if (status === 502 || status === 503 || status === 504) {
    return {
      ok: false,
      errorMessage:
        'O servidor demorou para responder ao analisar o arquivo. Tente novamente em alguns segundos ou recorte a imagem.',
    };
  }

  if (looksLikeHtml) {
    return {
      ok: false,
      errorMessage:
        'O servidor da IA não respondeu em JSON nesta rota (retornou página HTML). Recarregue o app ou tente enviar um extrato CSV/OFX ou print menor.',
    };
  }

  return {
    ok: false,
    errorMessage: 'Não consegui ler a resposta da análise agora. Tente novamente em instantes.',
  };
}
