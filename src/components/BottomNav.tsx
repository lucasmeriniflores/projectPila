import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Wallet,
  CalendarDays,
  CalendarCheck2,
  Plus,
  User,
  Settings,
  Eye,
  EyeOff,
  ChevronUp,
  Sun,
  Moon,
  ArrowDownLeft,
  FolderPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PRIVACY_HOLD_DELAY_MS,
  OrbHitTarget,
  Point2D,
  computeRadialDragOffset,
  computeWalletDragOffset,
  findClosestHoveredOrbId,
  shouldCancelPendingHold,
} from '../utils/privacyGesture';
import { AppTheme } from '../utils/theme';

export type ActiveTab = 'budget' | 'calendar' | 'profile' | 'settings';
type HoldTarget = ActiveTab | 'fab' | null;

const TAB_ORDER: ActiveTab[] = ['budget', 'calendar', 'profile', 'settings'];

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onQuickAddExpense: () => void;
  onQuickAddIncome?: () => void;
  onQuickCreateCategory?: () => void;
  onJumpToToday?: () => void;
  theme?: AppTheme;
  onToggleTheme?: (origin?: Point2D) => void;
  hasUnseenCalendarEvents?: boolean;
  unseenBadgesCount?: number;
  hideValues?: boolean;
  onToggleHideValues?: () => void;
  animationsEnabled?: boolean;
}

