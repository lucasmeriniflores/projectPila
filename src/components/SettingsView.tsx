import React, { memo, useRef, useState } from 'react';
import {
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Compass,
  HardDrive,
  ChevronRight,
  FileSpreadsheet,
  Sun,
  Moon,
  Trash2,
  Pause,
  Play,
  Edit2,
  Check,
  X,
} from 'lucide-react';
import { AppData, MonthData, RecurringTemplate } from '../types/finance';
import {
  countSavedMonths,
  exportDataAsJSON,
  formatBRL,
  MONTH_NAMES,
  parseBRL,
  validateAndParseImportJSON,
} from '../utils/finance';
import { exportMonthSummaryAsXLSX } from '../utils/excelExport';
import { APP_VERSION_FULL } from '../config/version';
import { AppTheme } from '../utils/theme';

interface SettingsViewProps {
  appData: AppData;
  currentMonthData: MonthData;
  recurringTemplates?: RecurringTemplate[];
  onToggleRecurringTemplate?: (id: string) => void;
  onUpdateRecurringTemplate?: (
    id: string,
    updates: { name: string; amount: number; dayOfMonth: number; categoryName?: string }
  ) => void;
  onDeleteRecurringTemplate?: (id: string) => void;
  onImport: (newData: AppData) => void;
  onReset: () => void;
  animationsEnabled: boolean;
  onToggleAnimations: (enabled: boolean) => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  onOpenTutorial?: () => void;
}

