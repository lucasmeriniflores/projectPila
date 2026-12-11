import React, { memo, useEffect, useRef, useState } from 'react';
import {
  SunMedium,
  CalendarDays,
  ListChecks,
  Wallet,
  Target,
  Check,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FINANCE_SUB_TABS, FinanceSubTab } from './FinanceSubTabs';
import {
  computeNavScrubDeformation,
  computeTabLensEffect,
  NavBubbleDeformation,
} from '../utils/navDrag';

export type ActiveTab =
  | 'home'
  | 'budget'
  | 'calendar'
  | 'routine'
  | 'goals'
  | 'profile'
  | 'settings';

const MAIN_NAV_TABS: Array<{
  id: 'home' | 'calendar' | 'routine' | 'budget' | 'goals';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Meu Dia', icon: SunMedium },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'routine', label: 'Hábito', icon: ListChecks },
  { id: 'budget', label: 'Financeiro', icon: Wallet },
  { id: 'goals', label: 'Metas', icon: Target },
];

interface BottomNavProps {
  activeTab: ActiveTab;
  financeSubTab: FinanceSubTab;
  onChangeTab: (tab: ActiveTab) => void;
  onChangeFinanceSubTab: (sub: FinanceSubTab) => void;
  animationsEnabled?: boolean;
}

const HOLD_DELAY_MS = 250;
const SCRUB_HOLD_POP_MS = 135;
const SWIPE_UP_TRIGGER_PX = -14;

