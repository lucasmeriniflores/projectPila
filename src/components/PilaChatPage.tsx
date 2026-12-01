import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderPlus,
  ImagePlus,
  Paperclip,
  SquarePen,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Category, MonthData } from '../types/finance';
import {
  ChatAttachmentPayload,
  formatFileSizeLabel,
  isImageFile,
  isPdfFile,
  MAX_PDF_BYTES,
  normalizePdfDataUrl,
} from '../utils/attachmentUtils';
import { formatBRL, MONTH_NAMES } from '../utils/finance';
import { PilaContextInput } from '../utils/pilaBehavior';
import {
  ApplyPilaActionsResult,
  buildPilaChatMonthContext,
  formatLocalIsoDate,
  normalizePilaProposedActions,
  PilaProposedAction,
  RawGeminiActionInput,
} from '../utils/pilaChatActions';
import { CategoryIcon } from './CategoryIcon';
import { PilaHeaderCompanion } from './PilaHeaderCompanion';
import { PilaMascot } from './PilaMascot';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachmentPreview?: {
    kind: 'image' | 'pdf';
    dataUrl?: string;
    name: string;
    sizeBytes?: number;
  };
  actions?: PilaProposedAction[];
  actionStatus?: 'pending' | 'confirmed' | 'cancelled';
  appliedSummary?: ApplyPilaActionsResult;
  isError?: boolean;
  retryPayload?: {
    text: string;
    attachment: ChatAttachmentPayload | null;
  };
}

interface PilaChatPageProps {
  monthData: MonthData;
  freeMoney: number;
  pilaContext: PilaContextInput;
  animationsEnabled?: boolean;
  isActive?: boolean;
  visitKey?: number;
  onBackToApp: () => void;
  onConfirmActions: (actions: PilaProposedAction[]) => ApplyPilaActionsResult;
}

