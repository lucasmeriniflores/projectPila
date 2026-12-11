import React, { memo, useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Moon, Settings, Sun, WifiOff } from 'lucide-react';
import { MONTH_NAMES, getNextMonth, getPreviousMonth } from '../utils/finance';
import { PWAInstallButton } from './PWAInstallButton';
import { BRANDING_CONFIG } from '../config/branding';
import { PilaHeaderCompanion } from './PilaHeaderCompanion';
import { PilaContextInput } from '../utils/pilaBehavior';
import { UserProfile } from '../types/profile';
import { DEFAULT_AVATARS } from '../utils/profileStorage';
import { AppTheme, ThemeTransitionOrigin } from '../utils/theme';
import {
  computeSettingsGearPullOffset,
  isPointerOverOrb,
  shouldTriggerSettingsThemeDrag,
} from '../utils/privacyGesture';

interface HeaderProps {
  currentMonth: number;
  currentYear: number;
  onSelectMonth: (month: number, year: number, direction?: 'left' | 'right') => void;
  activeTab?: string;
  pilaContext?: PilaContextInput;
  animationsEnabled?: boolean;
  pilaCelebrateSignal?: number;
  onGoHome?: () => void;
  profile?: UserProfile;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  hideValues?: boolean;
  onToggleHideValues?: () => void;
  theme?: AppTheme;
  onToggleTheme?: (origin?: ThemeTransitionOrigin) => void;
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
  onGoHome,
  profile,
  onOpenProfile,
  onOpenSettings,
  hideValues = false,
  onToggleHideValues,
  theme = 'dark',
  onToggleTheme,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const lastScrollY = useRef(0);
  const isVisibleRef = useRef(true);
  const scrollRafRef = useRef<number | null>(null);

  // Hold + Drag-down gesture on Settings gear icon to switch theme
  const [isSettingsDragOpen, setIsSettingsDragOpen] = useState(false);
  const [isSettingsDragArmed, setIsSettingsDragArmed] = useState(false);
  const [settingsPullY, setSettingsPullY] = useState(0);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const settingsDropTargetRef = useRef<HTMLDivElement>(null);
  const suppressSettingsClickRef = useRef(false);
  const settingsHoldTimerRef = useRef<number | null>(null);
  const onToggleThemeRef = useRef(onToggleTheme);
  onToggleThemeRef.current = onToggleTheme;

  useEffect(() => {
    return () => {
      if (settingsHoldTimerRef.current !== null) {
        window.clearTimeout(settingsHoldTimerRef.current);
      }
    };
  }, []);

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