const SettingsViewComponent: React.FC<SettingsViewProps> = ({
  appData,
  currentMonthData,
  recurringTemplates = [],
  onToggleRecurringTemplate,
  onUpdateRecurringTemplate,
  onDeleteRecurringTemplate,
  onImport,
  onReset,
  animationsEnabled,
  onToggleAnimations,
  theme,
  onChangeTheme,
  onOpenTutorial,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editDayStr, setEditDayStr] = useState('1');
  const [editCategoryName, setEditCategoryName] = useState('');

  const totalMonthsCount = countSavedMonths(appData.months);
  const currentMonthLabel =
    MONTH_NAMES[currentMonthData.month - 1] || String(currentMonthData.month);

  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const xlsxBytes = await exportMonthSummaryAsXLSX(currentMonthData);
      const blob = new Blob([new Uint8Array(xlsxBytes)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const monthPadded = String(currentMonthData.month).padStart(2, '0');
      const link = document.createElement('a');
      link.href = url;
      link.download = `pila-resumo-${currentMonthData.year}-${monthPadded}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMessage({
        text: `Planilha de ${currentMonthLabel} de ${currentMonthData.year} exportada com sucesso!`,
        type: 'success',
      });
    } catch (e: any) {
      setStatusMessage({
        text: `Erro ao exportar planilha: ${e.message}`,
        type: 'error',
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExport = () => {
    try {
      const jsonContent = exportDataAsJSON(appData);
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const today = new Date().toISOString().split('T')[0];
      const link = document.createElement('a');
      link.href = url;
      link.download = `pila-backup-${today}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMessage({
        text: 'Backup JSON salvo no dispositivo.',
        type: 'success',
      });
    } catch (e: any) {
      setStatusMessage({
        text: `Erro ao exportar dados: ${e.message}`,
        type: 'error',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const validation = validateAndParseImportJSON(content);

      if (!validation.success || !validation.data) {
        setStatusMessage({
          text: validation.error || 'Arquivo JSON inválido.',
          type: 'error',
        });
        return;
      }

      onImport(validation.data);
      setStatusMessage({
        text: `Dados importados: ${Object.keys(validation.data.months).length} meses restaurados.`,
        type: 'success',
      });
    };

    reader.onerror = () => {
      setStatusMessage({
        text: 'Erro ao ler arquivo.',
        type: 'error',
      });
    };

    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleConfirmReset = () => {
    onReset();
    setShowConfirmReset(false);
    setStatusMessage({
      text: 'O aplicativo foi reiniciado para os dados padrão.',
      type: 'success',
    });
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="px-0.5 flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 font-display tracking-tight">
          Configurações
        </h2>
        <span className="text-[11px] text-zinc-500 font-display tabular-nums">
          {totalMonthsCount} {totalMonthsCount === 1 ? 'mês salvo' : 'meses salvos'}
        </span>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`px-4 py-3 rounded-2xl border text-xs flex items-center gap-2.5 animate-accordion ${
            statusMessage.type === 'success'
              ? 'bg-white dark:bg-[#101013] border-zinc-200/80 dark:border-white/[0.1] text-zinc-900 dark:text-zinc-100'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Group 1: Preferências */}
      <section aria-label="Preferências" className="space-y-2">
        <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-display">
          Preferências
        </h3>
        <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Aparência
            </span>
            <div
              role="radiogroup"
              aria-label="Selecionar tema do aplicativo"
              className="relative grid grid-cols-2 p-1 rounded-full bg-zinc-100 dark:bg-[#09090c] transition-colors duration-300"
            >
              {/* Smooth sliding pill thumb */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-1">
                <div
                  data-testid="settings-theme-thumb"
                  className="h-full w-1/2 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                  style={{
                    transform: `translate3d(${theme === 'dark' ? '100%' : '0%'}, 0, 0)`,
                  }}
                >
                  <div className="w-full h-full rounded-full bg-white dark:bg-[#1e1e26] border border-zinc-200/70 dark:border-white/[0.08] shadow-xs transition-colors duration-300" />
                </div>
              </div>

              <button
                type="button"
                role="radio"
                aria-checked={theme === 'light'}
                onClick={() => onChangeTheme('light')}
                className={`relative z-10 py-1.5 px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors duration-300 cursor-pointer ${
                  theme === 'light'
                    ? 'text-zinc-900'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Sun
                  className={`w-3.5 h-3.5 transition-colors duration-300 ${
                    theme === 'light' ? 'text-amber-500' : ''
                  }`}
                />
                <span>Claro</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={theme === 'dark'}
                onClick={() => onChangeTheme('dark')}
                className={`relative z-10 py-1.5 px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors duration-300 cursor-pointer ${
                  theme === 'dark'
                    ? 'text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5 transition-colors duration-300" />
                <span>Escuro</span>
              </button>
            </div>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                Animações suaves
              </span>
              <span className="text-[11px] text-zinc-500 block mt-0.5">
                Transições entre telas e modais
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={animationsEnabled}
              aria-label="Alternar animações suaves"
              onClick={() => onToggleAnimations(!animationsEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                animationsEnabled
                  ? 'bg-zinc-900 dark:bg-white'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow ring-0 transition duration-200 ease-in-out ${
                  animationsEnabled
                    ? 'translate-x-5 bg-white dark:bg-zinc-950'
                    : 'translate-x-0 bg-white dark:bg-zinc-400'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Group 2: Dados e Ajuda */}
      <section aria-label="Dados e Ajuda" className="space-y-2">
        <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-display">
          Dados e Ajuda
        </h3>
        <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl overflow-hidden divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isExportingExcel}
            className="w-full px-4 py-3.5 hover:bg-zinc-50 dark:hover:bg-white/[0.02] text-left transition flex items-center justify-between gap-3 group cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block truncate">
                  {isExportingExcel ? 'Gerando planilha...' : 'Exportar Planilha do Mês (Excel)'}
                </span>
                <span className="text-[11px] text-zinc-500 block truncate">
                  {currentMonthLabel} de {currentMonthData.year}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="w-full px-4 py-3.5 hover:bg-zinc-50 dark:hover:bg-white/[0.02] text-left transition flex items-center justify-between gap-3 group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Download className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block truncate">
                  Exportar Backup (JSON)
                </span>
                <span className="text-[11px] text-zinc-500 block truncate">
                  Salvar todo o histórico
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition shrink-0" />
          </button>

          <div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".json,application/json"
              className="hidden"
              id="json-file-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full px-4 py-3.5 hover:bg-zinc-50 dark:hover:bg-white/[0.02] text-left transition flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Upload className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block truncate">
                    Restaurar Backup (JSON)
                  </span>
                  <span className="text-[11px] text-zinc-500 block truncate">
                    Importar arquivo salvo
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition shrink-0" />
            </button>
          </div>

          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="w-full px-4 py-3.5 hover:bg-zinc-50 dark:hover:bg-white/[0.02] text-left transition flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Compass className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block truncate">
                    Ver Tutorial do Aplicativo
                  </span>
                  <span className="text-[11px] text-zinc-500 block truncate">
                    Rever passo a passo do Pila
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition shrink-0" />
            </button>
          )}
        </div>
      </section>

      {/* Group 3: Lançamentos Fixos Mensais (hairline-divided rows) */}
      {recurringTemplates.length > 0 && (
        <section aria-label="Lançamentos Fixos Mensais" className="space-y-2">
          <div className="px-0.5 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-display">
              Lançamentos Fixos Mensais
            </h3>
            <span className="text-[11px] text-zinc-500 font-display tabular-nums">
              {recurringTemplates.length} {recurringTemplates.length === 1 ? 'regra' : 'regras'}
            </span>
          </div>

          <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden">
            {recurringTemplates.map((tpl) => {
              const isInc = tpl.type === 'income';
              const isGoalTpl = tpl.categoryKind === 'goal';
              const isEditingThis = editingTplId === tpl.id;

              if (isEditingThis) {
                return (
                  <div key={tpl.id} className="p-4 bg-zinc-50/70 dark:bg-white/[0.02] space-y-3 animate-accordion">
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[10px] font-medium text-zinc-500 mb-1">
                          Nome / Descrição
                        </label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Ex: Netflix, Aporte mensal..."
                          className="w-full px-3 h-9 rounded-xl bg-white dark:bg-[#09090c] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-medium text-zinc-500 mb-1">
                            Valor (R$)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editAmountStr}
                            onChange={(e) => setEditAmountStr(e.target.value)}
                            placeholder="0,00"
                            className="w-full px-3 h-9 rounded-xl bg-white dark:bg-[#09090c] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white font-display tabular-nums focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-zinc-500 mb-1">
                            Dia do mês
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={editDayStr}
                            onChange={(e) => setEditDayStr(e.target.value)}
                            className="w-full px-3 h-9 rounded-xl bg-white dark:bg-[#09090c] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white font-display tabular-nums focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                          />
                        </div>
                      </div>

                      {!isInc && (currentMonthData.categories || []).length > 0 && (
                        <div>
                          <label className="block text-[10px] font-medium text-zinc-500 mb-1">
                            Categoria / Cofrinho
                          </label>
                          <select
                            value={editCategoryName}
                            onChange={(e) => setEditCategoryName(e.target.value)}
                            className="w-full px-3 h-9 rounded-xl bg-white dark:bg-[#09090c] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                          >
                            {!currentMonthData.categories.some(
                              (c) =>
                                c.name.trim().toLowerCase() === editCategoryName.trim().toLowerCase()
                            ) &&
                              editCategoryName && (
                                <option value={editCategoryName}>{editCategoryName}</option>
                              )}
                            {currentMonthData.categories.map((cat) => (
                              <option key={cat.id} value={cat.name}>
                                {cat.kind === 'goal' ? `Cofrinho: ${cat.name}` : cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setEditingTplId(null)}
                        className="flex-1 py-2 px-3 rounded-full bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancelar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const parsedAmt = parseBRL(editAmountStr);
                          const parsedDay = Math.max(
                            1,
                            Math.min(31, parseInt(editDayStr, 10) || 1)
                          );
                          if (parsedAmt <= 0 || !editName.trim()) {
                            setStatusMessage({
                              text: 'Informe um nome e valor maior que zero.',
                              type: 'error',
                            });
                            return;
                          }
                          if (onUpdateRecurringTemplate) {
                            onUpdateRecurringTemplate(tpl.id, {
                              name: editName.trim(),
                              amount: parsedAmt,
                              dayOfMonth: parsedDay,
                              ...(!isInc
                                ? { categoryName: editCategoryName.trim() || tpl.categoryName }
                                : {}),
                            });
                            setStatusMessage({
                              text: `"${editName.trim()}" atualizado neste mês e nos próximos.`,
                              type: 'success',
                            });
                          }
                          setEditingTplId(null);
                        }}
                        className="flex-1 py-2 px-3 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Salvar</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={tpl.id}
                  className={`px-4 py-3 flex items-center justify-between gap-2 transition ${
                    tpl.active ? '' : 'opacity-65'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block truncate">
                      {tpl.name}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-display block mt-0.5 tabular-nums">
                      <span
                        className={
                          isInc
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : isGoalTpl
                            ? 'text-cyan-600 dark:text-cyan-400 font-medium'
                            : 'text-rose-600 dark:text-rose-400 font-medium'
                        }
                      >
                        {isInc
                          ? 'Entrada'
                          : isGoalTpl
                          ? `Cofrinho · ${tpl.categoryName || 'Meta'}`
                          : tpl.categoryName || 'Gasto'}
                      </span>
                      {' · '}
                      <span className={tpl.active ? '' : 'text-amber-600 dark:text-amber-400'}>
                        {tpl.active ? 'Ativo' : 'Pausado'}
                      </span>
                      {' · '}Dia {tpl.dayOfMonth} · {formatBRL(tpl.amount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {onUpdateRecurringTemplate && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTplId(tpl.id);
                          setEditName(tpl.name);
                          setEditAmountStr(String(tpl.amount));
                          setEditDayStr(String(tpl.dayOfMonth));
                          setEditCategoryName(tpl.categoryName || '');
                        }}
                        aria-label={`Editar fixo ${tpl.name}`}
                        title="Editar recorrência"
                        className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onToggleRecurringTemplate && (
                      <button
                        type="button"
                        onClick={() => {
                          const willPause = tpl.active;
                          onToggleRecurringTemplate(tpl.id);
                          setStatusMessage({
                            text: willPause
                              ? `"${tpl.name}" pausado.`
                              : `"${tpl.name}" reativado.`,
                            type: 'success',
                          });
                        }}
                        aria-label={tpl.active ? `Pausar ${tpl.name}` : `Retomar ${tpl.name}`}
                        title={tpl.active ? 'Pausar recorrência' : 'Retomar recorrência'}
                        className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        {tpl.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {onDeleteRecurringTemplate && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRecurringTemplate(tpl.id);
                          if (editingTplId === tpl.id) setEditingTplId(null);
                          setStatusMessage({
                            text: `Regra fixa "${tpl.name}" removida.`,
                            type: 'success',
                          });
                        }}
                        aria-label={`Remover fixo ${tpl.name}`}
                        title="Excluir recorrência"
                        className="p-2 rounded-full text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quiet Local Privacy Note */}
      <p className="px-1 flex items-center justify-center gap-2 text-zinc-400 dark:text-zinc-500 text-[11px] text-center">
        <HardDrive className="w-3.5 h-3.5 shrink-0" />
        <span>Dados salvos localmente neste dispositivo.</span>
      </p>

      {/* Reset & Version */}
      <div className="space-y-3 pt-1">
        {!showConfirmReset ? (
          <button
            type="button"
            onClick={() => setShowConfirmReset(true)}
            className="w-full py-2.5 px-4 rounded-full bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-500/30 active:scale-98 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Limpar dados ou reiniciar app</span>
          </button>
        ) : (
          <div className="bg-white dark:bg-[#101013] border border-rose-200 dark:border-rose-500/30 rounded-2xl p-4 space-y-3 animate-accordion">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Reiniciar aplicativo
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Todos os meses personalizados serão apagados. Baixe um backup antes se quiser guardar seus dados.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="w-full py-2 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-xs font-medium text-zinc-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar backup antes de limpar</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmReset(false)}
                className="flex-1 py-2 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 text-xs font-medium transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="flex-1 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}

        <p className="text-center text-[10px] text-zinc-400 dark:text-zinc-600 font-mono tracking-wider select-none">
          {APP_VERSION_FULL}
        </p>
      </div>
    </div>
  );
};

export const SettingsView = memo(SettingsViewComponent);
