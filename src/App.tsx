import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Plus, Copy, AlertCircle } from 'lucide-react';
import {
  AppData,
  Category,
  CategoryKind,
  Expense,
  ExpenseKind,
  MonthData,
  IncomeEntry,
  RecurringTemplate,
} from './types/finance';
import {
  applyInstallmentsAcrossMonths,
  applyRecurringTemplatesToMonth,
  calculateCumulativeGoalSaved,
  calculateMonthComparison,
  calculateMonthSummary,
  copyCategoriesFromPreviousMonth,
  createEmptyMonthData,
  detachRecurringTemplateFromMonths,
  getMonthKey,
  getNextMonth,
  getPreviousMonth,
  getSmartDefaultDateForMonth,
  loadAppData,
  pauseRecurringTemplateInMonths,
  saveAppData,
  shouldAutoApplyRecurringToMonth,
  syncRecurringTemplateInMonths,
  STORAGE_KEY,
} from './utils/finance';
import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { CategoryCard } from './components/CategoryCard';
import { CategoryModal } from './components/CategoryModal';
import { ExpenseModal } from './components/ExpenseModal';
import { IncomeModal } from './components/IncomeModal';
import { SettingsView } from './components/SettingsView';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal';
import { CopyPreviousMonthBanner } from './components/CopyPreviousMonthBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SplashScreen } from './components/SplashScreen';
import { UndoToast, UndoToastItem } from './components/UndoToast';
import { Reorder, motion } from 'motion/react';
import { ReorderableCategoryItem } from './components/ReorderableCategoryItem';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { ExpensesCalendar } from './components/ExpensesCalendar';
import { ProfileView } from './components/ProfileView';
import { UserProfile } from './types/profile';
import { evaluateAllBadges } from './utils/badges';
import {
  loadUserProfile,
  saveUserProfile,
  PROFILE_STORAGE_KEY,
  getDefaultProfile,
} from './utils/profileStorage';
import { forceUnlockBodyScroll } from './utils/scrollLock';
import {
  AppTheme,
  ThemeTransitionOrigin,
  applyThemeToDocument,
  clampThemeOrigin,
  computeThemeRevealRadius,
  getStoredTheme,
  setStoredTheme,
} from './utils/theme';
import { getStoredHideValues, setStoredHideValues } from './utils/privacy';
import { PilaContextInput } from './utils/pilaBehavior';
import { PilaChatPage } from './components/PilaChatPage';
import {
  ApplyPilaActionsResult,
  applyPilaProposedActionsToMonth,
  PilaProposedAction,
} from './utils/pilaChatActions';
import {
  areBadgeMapsEqual,
  clearOverflowAppDataFromIDB,
  createIdleScheduler,
  IDB_OVERFLOW_FLAG_KEY,
  loadOverflowAppDataFromIDB,
} from './utils/storageOptimization';