  const handleSettingsPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!onToggleTheme) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let dragOpened = false;
    let armed = false;
    suppressSettingsClickRef.current = false;

    const openDragUi = () => {
      if (dragOpened) return;
      dragOpened = true;
      suppressSettingsClickRef.current = true;
      setIsSettingsDragOpen(true);
    };

    if (settingsHoldTimerRef.current !== null) {
      window.clearTimeout(settingsHoldTimerRef.current);
    }
    settingsHoldTimerRef.current = window.setTimeout(() => {
      settingsHoldTimerRef.current = null;
      openDragUi();
    }, 180);

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (dy >= 10 && Math.abs(dx) < 42) {
        if (settingsHoldTimerRef.current !== null) {
          window.clearTimeout(settingsHoldTimerRef.current);
          settingsHoldTimerRef.current = null;
        }
        openDragUi();
      } else if (!dragOpened && Math.hypot(dx, dy) > 14 && dy < 6) {
        // Horizontal or upward movement cancels pending hold
        if (settingsHoldTimerRef.current !== null) {
          window.clearTimeout(settingsHoldTimerRef.current);
          settingsHoldTimerRef.current = null;
        }
      }

      if (dragOpened) {
        setSettingsPullY(computeSettingsGearPullOffset(dy));
        const targetRect = settingsDropTargetRef.current?.getBoundingClientRect();
        const overTarget = targetRect
          ? isPointerOverOrb({ x: ev.clientX, y: ev.clientY }, targetRect, 14)
          : false;
        const nextArmed = overTarget || shouldTriggerSettingsThemeDrag(dx, dy);
        armed = nextArmed;
        setIsSettingsDragArmed(nextArmed);
      }
    };

    const cleanup = () => {
      if (settingsHoldTimerRef.current !== null) {
        window.clearTimeout(settingsHoldTimerRef.current);
        settingsHoldTimerRef.current = null;
      }
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      setIsSettingsDragOpen(false);
      setIsSettingsDragArmed(false);
      setSettingsPullY(0);
    };

    const handleUp = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const targetRect = settingsDropTargetRef.current?.getBoundingClientRect();
      const overTarget = targetRect
        ? isPointerOverOrb({ x: ev.clientX, y: ev.clientY }, targetRect, 14)
        : false;
      const shouldToggle =
        dragOpened && (armed || overTarget || shouldTriggerSettingsThemeDrag(dx, dy));

      if (shouldToggle) {
        const btnRect = settingsBtnRef.current?.getBoundingClientRect();
        onToggleThemeRef.current?.(
          btnRect
            ? {
                x: btnRect.left + btnRect.width / 2,
                y: btnRect.top + btnRect.height / 2,
              }
            : undefined
        );
      }
      cleanup();
    };

    const handleCancel = () => {
      cleanup();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  const handleSettingsClick = () => {
    if (suppressSettingsClickRef.current) {
      suppressSettingsClickRef.current = false;
      return;
    }
    onOpenSettings?.();
  };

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

  const showMonthSelector = !activeTab || activeTab === 'budget' || activeTab === 'calendar';

  const avatarPreset =
    DEFAULT_AVATARS.find((a) => a.id === profile?.avatarId) || DEFAULT_AVATARS[0];

  const nextThemeLabel = theme === 'dark' ? 'Tema claro' : 'Tema escuro';

  return (
    <header
      className={`sticky top-0 z-30 transition-transform duration-300 ease-in-out bg-white/38 dark:bg-black/25 backdrop-blur-xl border-b border-white/70 dark:border-white/[0.06] px-4 pb-1.5 pt-[max(0.45rem,env(safe-area-inset-top))] ${
        isVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="max-w-4xl mx-auto">
        {/* Top Row: Left Profile + Offline | Centered Pila Companion | Right Install + Settings */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 min-h-[34px]">
          <div className="flex items-center justify-start gap-2 min-w-0">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Abrir perfil"
                title={profile?.username || 'Perfil'}
                className={`w-8 h-8 rounded-full flex items-center justify-center overflow-hidden text-xs border transition cursor-pointer shrink-0 ${
                  activeTab === 'profile'
                    ? 'border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-500/10'
                    : 'border-zinc-200/90 dark:border-white/[0.12] bg-white dark:bg-white/[0.06] hover:border-zinc-400 dark:hover:border-white/25'
                }`}
              >
                {profile?.customAvatarUrl ? (
                  <img
                    src={profile.customAvatarUrl}
                    alt={profile.username || 'Perfil'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{avatarPreset.emoji}</span>
                )}
              </button>
            )}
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
                celebrateSignal={pilaCelebrateSignal}
                showWordmark
                hideValues={hideValues}
                onToggleHideValues={onToggleHideValues}
                onGoHome={onGoHome || handleScrollToTop}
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

          <div className="flex items-center justify-end gap-1.5">
            <PWAInstallButton variant="compact" />
            {onOpenSettings && (
              <div className="relative">
                <button
                  ref={settingsBtnRef}
                  type="button"
                  onPointerDown={handleSettingsPointerDown}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={handleSettingsClick}
                  aria-label="Abrir configurações (segure e arraste para baixo para trocar o tema)"
                  title="Configurações · Segure e arraste para baixo p/ tema"
                  style={{
                    transform:
                      settingsPullY > 0 ? `translateY(${settingsPullY}px)` : undefined,
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,color,transform] duration-150 cursor-pointer shrink-0 select-none touch-none ${
                    activeTab === 'settings' || isSettingsDragOpen
                      ? 'bg-emerald-500/14 dark:bg-emerald-400/16 text-emerald-700 dark:text-emerald-300'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Settings
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isSettingsDragOpen ? 'rotate-45' : ''
                    }`}
                  />
                </button>

                {isSettingsDragOpen && (
                  <div
                    ref={settingsDropTargetRef}
                    data-testid="settings-theme-drop-pill"
                    data-armed={isSettingsDragArmed ? 'true' : 'false'}
                    className={`absolute top-[calc(100%+10px)] right-0 z-50 px-3.5 py-2 rounded-2xl border shadow-xl whitespace-nowrap flex items-center gap-2 text-xs font-semibold transition-all duration-150 pointer-events-none ${
                      isSettingsDragArmed
                        ? 'bg-emerald-600 border-emerald-500 text-white scale-105'
                        : 'liquid-glass-popover text-zinc-800 dark:text-zinc-100'
                    }`}
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <div className="leading-tight">
                      <span className="block">{nextThemeLabel}</span>
                      <span
                        className={`text-[10px] font-normal block ${
                          isSettingsDragArmed
                            ? 'text-emerald-100'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {isSettingsDragArmed ? 'Solte para trocar' : 'Arraste para baixo'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Clean Borderless Inline Month Navigator */}
        {showMonthSelector && (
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
        )}
      </div>
    </header>
  );
};

export const Header = memo(HeaderComponent);
