import React, { memo, useEffect, useRef } from 'react';
import {
  CreditCard,
  LayoutGrid,
  Repeat,
  ScanLine,
  Tag,
} from 'lucide-react';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';

export type FinanceSubTab =
  | 'overview'
  | 'cards'
  | 'subscriptions'
  | 'limits'
  | 'raiox';

interface FinanceSubTabsProps {
  activeSubTab: FinanceSubTab;
  onChangeSubTab: (tab: FinanceSubTab) => void;
  cardsCount?: number;
  subscriptionsCount?: number;
  limitsCount?: number;
}

export const FINANCE_SUB_TABS: Array<{
  id: FinanceSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Resumo', icon: LayoutGrid },
  { id: 'cards', label: 'Cartões', icon: CreditCard },
  { id: 'subscriptions', label: 'Contas', icon: Repeat },
  { id: 'limits', label: 'Categorias', icon: Tag },
  { id: 'raiox', label: 'Raio-X', icon: ScanLine },
];

const FinanceSubTabsComponent: React.FC<FinanceSubTabsProps> = ({
  activeSubTab,
  onChangeSubTab,
  cardsCount = 0,
  subscriptionsCount = 0,
  limitsCount = 0,
}) => {
  const { ref: navScrollRef, isDragging, dragScrollProps } =
    useHorizontalDragScroll<HTMLElement>();
  const tabRefs = useRef<Partial<Record<FinanceSubTab, HTMLButtonElement | null>>>({});
  const hasAlignedInitiallyRef = useRef(false);

  // Automatically center/reveal the active sub-tab both when returning to Financeiro
  // (e.g. already on Raio-X or Categorias) and when switching sub-tabs.
  useEffect(() => {
    const alignActiveTab = (behavior: ScrollBehavior) => {
      const container = navScrollRef.current;
      const activeEl = tabRefs.current[activeSubTab];
      if (!container || !activeEl) return;

      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      if (maxScroll <= 1) return;

      const centeredLeft =
        activeEl.offsetLeft - (container.clientWidth - activeEl.offsetWidth) / 2;
      const clampedTarget = Math.max(0, Math.min(maxScroll, centeredLeft));

      if (behavior === 'auto') {
        container.scrollLeft = clampedTarget;
      } else {
        container.scrollTo({ left: clampedTarget, behavior: 'smooth' });
      }
    };

    const behavior: ScrollBehavior = hasAlignedInitiallyRef.current ? 'smooth' : 'auto';
    hasAlignedInitiallyRef.current = true;

    alignActiveTab(behavior);
    const rafId = window.requestAnimationFrame(() => alignActiveTab(behavior));
    return () => window.cancelAnimationFrame(rafId);
  }, [activeSubTab, navScrollRef]);

  const getCountFor = (id: FinanceSubTab): number | null => {
    if (id === 'cards' && cardsCount > 0) return cardsCount;
    if (id === 'subscriptions' && subscriptionsCount > 0) return subscriptionsCount;
    if (id === 'limits' && limitsCount > 0) return limitsCount;
    return null;
  };

  return (
    <nav
      {...dragScrollProps}
      role="tablist"
      aria-label="Seções do Financeiro"
      className={`flex items-center gap-1 px-2 py-1.5 scroll-px-2 rounded-[24px] sm:rounded-full liquid-glass-card overflow-x-auto no-scrollbar touch-pan-x select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {FINANCE_SUB_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeSubTab === tab.id;
        const count = getCountFor(tab.id);
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChangeSubTab(tab.id)}
            className={`shrink-0 sm:flex-1 min-w-fit px-3.5 h-8.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-97 ${
              isActive
                ? 'liquid-glass-active-pill text-emerald-700 dark:text-emerald-300'
                : 'text-zinc-600 dark:text-zinc-400 border border-transparent hover:text-zinc-950 dark:hover:text-zinc-100 liquid-glass-hover-pill'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{tab.label}</span>
            {count !== null && (
              <span
                className={`text-[10px] font-display tabular-nums ${
                  isActive
                    ? 'text-emerald-700/80 dark:text-emerald-300/80'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};

export const FinanceSubTabs = memo(FinanceSubTabsComponent);
