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
} from 'lucide-react';
import { AppData, MonthData } from '../types/finance';
import {
  countSavedMonths,
  exportDataAsJSON,
  MONTH_NAMES,
  validateAndParseImportJSON,
} from '../utils/finance';
import { exportMonthSummaryAsXLSX } from '../utils/excelExport';
import { APP_VERSION_FULL } from '../config/version';
import { AppTheme } from '../utils/theme';

interface SettingsViewProps {
  appData: AppData;
  currentMonthData: MonthData;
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
        <div className="liquid-glass-card rounded-[26px] divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Aparência
            </span>
            <div
              role="radiogroup"
              aria-label="Selecionar tema do aplicativo"
              className="relative grid grid-cols-2 p-1 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.05] border border-zinc-200/50 dark:border-white/[0.08] transition-colors duration-300"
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
                  <div className="w-full h-full rounded-full bg-white/95 dark:bg-white/15 border border-zinc-200/70 dark:border-white/[0.12] shadow-xs transition-colors duration-300" />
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
        <div className="liquid-glass-card rounded-[26px] overflow-hidden divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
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
            className="w-full py-2.5 px-4 rounded-full liquid-glass-card text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-500/30 active:scale-98 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Limpar dados ou reiniciar app</span>
          </button>
        ) : (
          <div className="liquid-glass-card border-rose-200/80 dark:border-rose-500/30 rounded-[26px] p-4 space-y-3 animate-accordion">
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

        <div className="pt-1 text-center space-y-1 select-none">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-sans">
            Desenvolvido por{' '}
            <a
              href="https://www.instagram.com/nevascaaw/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-800 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white font-medium transition-colors hover:underline"
            >
              @nevascaaw
            </a>
          </p>
          <p className="text-[10px] text-zinc-400 dark:text-zinc-600 font-mono tracking-wider">
            {APP_VERSION_FULL}
          </p>
        </div>
      </div>
    </div>
  );
};

export const SettingsView = memo(SettingsViewComponent);
