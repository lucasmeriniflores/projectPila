import React from 'react';
import { Copy } from 'lucide-react';
import { MONTH_NAMES } from '../utils/finance';
import { PilaMascot } from './PilaMascot';

interface CopyPreviousMonthBannerProps {
  prevMonth: number;
  prevYear: number;
  hasPrevCategories: boolean;
  prevCategoriesCount: number;
  animationsEnabled?: boolean;
  onCopy: () => void;
  onAddManual: () => void;
}

export const CopyPreviousMonthBanner: React.FC<CopyPreviousMonthBannerProps> = ({
  prevMonth,
  prevYear: _prevYear,
  hasPrevCategories,
  prevCategoriesCount,
  animationsEnabled = true,
  onCopy,
  onAddManual,
}) => {
  const prevMonthName = MONTH_NAMES[prevMonth - 1];

  return (
    <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] rounded-2xl p-6 text-center space-y-4">
      <div className="flex justify-center">
        <PilaMascot
          size={48}
          mood="empty"
          animationsEnabled={animationsEnabled}
          interactive
          ariaLabel="Pila esperando sua primeira categoria"
        />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 font-display">
          Nenhuma categoria neste mês
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
          {hasPrevCategories
            ? `Você tem ${prevCategoriesCount} categorias em ${prevMonthName}. Deseja copiar para este mês?`
            : 'Crie suas categorias para organizar limites e acompanhar gastos.'}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
        {hasPrevCategories && (
          <button
            type="button"
            onClick={onCopy}
            className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 active:scale-95 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar de {prevMonthName}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddManual}
          className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-zinc-200 active:scale-95 font-medium text-xs transition cursor-pointer whitespace-nowrap"
        >
          + Criar do zero
        </button>
      </div>
    </div>
  );
};