export default function App() {
  // Current active date selection
  const now = useMemo(() => new Date(), []);
  const [currentMonth, setCurrentMonth] = useState<number>(() => now.getMonth() + 1);
  const [currentYear, setCurrentYear] = useState<number>(() => now.getFullYear());
  const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('budget');
  const [activePage, setActivePage] = useState<'app' | 'chat'>('app');
  const [hasOpenedChat, setHasOpenedChat] = useState(false);
  const [chatVisitKey, setChatVisitKey] = useState(0);
  const [appVisitKey, setAppVisitKey] = useState(0);

  useEffect(() => {
    if (!slideDirection) return;
    const t = window.setTimeout(() => setSlideDirection(null), 260);
    return () => window.clearTimeout(t);
  }, [slideDirection, currentMonth, currentYear]);

  // Light / Dark theme state
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
    setStoredTheme(theme);
  }, [theme]);

  // Privacy mode (hide monetary values)
  const [hideValues, setHideValues] = useState<boolean>(() => getStoredHideValues());

  useEffect(() => {
    setStoredHideValues(hideValues);
  }, [hideValues]);

  // Reset scroll to top on tab switch so screens like Configurações never open scrolled down
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab]);

  // Master App Data (single synchronous parse on cold start)
  const [appData, setAppData] = useState<AppData>(() => loadAppData());

  // If dataset spilled into IndexedDB overflow on a previous session, hydrate full history in background
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(IDB_OVERFLOW_FLAG_KEY) !== '1') return;
    let cancelled = false;
    loadOverflowAppDataFromIDB().then((idbData) => {
      if (cancelled || !idbData?.months) return;
      setAppData((prev) => ({
        ...idbData,
        months: {
          ...idbData.months,
          ...prev.months,
        },
        recurringTemplates: prev.recurringTemplates?.length
          ? prev.recurringTemplates
          : idbData.recurringTemplates,
        profile: prev.profile || idbData.profile,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // User Profile and Badges State (reuses already-parsed initial appData)
  const [profile, setProfile] = useState<UserProfile>(() => {
    const loaded = loadUserProfile();
    const appProfile = appData.profile;
    const baseProfile: UserProfile = {
      ...loaded,
      ...(appProfile || {}),
      unlockedBadges: {
        ...(loaded.unlockedBadges || {}),
        ...(appProfile?.unlockedBadges || {}),
      },
    };
    const evaluated = evaluateAllBadges(baseProfile, appData);
    return {
      ...baseProfile,
      unlockedBadges: evaluated,
    };
  });

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const appDataRef = useRef(appData);
  appDataRef.current = appData;

  // Evaluate badges lazily (debounced + idle frame) using O(k) structural comparison
  const isFirstBadgeEvalRef = useRef(true);
  useEffect(() => {
    if (isFirstBadgeEvalRef.current) {
      isFirstBadgeEvalRef.current = false;
      return;
    }
    let idleHandle: number | null = null;
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const runEval = () => {
      const currentProfile = profileRef.current;
      const updatedBadges = evaluateAllBadges(currentProfile, appData);
      if (!areBadgeMapsEqual(currentProfile.unlockedBadges, updatedBadges)) {
        setProfile((prev) => {
          if (areBadgeMapsEqual(prev.unlockedBadges, updatedBadges)) return prev;
          const next = { ...prev, unlockedBadges: updatedBadges };
          saveUserProfile(next);
          return next;
        });
      }
    };

    const timer = window.setTimeout(() => {
      if (typeof winWithIdle.requestIdleCallback === 'function') {
        idleHandle = winWithIdle.requestIdleCallback(runEval, { timeout: 600 });
      } else {
        runEval();
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      if (idleHandle !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
        winWithIdle.cancelIdleCallback(idleHandle);
      }
    };
  }, [appData, profile.username]);

  // Unlocked badges count
  const unlockedBadgesCount = useMemo(() => {
    return Object.values(profile.unlockedBadges || {}).filter(
      (b) => b && b.highestTier > 0
    ).length;
  }, [profile.unlockedBadges]);

  // Track last seen badges count so badge pill disappears once user views profile
  const [lastSeenBadgesCount, setLastSeenBadgesCount] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return parseInt(localStorage.getItem('sempila_last_seen_badges') || '0', 10);
  });

  // Whenever user opens profile tab, mark badges as seen
  useEffect(() => {
    if (activeTab === 'profile') {
      setLastSeenBadgesCount(unlockedBadgesCount);
      localStorage.setItem('sempila_last_seen_badges', String(unlockedBadgesCount));
    }
  }, [activeTab, unlockedBadgesCount]);

  const unseenBadgesCount = Math.max(0, unlockedBadgesCount - lastSeenBadgesCount);

  // Total calendar movements (expenses + incomes) across the app data
  const totalCalendarMovementsCount = useMemo(() => {
    let count = 0;
    for (const m of Object.values(appData.months || {})) {
      count += (m.incomes || []).length;
      for (const cat of m.categories || []) {
        count += (cat.expenses || []).length;
      }
    }
    return count;
  }, [appData.months]);

  // Track last seen calendar movements count so notification dot disappears once user views calendar
  const [lastSeenCalendarMovements, setLastSeenCalendarMovements] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return parseInt(localStorage.getItem('sempila_last_seen_calendar_movements') || '0', 10);
  });

  // Whenever user opens calendar tab, mark calendar movements as seen
  useEffect(() => {
    if (activeTab === 'calendar') {
      setLastSeenCalendarMovements(totalCalendarMovementsCount);
      localStorage.setItem(
        'sempila_last_seen_calendar_movements',
        String(totalCalendarMovementsCount)
      );
    }
  }, [activeTab, totalCalendarMovementsCount]);

  const hasUnseenCalendarMovements =
    totalCalendarMovementsCount > 0 &&
    totalCalendarMovementsCount > lastSeenCalendarMovements;

  // Animation setting
  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('sempila_animations_enabled') !== 'false';
  });

  // Apply animation class to body
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('disable-animations', !animationsEnabled);
      localStorage.setItem('sempila_animations_enabled', String(animationsEnabled));
    }
  }, [animationsEnabled]);

  const themeFadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (themeFadeTimerRef.current !== null) {
        window.clearTimeout(themeFadeTimerRef.current);
      }
    };
  }, []);

  const triggerThemeSmoothFade = useCallback(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (themeFadeTimerRef.current !== null) {
      window.clearTimeout(themeFadeTimerRef.current);
      themeFadeTimerRef.current = null;
    }
    root.classList.add('theme-smooth-fade');
    themeFadeTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-smooth-fade');
      themeFadeTimerRef.current = null;
    }, 340);
  }, []);

  const handleThemeChange = useCallback(
    (nextTheme: AppTheme, origin?: ThemeTransitionOrigin) => {
      if (nextTheme === theme) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

      if (
        origin &&
        animationsEnabled &&
        !prefersReducedMotion &&
        typeof document !== 'undefined' &&
        typeof (document as Document & { startViewTransition?: unknown }).startViewTransition ===
          'function'
      ) {
        const root = document.documentElement;
        const clamped = clampThemeOrigin(origin, {
          width: window.innerWidth,
          height: window.innerHeight,
        });
        const maxRadius = computeThemeRevealRadius(clamped, {
          width: window.innerWidth,
          height: window.innerHeight,
        });

        root.classList.remove('theme-smooth-fade');
        root.classList.add('theme-circular-reveal');

        const docWithVT = document as Document & {
          startViewTransition: (cb: () => void) => {
            ready: Promise<void>;
            finished: Promise<void>;
          };
        };

        const transition = docWithVT.startViewTransition(() => {
          flushSync(() => {
            setTheme(nextTheme);
          });
          applyThemeToDocument(nextTheme);
          setStoredTheme(nextTheme);
        });

        transition.ready
          .then(() => {
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${clamped.x}px ${clamped.y}px)`,
                  `circle(${maxRadius}px at ${clamped.x}px ${clamped.y}px)`,
                ],
              },
              {
                duration: 540,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {});

        transition.finished.finally(() => {
          root.classList.remove('theme-circular-reveal');
        });
        return;
      }

      if (animationsEnabled && !prefersReducedMotion) {
        triggerThemeSmoothFade();
      }
      setTheme(nextTheme);
    },
    [theme, animationsEnabled, triggerThemeSmoothFade]
  );

  // Modals state
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [incomeModalDefaultDate, setIncomeModalDefaultDate] = useState<string | undefined>(undefined);
  const [editingIncomeEntry, setEditingIncomeEntry] = useState<IncomeEntry | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return localStorage.getItem('sempila_onboarding_completed_v1') !== 'true';
  });

  const handleCompleteOnboarding = () => {
    setIsOnboardingOpen(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sempila_onboarding_completed_v1', 'true');
    }
  };

  const [calendarTodayToken, setCalendarTodayToken] = useState(0);
  const [pilaCelebrateSignal, setPilaCelebrateSignal] = useState(0);
  const triggerPilaCelebrate = useCallback(() => {
    setPilaCelebrateSignal((s) => s + 1);
  }, []);
  const handleConsumeTodayToken = useCallback(() => setCalendarTodayToken(0), []);
  const handleChangeTab = useCallback((tab: ActiveTab) => {
    setCalendarTodayToken(0);
    setActiveTab(tab);
  }, []);

  const [categoryModalState, setCategoryModalState] = useState<{
    isOpen: boolean;
    category?: Category | null;
  }>({ isOpen: false, category: null });
  const [expenseModalState, setExpenseModalState] = useState<{
    isOpen: boolean;
    category: Category | null;
    allowCategorySelection?: boolean;
    defaultDate?: string;
    defaultKind?: ExpenseKind;
    editingExpense?: Expense | null;
  }>({
    isOpen: false,
    category: null,
    allowCategorySelection: false,
    defaultKind: 'expense',
    editingExpense: null,
  });

  // Undo Toast state (restores snapshot within 4.5s)
  const [undoToastItem, setUndoToastItem] = useState<UndoToastItem | null>(null);
  const undoSnapshotRef = useRef<AppData | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissUndoToast = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    undoSnapshotRef.current = null;
    setUndoToastItem(null);
  }, []);

  const triggerUndo = useCallback((message: string, snapshot: AppData) => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
    }
    undoSnapshotRef.current = snapshot;
    setUndoToastItem({
      id: `undo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      message,
    });
    undoTimerRef.current = setTimeout(() => {
      undoSnapshotRef.current = null;
      undoTimerRef.current = null;
      setUndoToastItem(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // Horizontal swipe gesture tracking between months
  const swipeStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);

  // Debounced + idle persistence to LocalStorage (with synchronous flush on hide/unload)
  const latestPersistRef = useRef<{ appData: AppData; profile: UserProfile }>({
    appData,
    profile,
  });
  latestPersistRef.current = { appData, profile };

  const persistSchedulerRef = useRef<ReturnType<typeof createIdleScheduler> | null>(null);
  if (!persistSchedulerRef.current) {
    persistSchedulerRef.current = createIdleScheduler(() => {
      const { appData: currData, profile: currProfile } = latestPersistRef.current;
      saveAppData({
        ...currData,
        profile: currProfile,
      });
    }, 450);
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const scheduler = persistSchedulerRef.current!;
    const flushNow = () => scheduler.flush();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        scheduler.flush();
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      scheduler.flush();
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const isFirstPersistEffectRef = useRef(true);
  useEffect(() => {
    if (isFirstPersistEffectRef.current) {
      isFirstPersistEffectRef.current = false;
      return;
    }
    persistSchedulerRef.current?.schedule();
  }, [appData, profile]);

  // Current Month Key e.g. "2026-10"
  const currentKey = getMonthKey(currentMonth, currentYear);

  // Base stored month data (never written to state just by browsing)
  const rawMonthData: MonthData = useMemo(() => {
    return (
      appData.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0)
    );
  }, [appData.months, currentKey, currentMonth, currentYear]);

  // Display data: virtually projects active recurring templates without pre-saving unvisited future months
  const currentMonthData: MonthData = useMemo(() => {
    const templates = appData.recurringTemplates || [];
    if (templates.length === 0) return rawMonthData;
    return applyRecurringTemplatesToMonth(rawMonthData, templates).monthData;
  }, [rawMonthData, appData.recurringTemplates]);

  // Auto-apply active monthly recurring templates to persistent state ONLY up to the real current month
  useEffect(() => {
    const templates = appData.recurringTemplates || [];
    if (templates.length === 0) return;
    if (!shouldAutoApplyRecurringToMonth(currentMonth, currentYear, appData.months, now)) {
      return;
    }

    const monthBase =
      appData.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
    const { changed } = applyRecurringTemplatesToMonth(monthBase, templates);
    if (!changed) return;

    setAppData((prev) => {
      if (!shouldAutoApplyRecurringToMonth(currentMonth, currentYear, prev.months, now)) {
        return prev;
      }
      const existing =
        prev.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
      const applied = applyRecurringTemplatesToMonth(existing, prev.recurringTemplates || []);
      if (!applied.changed) return prev;
      return {
        ...prev,
        months: {
          ...prev.months,
          [currentKey]: applied.monthData,
        },
      };
    });
  }, [currentKey, currentMonth, currentYear, appData.recurringTemplates, appData.months, now]);

  // Previous Month info for copy & comparison features
  const prevMonthInfo = useMemo(
    () => getPreviousMonth(currentMonth, currentYear),
    [currentMonth, currentYear]
  );
  const prevKey = getMonthKey(prevMonthInfo.month, prevMonthInfo.year);
  const prevMonthData = appData.months[prevKey];
  const hasPrevCategories = !!(prevMonthData && prevMonthData.categories.length > 0);

  // Financial summary & month-over-month comparison
  const summary = useMemo(
    () => calculateMonthSummary(currentMonthData),
    [currentMonthData]
  );

  const monthComparison = useMemo(
    () => calculateMonthComparison(currentMonthData, prevMonthData),
    [currentMonthData, prevMonthData]
  );

  // Total expenses count this month
  const totalExpensesCount = useMemo(() => {
    return (currentMonthData.categories || []).reduce(
      (total, cat) => total + (cat.expenses ? cat.expenses.length : 0),
      0
    );
  }, [currentMonthData]);

  // Month update helper (materializes virtual recurring items only when user actively saves edits)
  const updateCurrentMonthData = useCallback(
    (updater: (prev: MonthData) => MonthData) => {
      setAppData((prev) => {
        const stored = prev.months[currentKey];
        const existing = stored
          ? stored
          : applyRecurringTemplatesToMonth(
              createEmptyMonthData(currentMonth, currentYear, 0),
              prev.recurringTemplates || []
            ).monthData;
        const updated = updater(existing);
        return {
          ...prev,
          months: {
            ...prev.months,
            [currentKey]: {
              ...updated,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [currentKey, currentMonth, currentYear]
  );

  const handleUndoDelete = useCallback(() => {
    const snapshot = undoSnapshotRef.current;
    if (!snapshot) return;

    setAppData(snapshot);
    setExpenseModalState((prev) => {
      if (!prev.isOpen || !prev.category) return prev;
      const restoredMonth = snapshot.months[currentKey];
      const restoredCat = restoredMonth?.categories.find((c) => c.id === prev.category!.id) || null;
      return {
        ...prev,
        category: restoredCat,
      };
    });
    dismissUndoToast();
  }, [currentKey, dismissUndoToast]);

  const handleJumpToCurrentMonth = useCallback(() => {
    const todayNow = new Date();
    const targetMonth = todayNow.getMonth() + 1;
    const targetYear = todayNow.getFullYear();
    if (targetMonth !== currentMonth || targetYear !== currentYear) {
      setSlideDirection(
        targetYear > currentYear || (targetYear === currentYear && targetMonth > currentMonth)
          ? 'right'
          : 'left'
      );
      setCurrentMonth(targetMonth);
      setCurrentYear(targetYear);
    }
  }, [currentMonth, currentYear]);

  // Handlers para Renda e Entradas de Dinheiro
  const handleAddIncomeEntry = (name: string, amount: number, date?: string) => {
    const fallbackDate = getSmartDefaultDateForMonth(currentMonth, currentYear);
    const newEntry: IncomeEntry = {
      id: `inc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name,
      amount,
      date: date || fallbackDate,
      createdAt: Date.now(),
    };

    updateCurrentMonthData((prev) => {
      const existingIncomes = prev.incomes || [];
      // Se antes o usuário tinha apenas uma renda direta (sem entradas cadastradas) e agora está cadastrando entradas,
      // preservamos o valor anterior como uma entrada de "Renda anterior"
      let updatedIncomes = [newEntry, ...existingIncomes];
      if (existingIncomes.length === 0 && (prev.income || 0) > 0) {
        const initialEntry: IncomeEntry = {
          id: `inc-base-${Date.now()}`,
          name: 'Renda anterior',
          amount: prev.income,
          date: fallbackDate,
          createdAt: Date.now() - 1000,
        };
        updatedIncomes = [newEntry, initialEntry];
      }

      const totalIncome = updatedIncomes.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      );

      return {
        ...prev,
        income: totalIncome,
        incomes: updatedIncomes,
      };
    });
    triggerPilaCelebrate();
  };

  const handleUpdateIncomeEntry = (
    incomeId: string,
    updates: { name: string; amount: number; date?: string; isRecurring?: boolean }
  ) => {
    setAppData((prev) => {
      const existingMonth = prev.months[currentKey]
        ? prev.months[currentKey]
        : applyRecurringTemplatesToMonth(
            createEmptyMonthData(currentMonth, currentYear, 0),
            prev.recurringTemplates || []
          ).monthData;
      const existingEntry = (existingMonth.incomes || []).find((i) => i.id === incomeId);
      if (!existingEntry) return prev;

      const parsedDay = updates.date
        ? Math.max(1, Math.min(31, parseInt(updates.date.split('-')[2], 10) || 1))
        : 1;
      const nowIso = new Date().toISOString();

      let nextTemplates = [...(prev.recurringTemplates || [])];
      let nextApplied = [...(existingMonth.appliedRecurringIds || [])];
      let nextRecurringId = existingEntry.recurringTemplateId;
      let shouldDetachTplId: string | null = null;
      let updatedTplToSync: RecurringTemplate | null = null;

      if (updates.isRecurring === true) {
        if (existingEntry.recurringTemplateId) {
          const existingTpl = nextTemplates.find(
            (t) => t.id === existingEntry.recurringTemplateId
          );
          if (existingTpl) {
            updatedTplToSync = {
              ...existingTpl,
              name: updates.name,
              amount: updates.amount,
              dayOfMonth: parsedDay,
              active: true,
            };
            nextTemplates = nextTemplates.map((t) =>
              t.id === existingTpl.id ? updatedTplToSync! : t
            );
          }
        } else {
          const newTemplate: RecurringTemplate = {
            id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            type: 'income',
            name: updates.name,
            amount: updates.amount,
            dayOfMonth: parsedDay,
            startMonth: currentMonth,
            startYear: currentYear,
            active: true,
          };
          nextTemplates = [...nextTemplates, newTemplate];
          nextRecurringId = newTemplate.id;
          if (!nextApplied.includes(newTemplate.id)) {
            nextApplied.push(newTemplate.id);
          }
        }
      } else if (updates.isRecurring === false && existingEntry.recurringTemplateId) {
        shouldDetachTplId = existingEntry.recurringTemplateId;
        nextTemplates = nextTemplates.filter((t) => t.id !== shouldDetachTplId);
        nextRecurringId = undefined;
      }

      const updatedIncomes = (existingMonth.incomes || []).map((item) => {
        if (item.id !== incomeId) return item;
        const nextItem: IncomeEntry = {
          ...item,
          name: updates.name,
          amount: updates.amount,
          ...(updates.date ? { date: updates.date } : {}),
        };
        if (nextRecurringId) {
          nextItem.recurringTemplateId = nextRecurringId;
        } else {
          delete nextItem.recurringTemplateId;
        }
        return nextItem;
      });

      const totalIncome = updatedIncomes.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      );

      let nextMonths: Record<string, MonthData> = {
        ...prev.months,
        [currentKey]: {
          ...existingMonth,
          income: totalIncome,
          incomes: updatedIncomes,
          appliedRecurringIds: nextApplied,
          updatedAt: nowIso,
        },
      };

      if (shouldDetachTplId) {
        nextMonths = detachRecurringTemplateFromMonths(
          nextMonths,
          shouldDetachTplId,
          currentMonth,
          currentYear
        );
      } else if (updatedTplToSync) {
        nextMonths = syncRecurringTemplateInMonths(
          nextMonths,
          updatedTplToSync,
          currentMonth,
          currentYear
        );
      }

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });
  };

  const handleDeleteIncomeEntry = (incomeId: string) => {
    const exists = (currentMonthData.incomes || []).some((i) => i.id === incomeId);
    if (!exists) return;
    const prevSnapshot = appData;

    updateCurrentMonthData((prev) => {
      const updatedIncomes = (prev.incomes || []).filter((i) => i.id !== incomeId);
      const totalIncome = updatedIncomes.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      );

      return {
        ...prev,
        income: totalIncome,
        incomes: updatedIncomes,
      };
    });

    triggerUndo('Entrada excluída', prevSnapshot);
  };

  const handleSetDirectIncome = (newIncome: number) => {
    const fallbackDate = getSmartDefaultDateForMonth(currentMonth, currentYear);
    updateCurrentMonthData((prev) => ({
      ...prev,
      income: newIncome,
      incomes: [
        {
          id: `inc-direct-${Date.now()}`,
          name: 'Renda do mês',
          amount: newIncome,
          date: fallbackDate,
          createdAt: Date.now(),
        },
      ],
    }));
  };

  const handleSaveCategory = (catData: {
    name: string;
    budgeted: number;
    icon: string;
    color: string;
    kind?: CategoryKind;
    goalTarget?: number;
  }) => {
    const normalizedKind: CategoryKind = catData.kind === 'goal' ? 'goal' : 'budget';
    const cleanGoalTarget =
      normalizedKind === 'goal' && catData.goalTarget && catData.goalTarget > 0
        ? catData.goalTarget
        : undefined;

    updateCurrentMonthData((prev) => {
      const existingCats = prev.categories || [];
      if (categoryModalState.category) {
        // Edit existing
        const updatedCats = existingCats.map((c) => {
          if (c.id !== categoryModalState.category!.id) return c;
          const nextCat: Category = {
            ...c,
            name: catData.name,
            budgeted: catData.budgeted,
            icon: catData.icon,
            color: catData.color,
            kind: normalizedKind,
          };
          if (cleanGoalTarget !== undefined) {
            nextCat.goalTarget = cleanGoalTarget;
          } else {
            delete nextCat.goalTarget;
          }
          return nextCat;
        });
        return { ...prev, categories: updatedCats };
      } else {
        // Create new
        const newCat: Category = {
          id: `cat-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: catData.name,
          budgeted: catData.budgeted,
          icon: catData.icon,
          color: catData.color,
          kind: normalizedKind,
          ...(cleanGoalTarget !== undefined ? { goalTarget: cleanGoalTarget } : {}),
          expenses: [],
        };
        return { ...prev, categories: [...existingCats, newCat] };
      }
    });
    if (!categoryModalState.category) {
      triggerPilaCelebrate();
    }
  };

  const handleDeleteCategory = (categoryId: string) => {
    const targetCat = currentMonthData.categories.find((c) => c.id === categoryId);
    if (!targetCat) return;
    const prevSnapshot = appData;

    updateCurrentMonthData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== categoryId),
    }));

    triggerUndo(`Categoria "${targetCat.name}" excluída`, prevSnapshot);
  };

  const currentMonthDataRef = useRef(currentMonthData);
  currentMonthDataRef.current = currentMonthData;

  const handleCoverWithFreeMoney = useCallback(
    (category: Category, delta: number) => {
      if (delta <= 0) return;
      const prevSnapshot = appDataRef.current;

      updateCurrentMonthData((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === category.id
            ? { ...c, budgeted: Math.round((c.budgeted + delta) * 100) / 100 }
            : c
        ),
      }));

      triggerUndo(`Orçamento de ${category.name} ajustado`, prevSnapshot);
    },
    [updateCurrentMonthData, triggerUndo]
  );

  const handleAddExpense = (
    categoryId: string,
    amount: number,
    description?: string,
    date?: string,
    kind: ExpenseKind = 'expense'
  ) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      amount,
      description,
      date: date || getSmartDefaultDateForMonth(currentMonth, currentYear),
      createdAt: Date.now(),
      ...(kind === 'refund' ? { kind: 'refund' as const } : {}),
    };

    updateCurrentMonthData((prev) => {
      const updatedCats = prev.categories.map((c) => {
        if (c.id === categoryId) {
          return {
            ...c,
            expenses: [newExpense, ...(c.expenses || [])],
          };
        }
        return c;
      });
      return { ...prev, categories: updatedCats };
    });

    // Also update expense modal category pointer if open
    setExpenseModalState((prev) => {
      if (!prev.category || prev.category.id !== categoryId) return prev;
      return {
        ...prev,
        category: {
          ...prev.category,
          expenses: [newExpense, ...(prev.category.expenses || [])],
        },
      };
    });
    triggerPilaCelebrate();
  };

  const handleConfirmPilaChatActions = useCallback(
    (actions: PilaProposedAction[]): ApplyPilaActionsResult => {
      const previewResult = applyPilaProposedActionsToMonth(currentMonthData, actions);
      updateCurrentMonthData((prev) => applyPilaProposedActionsToMonth(prev, actions).nextMonthData);
      if (
        previewResult.createdCategoriesCount > 0 ||
        previewResult.addedExpensesCount > 0 ||
        previewResult.addedIncomesCount > 0
      ) {
        triggerPilaCelebrate();
      }
      return previewResult;
    },
    [currentMonthData, updateCurrentMonthData, triggerPilaCelebrate]
  );

  const handleUpdateExpense = (
    originalCategoryId: string,
    expenseId: string,
    updates: {
      categoryId: string;
      amount: number;
      description?: string;
      date: string;
      kind: ExpenseKind;
      isRecurring?: boolean;
    }
  ) => {
    let resolvedModalCategory: Category | null | undefined;

    setAppData((prev) => {
      const existingMonth = prev.months[currentKey]
        ? prev.months[currentKey]
        : applyRecurringTemplatesToMonth(
            createEmptyMonthData(currentMonth, currentYear, 0),
            prev.recurringTemplates || []
          ).monthData;

      let existingExpense: Expense | undefined;
      for (const c of existingMonth.categories) {
        if (c.id === originalCategoryId) {
          existingExpense = (c.expenses || []).find((e) => e.id === expenseId);
          break;
        }
      }
      if (!existingExpense) return prev;

      const targetCategoryObj =
        existingMonth.categories.find((c) => c.id === updates.categoryId) ||
        existingMonth.categories.find((c) => c.id === originalCategoryId);
      const parsedDay = Math.max(
        1,
        Math.min(31, parseInt(updates.date.split('-')[2], 10) || 1)
      );
      const nowIso = new Date().toISOString();

      let nextTemplates = [...(prev.recurringTemplates || [])];
      let nextApplied = [...(existingMonth.appliedRecurringIds || [])];
      let nextRecurringId = existingExpense.recurringTemplateId;
      let shouldDetachTplId: string | null = null;
      let updatedTplToSync: RecurringTemplate | null = null;

      if (updates.isRecurring === true && targetCategoryObj) {
        const cleanDesc = updates.description?.trim() || targetCategoryObj.name;
        if (existingExpense.recurringTemplateId) {
          const existingTpl = nextTemplates.find(
            (t) => t.id === existingExpense!.recurringTemplateId
          );
          if (existingTpl) {
            updatedTplToSync = {
              ...existingTpl,
              name: cleanDesc,
              amount: updates.amount,
              categoryName: targetCategoryObj.name,
              categoryIcon: targetCategoryObj.icon,
              ...(targetCategoryObj.kind ? { categoryKind: targetCategoryObj.kind } : {}),
              ...(targetCategoryObj.goalTarget !== undefined
                ? { goalTarget: targetCategoryObj.goalTarget }
                : {}),
              dayOfMonth: parsedDay,
              active: true,
            };
            nextTemplates = nextTemplates.map((t) =>
              t.id === existingTpl.id ? updatedTplToSync! : t
            );
          }
        } else {
          const newTemplate: RecurringTemplate = {
            id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            type: 'expense',
            name: cleanDesc,
            amount: updates.amount,
            categoryName: targetCategoryObj.name,
            categoryIcon: targetCategoryObj.icon,
            ...(targetCategoryObj.kind ? { categoryKind: targetCategoryObj.kind } : {}),
            ...(targetCategoryObj.goalTarget !== undefined
              ? { goalTarget: targetCategoryObj.goalTarget }
              : {}),
            dayOfMonth: parsedDay,
            startMonth: currentMonth,
            startYear: currentYear,
            active: true,
          };
          nextTemplates = [...nextTemplates, newTemplate];
          nextRecurringId = newTemplate.id;
          if (!nextApplied.includes(newTemplate.id)) {
            nextApplied.push(newTemplate.id);
          }
        }
      } else if (updates.isRecurring === false && existingExpense.recurringTemplateId) {
        shouldDetachTplId = existingExpense.recurringTemplateId;
        nextTemplates = nextTemplates.filter((t) => t.id !== shouldDetachTplId);
        nextRecurringId = undefined;
      }

      const updatedExpense: Expense = {
        ...existingExpense,
        amount: updates.amount,
        description: updates.description,
        date: updates.date,
      };
      if (updates.kind === 'refund') {
        updatedExpense.kind = 'refund';
      } else {
        delete updatedExpense.kind;
      }
      if (nextRecurringId) {
        updatedExpense.recurringTemplateId = nextRecurringId;
      } else {
        delete updatedExpense.recurringTemplateId;
      }

      const isMovingCategory = updates.categoryId !== originalCategoryId;
      const updatedCats = existingMonth.categories.map((c) => {
        if (!isMovingCategory && c.id === originalCategoryId) {
          return {
            ...c,
            expenses: (c.expenses || []).map((e) =>
              e.id === expenseId ? updatedExpense : e
            ),
          };
        }
        if (isMovingCategory && c.id === originalCategoryId) {
          return {
            ...c,
            expenses: (c.expenses || []).filter((e) => e.id !== expenseId),
          };
        }
        if (isMovingCategory && c.id === updates.categoryId) {
          return {
            ...c,
            expenses: [updatedExpense, ...(c.expenses || [])],
          };
        }
        return c;
      });

      let nextMonths: Record<string, MonthData> = {
        ...prev.months,
        [currentKey]: {
          ...existingMonth,
          categories: updatedCats,
          appliedRecurringIds: nextApplied,
          updatedAt: nowIso,
        },
      };

      if (shouldDetachTplId) {
        nextMonths = detachRecurringTemplateFromMonths(
          nextMonths,
          shouldDetachTplId,
          currentMonth,
          currentYear
        );
      } else if (updatedTplToSync) {
        nextMonths = syncRecurringTemplateInMonths(
          nextMonths,
          updatedTplToSync,
          currentMonth,
          currentYear
        );
      }

      resolvedModalCategory =
        nextMonths[currentKey]?.categories.find((c) => c.id === updates.categoryId) || null;

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });

    setExpenseModalState((prev) => {
      if (!prev.isOpen || !prev.category) return prev;
      if (resolvedModalCategory !== undefined) {
        return {
          ...prev,
          category: resolvedModalCategory,
        };
      }
      return prev;
    });
  };

  const handleAddInstallments = (options: {
    baseCategory: Category;
    enteredAmount: number;
    isTotalAmount: boolean;
    installmentsCount: number;
    startDateStr: string;
    description?: string;
    kind: ExpenseKind;
  }) => {
    setAppData((prev) => {
      const nextMonths = applyInstallmentsAcrossMonths(prev.months, options);
      const updatedCurrentCat =
        nextMonths[currentKey]?.categories.find((c) => c.id === options.baseCategory.id) || null;
      if (updatedCurrentCat) {
        setExpenseModalState((modalPrev) =>
          modalPrev.isOpen && modalPrev.category?.id === options.baseCategory.id
            ? { ...modalPrev, category: updatedCurrentCat }
            : modalPrev
        );
      }
      return {
        ...prev,
        months: nextMonths,
      };
    });
    triggerPilaCelebrate();
  };

  const handleAddRecurringExpense = (tpl: {
    name: string;
    amount: number;
    categoryName: string;
    categoryIcon: string;
    categoryKind?: CategoryKind;
    goalTarget?: number;
    dayOfMonth: number;
    startMonth: number;
    startYear: number;
  }) => {
    const newTemplate: RecurringTemplate = {
      id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'expense',
      name: tpl.name,
      amount: tpl.amount,
      categoryName: tpl.categoryName,
      categoryIcon: tpl.categoryIcon,
      ...(tpl.categoryKind ? { categoryKind: tpl.categoryKind } : {}),
      ...(tpl.goalTarget !== undefined ? { goalTarget: tpl.goalTarget } : {}),
      dayOfMonth: tpl.dayOfMonth,
      startMonth: tpl.startMonth,
      startYear: tpl.startYear,
      active: true,
    };

    setAppData((prev) => {
      const nextTemplates = [...(prev.recurringTemplates || []), newTemplate];
      const nextMonths = { ...prev.months };

      // Apply immediately to current viewed month (and starting month if different), without pre-saving future months
      const realSerial = now.getFullYear() * 12 + (now.getMonth() + 1);
      const keysToApply = Array.from(
        new Set([currentKey, getMonthKey(tpl.startMonth, tpl.startYear)])
      );
      for (const k of keysToApply) {
        const [yStr, mStr] = k.split('-');
        const mNum = parseInt(mStr, 10) || currentMonth;
        const yNum = parseInt(yStr, 10) || currentYear;
        const targetSerial = yNum * 12 + mNum;
        if (targetSerial > realSerial) continue;
        if (k !== currentKey && !shouldAutoApplyRecurringToMonth(mNum, yNum, nextMonths, now)) {
          continue;
        }
        const baseMonth = nextMonths[k] || createEmptyMonthData(mNum, yNum, 0);
        const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates);
        if (applied.changed) {
          nextMonths[k] = applied.monthData;
        }
      }

      const viewedMonthForModal =
        nextMonths[currentKey] ||
        applyRecurringTemplatesToMonth(
          createEmptyMonthData(currentMonth, currentYear, 0),
          nextTemplates
        ).monthData;
      const updatedModalCat = viewedMonthForModal.categories.find(
        (c) => c.name.trim().toLowerCase() === tpl.categoryName.trim().toLowerCase()
      );
      if (updatedModalCat) {
        setExpenseModalState((modalPrev) =>
          modalPrev.isOpen ? { ...modalPrev, category: updatedModalCat } : modalPrev
        );
      }

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });
    triggerPilaCelebrate();
  };

  const handleAddRecurringIncome = (tpl: {
    name: string;
    amount: number;
    dayOfMonth: number;
    startMonth: number;
    startYear: number;
  }) => {
    const newTemplate: RecurringTemplate = {
      id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'income',
      name: tpl.name,
      amount: tpl.amount,
      dayOfMonth: tpl.dayOfMonth,
      startMonth: tpl.startMonth,
      startYear: tpl.startYear,
      active: true,
    };

    setAppData((prev) => {
      const nextTemplates = [...(prev.recurringTemplates || []), newTemplate];
      const nextMonths = { ...prev.months };

      const realSerial = now.getFullYear() * 12 + (now.getMonth() + 1);
      const keysToApply = Array.from(
        new Set([currentKey, getMonthKey(tpl.startMonth, tpl.startYear)])
      );
      for (const k of keysToApply) {
        const [yStr, mStr] = k.split('-');
        const mNum = parseInt(mStr, 10) || currentMonth;
        const yNum = parseInt(yStr, 10) || currentYear;
        const targetSerial = yNum * 12 + mNum;
        if (targetSerial > realSerial) continue;
        if (k !== currentKey && !shouldAutoApplyRecurringToMonth(mNum, yNum, nextMonths, now)) {
          continue;
        }
        const baseMonth = nextMonths[k] || createEmptyMonthData(mNum, yNum, 0);
        const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates);
        if (applied.changed) {
          nextMonths[k] = applied.monthData;
        }
      }

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });
    triggerPilaCelebrate();
  };

  const handleToggleRecurringTemplate = (id: string) => {
    setAppData((prev) => {
      const templates = prev.recurringTemplates || [];
      const target = templates.find((t) => t.id === id);
      if (!target) return prev;

      const nextActive = !target.active;
      const nextTemplates = templates.map((t) =>
        t.id === id ? { ...t, active: nextActive } : t
      );

      let nextMonths = { ...prev.months };
      if (!nextActive) {
        nextMonths = pauseRecurringTemplateInMonths(
          nextMonths,
          id,
          currentMonth,
          currentYear
        );
      } else {
        const baseMonth =
          nextMonths[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
        const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates);
        if (applied.changed) {
          nextMonths[currentKey] = applied.monthData;
        }
      }

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });
  };

  const handleUpdateRecurringTemplate = (
    id: string,
    updates: { name: string; amount: number; dayOfMonth: number; categoryName?: string }
  ) => {
    setAppData((prev) => {
      const templates = prev.recurringTemplates || [];
      const target = templates.find((t) => t.id === id);
      if (!target) return prev;

      let nextCatIcon = target.categoryIcon;
      let nextCatKind = target.categoryKind;
      let nextGoalTarget = target.goalTarget;
      const resolvedCategoryName =
        updates.categoryName !== undefined ? updates.categoryName : target.categoryName;

      if (target.type === 'expense' && resolvedCategoryName) {
        const matchedCat = (prev.months[currentKey]?.categories || []).find(
          (c) => c.name.trim().toLowerCase() === resolvedCategoryName.trim().toLowerCase()
        );
        if (matchedCat) {
          nextCatIcon = matchedCat.icon;
          nextCatKind = matchedCat.kind;
          nextGoalTarget = matchedCat.goalTarget;
        }
      }

      const updatedTemplate: RecurringTemplate = {
        ...target,
        name: updates.name,
        amount: updates.amount,
        dayOfMonth: Math.max(1, Math.min(31, Math.round(updates.dayOfMonth) || 1)),
        ...(resolvedCategoryName !== undefined ? { categoryName: resolvedCategoryName } : {}),
        ...(nextCatIcon !== undefined ? { categoryIcon: nextCatIcon } : {}),
        ...(nextCatKind !== undefined ? { categoryKind: nextCatKind } : {}),
        ...(nextGoalTarget !== undefined ? { goalTarget: nextGoalTarget } : {}),
      };

      const nextTemplates = templates.map((t) => (t.id === id ? updatedTemplate : t));
      const nextMonths = syncRecurringTemplateInMonths(
        prev.months,
        updatedTemplate,
        currentMonth,
        currentYear
      );

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });
  };

  const handleDeleteRecurringTemplate = (id: string) => {
    setAppData((prev) => ({
      ...prev,
      recurringTemplates: (prev.recurringTemplates || []).filter((t) => t.id !== id),
      months: pauseRecurringTemplateInMonths(
        prev.months,
        id,
        currentMonth,
        currentYear
      ),
    }));
  };

  const handleDeleteExpense = useCallback(
    (categoryId: string, expenseId: string) => {
      const targetCat = currentMonthDataRef.current.categories.find((c) => c.id === categoryId);
      const targetExp = targetCat?.expenses?.find((e) => e.id === expenseId);
      if (!targetExp) return;
      const prevSnapshot = appDataRef.current;

      updateCurrentMonthData((prev) => {
        const updatedCats = prev.categories.map((c) => {
          if (c.id === categoryId) {
            return {
              ...c,
              expenses: (c.expenses || []).filter((e) => e.id !== expenseId),
            };
          }
          return c;
        });
        return { ...prev, categories: updatedCats };
      });

      setExpenseModalState((prev) => {
        if (!prev.category || prev.category.id !== categoryId) return prev;
        return {
          ...prev,
          category: {
            ...prev.category,
            expenses: (prev.category.expenses || []).filter((e) => e.id !== expenseId),
          },
        };
      });

      triggerUndo(
        targetExp.kind === 'refund' ? 'Reembolso excluído' : 'Lançamento excluído',
        prevSnapshot
      );
    },
    [updateCurrentMonthData, triggerUndo]
  );

  const handleOpenAddExpenseForCategory = useCallback((cat: Category) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: false,
      editingExpense: null,
    });
  }, []);

  const handleOpenEditCategory = useCallback((cat: Category) => {
    setCategoryModalState({ isOpen: true, category: cat });
  }, []);

  const handleOpenEditExpense = useCallback((cat: Category, exp: Expense) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: true,
      editingExpense: exp,
      defaultKind: exp.kind === 'refund' ? 'refund' : 'expense',
    });
  }, []);

  const handleCopyFromPrevious = () => {
    if (!prevMonthData) return;
    const copied = copyCategoriesFromPreviousMonth(
      prevMonthData,
      currentMonth,
      currentYear,
      currentMonthData.income
    );
    setAppData((prev) => ({
      ...prev,
      months: {
        ...prev.months,
        [currentKey]: copied,
      },
    }));
    triggerPilaCelebrate();
  };

  const handleReorderCategories = useCallback(
    (newOrder: Category[]) => {
      updateCurrentMonthData((prev) => ({
        ...prev,
        categories: newOrder,
      }));
    },
    [updateCurrentMonthData]
  );

  const handleImportData = (newData: AppData) => {
    const baseProf = newData.profile || profile;
    const withBadges = {
      ...baseProf,
      unlockedBadges: evaluateAllBadges(baseProf, newData),
    };
    setProfile(withBadges);
    saveUserProfile(withBadges);

    const fullData: AppData = {
      ...newData,
      profile: withBadges,
    };
    setAppData(fullData);
    saveAppData(fullData);
  };

  const handleResetData = () => {
    const cleanMonth = createEmptyMonthData(currentMonth, currentYear, 0);
    const cleanProfile = getDefaultProfile();
    const resetData: AppData = {
      version: 2,
      months: {
        [currentKey]: cleanMonth,
      },
      recurringTemplates: [],
      profile: cleanProfile,
    };
    persistSchedulerRef.current?.cancel();
    dismissUndoToast();
    setEditingIncomeEntry(null);
    setAppData(resetData);
    setProfile(cleanProfile);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    localStorage.removeItem('sempila_user_profile_v1');
    localStorage.removeItem('sempila_profile');
    localStorage.removeItem('sempila_last_seen_badges');
    localStorage.removeItem('sempila_last_seen_calendar_movements');
    localStorage.removeItem('sempila_onboarding_completed_v1');
    void clearOverflowAppDataFromIDB();
    setLastSeenBadgesCount(0);
    setLastSeenCalendarMovements(0);
    saveAppData(resetData);
    saveUserProfile(cleanProfile);
  };

  const isAnyModalOpen =
    isIncomeModalOpen ||
    categoryModalState.isOpen ||
    expenseModalState.isOpen ||
    isOnboardingOpen;

  // Safety unlock body scroll whenever all global modals are closed
  useEffect(() => {
    if (!isAnyModalOpen) {
      forceUnlockBodyScroll();
    }
  }, [isAnyModalOpen]);

  const pilaContext = useMemo<PilaContextInput>(
    () => ({
      activeTab,
      income: summary.income,
      totalSpent: summary.totalSpent,
      totalRemaining: summary.totalRemaining,
      totalSavedGoals: summary.totalSavedGoals,
      freeMoney: summary.freeMoney,
      categoriesCount: currentMonthData.categories.length,
      hideValues,
      celebrateActive: false,
    }),
    [
      activeTab,
      summary.income,
      summary.totalSpent,
      summary.totalRemaining,
      summary.totalSavedGoals,
      summary.freeMoney,
      currentMonthData.categories.length,
      hideValues,
    ]
  );

  const switchToPage = useCallback((target: 'app' | 'chat') => {
    if (target === 'chat') {
      setHasOpenedChat(true);
    }
    setActivePage((prev) => {
      if (prev === target) return prev;
      if (target === 'chat') {
        setChatVisitKey((k) => k + 1);
      } else {
        setAppVisitKey((k) => k + 1);
      }
      return target;
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleBackToApp = useCallback(() => {
    switchToPage('app');
  }, [switchToPage]);

  const handleTogglePage = useCallback(() => {
    switchToPage(activePage === 'app' ? 'chat' : 'app');
  }, [activePage, switchToPage]);

  const handleSelectMonth = useCallback(
    (m: number, y: number, dir?: 'left' | 'right') => {
      setSlideDirection(dir || (m > currentMonth || y > currentYear ? 'right' : 'left'));
      setCurrentMonth(m);
      setCurrentYear(y);
    },
    [currentMonth, currentYear]
  );

  const handleOpenIncomeModalDefault = useCallback(() => {
    setEditingIncomeEntry(null);
    setIncomeModalDefaultDate(undefined);
    setIsIncomeModalOpen(true);
  }, []);

  const handleOpenNewCategoryModal = useCallback(() => {
    setCategoryModalState({ isOpen: true, category: null });
  }, []);

  const handleCalendarOpenExpense = useCallback((cat: Category, date?: string) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: false,
      defaultDate: date,
      defaultKind: 'expense',
      editingExpense: null,
    });
  }, []);

  const handleCalendarOpenIncome = useCallback((date?: string) => {
    setEditingIncomeEntry(null);
    setIncomeModalDefaultDate(date);
    setIsIncomeModalOpen(true);
  }, []);

  const handleCalendarEditIncome = useCallback((entry: IncomeEntry) => {
    setEditingIncomeEntry(entry);
    setIncomeModalDefaultDate(undefined);
    setIsIncomeModalOpen(true);
  }, []);

  const handleUpdateProfileMemo = useCallback(
    (updater: (prev: UserProfile) => UserProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        const withBadges = {
          ...next,
          unlockedBadges: evaluateAllBadges(next, appDataRef.current),
        };
        saveUserProfile(withBadges);
        return withBadges;
      });
    },
    []
  );

  const settingsAppData = useMemo(
    () => ({ ...appData, profile }),
    [appData, profile]
  );

  const handleSettingsChangeTheme = useCallback(
    (nextTheme: AppTheme) => handleThemeChange(nextTheme),
    [handleThemeChange]
  );

  const handleOpenTutorial = useCallback(() => {
    setIsOnboardingOpen(true);
  }, []);

  const handleQuickAddExpenseNav = useCallback(() => {
    setExpenseModalState({
      isOpen: true,
      category: currentMonthDataRef.current.categories[0] || null,
      allowCategorySelection: true,
      defaultKind: 'expense',
      editingExpense: null,
    });
  }, []);

  const handleJumpToTodayNav = useCallback(() => {
    handleJumpToCurrentMonth();
    setActiveTab('calendar');
    setCalendarTodayToken((prev) => prev + 1);
  }, [handleJumpToCurrentMonth]);

  const handleToggleThemeNav = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      handleThemeChange(theme === 'dark' ? 'light' : 'dark', origin);
    },
    [handleThemeChange, theme]
  );

  const handleToggleHideValues = useCallback(() => {
    setHideValues((prev) => !prev);
  }, []);

  const cumulativeGoalsById = useMemo(() => {
    const goalCats = currentMonthData.categories.filter((c) => c.kind === 'goal');
    if (goalCats.length === 0) return {};
    const monthsWithCurrent = appData.months[currentKey]
      ? appData.months
      : { ...appData.months, [currentKey]: currentMonthData };
    const result: Record<string, number> = {};
    for (const cat of goalCats) {
      result[cat.id] = calculateCumulativeGoalSaved(
        monthsWithCurrent,
        cat.name,
        currentMonth,
        currentYear
      );
    }
    return result;
  }, [appData.months, currentKey, currentMonthData, currentMonth, currentYear]);

  const effectiveAnimationsEnabled = animationsEnabled && activePage === 'app';
  const pageResetKey = `${currentKey}-${appVisitKey}`;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#fafafa] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans selection:bg-zinc-900/15 dark:selection:bg-white/20 selection:text-zinc-950 dark:selection:text-white transition-colors duration-200 overflow-x-clip">
      {/* Opening Splash Screen */}
      <SplashScreen />

      {/* ChatGPT-style Pila IA Page (lazy-mounted on first open and suspended when hidden) */}
      {hasOpenedChat && (
        <motion.div
          initial={false}
          animate={
            activePage === 'chat'
              ? {
                  display: 'flex',
                  opacity: 1,
                  y: 0,
                  visibility: 'visible' as const,
                  pointerEvents: 'auto' as const,
                }
              : {
                  opacity: 0,
                  y: 22,
                  pointerEvents: 'none' as const,
                  transitionEnd: {
                    visibility: 'hidden' as const,
                    display: 'none',
                  },
                }
          }
          transition={
            animationsEnabled
              ? {
                  duration: activePage === 'chat' ? 0.24 : 0.18,
                  ease: [0.22, 1, 0.36, 1],
                }
              : { duration: 0 }
          }
          aria-hidden={activePage !== 'chat'}
          className="fixed inset-0 z-40 overflow-y-auto flex-col bg-[#fafafa] dark:bg-[#09090b]"
        >
          <PilaChatPage
            monthData={currentMonthData}
            freeMoney={summary.freeMoney}
            pilaContext={pilaContext}
            animationsEnabled={animationsEnabled}
            isActive={activePage === 'chat'}
            visitKey={chatVisitKey}
            onBackToApp={handleBackToApp}
            onConfirmActions={handleConfirmPilaChatActions}
          />
        </motion.div>
      )}

      {/* Main Budget App Shell (untransformed so fixed modals always anchor cleanly to viewport) */}
      <div
        aria-hidden={activePage !== 'app'}
        className={`flex-1 flex flex-col ${activePage !== 'app' ? 'pointer-events-none select-none' : ''}`}
      >
      {/* Top Header with Centered Logo & Auto-Hide on Scroll Down */}
      <Header
        currentMonth={currentMonth}
        currentYear={currentYear}
        activeTab={activeTab}
        pilaContext={pilaContext}
        animationsEnabled={animationsEnabled}
        pilaCelebrateSignal={pilaCelebrateSignal}
        activePage={activePage}
        onTogglePage={handleTogglePage}
        onSelectMonth={handleSelectMonth}
      />

      {/* Main Content Area with slide animations & horizontal swipe on month change (kept mounted for instant transitions) */}
      <main
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          const target = e.target as HTMLElement | null;
          const shouldIgnore = !!target?.closest(
            'input, textarea, select, [data-reorder-handle], .overflow-x-auto, [role="slider"]'
          );
          swipeStartRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
            ignore: shouldIgnore,
          };
        }}
        onTouchEnd={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start || start.ignore || e.changedTouches.length !== 1) return;
          if (activeTab !== 'budget' && activeTab !== 'calendar') return;

          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 72 && Math.abs(dy) < 38) {
            if (dx > 0) {
              const prev = getPreviousMonth(currentMonth, currentYear);
              setSlideDirection('left');
              setCurrentMonth(prev.month);
              setCurrentYear(prev.year);
            } else {
              const next = getNextMonth(currentMonth, currentYear);
              setSlideDirection('right');
              setCurrentMonth(next.month);
              setCurrentYear(next.year);
            }
          }
        }}
        className={`flex-1 w-full max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto px-4 pt-4 pb-28 ${
          slideDirection === 'right'
            ? 'animate-slide-from-right'
            : slideDirection === 'left'
            ? 'animate-slide-from-left'
            : ''
        }`}
      >
        <div
          key={activeTab}
          className={animationsEnabled ? 'animate-tab-enter' : undefined}
        >
          {activeTab === 'budget' && (
            <div className="space-y-6 lg:space-y-0 lg:grid lg:grid-cols-[360px_1fr] lg:gap-8 lg:items-start">
              {/* Left Sticky Column: Month Summary & Balance Alert */}
              <div className="space-y-3 lg:sticky lg:top-24">
                <SummaryCards
                  summary={summary}
                  currentMonth={currentMonth}
                  currentYear={currentYear}
                  incomesCount={(currentMonthData.incomes || []).length}
                  comparison={monthComparison}
                  hideValues={hideValues}
                  animationsEnabled={effectiveAnimationsEnabled}
                  resetKey={pageResetKey}
                  onEditIncome={handleOpenIncomeModalDefault}
                  onAddIncome={handleOpenIncomeModalDefault}
                />

                {/* Subtle Negative Free Money Alert */}
                {summary.freeMoney < 0 && (
                  <aside
                    aria-label="Aviso de orçamento"
                    className="px-4 py-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Você orçou mais do que a renda deste mês. Ajuste as categorias para equilibrar.
                    </p>
                  </aside>
                )}
              </div>

              {/* Right Column: Categories Section */}
              <section data-tour-id="categories-section" aria-label="Categorias de Orçamento" className="space-y-3">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-display">
                    Categorias · {currentMonthData.categories.length}
                  </h2>

                  <div className="flex items-center gap-1.5">
                    {hasPrevCategories && currentMonthData.categories.length > 0 && (
                      <button
                        type="button"
                        onClick={handleCopyFromPrevious}
                        aria-label="Reimportar categorias do mês anterior"
                        title="Copiar categorias do mês anterior"
                        className="px-3 py-1.5 rounded-full bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-[#16161b] text-xs font-medium inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                      >
                        <Copy className="w-3 h-3 text-zinc-400 dark:text-zinc-500" />
                        <span className="hidden xs:inline">Copiar anterior</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setCategoryModalState({ isOpen: true, category: null })}
                      aria-label="Adicionar nova categoria"
                      className="py-1.5 px-3.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 active:scale-95 dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                      <span>Nova</span>
                    </button>
                  </div>
                </div>

                {/* If no categories exist for this month */}
                {currentMonthData.categories.length === 0 ? (
                  <CopyPreviousMonthBanner
                    prevMonth={prevMonthInfo.month}
                    prevYear={prevMonthInfo.year}
                    hasPrevCategories={hasPrevCategories}
                    prevCategoriesCount={prevMonthData?.categories.length || 0}
                    animationsEnabled={animationsEnabled}
                    onCopy={handleCopyFromPrevious}
                    onAddManual={() => setCategoryModalState({ isOpen: true, category: null })}
                  />
                ) : (
                  /* Category Cards List with Drag & Drop Reorder */
                  <Reorder.Group
                    axis="y"
                    values={currentMonthData.categories}
                    onReorder={handleReorderCategories}
                    className="space-y-2.5 list-none p-0 m-0"
                  >
                    {summary.categoriesSummary.map((summaryItem) => {
                      const category = summaryItem.category;
                      return (
                        <ReorderableCategoryItem
                          key={category.id}
                          category={category}
                          spent={summaryItem.spent}
                          remaining={summaryItem.remaining}
                          percentage={summaryItem.percentage}
                          isOverBudget={summaryItem.isOverBudget}
                          freeMoney={summary.freeMoney}
                          cumulativeGoalSaved={
                            category.kind === 'goal'
                              ? cumulativeGoalsById[category.id]
                              : undefined
                          }
                          hideValues={hideValues}
                          animationsEnabled={effectiveAnimationsEnabled}
                          resetKey={pageResetKey}
                          currentMonth={currentMonth}
                          currentYear={currentYear}
                          onAddExpense={handleOpenAddExpenseForCategory}
                          onEditCategory={handleOpenEditCategory}
                          onEditExpense={handleOpenEditExpense}
                          onDeleteExpense={handleDeleteExpense}
                          onCoverWithFreeMoney={handleCoverWithFreeMoney}
                        />
                      );
                    })}
                  </Reorder.Group>
                )}

                {/* Quick Add Category Prompt at bottom if categories exist */}
                {currentMonthData.categories.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setCategoryModalState({ isOpen: true, category: null })}
                      className="w-full py-2.5 rounded-2xl border border-dashed border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] hover:bg-white/60 dark:hover:bg-white/[0.02] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-98 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar categoria</span>
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Aba Calendário de Gastos */}
          {activeTab === 'calendar' && (
              <ExpensesCalendar
                currentMonth={currentMonth}
                currentYear={currentYear}
                monthData={currentMonthData}
                hideValues={hideValues}
                animationsEnabled={effectiveAnimationsEnabled}
                resetKey={pageResetKey}
                jumpToTodayToken={calendarTodayToken}
                onConsumeTodayToken={handleConsumeTodayToken}
                onOpenExpenseModal={handleCalendarOpenExpense}
                onOpenCategoryModal={handleOpenNewCategoryModal}
                onEditExpense={handleOpenEditExpense}
                onDeleteExpense={handleDeleteExpense}
                onOpenIncomeModal={handleCalendarOpenIncome}
                onEditIncomeEntry={handleCalendarEditIncome}
                onDeleteIncomeEntry={handleDeleteIncomeEntry}
              />
          )}

          {/* Aba Perfil & Conquistas */}
          {activeTab === 'profile' && (
              <ProfileView
                profile={profile}
                appData={appData}
                hideValues={hideValues}
                animationsEnabled={effectiveAnimationsEnabled}
                resetKey={pageResetKey}
                onUpdateProfile={handleUpdateProfileMemo}
              />
          )}

          {/* Aba Configurações */}
          {activeTab === 'settings' && (
              <SettingsView
                appData={settingsAppData}
                currentMonthData={currentMonthData}
                recurringTemplates={appData.recurringTemplates || []}
                onToggleRecurringTemplate={handleToggleRecurringTemplate}
                onUpdateRecurringTemplate={handleUpdateRecurringTemplate}
                onDeleteRecurringTemplate={handleDeleteRecurringTemplate}
                onImport={handleImportData}
                onReset={handleResetData}
                animationsEnabled={animationsEnabled}
                onToggleAnimations={setAnimationsEnabled}
                theme={theme}
                onChangeTheme={handleSettingsChangeTheme}
                onOpenTutorial={handleOpenTutorial}
              />
          )}
        </div>

        {/* Rodapé do App */}
        <footer className="mt-8 mb-1 text-center">
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-sans">
            Desenvolvido por{' '}
            <a
              href="https://www.instagram.com/nevascaaw/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium transition-colors hover:underline"
            >
              @nevascaaw
            </a>
          </p>
        </footer>
      </main>
      </div>

      {/* Income Modal */}
      <IncomeModal
        currentIncome={summary.income}
        incomes={currentMonthData.incomes || []}
        recurringTemplates={appData.recurringTemplates || []}
        month={currentMonth}
        year={currentYear}
        isOpen={isIncomeModalOpen}
        editingIncome={editingIncomeEntry}
        hideValues={hideValues}
        animationsEnabled={animationsEnabled}
        onClose={() => {
          setIsIncomeModalOpen(false);
          setIncomeModalDefaultDate(undefined);
          setEditingIncomeEntry(null);
        }}
        onAddIncomeEntry={handleAddIncomeEntry}
        onUpdateIncomeEntry={handleUpdateIncomeEntry}
        onAddRecurringIncome={handleAddRecurringIncome}
        onDeleteIncomeEntry={handleDeleteIncomeEntry}
        onSaveDirectIncome={handleSetDirectIncome}
        defaultDate={incomeModalDefaultDate}
      />

      {/* Category Modal with in-app deletion */}
      <CategoryModal
        category={categoryModalState.category}
        isOpen={categoryModalState.isOpen}
        animationsEnabled={animationsEnabled}
        onClose={() => setCategoryModalState({ isOpen: false, category: null })}
        onSave={handleSaveCategory}
        onDelete={handleDeleteCategory}
      />

      {/* Expense Modal (supports direct category, edit, installments, recurring & goals) */}
      <ExpenseModal
        category={expenseModalState.category}
        categories={currentMonthData.categories}
        allMonths={appData.months}
        recurringTemplates={appData.recurringTemplates || []}
        currentMonth={currentMonth}
        currentYear={currentYear}
        allowCategorySelection={expenseModalState.allowCategorySelection}
        editingExpense={expenseModalState.editingExpense}
        isOpen={expenseModalState.isOpen}
        hideValues={hideValues}
        monthlyIncome={summary.income}
        animationsEnabled={animationsEnabled}
        onClose={() =>
          setExpenseModalState({
            isOpen: false,
            category: null,
            allowCategorySelection: false,
            defaultKind: 'expense',
            editingExpense: null,
          })
        }
        onAddExpense={handleAddExpense}
        onUpdateExpense={handleUpdateExpense}
        onAddInstallments={handleAddInstallments}
        onAddRecurringExpense={handleAddRecurringExpense}
        onDeleteExpense={handleDeleteExpense}
        onOpenCreateCategory={() => setCategoryModalState({ isOpen: true, category: null })}
        defaultDate={expenseModalState.defaultDate}
        defaultKind={expenseModalState.defaultKind}
      />

      {/* Onboarding Tutorial Modal */}
      <OnboardingTutorialModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={handleCompleteOnboarding}
        activeTab={activeTab}
        onNavigateTab={handleChangeTab}
        animationsEnabled={animationsEnabled}
      />

      {/* PWA Offline indicator */}
      <OfflineIndicator />

      {/* Undo Toast for quick recovery of deletions */}
      <UndoToast
        item={undoToastItem}
        onUndo={handleUndoDelete}
        onDismiss={dismissUndoToast}
      />

      {/* Barra de Navegação Inferior — desliza suavemente com CSS transform leve sem camada Framer Motion permanente */}
      <div
        aria-hidden={activePage !== 'app'}
        className={`fixed bottom-0 left-0 right-0 z-[45] pointer-events-none transition-[transform,visibility] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          animationsEnabled ? 'duration-250' : 'duration-0'
        } ${
          activePage === 'app'
            ? 'translate-y-0 visible'
            : 'translate-y-28 invisible [&_*]:pointer-events-none'
        }`}
      >
        <BottomNav
          activeTab={activeTab}
          onChangeTab={handleChangeTab}
          onQuickAddExpense={handleQuickAddExpenseNav}
          onQuickAddIncome={handleOpenIncomeModalDefault}
          onQuickCreateCategory={handleOpenNewCategoryModal}
          onJumpToToday={handleJumpToTodayNav}
          theme={theme}
          onToggleTheme={handleToggleThemeNav}
          hasUnseenCalendarEvents={hasUnseenCalendarMovements}
          unseenBadgesCount={unseenBadgesCount}
          hideValues={hideValues}
          onToggleHideValues={handleToggleHideValues}
          animationsEnabled={animationsEnabled}
        />
      </div>
    </div>
  );
}