const BottomNavComponent: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onQuickAddExpense,
  onQuickAddIncome,
  onQuickCreateCategory,
  onJumpToToday,
  theme = 'dark',
  onToggleTheme,
  hasUnseenCalendarEvents = false,
  unseenBadgesCount = 0,
  hideValues = false,
  onToggleHideValues,
}) => {
  const activeIndex = Math.max(0, TAB_ORDER.indexOf(activeTab));

  const [activeHoldTarget, setActiveHoldTarget] = useState<HoldTarget>(null);
  const [hoveredOrbId, setHoveredOrbId] = useState<string | null>(null);

  const orbRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragElRefs = useRef<Record<string, HTMLElement | null>>({});
  const cachedOrbTargetsRef = useRef<OrbHitTarget[]>([]);
  const cacheReadyAfterRef = useRef<number>(0);
  const holdTimerRef = useRef<number | null>(null);
  const moveRafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<Point2D | null>(null);
  const startPointRef = useRef<Point2D | null>(null);
  const activeHoldRef = useRef<HoldTarget>(null);
  const hoveredOrbIdRef = useRef<string | null>(null);
  const suppressNextClickTargetRef = useRef<HoldTarget>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const actionHandlersRef = useRef<Record<string, ((origin?: Point2D) => void) | undefined>>({});

  actionHandlersRef.current = {
    privacy: onToggleHideValues,
    today: onJumpToToday,
    theme: onToggleTheme,
    income: onQuickAddIncome,
    category: onQuickCreateCategory,
  };

  const getOrbIdsForTarget = (target: HoldTarget): string[] => {
    switch (target) {
      case 'budget':
        return ['privacy'];
      case 'calendar':
        return ['today'];
      case 'profile':
        return [];
      case 'settings':
        return ['theme'];
      case 'fab':
        return ['income', 'category'];
      default:
        return [];
    }
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const clearMoveRaf = () => {
    if (moveRafRef.current !== null) {
      cancelAnimationFrame(moveRafRef.current);
      moveRafRef.current = null;
    }
  };

  const clearDragTransforms = () => {
    for (const key of Object.keys(dragElRefs.current)) {
      const el = dragElRefs.current[key];
      if (el && el.style.transform) {
        el.style.transform = '';
      }
    }
  };

  const setHoveredSafe = (nextHit: string | null) => {
    if (hoveredOrbIdRef.current === nextHit) return;
    hoveredOrbIdRef.current = nextHit;
    setHoveredOrbId(nextHit);
  };

  const resetGestureState = () => {
    clearHoldTimer();
    clearMoveRaf();
    cleanupListenersRef.current?.();
    cleanupListenersRef.current = null;
    startPointRef.current = null;
    pendingPointerRef.current = null;
    activeHoldRef.current = null;
    cachedOrbTargetsRef.current = [];
    cacheReadyAfterRef.current = 0;
    clearDragTransforms();
    setActiveHoldTarget(null);
    setHoveredSafe(null);
  };

  useEffect(() => {
    return () => {
      clearHoldTimer();
      clearMoveRaf();
      cleanupListenersRef.current?.();
    };
  }, []);

  const readOrbTargets = (target: HoldTarget, forceRefresh: boolean): OrbHitTarget[] => {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (
      !forceRefresh &&
      cachedOrbTargetsRef.current.length > 0 &&
      nowMs >= cacheReadyAfterRef.current
    ) {
      return cachedOrbTargetsRef.current;
    }

    const orbIds = getOrbIdsForTarget(target);
    const targets: OrbHitTarget[] = [];

    for (const id of orbIds) {
      const el = orbRefs.current[id];
      if (el) {
        targets.push({ id, rect: el.getBoundingClientRect() });
      }
    }

    if (targets.length > 0 && (nowMs >= cacheReadyAfterRef.current || forceRefresh)) {
      cachedOrbTargetsRef.current = targets;
    }

    return targets;
  };

  const detectHoveredOrb = (
    target: HoldTarget,
    clientX: number,
    clientY: number,
    forceRefresh: boolean = false
  ): string | null => {
    const targets = readOrbTargets(target, forceRefresh);
    const tolerance = target === 'fab' ? 18 : 24;
    return findClosestHoveredOrbId({ x: clientX, y: clientY }, targets, tolerance);
  };

  const startHoldGesture = (
    target: Exclude<HoldTarget, null>,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Only arm gesture if there is at least one wired handler for this target
    const orbIds = getOrbIdsForTarget(target);
    const hasAnyHandler = orbIds.some((id) => Boolean(actionHandlersRef.current[id]));
    if (!hasAnyHandler) return;

    resetGestureState();
    const start: Point2D = { x: e.clientX, y: e.clientY };
    startPointRef.current = start;
    suppressNextClickTargetRef.current = null;

    const flushPointerMove = () => {
      moveRafRef.current = null;
      const point = pendingPointerRef.current;
      const currentHold = activeHoldRef.current;
      const startPt = startPointRef.current;
      if (!point || !currentHold || !startPt) return;

      const deltaX = point.x - startPt.x;
      const deltaY = point.y - startPt.y;
      const dragEl = dragElRefs.current[currentHold];

      if (dragEl) {
        if (currentHold === 'fab') {
          const offset = computeRadialDragOffset(deltaX, deltaY, 9);
          dragEl.style.transform =
            offset.x !== 0 || offset.y !== 0
              ? `translate3d(${offset.x}px, calc(-0.25rem + ${offset.y}px), 0)`
              : '';
        } else {
          const offsetY = computeWalletDragOffset(deltaY);
          dragEl.style.transform =
            offsetY !== 0 ? `translate3d(0, ${offsetY}px, 0)` : '';
        }
      }

      const hitId = detectHoveredOrb(currentHold, point.x, point.y, false);
      setHoveredSafe(hitId);
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!startPointRef.current) return;

      const currentHold = activeHoldRef.current;
      if (!currentHold) {
        if (
          shouldCancelPendingHold(startPointRef.current, {
            x: moveEvent.clientX,
            y: moveEvent.clientY,
          })
        ) {
          resetGestureState();
        }
        return;
      }

      pendingPointerRef.current = { x: moveEvent.clientX, y: moveEvent.clientY };
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(flushPointerMove);
      }
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      const currentHold = activeHoldRef.current;
      let pendingHitId: string | null = null;
      let releaseOrigin: Point2D | undefined;

      if (currentHold) {
        pendingHitId = detectHoveredOrb(currentHold, upEvent.clientX, upEvent.clientY, true);
        if (pendingHitId) {
          const orbEl = orbRefs.current[pendingHitId];
          const orbRect = orbEl ? orbEl.getBoundingClientRect() : null;
          const hasPointerCoords =
            Number.isFinite(upEvent.clientX) &&
            Number.isFinite(upEvent.clientY) &&
            (upEvent.clientX > 0 || upEvent.clientY > 0);
          releaseOrigin = hasPointerCoords
            ? { x: upEvent.clientX, y: upEvent.clientY }
            : orbRect
            ? {
                x: orbRect.left + orbRect.width / 2,
                y: orbRect.top + orbRect.height / 2,
              }
            : undefined;
        }
        window.setTimeout(() => {
          suppressNextClickTargetRef.current = null;
        }, 120);
      }

      resetGestureState();

      if (pendingHitId) {
        const handler = actionHandlersRef.current[pendingHitId];
        handler?.(releaseOrigin);
      }
    };

    const handlePointerCancel = () => {
      window.setTimeout(() => {
        suppressNextClickTargetRef.current = null;
      }, 120);
      resetGestureState();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };

    holdTimerRef.current = window.setTimeout(() => {
      activeHoldRef.current = target;
      suppressNextClickTargetRef.current = target;
      cachedOrbTargetsRef.current = [];
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      cacheReadyAfterRef.current = nowMs + 180;
      setActiveHoldTarget(target);
      setHoveredSafe(null);
    }, PRIVACY_HOLD_DELAY_MS);
  };

  const handleButtonClick = (target: Exclude<HoldTarget, null>, fallbackClick: () => void) => {
    if (suppressNextClickTargetRef.current === target) {
      suppressNextClickTargetRef.current = null;
      return;
    }
    fallbackClick();
  };

  const renderSingleOrbOverlay = (
    target: ActiveTab,
    orbId: string,
    labelIdle: string,
    labelHover: string,
    icon: React.ReactNode
  ) => {
    const isOpen = activeHoldTarget === target;
    const isHovered = hoveredOrbId === orbId;

    return (
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.7 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.75 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className="absolute bottom-[calc(100%+16px)] left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none select-none"
          >
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap border shadow-sm transition-colors duration-150 ${
                isHovered
                  ? 'bg-zinc-900 text-white border-zinc-800 dark:bg-white dark:text-zinc-950 dark:border-white'
                  : 'bg-white/95 dark:bg-[#141418]/95 text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/12'
              }`}
            >
              {isHovered ? labelHover : labelIdle}
            </span>

            <div
              ref={(el) => {
                orbRefs.current[orbId] = el;
              }}
              data-testid={`bottom-nav-${orbId}-orb`}
              data-active={isHovered ? 'true' : 'false'}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-150 ${
                isHovered
                  ? 'scale-115 bg-zinc-900 text-white border border-zinc-800 shadow-[0_10px_28px_rgba(0,0,0,0.28)] ring-4 ring-zinc-900/15 dark:bg-white dark:text-zinc-950 dark:border-white dark:shadow-[0_10px_28px_rgba(255,255,255,0.25)] dark:ring-white/20'
                  : 'liquid-glass-bar text-zinc-800 dark:text-zinc-100 shadow-lg'
              }`}
            >
              {icon}
            </div>

            <ChevronUp
              className={`w-3.5 h-3.5 -mt-0.5 transition-colors duration-150 ${
                isHovered ? 'text-zinc-900 dark:text-white animate-bounce' : 'text-zinc-400 dark:text-zinc-500'
              }`}
            />
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  const fabStatusLabel =
    hoveredOrbId === 'income'
      ? 'Solte p/ Entrada'
      : hoveredOrbId === 'category'
      ? 'Solte p/ Categoria'
      : 'Arraste até uma ação';

  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none"
    >
      <div
        data-tour-id="bottom-nav-bar"
        className="w-full max-w-md mx-auto px-4 pb-[max(0.85rem,calc(env(safe-area-inset-bottom)+0.45rem))] pt-1 pointer-events-auto flex items-center gap-2.5"
      >
        {/* Liquid Glass Pill Dock containing ONLY the 4 navigation icons */}
        <div
          role="tablist"
          aria-label="Menu principal"
          className="relative flex-1 h-[54px] rounded-full liquid-glass-bar p-1.5"
        >
          {/* Pure horizontal GPU transform highlight — never jumps vertically when page scrolls */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-1.5">
            <div
              data-testid="bottom-nav-active-pill"
              className="h-full w-1/4 px-0.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
              style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
            >
              <div className="w-full h-full rounded-full bg-white/90 dark:bg-white/12 border border-white/80 dark:border-white/15 shadow-xs" />
            </div>
          </div>

          <div className="relative z-10 h-full grid grid-cols-4 items-center">
            {/* 1. Orçamento (Carteira) — Hold & Drag Up to Toggle Hide Values */}
            <div className="relative h-full flex items-center justify-center">
              {renderSingleOrbOverlay(
                'budget',
                'privacy',
                hideValues ? 'Arraste p/ exibir' : 'Arraste p/ ocultar',
                hideValues ? 'Solte p/ exibir' : 'Solte p/ ocultar',
                hideValues ? (
                  <Eye className="w-5 h-5 stroke-[2.2]" />
                ) : (
                  <EyeOff className="w-5 h-5 stroke-[2.2]" />
                )
              )}

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'budget'}
                aria-label="Orçamento"
                title="Toque para abrir Orçamento • Segure e arraste para ocultar valores"
                onPointerDown={(e) => startHoldGesture('budget', e)}
                onClick={() => handleButtonClick('budget', () => onChangeTab('budget'))}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative w-full h-full min-h-[42px] rounded-full flex items-center justify-center select-none touch-none cursor-pointer transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/45 dark:focus-visible:ring-white/45 ${
                  activeTab === 'budget'
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <div
                  ref={(el) => {
                    dragElRefs.current.budget = el;
                  }}
                  className="relative z-10 flex items-center justify-center will-change-transform"
                >
                  <Wallet
                    className={`w-5 h-5 transition-transform duration-200 ${
                      activeTab === 'budget'
                        ? 'scale-105 text-zinc-950 dark:text-white stroke-[2.25]'
                        : 'stroke-[1.9]'
                    }`}
                  />
                  {hideValues && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-zinc-900 dark:bg-white ring-2 ring-white/90 dark:ring-zinc-900 pointer-events-none"
                    />
                  )}
                </div>
              </button>
            </div>

            {/* 2. Calendário — Hold & Drag Up to Jump to Today */}
            <div className="relative h-full flex items-center justify-center">
              {renderSingleOrbOverlay(
                'calendar',
                'today',
                'Arraste p/ hoje',
                'Solte p/ hoje',
                <CalendarCheck2 className="w-5 h-5 stroke-[2.2]" />
              )}

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'calendar'}
                aria-label="Calendário"
                title="Toque para abrir Calendário • Segure e arraste para ir para hoje"
                onPointerDown={(e) => startHoldGesture('calendar', e)}
                onClick={() => handleButtonClick('calendar', () => onChangeTab('calendar'))}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative w-full h-full min-h-[42px] rounded-full flex items-center justify-center select-none touch-none cursor-pointer transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/45 dark:focus-visible:ring-white/45 ${
                  activeTab === 'calendar'
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <div
                  ref={(el) => {
                    dragElRefs.current.calendar = el;
                  }}
                  className="relative z-10 flex items-center justify-center will-change-transform"
                >
                  <CalendarDays
                    className={`w-5 h-5 transition-transform duration-200 ${
                      activeTab === 'calendar'
                        ? 'scale-105 text-zinc-950 dark:text-white stroke-[2.25]'
                        : 'stroke-[1.9]'
                    }`}
                  />
                  {hasUnseenCalendarEvents && activeTab !== 'calendar' && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-zinc-900 dark:bg-white ring-2 ring-white/90 dark:ring-zinc-900" />
                  )}
                </div>
              </button>
            </div>

            {/* 3. Perfil */}
            <div className="relative h-full flex items-center justify-center">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'profile'}
                aria-label="Perfil"
                title="Toque para abrir Perfil"
                onClick={() => handleButtonClick('profile', () => onChangeTab('profile'))}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative w-full h-full min-h-[42px] rounded-full flex items-center justify-center select-none touch-none cursor-pointer transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/45 dark:focus-visible:ring-white/45 ${
                  activeTab === 'profile'
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <div className="relative z-10 flex items-center justify-center">
                  <User
                    className={`w-5 h-5 transition-transform duration-200 ${
                      activeTab === 'profile'
                        ? 'scale-105 text-zinc-950 dark:text-white stroke-[2.25]'
                        : 'stroke-[1.9]'
                    }`}
                  />
                  {unseenBadgesCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 text-[9px] font-bold flex items-center justify-center shadow-xs pointer-events-none ring-2 ring-white/90 dark:ring-zinc-900"
                    >
                      {unseenBadgesCount}
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* 4. Configurações — Hold & Drag Up to Toggle Light / Dark Mode */}
            <div className="relative h-full flex items-center justify-center">
              {renderSingleOrbOverlay(
                'settings',
                'theme',
                theme === 'dark' ? 'Arraste p/ claro' : 'Arraste p/ escuro',
                theme === 'dark' ? 'Solte p/ claro' : 'Solte p/ escuro',
                theme === 'dark' ? (
                  <Sun className="w-5 h-5 stroke-[2.2]" />
                ) : (
                  <Moon className="w-5 h-5 stroke-[2.2]" />
                )
              )}

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'settings'}
                aria-label="Configurações"
                title="Toque para abrir Configurações • Segure e arraste para alternar tema"
                onPointerDown={(e) => startHoldGesture('settings', e)}
                onClick={() => handleButtonClick('settings', () => onChangeTab('settings'))}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative w-full h-full min-h-[42px] rounded-full flex items-center justify-center select-none touch-none cursor-pointer transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/45 dark:focus-visible:ring-white/45 ${
                  activeTab === 'settings'
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <div
                  ref={(el) => {
                    dragElRefs.current.settings = el;
                  }}
                  className="relative z-10 flex items-center justify-center will-change-transform"
                >
                  <Settings
                    className={`w-5 h-5 transition-transform duration-200 ${
                      activeTab === 'settings'
                        ? 'scale-105 text-zinc-950 dark:text-white stroke-[2.25]'
                        : 'stroke-[1.9]'
                    }`}
                  />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Detached Round Protruding (+) Action Button — Hold for 2-Action Quick Orbs */}
        <div className="relative shrink-0">
          <AnimatePresence>
            {activeHoldTarget === 'fab' && (
              <div
                data-testid="bottom-nav-fab-radial"
                className="pointer-events-none select-none z-50"
              >
                {/* Floating Context Prompt Pill */}
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.9 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 bottom-[calc(100%+144px)] z-50"
                >
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap border shadow-md transition-colors duration-150 ${
                      hoveredOrbId
                        ? 'bg-zinc-900 text-white border-zinc-800 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-white/95 dark:bg-[#141418]/95 text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/12'
                    }`}
                  >
                    {fabStatusLabel}
                  </span>
                </motion.div>

                {/* Orb 1: Entrada / Renda (Left diagonal) */}
                <motion.div
                  initial={{ opacity: 0, x: 36, y: 18, scale: 0.6 }}
                  animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24, y: 12, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 32, delay: 0.015 }}
                  className="absolute right-[84px] bottom-[calc(100%+26px)] flex flex-col items-center gap-1"
                >
                  <div
                    ref={(el) => {
                      orbRefs.current.income = el;
                    }}
                    data-testid="bottom-nav-income-orb"
                    data-active={hoveredOrbId === 'income' ? 'true' : 'false'}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-150 ${
                      hoveredOrbId === 'income'
                        ? 'scale-115 bg-zinc-900 text-white border border-zinc-800 shadow-[0_10px_28px_rgba(0,0,0,0.28)] ring-4 ring-zinc-900/15 dark:bg-white dark:text-zinc-950 dark:border-white dark:shadow-[0_10px_28px_rgba(255,255,255,0.25)] dark:ring-white/20'
                        : 'liquid-glass-bar text-zinc-900 dark:text-white shadow-lg'
                    }`}
                  >
                    <ArrowDownLeft className="w-5 h-5 stroke-[2.4]" />
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-tight whitespace-nowrap border shadow-xs ${
                      hoveredOrbId === 'income'
                        ? 'bg-zinc-900 text-white border-zinc-800 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-white/95 dark:bg-[#141418]/95 text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/10'
                    }`}
                  >
                    Entrada
                  </span>
                </motion.div>

                {/* Orb 2: Nova Categoria (Top above FAB) */}
                <motion.div
                  initial={{ opacity: 0, x: 0, y: 36, scale: 0.6 }}
                  animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 0, y: 24, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 32, delay: 0.035 }}
                  className="absolute right-[8px] bottom-[calc(100%+72px)] flex flex-col items-center gap-1"
                >
                  <div
                    ref={(el) => {
                      orbRefs.current.category = el;
                    }}
                    data-testid="bottom-nav-category-orb"
                    data-active={hoveredOrbId === 'category' ? 'true' : 'false'}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-150 ${
                      hoveredOrbId === 'category'
                        ? 'scale-115 bg-zinc-900 text-white border border-zinc-800 shadow-[0_10px_28px_rgba(0,0,0,0.28)] ring-4 ring-zinc-900/15 dark:bg-white dark:text-zinc-950 dark:border-white dark:shadow-[0_10px_28px_rgba(255,255,255,0.25)] dark:ring-white/20'
                        : 'liquid-glass-bar text-amber-600 dark:text-amber-400 shadow-lg'
                    }`}
                  >
                    <FolderPlus className="w-5 h-5 stroke-[2.1]" />
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-tight whitespace-nowrap border shadow-xs ${
                      hoveredOrbId === 'category'
                        ? 'bg-zinc-900 text-white border-zinc-800 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-white/95 dark:bg-[#141418]/95 text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/10'
                    }`}
                  >
                    Categoria
                  </span>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          <button
            ref={(el) => {
              dragElRefs.current.fab = el;
            }}
            type="button"
            aria-label="Registrar gasto ou reembolso"
            title="Toque para registrar gasto • Segure para Entrada ou Categoria"
            onPointerDown={(e) => startHoldGesture('fab', e)}
            onClick={() => handleButtonClick('fab', onQuickAddExpense)}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-[56px] h-[56px] -translate-y-1 rounded-full liquid-glass-fab text-zinc-950 flex items-center justify-center hover:brightness-105 active:scale-92 transition-transform duration-150 cursor-pointer select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/50 dark:focus-visible:ring-white/60 will-change-transform"
          >
            <Plus
              className={`w-6 h-6 stroke-[2.75] transition-transform duration-200 ${
                activeHoldTarget === 'fab' ? 'rotate-45' : ''
              }`}
            />
          </button>
        </div>
      </div>
    </nav>
  );
};

export const BottomNav = memo(BottomNavComponent);