const BottomNavComponent: React.FC<BottomNavProps> = ({
  activeTab,
  financeSubTab,
  onChangeTab,
  onChangeFinanceSubTab,
  animationsEnabled = true,
}) => {
  const [isFinanceMenuOpen, setIsFinanceMenuOpen] = useState(false);
  const [hoveredFinanceSub, setHoveredFinanceSub] = useState<FinanceSubTab | null>(null);
  const [scrubDeform, setScrubDeform] = useState<NavBubbleDeformation | null>(null);

  const navContainerRef = useRef<HTMLDivElement>(null);
  const tablistRef = useRef<HTMLDivElement>(null);
  const quickItemRefs = useRef<Partial<Record<FinanceSubTab, HTMLButtonElement | null>>>({});
  const holdTimerRef = useRef<number | null>(null);
  const startPointRef = useRef<{
    x: number;
    y: number;
    startIndex: number;
    startedOnFinance: boolean;
    lastX: number;
    lastTime: number;
    vx: number;
    isScrubbing: boolean;
  } | null>(null);
  const scrubDeformRef = useRef<NavBubbleDeformation | null>(null);
  const menuOpenRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const hoveredSubRef = useRef<FinanceSubTab | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const setHoveredSubSafe = (next: FinanceSubTab | null) => {
    if (hoveredSubRef.current === next) return;
    hoveredSubRef.current = next;
    setHoveredFinanceSub(next);
  };

  const setScrubDeformSafe = (next: NavBubbleDeformation | null) => {
    scrubDeformRef.current = next;
    setScrubDeform(next);
  };

  const openFinanceQuickMenu = () => {
    if (menuOpenRef.current) return;
    menuOpenRef.current = true;
    suppressNextClickRef.current = true;
    setIsFinanceMenuOpen(true);
  };

  const closeFinanceQuickMenu = () => {
    menuOpenRef.current = false;
    setIsFinanceMenuOpen(false);
    setHoveredSubSafe(null);
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const cleanupGestureListeners = () => {
    clearHoldTimer();
    cleanupListenersRef.current?.();
    cleanupListenersRef.current = null;
    startPointRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupGestureListeners();
    };
  }, []);

  useEffect(() => {
    closeFinanceQuickMenu();
  }, [activeTab]);

  // Close menu if tapping outside when opened and left open by a hold-in-place
  useEffect(() => {
    if (!isFinanceMenuOpen) return;
    const handleDocPointerDown = (e: PointerEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        closeFinanceQuickMenu();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFinanceQuickMenu();
    };
    document.addEventListener('pointerdown', handleDocPointerDown);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleDocPointerDown);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isFinanceMenuOpen]);

  const detectHoveredSubTab = (clientX: number, clientY: number): FinanceSubTab | null => {
    for (const item of FINANCE_SUB_TABS) {
      const el = quickItemRefs.current[item.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left - 36 &&
        clientX <= rect.right + 36 &&
        clientY >= rect.top - 4 &&
        clientY <= rect.bottom + 4
      ) {
        return item.id;
      }
    }
    return null;
  };

  const jumpToFinanceSubTab = (sub: FinanceSubTab) => {
    suppressNextClickRef.current = false;
    onChangeFinanceSubTab(sub);
    onChangeTab('budget');
    closeFinanceQuickMenu();
  };

  const handleTabPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    slotIndex: number,
    isFinance: boolean
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    cleanupGestureListeners();
    const now = performance.now();
    startPointRef.current = {
      x: e.clientX,
      y: e.clientY,
      startIndex: slotIndex,
      startedOnFinance: isFinance,
      lastX: e.clientX,
      lastTime: now,
      vx: 0,
      isScrubbing: false,
    };
    suppressNextClickRef.current = false;

    const getSlotWidth = () => {
      const width = tablistRef.current?.getBoundingClientRect().width || 320;
      return Math.max(44, (width - 8) / MAIN_NAV_TABS.length);
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const state = startPointRef.current;
      if (!state) return;

      const dx = moveEvent.clientX - state.x;
      const dy = moveEvent.clientY - state.y;
      const moveNow = performance.now();
      const dt = Math.max(8, moveNow - state.lastTime);
      const instantVx = (moveEvent.clientX - state.lastX) / dt;
      state.vx = state.vx * 0.55 + instantVx * 0.45;
      state.lastX = moveEvent.clientX;
      state.lastTime = moveNow;

      if (!state.isScrubbing) {
        if (state.startedOnFinance) {
          if (!menuOpenRef.current && dy <= SWIPE_UP_TRIGGER_PX && Math.abs(dx) < 36) {
            clearHoldTimer();
            openFinanceQuickMenu();
          } else if (menuOpenRef.current && dy > -12 && Math.abs(dx) > 32) {
            closeFinanceQuickMenu();
            state.isScrubbing = true;
            suppressNextClickRef.current = true;
          } else if (!menuOpenRef.current && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.05) {
            clearHoldTimer();
            state.isScrubbing = true;
            suppressNextClickRef.current = true;
          }
        } else {
          if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.0) {
            clearHoldTimer();
            state.isScrubbing = true;
            suppressNextClickRef.current = true;
          } else if (Math.abs(dy) > 22) {
            cleanupGestureListeners();
            return;
          }
        }
      }

      if (state.isScrubbing) {
        const deform = computeNavScrubDeformation({
          startIndex: state.startIndex,
          deltaX: dx,
          slotWidth: getSlotWidth(),
          velocityPxPerMs: state.vx,
          tabCount: MAIN_NAV_TABS.length,
        });
        setScrubDeformSafe(deform);
        return;
      }

      if (menuOpenRef.current) {
        const hit = detectHoveredSubTab(moveEvent.clientX, moveEvent.clientY);
        setHoveredSubSafe(hit);
      }
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      const state = startPointRef.current;
      const wasScrubbing = Boolean(state?.isScrubbing);
      const finalDeform = scrubDeformRef.current;
      const wasMenuOpen = menuOpenRef.current;
      const finalHit = wasMenuOpen
        ? detectHoveredSubTab(upEvent.clientX, upEvent.clientY) || hoveredSubRef.current
        : null;

      cleanupGestureListeners();
      setScrubDeformSafe(null);

      if (wasScrubbing || wasMenuOpen || suppressNextClickRef.current) {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 140);
      }

      if (wasScrubbing && finalDeform) {
        const targetTab = MAIN_NAV_TABS[finalDeform.nearestIndex]?.id;
        if (targetTab) {
          onChangeTab(targetTab);
        }
        return;
      }

      if (wasMenuOpen && finalHit) {
        jumpToFinanceSubTab(finalHit);
      }
    };

    const handlePointerCancel = () => {
      cleanupGestureListeners();
      setScrubDeformSafe(null);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 120);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };

    if (isFinance) {
      holdTimerRef.current = window.setTimeout(() => {
        if (!startPointRef.current?.isScrubbing) {
          openFinanceQuickMenu();
        }
      }, HOLD_DELAY_MS);
    } else {
      holdTimerRef.current = window.setTimeout(() => {
        const state = startPointRef.current;
        if (!state || state.isScrubbing) return;
        state.isScrubbing = true;
        suppressNextClickRef.current = true;
        setScrubDeformSafe(
          computeNavScrubDeformation({
            startIndex: state.startIndex,
            deltaX: state.lastX - state.x,
            slotWidth: getSlotWidth(),
            velocityPxPerMs: 0,
            tabCount: MAIN_NAV_TABS.length,
          })
        );
      }, SCRUB_HOLD_POP_MS);
    }
  };

  const handleTabClick = (tabId: 'home' | 'calendar' | 'routine' | 'budget' | 'goals') => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (tabId === 'budget' && isFinanceMenuOpen) {
      closeFinanceQuickMenu();
      return;
    }
    onChangeTab(tabId);
  };

  const activeMainIdx = MAIN_NAV_TABS.findIndex((item) => item.id === activeTab);
  const isScrubbing = scrubDeform !== null;
  const displayBubbleIdx = scrubDeform ? scrubDeform.clampedIndex : activeMainIdx;
  const showBubble = displayBubbleIdx >= -0.45;

  return (
    <nav
      ref={navContainerRef}
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none flex"
    >
      <div
        data-tour-id="bottom-nav-bar"
        className="w-full max-w-md mx-auto px-3.5 sm:px-4 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.4rem))] pt-1 pointer-events-auto"
      >
        <div
          ref={tablistRef}
          role="tablist"
          aria-label="Abas do aplicativo"
          data-nav-scrubbing={isScrubbing ? 'true' : 'false'}
          style={{
            transform: scrubDeform
              ? `translate3d(${scrubDeform.barTranslateX}px, 0, 0) scale(${scrubDeform.barScaleX}, ${scrubDeform.barScaleY})`
              : 'translate3d(0, 0, 0) scale(1, 1)',
            transition: isScrubbing
              ? 'none'
              : animationsEnabled
              ? 'transform 340ms cubic-bezier(0.22, 1.35, 0.36, 1)'
              : 'none',
          }}
          className={`relative h-[54px] rounded-full liquid-glass-bar p-1 will-change-transform ${
            isScrubbing ? 'cursor-grabbing' : ''
          }`}
        >
          {/* Specular liquid prism light bulge inside the dock as the bubble glides */}
          {isScrubbing && scrubDeform && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full overflow-hidden liquid-glass-scrub-sheen"
              style={
                {
                  '--scrub-lens-x': `${scrubDeform.lensPercentX}%`,
                } as React.CSSProperties
              }
            />
          )}

          {/* Active / Scrubbing Sliding Liquid Glass Bubble */}
          {showBubble && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-1">
              <div
                data-testid="bottom-nav-active-pill"
                className="h-full w-1/5 px-0.5 will-change-transform"
                style={{
                  transform: `translate3d(${displayBubbleIdx * 100}%, 0, 0)`,
                  transition: isScrubbing
                    ? 'none'
                    : animationsEnabled
                    ? 'transform 260ms cubic-bezier(0.22, 1.24, 0.36, 1)'
                    : 'none',
                }}
              >
                <div
                  className={`relative w-full h-full rounded-full overflow-hidden will-change-transform ${
                    isScrubbing
                      ? 'liquid-glass-active-pill-scrubbing'
                      : 'liquid-glass-active-pill'
                  }`}
                  style={{
                    transform: scrubDeform
                      ? `scale(${scrubDeform.bubbleScaleX}, ${scrubDeform.bubbleScaleY}) skewX(${scrubDeform.bubbleSkewX}deg)`
                      : 'scale(1, 1) skewX(0deg)',
                    transition: isScrubbing
                      ? 'transform 75ms ease-out'
                      : animationsEnabled
                      ? 'transform 340ms cubic-bezier(0.22, 1.4, 0.36, 1)'
                      : 'none',
                  }}
                />
              </div>
            </div>
          )}

          <div className="relative z-10 h-full grid grid-cols-5 items-center">
            {MAIN_NAV_TABS.map((item, idx) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const lens = isScrubbing
                ? computeTabLensEffect(
                    displayBubbleIdx,
                    idx,
                    scrubDeform?.bubbleScaleX ?? 1
                  )
                : { proximity: 0, scale: 1, scaleX: 1, translateY: 0 };
              const isHighlighted = isScrubbing
                ? scrubDeform?.nearestIndex === idx || lens.proximity > 0.58
                : active;
              const isFinance = item.id === 'budget';

              return (
                <div key={item.id} className="relative h-full flex items-center justify-center">
                  {/* Hold / Swipe-Up Quick Menu above Financeiro */}
                  {isFinance && (
                    <AnimatePresence>
                      {isFinanceMenuOpen && (
                        <motion.div
                          data-testid="bottom-nav-finance-quick-menu"
                          role="menu"
                          aria-label="Atalhos do Financeiro"
                          initial={
                            animationsEnabled
                              ? { opacity: 0, y: 12, scale: 0.94 }
                              : false
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={
                            animationsEnabled
                              ? { opacity: 0, y: 8, scale: 0.95 }
                              : undefined
                          }
                          transition={
                            animationsEnabled
                              ? { type: 'spring', stiffness: 480, damping: 32 }
                              : { duration: 0 }
                          }
                          className="absolute bottom-[calc(100%+12px)] right-0 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto z-50 w-44 rounded-[24px] liquid-glass-popover p-1.5 select-none"
                        >
                          <div className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400 dark:text-zinc-500 border-b border-zinc-200/60 dark:border-white/[0.06] mb-1">
                            Financeiro
                          </div>
                          <div className="space-y-0.5">
                            {FINANCE_SUB_TABS.map((sub) => {
                              const SubIcon = sub.icon;
                              const isCurrent =
                                activeTab === 'budget' && financeSubTab === sub.id;
                              const isHovered = hoveredFinanceSub === sub.id;

                              return (
                                <button
                                  key={sub.id}
                                  ref={(el) => {
                                    quickItemRefs.current[sub.id] = el;
                                  }}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => jumpToFinanceSubTab(sub.id)}
                                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                                    isHovered
                                      ? 'bg-emerald-600 text-white font-semibold'
                                      : isCurrent
                                      ? 'liquid-glass-active-pill text-emerald-700 dark:text-emerald-300 font-semibold'
                                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-white/45 dark:hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{sub.label}</span>
                                  </span>
                                  {isCurrent && !isHovered && (
                                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  )}

                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={
                      isFinance
                        ? 'Financeiro (segure ou deslize para cima para submenus)'
                        : item.label
                    }
                    aria-haspopup={isFinance ? 'menu' : undefined}
                    aria-expanded={isFinance ? isFinanceMenuOpen : undefined}
                    onPointerDown={(e) => handleTabPointerDown(e, idx, isFinance)}
                    onClick={() => handleTabClick(item.id)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`relative w-full h-full min-h-[44px] rounded-full flex flex-col items-center justify-center gap-0.5 px-1 select-none touch-none transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${
                      isScrubbing ? 'cursor-grabbing' : 'cursor-pointer'
                    } ${
                      isHighlighted
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 liquid-glass-hover-pill'
                    }`}
                  >
                    <span
                      data-testid={`bottom-nav-lens-${item.id}`}
                      style={{
                        transform: isScrubbing
                          ? `translate3d(0, ${lens.translateY}px, 0) scale(${Number(
                              (lens.scale * lens.scaleX).toFixed(3)
                            )}, ${lens.scale})`
                          : 'translate3d(0, 0, 0) scale(1, 1)',
                        transition: isScrubbing
                          ? 'none'
                          : animationsEnabled
                          ? 'transform 300ms cubic-bezier(0.22, 1.36, 0.36, 1)'
                          : 'none',
                      }}
                      className="flex flex-col items-center justify-center gap-0.5 will-change-transform"
                    >
                      <Icon
                        className={`w-[18px] h-[18px] transition-colors duration-150 ${
                          isHighlighted ? 'stroke-[2.25]' : 'stroke-[1.85]'
                        }`}
                      />
                      <span className="text-[9.5px] sm:text-[10px] font-semibold leading-none tracking-tight whitespace-nowrap">
                        {item.label}
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
};

export const BottomNav = memo(BottomNavComponent);
