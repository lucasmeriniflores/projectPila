import React, { memo, useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, WifiOff } from 'lucide-react';
import { MONTH_NAMES, getNextMonth, getPreviousMonth } from '../utils/finance';
import { PWAInstallButton } from './PWAInstallButton';
import { BRANDING_CONFIG } from '../config/branding';
import { PilaHeaderCompanion } from './PilaHeaderCompanion';
import { PilaContextInput } from '../utils/pilaBehavior';

interface HeaderProps {
  currentMonth: number;
  currentYear: number;
  onSelectMonth: (month: number, year: number, direction?: 'left' | 'right') => void;
  activeTab?: string;
  pilaContext?: PilaContextInput;
  animationsEnabled?: boolean;
  pilaCelebrateSignal?: number;
  activePage?: 'app' | 'chat';
  onTogglePage?: () => void;
}

const CURRENT_REAL_YEAR = new Date().getFullYear();
const BASE_SELECTABLE_YEARS = Array.from({ length: 7 }, (_, i) => CURRENT_REAL_YEAR - 3 + i);

const HeaderComponent: React.FC<HeaderProps> = ({
  currentMonth,
  currentYear,
  onSelectMonth,
  activeTab,
  pilaContext,
  animationsEnabled = true,
  pilaCelebrateSignal = 0,
  activePage = 'app',
  onTogglePage,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const lastScrollY = useRef(0);
  const isVisibleRef = useRef(true);
  const scrollRafRef = useRef<number | null>(null);

  const commitVisible = (next: boolean) => {
    if (isVisibleRef.current === next) return;
    isVisibleRef.current = next;
    setIsVisible(next);
  };

  useEffect(() => {
    commitVisible(true);
    lastScrollY.current = 0;
  }, [activeTab]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const evaluateScroll = () => {
      scrollRafRef.current = null;
      const currentScrollY = window.scrollY;

      if (currentScrollY <= 40) {
        commitVisible(true);
        lastScrollY.current = Math.max(0, currentScrollY);
        return;
      }

      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      if (docHeight <= winHeight + 120) {
        commitVisible(true);
        return;
      }

      const delta = currentScrollY - lastScrollY.current;
      if (delta > 8 && currentScrollY > 90) {
        commitVisible(false);
      } else if (delta < -5) {
        commitVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    const handleScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(evaluateScroll);
    };

    const handleTouchEnd = () => {
      if (window.scrollY <= 40) {
        commitVisible(true);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  const handlePrev = () => {
    const { month, year } = getPreviousMonth(currentMonth, currentYear);
    onSelectMonth(month, year, 'left');
  };

  const handleNext = () => {
    const { month, year } = getNextMonth(currentMonth, currentYear);
    onSelectMonth(month, year, 'right');
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newMonth = parseInt(e.target.value, 10);
    const direction = newMonth > currentMonth ? 'right' : 'left';
    onSelectMonth(newMonth, currentYear, direction);
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newYear = parseInt(e.target.value, 10);
    const direction = newYear > currentYear ? 'right' : 'left';
    onSelectMonth(currentMonth, newYear, direction);
  };

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const years = BASE_SELECTABLE_YEARS.includes(currentYear)
    ? BASE_SELECTABLE_YEARS
    : Array.from({ length: 7 }, (_, i) => currentYear - 3 + i);

  return (
    <header
      className={`sticky top-0 z-30 transition-transform duration-300 ease-in-out bg-[#fafafa]/95 dark:bg-[#09090b]/95 backdrop-blur-sm border-b border-zinc-200/60 dark:border-white/[0.06] px-4 pb-2 pt-[max(0.6rem,env(safe-area-inset-top))] ${
        isVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="max-w-5xl mx-auto">
        {/* Top Row: Left Status | Centered Pila Companion | Right Install CTA */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 min-h-[36px]">
          <div className="flex items-center justify-start gap-2 min-w-0">
            {!isOnline && (
              <div
                role="status"
                aria-label="Sem conexão com a internet"
                title="Você está offline (seus dados continuam salvos no dispositivo)"
                className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-[11px] font-medium shrink-0"
              >
                <WifiOff className="w-3.5 h-3.5 stroke-[2]" />
                <span className="hidden sm:inline">Offline</span>
              </div>
            )}
          </div>

          <div className="justify-self-center flex items-center justify-center">
            {pilaContext ? (
              <PilaHeaderCompanion
                context={pilaContext}
                animationsEnabled={animationsEnabled}
                paused={activePage !== 'app'}
                celebrateSignal={pilaCelebrateSignal}
                showWordmark
                activePage="app"
                onTogglePage={onTogglePage}
              />
            ) : (
              <button
                type="button"
                onClick={handleScrollToTop}
                aria-label={`${BRANDING_CONFIG.appName} - Voltar ao topo`}
                title="Toque para voltar ao topo"
                className="flex items-center gap-2 cursor-pointer focus:outline-none transition active:scale-95 py-0.5 whitespace-nowrap shrink-0"
              >
                <h1 className="text-[16px] font-bold text-zinc-950 dark:text-white tracking-tight leading-none font-display">
                  {BRANDING_CONFIG.appName}
                </h1>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <PWAInstallButton variant="compact" />
          </div>
        </div>

        {/* Clean Borderless Inline Month Navigator */}
        <div className="max-w-xs mx-auto mt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Mês anterior"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-1 text-zinc-700 dark:text-zinc-300">
            <select
              aria-label="Selecionar mês"
              value={currentMonth}
              onChange={handleMonthChange}
              className="appearance-none bg-transparent border-0 outline-none font-semibold text-xs text-zinc-900 dark:text-zinc-100 hover:text-zinc-950 dark:hover:text-white cursor-pointer py-0.5 px-1 font-display text-center select-none"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option
                  key={name}
                  value={idx + 1}
                  className="bg-white dark:bg-[#101013] text-zinc-900 dark:text-zinc-200 font-sans"
                >
                  {name}
                </option>
              ))}
            </select>
            <span className="text-zinc-300 dark:text-zinc-700 select-none text-xs">·</span>
            <select
              aria-label="Selecionar ano"
              value={currentYear}
              onChange={handleYearChange}
              className="appearance-none bg-transparent border-0 outline-none font-medium text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer py-0.5 px-1 font-display text-center select-none tabular-nums"
            >
              {years.map((y) => (
                <option
                  key={y}
                  value={y}
                  className="bg-white dark:bg-[#101013] text-zinc-900 dark:text-zinc-200 font-sans"
                >
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Próximo mês"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] active:scale-95 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export const Header = memo(HeaderComponent);