const PilaChatPageComponent: React.FC<PilaChatPageProps> = ({
  monthData,
  freeMoney,
  pilaContext,
  animationsEnabled = true,
  isActive = true,
  visitKey = 0,
  onBackToApp,
  onConfirmActions,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [attachedFile, setAttachedFile] = useState<ChatAttachmentPayload | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const existingCategories: Category[] = monthData.categories || [];
  const monthLabel = `${MONTH_NAMES[monthData.month - 1]} ${monthData.year}`;
  const shortMonthLabel = `${MONTH_NAMES[monthData.month - 1].slice(0, 3)}/${monthData.year}`;
  const todayIso = formatLocalIsoDate();
  const monthDayOptions = useMemo(() => {
    const paddedMonth = String(monthData.month).padStart(2, '0');
    const daysCount = new Date(monthData.year, monthData.month, 0).getDate();
    return Array.from({ length: daysCount }, (_, idx) => {
      const dayStr = String(idx + 1).padStart(2, '0');
      const iso = `${monthData.year}-${paddedMonth}-${dayStr}`;
      return {
        iso,
        label: iso === todayIso ? `${dayStr}/${paddedMonth} (Hoje)` : `${dayStr}/${paddedMonth}`,
      };
    });
  }, [monthData.year, monthData.month, todayIso]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: animationsEnabled ? 'smooth' : 'auto' });
  }, [messages.length, isSending, animationsEnabled]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!inputText) {
      el.style.height = '36px';
      return;
    }
    el.style.height = '36px';
    el.style.height = `${Math.min(144, Math.max(36, el.scrollHeight))}px`;
  }, [inputText]);

  const handleSelectFile = async (file: File) => {
    setAttachmentError('');

    if (isPdfFile(file)) {
      if (file.size > MAX_PDF_BYTES) {
        setAttachmentError(
          'O PDF selecionado passa de 4 MB. Exporte um extrato menor ou de apenas um mês.'
        );
        return;
      }
      try {
        const rawDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Falha ao ler o arquivo PDF selecionado.'));
          reader.readAsDataURL(file);
        });
        const normalizedPdf = normalizePdfDataUrl(rawDataUrl);
        if (!normalizedPdf) {
          setAttachmentError(
            'Não foi possível validar esse PDF. Verifique se o arquivo não está corrompido.'
          );
          return;
        }
        setAttachedFile({
          kind: 'pdf',
          dataUrl: normalizedPdf,
          mimeType: 'application/pdf',
          name: file.name || 'extrato.pdf',
          sizeBytes: file.size,
        });
      } catch (err) {
        setAttachmentError(
          err instanceof Error ? err.message : 'Não foi possível preparar esse PDF.'
        );
      }
      return;
    }

    if (!isImageFile(file)) {
      setAttachmentError('Selecione uma imagem (PNG, JPG, WebP) ou um extrato em PDF.');
      return;
    }

    try {
      const { compressReceiptImageToDataUrl } = await import('../utils/imageCompression');
      const compressed = await compressReceiptImageToDataUrl(file);
      setAttachedFile({
        kind: 'image',
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
        name: file.name || 'extrato.webp',
        sizeBytes: file.size,
      });
    } catch (err) {
      setAttachmentError(
        err instanceof Error ? err.message : 'Não foi possível preparar essa imagem.'
      );
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      await handleSelectFile(file);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const fileItem = items.find(
      (item) => item.type.startsWith('image/') || item.type === 'application/pdf'
    );
    if (fileItem) {
      const file = fileItem.getAsFile();
      if (file) {
        e.preventDefault();
        await handleSelectFile(file);
      }
    }
  };

  const handleSend = async (
    overrideText?: string,
    overrideAttachment?: ChatAttachmentPayload | null
  ) => {
    if (isSending) return;

    const trimmedText = (overrideText !== undefined ? overrideText : inputText).trim();
    const attachmentToSend =
      overrideAttachment !== undefined
        ? overrideAttachment
        : overrideText !== undefined
        ? null
        : attachedFile;

    if (!trimmedText && !attachmentToSend) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text:
        trimmedText ||
        (attachmentToSend?.kind === 'pdf'
          ? 'Analise esse PDF do meu extrato bancário do mês.'
          : 'Analise essa print do meu extrato bancário.'),
      attachmentPreview: attachmentToSend
        ? {
            kind: attachmentToSend.kind,
            dataUrl: attachmentToSend.kind === 'image' ? attachmentToSend.dataUrl : undefined,
            name: attachmentToSend.name,
            sizeBytes: attachmentToSend.sizeBytes,
          }
        : undefined,
    };

    const historyForApi = messages
      .filter((m) => !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined && overrideAttachment === undefined) {
      setInputText('');
      setAttachedFile(null);
    }
    setAttachmentError('');
    setIsSending(true);

    try {
      const monthContext = buildPilaChatMonthContext(monthData, freeMoney);
      const payloadJson = JSON.stringify({
        message: trimmedText,
        attachment: attachmentToSend
          ? {
              dataUrl: attachmentToSend.dataUrl,
              mimeType: attachmentToSend.mimeType,
              name: attachmentToSend.name,
            }
          : null,
        history: historyForApi,
        monthContext,
      });

      const postChat = () =>
        fetch('/api/pila-chat', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: payloadJson,
        });

      let response = await postChat();
      let rawBody = await response.text();
      let data: {
        reply?: string;
        actions?: RawGeminiActionInput[];
        error?: string;
      } | null = null;

      const tryParseJson = (text: string) => {
        try {
          const parsed = JSON.parse(text);
          if (parsed && typeof parsed === 'object') {
            return parsed as {
              reply?: string;
              actions?: RawGeminiActionInput[];
              error?: string;
            };
          }
        } catch {
          return null;
        }
        return null;
      };

      data = tryParseJson(rawBody);

      if (!data || response.status === 502 || response.status === 504) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        response = await postChat();
        rawBody = await response.text();
        data = tryParseJson(rawBody);
      }

      const retryPayload = {
        text: trimmedText,
        attachment: attachmentToSend,
      };

      if (!data) {
        const trimmedLower = rawBody.trim().toLowerCase();
        const isHtmlResponse =
          trimmedLower.startsWith('<!doctype') || trimmedLower.startsWith('<html');
        const titleMatch = /<title>([^<]+)<\/title>/i.exec(rawBody);
        const pageTitle = titleMatch ? titleMatch[1].trim() : '';
        let nonJsonError: string;

        if (response.status === 413) {
          nonJsonError =
            'O arquivo enviado ficou pesado demais para o servidor. Recorte a print ou envie um PDF menor.';
        } else if (response.status === 502 || response.status === 503 || response.status === 504) {
          nonJsonError = `O servidor da IA demorou ou oscilou ao responder (HTTP ${response.status}). Tente novamente em alguns segundos.`;
        } else if (response.status === 404) {
          nonJsonError =
            'A rota /api/pila-chat não foi encontrada neste servidor. Verifique se o backend ou as Netlify Functions estão ativos.';
        } else if (isHtmlResponse) {
          nonJsonError = `O servidor retornou uma página HTML${
            pageTitle ? ` ("${pageTitle}")` : ''
          } em vez da API do Pila IA (HTTP ${response.status}). Recarregue a página e confirme se o backend está ativo com a chave GEMINI_API_KEY.`;
        } else {
          nonJsonError = `O servidor do Pila IA não retornou uma resposta JSON válida (HTTP ${response.status}). Recarregue a página e tente novamente.`;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: nonJsonError,
            isError: true,
            retryPayload,
          },
        ]);
        return;
      }

      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Não consegui processar sua solicitação agora. Verifique a chave de API e tente novamente.',
            isError: true,
            retryPayload,
          },
        ]);
        return;
      }

      const normalizedActions = normalizePilaProposedActions(
        data.actions,
        existingCategories,
        monthData.month,
        monthData.year
      );

      let replyText = (data.reply || '').trim();
      if (!replyText) {
        replyText =
          normalizedActions.length > 0
            ? 'Prontinho! Confira os itens encontrados abaixo antes de confirmar.'
            : 'Não encontrei lançamentos estruturados nesta mensagem. Se enviou uma print ou PDF, confirme se o arquivo está legível ou me diga o gasto por texto.';
      } else if (
        normalizedActions.length === 0 &&
        (attachmentToSend || /\b(abaixo|confirmar abaixo|itens abaixo|card abaixo)\b/i.test(replyText))
      ) {
        replyText = `${replyText}\n\n(Não consegui extrair valores numéricos prontos para o cartão de confirmação — envie uma print mais próxima dos valores, um PDF desbloqueado ou digite o valor e a descrição.)`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          actions: normalizedActions.length > 0 ? normalizedActions : undefined,
          actionStatus: normalizedActions.length > 0 ? 'pending' : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Sem conexão com o servidor do Pila IA no momento. Verifique sua internet e tente novamente.',
          isError: true,
          retryPayload: {
            text: trimmedText,
            attachment: attachmentToSend,
          },
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleActionSelected = (msgId: string, actionId: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.actionStatus !== 'pending' || !m.actions) return m;
        return {
          ...m,
          actions: m.actions.map((a) =>
            a.id === actionId ? { ...a, selected: !a.selected } : a
          ),
        };
      })
    );
  };

  const handleChangeActionCategory = (
    msgId: string,
    actionId: string,
    selectionValue: string
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.actionStatus !== 'pending' || !m.actions) return m;
        return {
          ...m,
          actions: m.actions.map((a) => {
            if (a.id !== actionId) return a;
            if (selectionValue === '__new__') {
              return {
                ...a,
                targetCategoryId: undefined,
                proposedCategoryName: a.proposedCategoryName || 'Nova Categoria',
              };
            }
            return {
              ...a,
              targetCategoryId: selectionValue,
            };
          }),
        };
      })
    );
  };

  const handleChangeActionDate = (
    msgId: string,
    actionId: string,
    nextDate: string
  ) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.actionStatus !== 'pending' || !m.actions) return m;
        return {
          ...m,
          actions: m.actions.map((a) =>
            a.id === actionId ? { ...a, date: nextDate } : a
          ),
        };
      })
    );
  };

  const handleChangeActionDescription = (
    msgId: string,
    actionId: string,
    nextDescription: string
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.actionStatus !== 'pending' || !m.actions) return m;
        return {
          ...m,
          actions: m.actions.map((a) =>
            a.id === actionId ? { ...a, description: nextDescription.slice(0, 80) } : a
          ),
        };
      })
    );
  };

  const handleConfirmCard = (msgId: string) => {
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg || !targetMsg.actions || targetMsg.actionStatus !== 'pending') return;

    const result = onConfirmActions(targetMsg.actions);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actionStatus: 'confirmed',
              appliedSummary: result,
            }
          : m
      )
    );
  };

  const handleCancelCard = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionStatus: 'cancelled' } : m))
    );
  };

  const handleNewChat = () => {
    setMessages([]);
    setInputText('');
    setAttachedFile(null);
    setAttachmentError('');
  };

  const formatShortDate = (iso: string) => {
    const parts = iso.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
    return iso;
  };

  return (
    <div
      data-testid="pila-chat-page"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) {
          await handleSelectFile(file);
        }
      }}
      className="min-h-screen min-h-[100dvh] bg-[#fafafa] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans"
    >
      {/* Top Minimal Sticky Header */}
      <header className="sticky top-0 z-30 h-14 bg-[#fafafa]/95 dark:bg-[#09090b]/95 backdrop-blur-sm border-b border-zinc-200/60 dark:border-white/[0.06] px-4">
        <div className="max-w-3xl mx-auto h-full grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex items-center justify-start min-w-0">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap font-display">
              <span className="sm:hidden">{shortMonthLabel}</span>
              <span className="hidden sm:inline">{monthLabel}</span>
            </span>
          </div>

          <div className="justify-self-center">
            <PilaHeaderCompanion
              context={pilaContext}
              animationsEnabled={animationsEnabled}
              paused={!isActive}
              showWordmark
              activePage="chat"
              onTogglePage={onBackToApp}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleNewChat}
              disabled={messages.length === 0 && !attachedFile}
              aria-label="Nova conversa"
              title="Iniciar nova conversa"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              <SquarePen className="w-4 h-4 stroke-[1.9]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Conversation Stream */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 flex flex-col">
        {messages.length === 0 ? (
          <motion.div
            key={`chat-empty-${visitKey}`}
            initial={animationsEnabled ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 flex flex-col items-center justify-center text-center py-12 px-2 space-y-6"
          >
            <div className="flex flex-col items-center gap-3.5">
              <PilaMascot
                size={56}
                mood="happy"
                animationsEnabled={animationsEnabled}
                paused={!isActive}
                interactive
                ariaLabel="Pila pronto para conversar"
              />
              <div className="space-y-1.5 max-w-sm">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-white font-display">
                  Como posso ajudar?
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Envie uma print, PDF de extrato ou pergunte qualquer coisa sobre o seu mês.
                </p>
              </div>
            </div>

            <div className="w-full max-w-md space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full px-4 py-3.5 rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.15] text-left flex items-center gap-3 transition cursor-pointer active:scale-[0.99]"
              >
                <span className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ImagePlus className="w-4 h-4 stroke-[2]" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white block font-display">
                    Anexar print ou PDF do extrato
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                    Leio lançamentos e peço confirmação antes de salvar
                  </span>
                </div>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSend('Como está meu orçamento deste mês?')}
                  className="px-4 py-3 rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.15] text-left transition cursor-pointer active:scale-[0.99]"
                >
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 block font-display">
                    Resumo do mês
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mt-0.5 truncate">
                    Dinheiro livre
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSend('Me dê 3 dicas rápidas para economizar com base nas minhas categorias.')}
                  className="px-4 py-3 rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.15] text-left transition cursor-pointer active:scale-[0.99]"
                >
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 block font-display">
                    Dicas de economia
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mt-0.5 truncate">
                    Onde economizar
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="py-6 space-y-6">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                      {msg.attachmentPreview?.kind === 'image' && msg.attachmentPreview.dataUrl && (
                        <div className="rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#101013] ml-auto w-fit max-w-[220px]">
                          <img
                            src={msg.attachmentPreview.dataUrl}
                            alt="Print do extrato enviada"
                            className="w-full max-h-60 object-contain"
                          />
                        </div>
                      )}
                      {msg.attachmentPreview?.kind === 'pdf' && (
                        <div className="ml-auto w-fit max-w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#101013]">
                          <span className="w-8 h-8 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 stroke-[2]" />
                          </span>
                          <div className="min-w-0 text-left">
                            <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[190px]">
                              {msg.attachmentPreview.name}
                            </span>
                            <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                              PDF{msg.attachmentPreview.sizeBytes ? ` · ${formatFileSizeLabel(msg.attachmentPreview.sizeBytes)}` : ''}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="rounded-3xl bg-zinc-900 text-white dark:bg-[#1e1e26] dark:text-zinc-100 px-4 py-2.5 text-sm leading-relaxed">
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                    </div>
                  </div>
                );
              }

              const pendingSelectedCount =
                msg.actions?.filter((a) => a.selected).length || 0;

              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="shrink-0 mt-0.5">
                    <PilaMascot
                      size={28}
                      mood={msg.isError ? 'concerned' : 'happy'}
                      animationsEnabled={animationsEnabled}
                      paused={!isActive}
                      ariaLabel="Pila"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    {msg.isError ? (
                      <div className="rounded-2xl bg-rose-50/80 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/20 p-3.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200 space-y-2.5">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                          <p className="leading-relaxed">{msg.text}</p>
                        </div>
                        {msg.retryPayload && (
                          <button
                            type="button"
                            disabled={isSending}
                            onClick={() =>
                              handleSend(msg.retryPayload!.text, msg.retryPayload!.attachment)
                            }
                            className="ml-6 px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-45"
                          >
                            Tentar novamente
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm text-zinc-800 dark:text-zinc-100 leading-relaxed whitespace-pre-wrap break-words pt-0.5">
                        {msg.text}
                      </div>
                    )}

                    {/* Clean Hairline Confirmation Card */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div
                        data-testid="pila-action-confirmation-card"
                        className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden divide-y divide-zinc-200/60 dark:divide-white/[0.06]"
                      >
                        <div className="px-4 py-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-display">
                            Revisar e confirmar · {shortMonthLabel}
                          </span>
                          <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 font-display tabular-nums">
                            {msg.actions.length} {msg.actions.length === 1 ? 'item' : 'itens'}
                          </span>
                        </div>

                        <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                          {msg.actions.map((action, actionIdx) => {
                            const isPending = msg.actionStatus === 'pending';
                            const isIncomeOrRefund =
                              action.type === 'income' || action.type === 'refund';
                            const matchedCategory = action.targetCategoryId
                              ? existingCategories.find(
                                  (c) => c.id === action.targetCategoryId
                                )
                              : undefined;
                            const willCreateNew =
                              action.type !== 'income' && !matchedCategory;

                            return (
                              <div
                                key={action.id}
                                className={`p-4 space-y-3 transition-opacity ${
                                  action.selected ? 'opacity-100' : 'opacity-45'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <button
                                      type="button"
                                      disabled={!isPending}
                                      onClick={() =>
                                        handleToggleActionSelected(msg.id, action.id)
                                      }
                                      aria-label={`Selecionar ${action.description || `item ${actionIdx + 1}`}`}
                                      aria-pressed={action.selected}
                                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer disabled:cursor-default ${
                                        action.selected
                                          ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-zinc-950'
                                          : 'border-zinc-300 dark:border-zinc-600 bg-transparent'
                                      }`}
                                    >
                                      {action.selected && (
                                        <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                                      )}
                                    </button>

                                    <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                                      <span
                                        className={`font-semibold uppercase tracking-wide ${
                                          action.type === 'income'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : action.type === 'refund'
                                            ? 'text-cyan-600 dark:text-cyan-400'
                                            : 'text-rose-600 dark:text-rose-400'
                                        }`}
                                      >
                                        {action.type === 'income'
                                          ? 'Entrada'
                                          : action.type === 'refund'
                                          ? 'Reembolso'
                                          : 'Gasto'}
                                      </span>
                                      <span className="text-zinc-400 dark:text-zinc-500 tabular-nums">
                                        · {formatShortDate(action.date)}
                                      </span>
                                    </div>
                                  </div>

                                  <span
                                    className={`text-sm font-bold font-display tabular-nums shrink-0 ${
                                      isIncomeOrRefund
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {isIncomeOrRefund ? '+ ' : '- '}
                                    {formatBRL(action.amount)}
                                  </span>
                                </div>

                                {isPending ? (
                                  <div className="space-y-2.5">
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`name-${action.id}`}
                                        className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-0.5"
                                      >
                                        Nome
                                      </label>
                                      <input
                                        id={`name-${action.id}`}
                                        type="text"
                                        aria-label={`Nome para item ${actionIdx + 1}`}
                                        value={action.description}
                                        onChange={(e) =>
                                          handleChangeActionDescription(
                                            msg.id,
                                            action.id,
                                            e.target.value
                                          )
                                        }
                                        placeholder="Descrição do lançamento"
                                        className="w-full h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] px-3 text-sm font-medium text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition"
                                      />
                                    </div>

                                    <div
                                      className={`grid gap-2.5 ${
                                        action.type !== 'income'
                                          ? 'grid-cols-[112px_1fr] sm:grid-cols-[148px_1fr]'
                                          : 'grid-cols-1'
                                      }`}
                                    >
                                      <div className="space-y-1 min-w-0">
                                        <label
                                          htmlFor={`day-${action.id}`}
                                          className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-0.5"
                                        >
                                          <CalendarDays className="w-3 h-3 shrink-0" />
                                          <span>Dia</span>
                                        </label>
                                        <div className="relative flex items-center h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] focus-within:border-zinc-900 dark:focus-within:border-white transition">
                                          <select
                                            id={`day-${action.id}`}
                                            aria-label={`Dia para item ${actionIdx + 1}`}
                                            value={action.date}
                                            onChange={(e) =>
                                              handleChangeActionDate(
                                                msg.id,
                                                action.id,
                                                e.target.value
                                              )
                                            }
                                            className="appearance-none w-full h-full bg-transparent pl-3 pr-7 text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none cursor-pointer"
                                          >
                                            {!monthDayOptions.some((d) => d.iso === action.date) && (
                                              <option
                                                value={action.date}
                                                className="bg-white dark:bg-[#14141a] text-zinc-900 dark:text-zinc-100"
                                              >
                                                {formatShortDate(action.date)}
                                              </option>
                                            )}
                                            {monthDayOptions.map((opt) => (
                                              <option
                                                key={opt.iso}
                                                value={opt.iso}
                                                className="bg-white dark:bg-[#14141a] text-zinc-900 dark:text-zinc-100"
                                              >
                                                {opt.label}
                                              </option>
                                            ))}
                                          </select>
                                          <ChevronDown className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-2" />
                                        </div>
                                      </div>

                                      {action.type !== 'income' && (
                                        <div className="space-y-1 min-w-0">
                                          <label
                                            htmlFor={`cat-${action.id}`}
                                            className="flex items-center gap-1 text-[11px] font-medium px-0.5 truncate"
                                          >
                                            {willCreateNew ? (
                                              <>
                                                <FolderPlus className="w-3 h-3 text-amber-500 shrink-0" />
                                                <span className="text-amber-600 dark:text-amber-400 truncate">
                                                  Nova categoria
                                                </span>
                                              </>
                                            ) : (
                                              <>
                                                <CategoryIcon
                                                  name={matchedCategory?.icon || 'tag'}
                                                  className="w-3 h-3 text-zinc-500 dark:text-zinc-400 shrink-0"
                                                />
                                                <span className="text-zinc-500 dark:text-zinc-400 truncate">
                                                  Categoria
                                                </span>
                                              </>
                                            )}
                                          </label>
                                          <div className="relative flex items-center h-10 rounded-xl bg-zinc-50 dark:bg-[#09090c] border border-zinc-200 dark:border-white/[0.08] focus-within:border-zinc-900 dark:focus-within:border-white transition">
                                            <select
                                              id={`cat-${action.id}`}
                                              aria-label={`Categoria para item ${actionIdx + 1}`}
                                              value={action.targetCategoryId || '__new__'}
                                              onChange={(e) =>
                                                handleChangeActionCategory(
                                                  msg.id,
                                                  action.id,
                                                  e.target.value
                                                )
                                              }
                                              className="appearance-none w-full h-full bg-transparent pl-3 pr-7 text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate focus:outline-none cursor-pointer"
                                            >
                                              {(action.proposedCategoryName || !action.targetCategoryId) && (
                                                <option
                                                  value="__new__"
                                                  className="bg-white dark:bg-[#14141a] text-zinc-900 dark:text-zinc-100"
                                                >
                                                  Nova: {action.proposedCategoryName || 'Outros Gastos'}
                                                </option>
                                              )}
                                              {existingCategories.map((cat) => (
                                                <option
                                                  key={cat.id}
                                                  value={cat.id}
                                                  className="bg-white dark:bg-[#14141a] text-zinc-900 dark:text-zinc-100"
                                                >
                                                  {cat.name}
                                                </option>
                                              ))}
                                            </select>
                                            <ChevronDown className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-2" />
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                      {action.description || 'Lançamento'}
                                    </span>
                                    {action.type !== 'income' && (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                                        <CategoryIcon
                                          name={matchedCategory?.icon || 'tag'}
                                          className="w-3 h-3"
                                        />
                                        <span>
                                          {matchedCategory?.name ||
                                            action.proposedCategoryName ||
                                            'Outros Gastos'}
                                        </span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="px-4 py-3">
                          {msg.actionStatus === 'pending' && (
                            <div className="grid grid-cols-[auto_1fr] sm:flex sm:items-center sm:justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleCancelCard(msg.id)}
                                className="h-9 px-4 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 text-xs font-semibold transition cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={pendingSelectedCount === 0}
                                onClick={() => handleConfirmCard(msg.id)}
                                className="h-9 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none"
                              >
                                <CheckCircle2 className="w-4 h-4 stroke-[2.25]" />
                                <span>
                                  Confirmar e lançar ({pendingSelectedCount})
                                </span>
                              </button>
                            </div>
                          )}

                          {msg.actionStatus === 'confirmed' && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>
                                  Lançado!{' '}
                                  {msg.appliedSummary
                                    ? [
                                        msg.appliedSummary.createdCategoriesCount > 0
                                          ? `${msg.appliedSummary.createdCategoriesCount} nova(s) cat.`
                                          : '',
                                        msg.appliedSummary.addedExpensesCount > 0
                                          ? `${msg.appliedSummary.addedExpensesCount} gasto(s)`
                                          : '',
                                        msg.appliedSummary.addedIncomesCount > 0
                                          ? `${msg.appliedSummary.addedIncomesCount} entrada(s)`
                                          : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')
                                    : ''}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={onBackToApp}
                                className="text-xs font-semibold text-zinc-900 dark:text-white underline underline-offset-2 hover:opacity-80 cursor-pointer"
                              >
                                Ver no Orçamento
                              </button>
                            </div>
                          )}

                          {msg.actionStatus === 'cancelled' && (
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              Cancelado — nada foi lançado.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5">
                  <PilaMascot
                    size={28}
                    mood="thinking"
                    animationsEnabled={animationsEnabled}
                    paused={!isActive}
                    ariaLabel="Pila pensando"
                  />
                </div>
                <div className="pt-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce"
                    style={{ animationDelay: '120ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce"
                    style={{ animationDelay: '240ms' }}
                  />
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 ml-1.5">
                    Analisando com o Pila...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Bottom Floating Pill Composer */}
      <footer className="sticky bottom-0 z-20 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))] px-4 bg-gradient-to-t from-[#fafafa] via-[#fafafa]/95 to-transparent dark:from-[#09090b] dark:via-[#09090b]/95">
        <div className="max-w-2xl mx-auto">
          {attachmentError && (
            <p className="mb-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/12 text-[11px] font-medium text-rose-700 dark:text-rose-300">
              {attachmentError}
            </p>
          )}

          <div
            className={`rounded-[26px] bg-white dark:bg-[#121216] border transition-colors shadow-[0_6px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.5)] px-3 py-2 ${
              isDraggingOver
                ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                : 'border-zinc-200/80 dark:border-white/[0.09]'
            }`}
          >
            {attachedFile && (
              <div className="mb-2 flex items-center gap-2 p-1.5 rounded-2xl bg-zinc-100/90 dark:bg-white/[0.06] w-fit max-w-full">
                {attachedFile.kind === 'image' ? (
                  <img
                    src={attachedFile.dataUrl}
                    alt="Prévia do extrato anexado"
                    className="w-9 h-9 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <span
                    aria-label="PDF do extrato anexado"
                    className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0"
                  >
                    <FileText className="w-4 h-4 stroke-[2]" />
                  </span>
                )}
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-zinc-800 dark:text-zinc-100 truncate max-w-[175px]">
                    {attachedFile.name}
                  </span>
                  {attachedFile.kind === 'pdf' && (
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                      PDF{attachedFile.sizeBytes ? ` · ${formatFileSizeLabel(attachedFile.sizeBytes)}` : ''}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  aria-label="Remover arquivo anexado"
                  className="p-1 rounded-full text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-white/[0.1] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,application/pdf"
                onChange={handleFileInputChange}
                className="hidden"
                aria-label="Selecionar print ou PDF do extrato bancário"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Anexar print ou PDF do extrato"
                title="Anexar print ou PDF do extrato bancário"
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition cursor-pointer shrink-0"
              >
                <Paperclip className="w-4 h-4 stroke-[2]" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Mensagem ou extrato..."
                aria-label="Mensagem para o Pila IA"
                className={`flex-1 bg-transparent resize-none min-h-[36px] py-1.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 placeholder:truncate focus:outline-none max-h-36 leading-6 ${
                  inputText.length === 0 ? 'overflow-hidden whitespace-nowrap' : 'overflow-y-auto'
                }`}
              />

              <button
                type="button"
                onClick={() => handleSend()}
                disabled={isSending || (!inputText.trim() && !attachedFile)}
                aria-label="Enviar mensagem"
                className="w-9 h-9 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center hover:opacity-90 active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const PilaChatPage = memo(PilaChatPageComponent);
