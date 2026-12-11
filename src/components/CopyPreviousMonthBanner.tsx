import React from 'react';
import { Copy, Sparkles } from 'lucide-react';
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
  onSeedDefaults?: () => void;
  title?: string;
  createLabel?: string;
}

export const CopyPreviousMonthBanner: React.FC<CopyPreviousMonthBannerProps> = ({
  prevMonth,
  prevYear: _prevYear,
  hasPrevCategories,
  prevCategoriesCount,
  animationsEnabled = true,
  onCopy,
  onAddManual,
  onSeedDefaults,
  title = 'Nenhuma categoria neste mês',
  createLabel = '+ Nova categoria',
}) => {
  const prevMonthName = MONTH_NAMES[prevMonth - 1];

  return (
    <div className="liquid-glass-card rounded-[26px] p-6 text-center space-y-4">
      <div className="flex justify-center">
        <PilaMascot
          size={48}
          mood="empty"
          animationsEnabled={animationsEnabled}
          interactive
          ariaLabel="Pila esperando suas categorias"
        />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 font-display">
          {title}
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
          {hasPrevCategories
            ? `Você tinha ${prevCategoriesCount} categorias em ${prevMonthName}. Deseja trazer para este mês?`
            : 'Separe seus gastos por área como Comida, Mercado e Lazer — sem tetos ou travas.'}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 flex-wrap">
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

        {onSeedDefaults && (
          <button
            type="button"
            onClick={onSeedDefaults}
            className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Usar categorias padrão</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddManual}
          className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-zinc-200 active:scale-95 font-medium text-xs transition cursor-pointer whitespace-nowrap"
        >
          {createLabel}
        </button>
      </div>
    </div>
  );
};
