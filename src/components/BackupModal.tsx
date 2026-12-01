import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Zap,
  HardDrive,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import { AppData, MonthData } from '../types/finance';
import {
  exportDataAsJSON,
  MONTH_NAMES,
  validateAndParseImportJSON,
} from '../utils/finance';
import { exportMonthSummaryAsXLSX } from '../utils/excelExport';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { APP_VERSION_FULL } from '../config/version';

interface BackupModalProps {
  appData: AppData;
  currentMonthData: MonthData;
  isOpen: boolean;
  onClose: () => void;
  onImport: (newData: AppData) => void;
  onReset: () => void;
  animationsEnabled: boolean;
  onToggleAnimations: (enabled: boolean) => void;
  onOpenTutorial?: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  appData,
  currentMonthData,
  isOpen,
  onClose,
  onImport,
  onReset,
  animationsEnabled,
  onToggleAnimations,
  onOpenTutorial,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  if (!isRendered) return null;

  const totalMonthsCount = Object.keys(appData.months || {}).length;
  const currentMonthLabel = MONTH_NAMES[currentMonthData.month - 1] || String(currentMonthData.month);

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
        text: `Planilha de ${currentMonthLabel} de ${currentMonthData.year} exportada com gráfico de gastos!`,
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
        text: 'Backup exportado com sucesso! Arquivo JSON salvo no dispositivo.',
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
        text: `Dados importados com sucesso! ${Object.keys(validation.data.months).length} meses restaurados.`,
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
      text: 'O aplicativo foi reiniciado para os dados padrão com sucesso.',
      type: 'success',
    });
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-zinc-900 border border-zinc-800 p-5 shadow-2xl text-zinc-100 max-h-[92vh] overflow-y-auto no-scrollbar space-y-4 ${
          isClosing ? 'animate-modal-sheet-out' : 'animate-modal-sheet'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div>
            <h2 id="backup-modal-title" className="text-sm font-semibold text-zinc-100 font-display">
              Configurações & Ajustes
            </h2>
            <span className="text-[11px] text-zinc-500">
              Preferências e dados locais
            </span>
          </div>
          <button
            onClick={() => handleClose()}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 animate-accordion ${
              statusMessage.type === 'success'
                ? 'bg-white/5 border-white/15 text-zinc-100'
                : 'bg-rose-950/40 border-rose-800/50 text-rose-300'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Section 1: Desempenho & Animações */}
        <div className="space-y-2">
          <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
            Desempenho & Fluidez
          </span>
          <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-3 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Zap className="w-4 h-4 stroke-[1.75] text-zinc-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-medium text-zinc-200 block">
                  Animações suaves
                </span>
                <span className="text-[10px] text-zinc-500 block leading-tight mt-0.5">
                  Desative para respostas instantâneas em celulares mais lentos.
                </span>
              </div>
            </div>

            {/* Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={animationsEnabled}
              onClick={() => onToggleAnimations(!animationsEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                animationsEnabled ? 'bg-zinc-200' : 'bg-zinc-800'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-zinc-950 shadow ring-0 transition duration-200 ease-in-out ${
                  animationsEnabled ? 'translate-x-5 bg-zinc-950' : 'translate-x-0 bg-zinc-500'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Section 2: Armazenamento & Cópia de Segurança */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
              Backup dos Dados
            </span>
            <span className="text-[10px] text-zinc-500 font-display">
              {totalMonthsCount} {totalMonthsCount === 1 ? 'mês salvo' : 'meses salvos'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {/* Export Current Month Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              className="w-full py-2.5 px-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-white/25 active:scale-98 text-left transition flex items-center justify-between group cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-white group-hover:bg-white/15 transition shrink-0">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-zinc-200 block">
                    {isExportingExcel ? 'Gerando planilha...' : 'Exportar Planilha do Mês (Excel)'}
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    {currentMonthLabel} de {currentMonthData.year} • Tabela organizada + Gráfico de gastos
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition shrink-0" />
            </button>

            {/* Export */}
            <button
              onClick={handleExport}
              className="w-full py-2.5 px-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-zinc-700 active:scale-98 text-left transition flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 group-hover:text-zinc-200 transition">
                  <Download className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-zinc-200 block">
                    Exportar Backup (JSON)
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    Salvar arquivo com todo o histórico
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition" />
            </button>

            {/* Import */}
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
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-zinc-700 active:scale-98 text-left transition flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 group-hover:text-zinc-200 transition">
                    <Upload className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-zinc-200 block">
                      Restaurar Backup (JSON)
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      Importar histórico de arquivo existente
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition" />
              </button>
            </div>

            {/* Reopen Tutorial */}
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenTutorial();
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-zinc-700 active:scale-98 text-left transition flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 stroke-[1.75] text-zinc-200 group-hover:text-white transition shrink-0" />
                  <div>
                    <span className="text-xs font-semibold text-zinc-200 block">
                      Ver Tutorial do Aplicativo
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      Aprenda a dominar todas as funções do Pila
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition" />
              </button>
            )}
          </div>
        </div>

        {/* Section 3: Informações de Privacidade */}
        <div className="bg-zinc-950/40 border border-zinc-850 rounded-xl p-3 flex items-start gap-2.5 text-zinc-500 text-[11px]">
          <HardDrive className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Seus dados estão gravados exclusivamente na memória local do seu navegador (localStorage). Nenhuma informação financeira é enviada para servidores externos.
          </p>
        </div>

        {/* Section 4: Reiniciar / Limpar */}
        <div className="pt-2 border-t border-zinc-800/80">
          {!showConfirmReset ? (
            <button
              onClick={() => setShowConfirmReset(true)}
              className="w-full py-2 px-3 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-850 active:scale-98 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>Limpar dados ou reiniciar app</span>
            </button>
          ) : (
            <div className="bg-zinc-950 border border-rose-900/40 rounded-xl p-3.5 space-y-2.5 animate-accordion">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-semibold text-rose-400">
                    Atenção: Reiniciar aplicativo
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Esta ação apagará todos os meses personalizados. Recomendamos baixar um backup antes de prosseguir!
                  </p>
                </div>
              </div>

              {/* Mandatory export option before wiping */}
              <button
                onClick={handleExport}
                className="w-full py-2 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-xs font-medium text-zinc-300 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                <span>Baixar backup antes de limpar</span>
              </button>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowConfirmReset(false)}
                  className="flex-1 py-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:bg-zinc-750 text-xs font-medium transition cursor-pointer active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmReset}
                  className="flex-1 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold transition active:scale-95 cursor-pointer"
                >
                  Confirmar e Limpar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Versão bem escondida / discreta do app */}
        <div className="pt-2 text-center">
          <span className="text-[10px] text-zinc-600/70 font-mono tracking-wider select-none">
            {APP_VERSION_FULL}
          </span>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
