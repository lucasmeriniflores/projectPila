import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import { AlertCircle } from 'lucide-react';
import {
  AppData,
  AppointmentItem,
  Category,
  CategoryKind,
  CreditCard,
  Expense,
  ExpenseKind,
  HabitItem,
  MonthData,
  IncomeEntry,
  RecurringTemplate,
} from './types/finance';
import {
  applyInstallmentsAcrossMonths,
  applyRecurringTemplatesToMonth,
  calculateMonthComparison,
  calculateMonthSummary,
  copyCategoriesFromPreviousMonth,
  createDefaultSpendingCategories,
  createEmptyMonthData,
  DEFAULT_CATEGORIES_SEEDED_KEY,
  detachRecurringTemplateFromMonths,
  ensureDefaultSpendingCategoriesInMonth,
  getMonthKey,
  getNextMonth,
  getPreviousMonth,
  getSmartDefaultDateForMonth,
  loadAppData,
  pauseRecurringTemplateInMonths,
  resolveMonthPartsFromIsoDate,
  saveAppData,
  shouldAutoApplyRecurringToMonth,
  syncRecurringTemplateInMonths,
  STORAGE_KEY,
} from './utils/finance';
import {
  computeInvoiceMonthKey,
  computeUpcomingOutflowForMonth,
  getCardInvoicePaidKey,
} from './utils/creditCards';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { SummaryCards } from './components/SummaryCards';
import type { QuickEntryDraft } from './components/QuickEntryBar';
import { FinanceSubTabs, type FinanceSubTab } from './components/FinanceSubTabs';
import { LedgerList } from './components/LedgerList';
import { CreditCardsView } from './components/CreditCardsView';
import { CreditCardModal } from './components/CreditCardModal';
import { SubscriptionsView } from './components/SubscriptionsView';
import { LimitsAndGoalsView } from './components/LimitsAndGoalsView';
import { StatementRaioxView, RaioxImportItem } from './components/StatementRaioxView';
import { RoutineView } from './components/RoutineView';
import { MetasView } from './components/MetasView';
import { CategoryModal } from './components/CategoryModal';
import { ExpenseModal } from './components/ExpenseModal';
import { IncomeModal } from './components/IncomeModal';
import { SettingsView } from './components/SettingsView';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal';
import { SplashScreen } from './components/SplashScreen';
import { applyRaioxItemsToMonths } from './utils/raioxImport';
import { UndoToast, UndoToastItem } from './components/UndoToast';
import { AnimatePresence, motion } from 'motion/react';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { ExpensesCalendar } from './components/ExpensesCalendar';
import { ProfileView } from './components/ProfileView';
import { UserProfile } from './types/profile';
import { BADGE_DEFINITIONS, evaluateAllBadges } from './utils/badges';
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('overview');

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
        creditCards: prev.creditCards?.length
          ? prev.creditCards
          : idbData.creditCards,
        paidInvoices:
          prev.paidInvoices && Object.keys(prev.paidInvoices).length > 0
            ? prev.paidInvoices
            : idbData.paidInvoices,
        habits: prev.habits?.length ? prev.habits : idbData.habits,
        appointments: prev.appointments?.length ? prev.appointments : idbData.appointments,
        goals: prev.goals?.length ? prev.goals : idbData.goals,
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

  // Unlocked badges count (restricted to active badge definitions)
  const unlockedBadgesCount = useMemo(() => {
    const activeIds = new Set<string>(BADGE_DEFINITIONS.map((b) => b.id));
    return Object.entries(profile.unlockedBadges || {}).filter(
      ([id, b]) => activeIds.has(id) && b && b.highestTier > 0
    ).length;
  }, [profile.unlockedBadges]);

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
  const [homeAppointmentCreateToken, setHomeAppointmentCreateToken] = useState(0);
  const [homeHabitCreateToken, setHomeHabitCreateToken] = useState(0);
  const [pilaCelebrateSignal, setPilaCelebrateSignal] = useState(0);
  const triggerPilaCelebrate = useCallback(() => {
    setPilaCelebrateSignal((s) => s + 1);
  }, []);
  const handleConsumeTodayToken = useCallback(() => setCalendarTodayToken(0), []);
  const handleChangeTab = useCallback((tab: ActiveTab) => {
    setCalendarTodayToken(0);
    if (tab !== 'calendar') setHomeAppointmentCreateToken(0);
    if (tab !== 'routine') setHomeHabitCreateToken(0);
    setActiveTab(tab);
  }, []);

  const [categoryModalState, setCategoryModalState] = useState<{
    isOpen: boolean;
    category?: Category | null;
    lockedKind?: CategoryKind;
  }>({ isOpen: false, category: null });
  const [cardModalState, setCardModalState] = useState<{
    isOpen: boolean;
    card: CreditCard | null;
  }>({ isOpen: false, card: null });
  const [expenseModalState, setExpenseModalState] = useState<{
    isOpen: boolean;
    category: Category | null;
    allowCategorySelection?: boolean;
    defaultDate?: string;
    defaultKind?: ExpenseKind;
    defaultCardId?: string;
    defaultAmount?: number;
    defaultDescription?: string;
    sourceMonthKey?: string;
    editingExpense?: Expense | null;
  }>({
    isOpen: false,
    category: null,
    allowCategorySelection: false,
    defaultKind: 'expense',
    defaultCardId: '',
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
    return applyRecurringTemplatesToMonth(
      rawMonthData,
      templates,
      appData.creditCards || []
    ).monthData;
  }, [rawMonthData, appData.recurringTemplates, appData.creditCards]);

  // Auto-apply active monthly recurring templates to persistent state ONLY up to the real current month
  useEffect(() => {
    const templates = appData.recurringTemplates || [];
    if (templates.length === 0) return;
    if (!shouldAutoApplyRecurringToMonth(currentMonth, currentYear, appData.months, now)) {
      return;
    }

    const monthBase =
      appData.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
    const { changed } = applyRecurringTemplatesToMonth(
      monthBase,
      templates,
      appData.creditCards || []
    );
    if (!changed) return;

    setAppData((prev) => {
      if (!shouldAutoApplyRecurringToMonth(currentMonth, currentYear, prev.months, now)) {
        return prev;
      }
      const existing =
        prev.months[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
      const applied = applyRecurringTemplatesToMonth(
        existing,
        prev.recurringTemplates || [],
        prev.creditCards || []
      );
      if (!applied.changed) return prev;
      return {
        ...prev,
        months: {
          ...prev.months,
          [currentKey]: applied.monthData,
        },
      };
    });
  }, [
    currentKey,
    currentMonth,
    currentYear,
    appData.recurringTemplates,
    appData.creditCards,
    appData.months,
    now,
  ]);

  // Real current calendar month/year (Home "Meu dia" ALWAYS anchors to the real current day/month)
  const realMonth = now.getMonth() + 1;
  const realYear = now.getFullYear();
  const realKey = getMonthKey(realMonth, realYear);

  const realRawMonthData: MonthData = useMemo(() => {
    return (
      appData.months[realKey] || createEmptyMonthData(realMonth, realYear, 0)
    );
  }, [appData.months, realKey, realMonth, realYear]);

  const realMonthData: MonthData = useMemo(() => {
    const templates = appData.recurringTemplates || [];
    if (templates.length === 0) return realRawMonthData;
    return applyRecurringTemplatesToMonth(
      realRawMonthData,
      templates,
      appData.creditCards || []
    ).monthData;
  }, [realRawMonthData, appData.recurringTemplates, appData.creditCards]);

  // Previous Month info for copy & comparison features
  const prevMonthInfo = useMemo(
    () => getPreviousMonth(currentMonth, currentYear),
    [currentMonth, currentYear]
  );
  const prevKey = getMonthKey(prevMonthInfo.month, prevMonthInfo.year);
  const prevMonthData = appData.months[prevKey];
  const prevBudgetCategoriesCount = useMemo(
    () => (prevMonthData?.categories || []).filter((c) => c.kind !== 'goal').length,
    [prevMonthData]
  );
  const hasPrevCategories = prevBudgetCategoriesCount > 0;

  const budgetCategoriesCount = useMemo(
    () => (currentMonthData.categories || []).filter((c) => c.kind !== 'goal').length,
    [currentMonthData.categories]
  );

  // Financial summary, month-over-month comparison & credit card / upcoming outflows
  const summary = useMemo(
    () => calculateMonthSummary(currentMonthData),
    [currentMonthData]
  );

  const realSummary = useMemo(
    () => calculateMonthSummary(realMonthData),
    [realMonthData]
  );

  const monthComparison = useMemo(
    () => calculateMonthComparison(currentMonthData, prevMonthData),
    [currentMonthData, prevMonthData]
  );

  const appDataWithActiveMonth = useMemo(
    () => ({
      ...appData,
      months: {
        ...appData.months,
        [currentKey]: currentMonthData,
      },
    }),
    [appData, currentKey, currentMonthData]
  );

  const appDataWithRealMonth = useMemo(
    () => ({
      ...appData,
      months: {
        ...appData.months,
        [realKey]: realMonthData,
      },
    }),
    [appData, realKey, realMonthData]
  );

  const upcomingOutflow = useMemo(
    () => computeUpcomingOutflowForMonth(appDataWithActiveMonth, currentMonth, currentYear, now),
    [appDataWithActiveMonth, currentMonth, currentYear, now]
  );

  const realUpcomingOutflow = useMemo(
    () => computeUpcomingOutflowForMonth(appDataWithRealMonth, realMonth, realYear, now),
    [appDataWithRealMonth, realMonth, realYear, now]
  );

  const activeCreditCards = useMemo(
    () => (appData.creditCards || []).filter((c) => !c.archived),
    [appData.creditCards]
  );

  // Total expenses count this month (categories + directExpenses)
  const totalExpensesCount = useMemo(() => {
    const catCount = (currentMonthData.categories || []).reduce(
      (total, cat) => total + (cat.expenses ? cat.expenses.length : 0),
      0
    );
    return catCount + (currentMonthData.directExpenses || []).length;
  }, [currentMonthData]);

  // Month update helper (target month/year or currently viewed month)
  const updateMonthDataByKey = useCallback(
    (targetMonth: number, targetYear: number, updater: (prev: MonthData) => MonthData) => {
      const targetKey = getMonthKey(targetMonth, targetYear);
      setAppData((prev) => {
        const stored = prev.months[targetKey];
        const existing = stored
          ? stored
          : applyRecurringTemplatesToMonth(
              createEmptyMonthData(targetMonth, targetYear, 0),
              prev.recurringTemplates || [],
              prev.creditCards || []
            ).monthData;
        const updated = updater(existing);
        return {
          ...prev,
          months: {
            ...prev.months,
            [targetKey]: {
              ...updated,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const updateCurrentMonthData = useCallback(
    (updater: (prev: MonthData) => MonthData) => {
      updateMonthDataByKey(currentMonth, currentYear, updater);
    },
    [updateMonthDataByKey, currentMonth, currentYear]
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
  const handleAddIncomeEntry = (
    name: string,
    amount: number,
    date?: string,
    targetMonthOverride?: { month: number; year: number }
  ) => {
    const targetM = targetMonthOverride?.month ?? currentMonth;
    const targetY = targetMonthOverride?.year ?? currentYear;
    const fallbackDate = getSmartDefaultDateForMonth(targetM, targetY);
    const newEntry: IncomeEntry = {
      id: `inc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name,
      amount,
      date: date || fallbackDate,
      createdAt: Date.now(),
    };

    updateMonthDataByKey(targetM, targetY, (prev) => {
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
            prev.recurringTemplates || [],
            prev.creditCards || []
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
          currentYear,
          prev.creditCards || []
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
    goalInitialAmount?: number;
  }) => {
    const normalizedKind: CategoryKind = catData.kind === 'goal' ? 'goal' : 'budget';
    const cleanGoalTarget =
      normalizedKind === 'goal' && catData.goalTarget && catData.goalTarget > 0
        ? catData.goalTarget
        : undefined;
    const cleanGoalInitialAmount =
      normalizedKind === 'goal' && catData.goalInitialAmount && catData.goalInitialAmount > 0
        ? catData.goalInitialAmount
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
          if (cleanGoalInitialAmount !== undefined) {
            nextCat.goalInitialAmount = cleanGoalInitialAmount;
          } else {
            delete nextCat.goalInitialAmount;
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
          ...(cleanGoalInitialAmount !== undefined
            ? { goalInitialAmount: cleanGoalInitialAmount }
            : {}),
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

    triggerUndo(
      targetCat.kind === 'goal'
        ? `Cofrinho "${targetCat.name}" excluído`
        : `Categoria "${targetCat.name}" excluída`,
      prevSnapshot
    );
  };

  const currentMonthDataRef = useRef(currentMonthData);
  currentMonthDataRef.current = currentMonthData;

  const handleAddExpense = (
    categoryId: string | null,
    amount: number,
    description?: string,
    date?: string,
    kind: ExpenseKind = 'expense',
    cardId?: string,
    targetMonthOverride?: { month: number; year: number }
  ) => {
    const targetM = targetMonthOverride?.month ?? currentMonth;
    const targetY = targetMonthOverride?.year ?? currentYear;
    const finalDate = date || getSmartDefaultDateForMonth(targetM, targetY);
    const selectedCard = cardId
      ? (appDataRef.current.creditCards || []).find((c) => c.id === cardId)
      : undefined;
    const invoiceMonthKey = selectedCard
      ? computeInvoiceMonthKey(finalDate, selectedCard.closingDay)
      : undefined;

    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      amount,
      description,
      date: finalDate,
      createdAt: Date.now(),
      ...(kind === 'refund' ? { kind: 'refund' as const } : {}),
      ...(selectedCard ? { cardId: selectedCard.id } : {}),
      ...(invoiceMonthKey ? { invoiceMonthKey } : {}),
    };

    updateMonthDataByKey(targetM, targetY, (prev) => {
      if (!categoryId) {
        return {
          ...prev,
          directExpenses: [newExpense, ...(prev.directExpenses || [])],
        };
      }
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

    if (categoryId && targetM === currentMonth && targetY === currentYear) {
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
    }
    triggerPilaCelebrate();
  };

  const handleUpdateExpense = (
    originalCategoryId: string | null,
    expenseId: string,
    updates: {
      categoryId: string | null;
      amount: number;
      description?: string;
      date: string;
      kind: ExpenseKind;
      isRecurring?: boolean;
      cardId?: string | null;
    }
  ) => {
    const targetKey = expenseModalState.sourceMonthKey || currentKey;
    const [yrStr, moStr] = targetKey.split('-');
    const targetMonth = parseInt(moStr || '', 10) || currentMonth;
    const targetYear = parseInt(yrStr || '', 10) || currentYear;
    let resolvedModalCategory: Category | null | undefined;

    setAppData((prev) => {
      const cards = prev.creditCards || [];
      const existingMonth = prev.months[targetKey]
        ? prev.months[targetKey]
        : applyRecurringTemplatesToMonth(
            createEmptyMonthData(targetMonth, targetYear, 0),
            prev.recurringTemplates || [],
            cards
          ).monthData;

      let existingExpense: Expense | undefined;
      if (!originalCategoryId) {
        existingExpense = (existingMonth.directExpenses || []).find((e) => e.id === expenseId);
      } else {
        for (const c of existingMonth.categories) {
          if (c.id === originalCategoryId) {
            existingExpense = (c.expenses || []).find((e) => e.id === expenseId);
            break;
          }
        }
      }
      if (!existingExpense) return prev;

      const targetCategoryObj = updates.categoryId
        ? existingMonth.categories.find((c) => c.id === updates.categoryId) || null
        : null;
      const parsedDay = Math.max(
        1,
        Math.min(31, parseInt(updates.date.split('-')[2], 10) || 1)
      );
      const nowIso = new Date().toISOString();

      const nextCardId =
        updates.cardId === undefined
          ? existingExpense.cardId
          : updates.cardId || undefined;
      const nextCard = nextCardId ? cards.find((c) => c.id === nextCardId) : undefined;
      const nextInvoiceMonthKey = nextCard
        ? computeInvoiceMonthKey(updates.date, nextCard.closingDay)
        : undefined;

      let nextTemplates = [...(prev.recurringTemplates || [])];
      let nextApplied = [...(existingMonth.appliedRecurringIds || [])];
      let nextRecurringId = existingExpense.recurringTemplateId;
      let shouldDetachTplId: string | null = null;
      let updatedTplToSync: RecurringTemplate | null = null;

      if (updates.isRecurring === true) {
        const cleanDesc =
          updates.description?.trim() || targetCategoryObj?.name || 'Despesa recorrente';
        if (existingExpense.recurringTemplateId) {
          const existingTpl = nextTemplates.find(
            (t) => t.id === existingExpense!.recurringTemplateId
          );
          if (existingTpl) {
            updatedTplToSync = {
              ...existingTpl,
              name: cleanDesc,
              amount: updates.amount,
              categoryName: targetCategoryObj?.name || 'Sem categoria',
              categoryIcon: targetCategoryObj?.icon || 'repeat',
              ...(targetCategoryObj?.kind ? { categoryKind: targetCategoryObj.kind } : {}),
              ...(targetCategoryObj?.goalTarget !== undefined
                ? { goalTarget: targetCategoryObj.goalTarget }
                : {}),
              ...(nextCardId ? { cardId: nextCardId } : {}),
              dayOfMonth: parsedDay,
              active: true,
            };
            if (!nextCardId) delete updatedTplToSync.cardId;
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
            ...(targetCategoryObj ? { categoryName: targetCategoryObj.name, categoryIcon: targetCategoryObj.icon } : { isSubscription: true }),
            ...(targetCategoryObj?.kind ? { categoryKind: targetCategoryObj.kind } : {}),
            ...(targetCategoryObj?.goalTarget !== undefined
              ? { goalTarget: targetCategoryObj.goalTarget }
              : {}),
            ...(nextCardId ? { cardId: nextCardId } : {}),
            dayOfMonth: parsedDay,
            startMonth: targetMonth,
            startYear: targetYear,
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
      if (nextCardId) {
        updatedExpense.cardId = nextCardId;
        if (nextInvoiceMonthKey) updatedExpense.invoiceMonthKey = nextInvoiceMonthKey;
      } else {
        delete updatedExpense.cardId;
        delete updatedExpense.invoiceMonthKey;
      }
      if (nextRecurringId) {
        updatedExpense.recurringTemplateId = nextRecurringId;
      } else {
        delete updatedExpense.recurringTemplateId;
      }

      const nextTargetCategoryId = targetCategoryObj?.id || null;
      const isMovingBucket = nextTargetCategoryId !== (originalCategoryId || null);

      let updatedDirect = [...(existingMonth.directExpenses || [])];
      if (!originalCategoryId && !isMovingBucket) {
        updatedDirect = updatedDirect.map((e) => (e.id === expenseId ? updatedExpense : e));
      } else if (!originalCategoryId && isMovingBucket) {
        updatedDirect = updatedDirect.filter((e) => e.id !== expenseId);
      } else if (originalCategoryId && !nextTargetCategoryId) {
        updatedDirect = [updatedExpense, ...updatedDirect];
      }

      const updatedCats = existingMonth.categories.map((c) => {
        if (!isMovingBucket && c.id === originalCategoryId) {
          return {
            ...c,
            expenses: (c.expenses || []).map((e) =>
              e.id === expenseId ? updatedExpense : e
            ),
          };
        }
        if (isMovingBucket && c.id === originalCategoryId) {
          return {
            ...c,
            expenses: (c.expenses || []).filter((e) => e.id !== expenseId),
          };
        }
        if (isMovingBucket && nextTargetCategoryId && c.id === nextTargetCategoryId) {
          return {
            ...c,
            expenses: [updatedExpense, ...(c.expenses || [])],
          };
        }
        return c;
      });

      let nextMonths: Record<string, MonthData> = {
        ...prev.months,
        [targetKey]: {
          ...existingMonth,
          categories: updatedCats,
          directExpenses: updatedDirect,
          appliedRecurringIds: nextApplied,
          updatedAt: nowIso,
        },
      };

      if (shouldDetachTplId) {
        nextMonths = detachRecurringTemplateFromMonths(
          nextMonths,
          shouldDetachTplId,
          targetMonth,
          targetYear
        );
      } else if (updatedTplToSync) {
        nextMonths = syncRecurringTemplateInMonths(
          nextMonths,
          updatedTplToSync,
          targetMonth,
          targetYear,
          cards
        );
      }

      resolvedModalCategory = nextTargetCategoryId
        ? nextMonths[targetKey]?.categories.find((c) => c.id === nextTargetCategoryId) || null
        : null;

      return {
        ...prev,
        recurringTemplates: nextTemplates,
        months: nextMonths,
      };
    });

    setExpenseModalState((prev) => {
      if (!prev.isOpen) return prev;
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
    baseCategory: Category | null;
    enteredAmount: number;
    isTotalAmount: boolean;
    installmentsCount: number;
    startDateStr: string;
    description?: string;
    kind: ExpenseKind;
    cardId?: string;
    closingDay?: number;
  }) => {
    setAppData((prev) => {
      const nextMonths = applyInstallmentsAcrossMonths(prev.months, options);
      if (options.baseCategory) {
        const updatedCurrentCat =
          nextMonths[currentKey]?.categories.find((c) => c.id === options.baseCategory!.id) || null;
        if (updatedCurrentCat) {
          setExpenseModalState((modalPrev) =>
            modalPrev.isOpen && modalPrev.category?.id === options.baseCategory!.id
              ? { ...modalPrev, category: updatedCurrentCat }
              : modalPrev
          );
        }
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
    categoryName?: string;
    categoryIcon?: string;
    categoryKind?: CategoryKind;
    goalTarget?: number;
    cardId?: string;
    isSubscription?: boolean;
    dayOfMonth: number;
    startMonth: number;
    startYear: number;
  }) => {
    const newTemplate: RecurringTemplate = {
      id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'expense',
      name: tpl.name,
      amount: tpl.amount,
      ...(tpl.categoryName ? { categoryName: tpl.categoryName } : {}),
      ...(tpl.categoryIcon ? { categoryIcon: tpl.categoryIcon } : {}),
      ...(tpl.categoryKind ? { categoryKind: tpl.categoryKind } : {}),
      ...(tpl.goalTarget !== undefined ? { goalTarget: tpl.goalTarget } : {}),
      ...(tpl.cardId ? { cardId: tpl.cardId } : {}),
      ...(tpl.isSubscription ? { isSubscription: tpl.isSubscription } : {}),
      dayOfMonth: tpl.dayOfMonth,
      startMonth: tpl.startMonth,
      startYear: tpl.startYear,
      active: true,
    };

    setAppData((prev) => {
      const cards = prev.creditCards || [];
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
        const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates, cards);
        if (applied.changed) {
          nextMonths[k] = applied.monthData;
        }
      }

      const viewedMonthForModal =
        nextMonths[currentKey] ||
        applyRecurringTemplatesToMonth(
          createEmptyMonthData(currentMonth, currentYear, 0),
          nextTemplates,
          cards
        ).monthData;
      if (tpl.categoryName) {
        const updatedModalCat = viewedMonthForModal.categories.find(
          (c) => c.name.trim().toLowerCase() === tpl.categoryName!.trim().toLowerCase()
        );
        if (updatedModalCat) {
          setExpenseModalState((modalPrev) =>
            modalPrev.isOpen ? { ...modalPrev, category: updatedModalCat } : modalPrev
          );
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

  const handleAddSubscriptionTemplate = useCallback(
    (tpl: Omit<RecurringTemplate, 'id'>) => {
      const newTemplate: RecurringTemplate = {
        ...tpl,
        id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      };
      setAppData((prev) => {
        const cards = prev.creditCards || [];
        const nextTemplates = [...(prev.recurringTemplates || []), newTemplate];
        const nextMonths = { ...prev.months };

        const realSerial = now.getFullYear() * 12 + (now.getMonth() + 1);
        const currentSerial = currentYear * 12 + currentMonth;
        if (currentSerial <= realSerial) {
          const baseMonth = nextMonths[currentKey] || createEmptyMonthData(currentMonth, currentYear, 0);
          const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates, cards);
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
      triggerPilaCelebrate();
    },
    [currentKey, currentMonth, currentYear, now, triggerPilaCelebrate]
  );

  const existingSubscriptionNames = useMemo(
    () =>
      (appData.recurringTemplates || [])
        .filter((t) => t.type === 'expense')
        .map((t) => t.name),
    [appData.recurringTemplates]
  );

  const handleCreateSubscriptionFromRaiox = useCallback(
    (sub: { name: string; amount: number; date: string; icon: string }) => {
      const parsedDate = resolveMonthPartsFromIsoDate(sub.date, currentMonth, currentYear);
      const dayOfMonth = Math.max(
        1,
        Math.min(31, parseInt((sub.date || '').split('-')[2] || '', 10) || 1)
      );
      handleAddSubscriptionTemplate({
        type: 'expense',
        name: sub.name,
        amount: sub.amount,
        categoryName: 'Assinaturas',
        categoryIcon: sub.icon || 'repeat',
        isSubscription: true,
        dayOfMonth,
        startMonth: parsedDate.month,
        startYear: parsedDate.year,
        active: true,
      });
    },
    [currentMonth, currentYear, handleAddSubscriptionTemplate]
  );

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
      const cards = prev.creditCards || [];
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
        const applied = applyRecurringTemplatesToMonth(baseMonth, nextTemplates, cards);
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
        const applied = applyRecurringTemplatesToMonth(
          baseMonth,
          nextTemplates,
          prev.creditCards || []
        );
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
    updates: {
      name: string;
      amount: number;
      dayOfMonth: number;
      categoryName?: string;
      cardId?: string | null;
      isSubscription?: boolean;
    }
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

      const resolvedCardId =
        updates.cardId === undefined ? target.cardId : updates.cardId || undefined;
      const resolvedIsSubscription =
        updates.isSubscription !== undefined ? updates.isSubscription : target.isSubscription;

      const updatedTemplate: RecurringTemplate = {
        ...target,
        name: updates.name,
        amount: updates.amount,
        dayOfMonth: Math.max(1, Math.min(31, Math.round(updates.dayOfMonth) || 1)),
        ...(resolvedCategoryName !== undefined ? { categoryName: resolvedCategoryName } : {}),
        ...(nextCatIcon !== undefined ? { categoryIcon: nextCatIcon } : {}),
        ...(nextCatKind !== undefined ? { categoryKind: nextCatKind } : {}),
        ...(nextGoalTarget !== undefined ? { goalTarget: nextGoalTarget } : {}),
        ...(resolvedIsSubscription !== undefined ? { isSubscription: resolvedIsSubscription } : {}),
      };
      if (resolvedCardId) {
        updatedTemplate.cardId = resolvedCardId;
      } else {
        delete updatedTemplate.cardId;
      }

      const nextTemplates = templates.map((t) => (t.id === id ? updatedTemplate : t));
      const nextMonths = syncRecurringTemplateInMonths(
        prev.months,
        updatedTemplate,
        currentMonth,
        currentYear,
        prev.creditCards || []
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
    (categoryId: string | null, expenseId: string, sourceMonthKey?: string) => {
      const targetKey = sourceMonthKey || currentKey;
      const targetMonth =
        targetKey === currentKey
          ? currentMonthDataRef.current
          : appDataRef.current.months[targetKey];
      if (!targetMonth) return;

      const targetExp = categoryId
        ? targetMonth.categories
            .find((c) => c.id === categoryId)
            ?.expenses?.find((e) => e.id === expenseId)
        : (targetMonth.directExpenses || []).find((e) => e.id === expenseId);

      if (!targetExp) return;
      const prevSnapshot = appDataRef.current;

      setAppData((prev) => {
        const existingMonth =
          prev.months[targetKey] ||
          (targetKey === currentKey
            ? applyRecurringTemplatesToMonth(
                createEmptyMonthData(currentMonth, currentYear, 0),
                prev.recurringTemplates || [],
                prev.creditCards || []
              ).monthData
            : undefined);
        if (!existingMonth) return prev;

        const nextDirect = categoryId
          ? existingMonth.directExpenses
          : (existingMonth.directExpenses || []).filter((e) => e.id !== expenseId);

        const nextCats = categoryId
          ? existingMonth.categories.map((c) =>
              c.id === categoryId
                ? { ...c, expenses: (c.expenses || []).filter((e) => e.id !== expenseId) }
                : c
            )
          : existingMonth.categories;

        return {
          ...prev,
          months: {
            ...prev.months,
            [targetKey]: {
              ...existingMonth,
              categories: nextCats,
              ...(nextDirect !== undefined ? { directExpenses: nextDirect } : {}),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });

      if (targetKey === currentKey && categoryId) {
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
      }

      triggerUndo(
        targetExp.kind === 'refund' ? 'Reembolso excluído' : 'Lançamento excluído',
        prevSnapshot
      );
    },
    [currentKey, currentMonth, currentYear, triggerUndo]
  );

  const handleOpenAddExpenseForCategory = useCallback((cat: Category) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: false,
      defaultKind: 'expense',
      defaultCardId: '',
      editingExpense: null,
    });
  }, []);

  const handleOpenCofrinhoWithdraw = useCallback((cat: Category) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: false,
      defaultKind: 'refund',
      defaultCardId: '',
      editingExpense: null,
    });
  }, []);

  const handleOpenEditCategory = useCallback((cat: Category) => {
    setCategoryModalState({
      isOpen: true,
      category: cat,
      lockedKind: cat.kind === 'goal' ? 'goal' : 'budget',
    });
  }, []);

  const handleOpenEditExpense = useCallback(
    (cat: Category | null, exp: Expense, sourceMonthKey?: string) => {
      setExpenseModalState({
        isOpen: true,
        category: cat,
        allowCategorySelection: true,
        editingExpense: exp,
        sourceMonthKey,
        defaultKind: exp.kind === 'refund' ? 'refund' : 'expense',
        defaultCardId: exp.cardId || '',
      });
    },
    []
  );

  const handleOpenEditCardExpense = useCallback(
    (categoryId: string | null, exp: Expense, sourceMonthKey?: string) => {
      const targetKey = sourceMonthKey || currentKey;
      const monthObj = appDataRef.current.months[targetKey];
      const resolvedCat = categoryId
        ? monthObj?.categories.find((c) => c.id === categoryId) || null
        : null;
      handleOpenEditExpense(resolvedCat, exp, targetKey);
    },
    [currentKey, handleOpenEditExpense]
  );

  const handleLaunchAppointmentExpense = useCallback(
    (apt: AppointmentItem) => {
      setExpenseModalState({
        isOpen: true,
        category: null,
        allowCategorySelection: true,
        defaultDate: apt.date || getSmartDefaultDateForMonth(currentMonth, currentYear),
        defaultKind: 'expense',
        defaultCardId: '',
        defaultAmount:
          apt.estimatedAmount && apt.estimatedAmount > 0 ? apt.estimatedAmount : undefined,
        defaultDescription: apt.title,
        editingExpense: null,
      });
    },
    [currentMonth, currentYear]
  );

  const handleAddHabit = useCallback(
    (habitInput: Omit<HabitItem, 'id' | 'createdAt' | 'completedDates'>) => {
      const nextHabit: HabitItem = {
        ...habitInput,
        id: `hab-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        completedDates: [],
        createdAt: Date.now(),
      };
      setAppData((prev) => ({
        ...prev,
        habits: [...(prev.habits || []), nextHabit],
      }));
      triggerPilaCelebrate();
    },
    [triggerPilaCelebrate]
  );

  const handleToggleHabitDate = useCallback(
    (habitId: string, dateIso: string) => {
      setAppData((prev) => {
        const habits = prev.habits || [];
        let markedDone = false;
        const nextHabits = habits.map((h) => {
          if (h.id !== habitId) return h;
          const exists = h.completedDates.includes(dateIso);
          if (!exists) markedDone = true;
          return {
            ...h,
            completedDates: exists
              ? h.completedDates.filter((d) => d !== dateIso)
              : [...h.completedDates, dateIso],
          };
        });
        if (markedDone) {
          triggerPilaCelebrate();
        }
        return {
          ...prev,
          habits: nextHabits,
        };
      });
    },
    [triggerPilaCelebrate]
  );

  const handleUpdateHabit = useCallback(
    (
      habitId: string,
      updates: { name: string; frequencyDays: number[]; targetStreak?: number }
    ) => {
      setAppData((prev) => ({
        ...prev,
        habits: (prev.habits || []).map((h) => {
          if (h.id !== habitId) return h;
          const next: HabitItem = {
            ...h,
            name: updates.name,
            frequencyDays: updates.frequencyDays,
          };
          if (updates.targetStreak && updates.targetStreak > 0) {
            next.targetStreak = updates.targetStreak;
          } else {
            delete next.targetStreak;
          }
          return next;
        }),
      }));
    },
    []
  );

  const handleDeleteHabit = useCallback(
    (habitId: string) => {
      const prevSnapshot = appDataRef.current;
      const target = (prevSnapshot.habits || []).find((h) => h.id === habitId);
      if (!target) return;
      setAppData((prev) => ({
        ...prev,
        habits: (prev.habits || []).filter((h) => h.id !== habitId),
      }));
      triggerUndo(`Hábito "${target.name}" removido`, prevSnapshot);
    },
    [triggerUndo]
  );

  const handleAddAppointment = useCallback(
    (aptInput: Omit<AppointmentItem, 'id' | 'createdAt'>) => {
      const nextApt: AppointmentItem = {
        ...aptInput,
        id: `apt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: Date.now(),
      };
      setAppData((prev) => ({
        ...prev,
        appointments: [...(prev.appointments || []), nextApt],
      }));
      triggerPilaCelebrate();
    },
    [triggerPilaCelebrate]
  );

  const handleUpdateAppointment = useCallback(
    (
      aptId: string,
      updates: { title: string; date: string; time?: string; estimatedAmount?: number; notes?: string }
    ) => {
      setAppData((prev) => ({
        ...prev,
        appointments: (prev.appointments || []).map((a) => {
          if (a.id !== aptId) return a;
          const next: AppointmentItem = {
            ...a,
            title: updates.title,
            date: updates.date,
          };
          if (updates.time) next.time = updates.time;
          else delete next.time;
          if (updates.estimatedAmount && updates.estimatedAmount > 0) {
            next.estimatedAmount = updates.estimatedAmount;
          } else {
            delete next.estimatedAmount;
          }
          if (updates.notes) next.notes = updates.notes;
          else delete next.notes;
          return next;
        }),
      }));
    },
    []
  );

  const handleToggleAppointment = useCallback((aptId: string) => {
    setAppData((prev) => ({
      ...prev,
      appointments: (prev.appointments || []).map((a) =>
        a.id === aptId ? { ...a, done: !a.done } : a
      ),
    }));
  }, []);

  const handleDeleteAppointment = useCallback(
    (aptId: string) => {
      const prevSnapshot = appDataRef.current;
      const target = (prevSnapshot.appointments || []).find((a) => a.id === aptId);
      if (!target) return;
      setAppData((prev) => ({
        ...prev,
        appointments: (prev.appointments || []).filter((a) => a.id !== aptId),
      }));
      triggerUndo(`Compromisso "${target.title}" removido`, prevSnapshot);
    },
    [triggerUndo]
  );

  const handleSaveCreditCard = useCallback(
    (cardData: Omit<CreditCard, 'id'>, existingId?: string) => {
      setAppData((prev) => {
        const cards = prev.creditCards || [];
        if (existingId) {
          return {
            ...prev,
            creditCards: cards.map((c) =>
              c.id === existingId ? { ...c, ...cardData, id: existingId } : c
            ),
          };
        }
        const newCard: CreditCard = {
          ...cardData,
          id: `card-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        };
        return {
          ...prev,
          creditCards: [...cards, newCard],
        };
      });
      if (!existingId) {
        triggerPilaCelebrate();
      }
    },
    [triggerPilaCelebrate]
  );

  const handleDeleteCreditCard = useCallback(
    (cardId: string) => {
      const prevSnapshot = appDataRef.current;
      const target = (prevSnapshot.creditCards || []).find((c) => c.id === cardId);
      if (!target) return;

      setAppData((prev) => ({
        ...prev,
        creditCards: (prev.creditCards || []).filter((c) => c.id !== cardId),
      }));

      triggerUndo(`Cartão "${target.name}" excluído`, prevSnapshot);
    },
    [triggerUndo]
  );

  const handleTogglePaidInvoice = useCallback(
    (cardId: string, monthKey: string, total: number) => {
      const paidKey = getCardInvoicePaidKey(cardId, monthKey);
      setAppData((prev) => {
        const paidInvoices = { ...(prev.paidInvoices || {}) };
        if (paidInvoices[paidKey]) {
          delete paidInvoices[paidKey];
        } else {
          paidInvoices[paidKey] = {
            paidAt: new Date().toISOString(),
            amount: total,
          };
          triggerPilaCelebrate();
        }
        return {
          ...prev,
          paidInvoices,
        };
      });
    },
    [triggerPilaCelebrate]
  );

  const handleQuickEntrySubmit = (draft: QuickEntryDraft) => {
    const fallbackMonth = activeTab === 'home' ? realMonth : currentMonth;
    const fallbackYear = activeTab === 'home' ? realYear : currentYear;
    const targetMonthParts = resolveMonthPartsFromIsoDate(
      draft.date,
      fallbackMonth,
      fallbackYear
    );
    const targetOverride = { month: targetMonthParts.month, year: targetMonthParts.year };

    if (draft.kind === 'income') {
      handleAddIncomeEntry(draft.description, draft.amount, draft.date, targetOverride);
      return;
    }

    const targetCategories =
      targetMonthParts.key === realKey
        ? realMonthData.categories
        : targetMonthParts.key === currentKey
        ? currentMonthData.categories
        : appData.months[targetMonthParts.key]?.categories || [];

    const rawCat = draft.categoryId
      ? targetCategories.find((c) => c.id === draft.categoryId) || null
      : null;
    // Block assigning regular expenses to a Cofrinho (goal category)
    const matchedCat =
      rawCat && draft.kind !== 'goal' && rawCat.kind === 'goal' ? null : rawCat;

    const matchedCard =
      draft.kind !== 'goal' && draft.cardId
        ? activeCreditCards.find((c) => c.id === draft.cardId)
        : undefined;
    const resolvedKind: ExpenseKind = draft.kind === 'refund' ? 'refund' : 'expense';

    if (draft.installments > 1 && draft.kind !== 'goal') {
      handleAddInstallments({
        baseCategory: matchedCat,
        enteredAmount: draft.amount,
        isTotalAmount: true,
        installmentsCount: draft.installments,
        startDateStr: draft.date,
        description: draft.description,
        kind: resolvedKind,
        cardId: matchedCard?.id,
        closingDay: matchedCard?.closingDay,
      });
      return;
    }

    if (draft.isRecurring) {
      const parsedDay = Math.max(
        1,
        Math.min(31, parseInt(draft.date.split('-')[2], 10) || 1)
      );
      handleAddRecurringExpense({
        name: draft.description,
        amount: draft.amount,
        categoryName: matchedCat?.name,
        categoryIcon: matchedCat?.icon,
        categoryKind: matchedCat?.kind,
        goalTarget: matchedCat?.goalTarget,
        cardId: matchedCard?.id,
        isSubscription: true,
        dayOfMonth: parsedDay,
        startMonth: targetMonthParts.month,
        startYear: targetMonthParts.year,
      });
      return;
    }

    handleAddExpense(
      matchedCat ? matchedCat.id : null,
      draft.amount,
      draft.description,
      draft.date,
      resolvedKind,
      matchedCard?.id,
      targetOverride
    );
  };

  const handleImportRaioxItems = useCallback(
    (items: RaioxImportItem[], targetCardId?: string, forcedInvoiceMonthKey?: string) => {
      const selected = items.filter((item) => item.selected && item.amount > 0);
      if (selected.length === 0) return;

      const nowTs = Date.now();
      const sourceCategories = currentMonthDataRef.current.categories;

      setAppData((prev) => {
        const cards = prev.creditCards || [];
        const targetCard = targetCardId ? cards.find((c) => c.id === targetCardId) : undefined;
        const result = applyRaioxItemsToMonths({
          months: prev.months,
          items: selected,
          sourceCategories,
          creditCards: cards,
          targetCard,
          forcedInvoiceMonthKey,
          fallbackMonth: currentMonth,
          fallbackYear: currentYear,
          nowTs,
        });

        if (result.importedCount === 0) return prev;
        return {
          ...prev,
          months: result.months,
        };
      });

      triggerPilaCelebrate();
    },
    [currentMonth, currentYear, triggerPilaCelebrate]
  );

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
    const cleanMonth: MonthData = {
      ...createEmptyMonthData(currentMonth, currentYear, 0),
      categories: createDefaultSpendingCategories(),
    };
    const cleanProfile = getDefaultProfile();
    const resetData: AppData = {
      version: 2,
      months: {
        [currentKey]: cleanMonth,
      },
      creditCards: [],
      paidInvoices: {},
      recurringTemplates: [],
      habits: [],
      appointments: [],
      goals: [],
      profile: cleanProfile,
    };
    persistSchedulerRef.current?.cancel();
    dismissUndoToast();
    setEditingIncomeEntry(null);
    setFinanceSubTab('overview');
    setAppData(resetData);
    setProfile(cleanProfile);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    localStorage.removeItem('sempila_user_profile_v1');
    localStorage.removeItem('sempila_profile');
    localStorage.removeItem('sempila_last_seen_badges');
    localStorage.removeItem('sempila_last_seen_calendar_movements');
    localStorage.removeItem('sempila_onboarding_completed_v1');
    localStorage.setItem(DEFAULT_CATEGORIES_SEEDED_KEY, 'true');
    void clearOverflowAppDataFromIDB();
    saveAppData(resetData);
    saveUserProfile(cleanProfile);
  };

  const isAnyModalOpen =
    isIncomeModalOpen ||
    categoryModalState.isOpen ||
    cardModalState.isOpen ||
    expenseModalState.isOpen ||
    isOnboardingOpen;

  // Safety unlock body scroll whenever all global modals are closed
  useEffect(() => {
    if (!isAnyModalOpen) {
      forceUnlockBodyScroll();
    }
  }, [isAnyModalOpen]);

  const pilaContext = useMemo<PilaContextInput>(() => {
    const useRealMonth = activeTab === 'home';
    const ctxSummary = useRealMonth ? realSummary : summary;
    const ctxMonthData = useRealMonth ? realMonthData : currentMonthData;
    return {
      activeTab,
      income: ctxSummary.income,
      totalSpent: ctxSummary.totalSpent,
      totalRemaining: ctxSummary.totalRemaining,
      totalSavedGoals: ctxSummary.totalSavedGoals,
      freeMoney: ctxSummary.freeMoney,
      categoriesCount: ctxMonthData.categories.length,
      hideValues,
      celebrateActive: false,
    };
  }, [
    activeTab,
    realSummary,
    realMonthData,
    summary,
    currentMonthData,
    hideValues,
  ]);

  const handleGoHome = useCallback(() => {
    handleChangeTab('home');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [handleChangeTab]);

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
    setCategoryModalState({ isOpen: true, category: null, lockedKind: 'budget' });
  }, []);

  const handleAddPresetCategory = useCallback(
    (preset: { name: string; icon: string; color: string }) => {
      updateCurrentMonthData((prev) => {
        const exists = (prev.categories || []).some(
          (c) => c.kind !== 'goal' && c.name.trim().toLowerCase() === preset.name.trim().toLowerCase()
        );
        if (exists) return prev;
        const newCat: Category = {
          id: `cat-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: preset.name,
          budgeted: 0,
          icon: preset.icon,
          color: preset.color,
          kind: 'budget',
          expenses: [],
        };
        return {
          ...prev,
          categories: [...(prev.categories || []), newCat],
        };
      });
      triggerPilaCelebrate();
    },
    [updateCurrentMonthData, triggerPilaCelebrate]
  );

  const handleSeedDefaultCategories = useCallback(() => {
    updateCurrentMonthData((prev) => ensureDefaultSpendingCategoriesInMonth(prev).monthData);
    triggerPilaCelebrate();
  }, [updateCurrentMonthData, triggerPilaCelebrate]);

  const handleOpenNewCofrinhoModal = useCallback(() => {
    setCategoryModalState({ isOpen: true, category: null, lockedKind: 'goal' });
  }, []);

  const handleCalendarOpenExpense = useCallback((cat: Category | null, date?: string) => {
    setExpenseModalState({
      isOpen: true,
      category: cat,
      allowCategorySelection: cat === null,
      defaultDate: date,
      defaultKind: 'expense',
      defaultCardId: '',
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
      category: null,
      allowCategorySelection: true,
      defaultKind: 'expense',
      defaultCardId: '',
      editingExpense: null,
    });
  }, []);

  const handleOpenAddExpenseOnCard = useCallback((cardId: string) => {
    setExpenseModalState({
      isOpen: true,
      category: null,
      allowCategorySelection: true,
      defaultKind: 'expense',
      defaultCardId: cardId,
      editingExpense: null,
    });
  }, []);

  const handleToggleThemeNav = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      handleThemeChange(theme === 'dark' ? 'light' : 'dark', origin);
    },
    [handleThemeChange, theme]
  );

  const handleToggleHideValues = useCallback(() => {
    setHideValues((prev) => !prev);
  }, []);

  const effectiveAnimationsEnabled = animationsEnabled;
  const pageResetKey = currentKey;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-transparent text-zinc-900 dark:text-zinc-100 flex flex-col font-sans selection:bg-zinc-900/15 dark:selection:bg-white/20 selection:text-zinc-950 dark:selection:text-white transition-colors duration-200 overflow-x-clip">
      {/* Opening Splash Screen */}
      <SplashScreen />

      <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Header with Centered Pila & Profile/Settings Shortcuts */}
      <Header
        currentMonth={currentMonth}
        currentYear={currentYear}
        activeTab={activeTab}
        pilaContext={pilaContext}
        animationsEnabled={animationsEnabled}
        pilaCelebrateSignal={pilaCelebrateSignal}
        profile={profile}
        hideValues={hideValues}
        onToggleHideValues={handleToggleHideValues}
        theme={theme}
        onToggleTheme={handleToggleThemeNav}
        onOpenProfile={() => handleChangeTab('profile')}
        onOpenSettings={() => handleChangeTab('settings')}
        onGoHome={handleGoHome}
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
        className={`flex-1 w-full max-w-lg md:max-w-3xl lg:max-w-4xl mx-auto px-4 pt-3.5 pb-28 ${
          slideDirection === 'right'
            ? 'animate-slide-from-right'
            : slideDirection === 'left'
            ? 'animate-slide-from-left'
            : ''
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            className="min-w-0 w-full"
            initial={effectiveAnimationsEnabled ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={effectiveAnimationsEnabled ? { opacity: 0, y: -4 } : undefined}
            transition={
              effectiveAnimationsEnabled
                ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0 }
            }
          >
          {activeTab === 'home' && (
            <HomeView
              monthData={realMonthData}
              creditCards={activeCreditCards}
              summary={realSummary}
              unpaidInvoicesTotal={realUpcomingOutflow.unpaidInvoices}
              pendingBillsTotal={realUpcomingOutflow.pendingRecurringBills}
              habits={appData.habits || []}
              appointments={appData.appointments || []}
              allMonths={appDataWithRealMonth.months}
              currentMonth={realMonth}
              currentYear={realYear}
              hideValues={hideValues}
              animationsEnabled={effectiveAnimationsEnabled}
              pilaContext={pilaContext}
              onQuickEntrySubmit={handleQuickEntrySubmit}
              onToggleHabitDate={handleToggleHabitDate}
              onToggleAppointment={handleToggleAppointment}
              onLaunchAppointmentExpense={handleLaunchAppointmentExpense}
              onDepositCofrinho={handleOpenAddExpenseForCategory}
              onQuickCreateCofrinho={() => {
                handleChangeTab('goals');
                handleOpenNewCofrinhoModal();
              }}
              onQuickCreateAppointment={() => {
                setHomeAppointmentCreateToken((t) => t + 1);
                handleChangeTab('calendar');
              }}
              onQuickCreateHabit={() => {
                setHomeHabitCreateToken((t) => t + 1);
                handleChangeTab('routine');
              }}
              onOpenFinance={(sub) => {
                if (sub) setFinanceSubTab(sub);
                handleChangeTab('budget');
              }}
              onOpenAgenda={() => handleChangeTab('calendar')}
              onOpenRoutine={() => handleChangeTab('routine')}
              onOpenGoals={() => handleChangeTab('goals')}
            />
          )}

          {activeTab === 'budget' && (
            <div className="space-y-4 min-w-0 w-full">
              {/* Top Finance Sub-Tabs (Resumo, Cartões, Contas, Categorias, Raio-X) */}
              <FinanceSubTabs
                activeSubTab={financeSubTab}
                onChangeSubTab={setFinanceSubTab}
                cardsCount={activeCreditCards.length}
                subscriptionsCount={(appData.recurringTemplates || []).filter((t) => t.type === 'expense' && t.active).length}
                limitsCount={budgetCategoriesCount}
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={financeSubTab}
                  className="min-w-0 w-full"
                  initial={effectiveAnimationsEnabled ? { opacity: 0, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={effectiveAnimationsEnabled ? { opacity: 0, y: -3 } : undefined}
                  transition={
                    effectiveAnimationsEnabled
                      ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] }
                      : { duration: 0 }
                  }
                >
                  {financeSubTab === 'overview' && (
                    <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[360px_1fr] lg:gap-5 lg:items-start">
                      {/* Left Sticky Column: Month Summary & Alert */}
                      <div className="space-y-3 lg:sticky lg:top-20">
                        <SummaryCards
                          summary={summary}
                          currentMonth={currentMonth}
                          currentYear={currentYear}
                          incomesCount={(currentMonthData.incomes || []).length}
                          unpaidInvoicesTotal={upcomingOutflow.unpaidInvoices}
                          pendingBillsTotal={upcomingOutflow.pendingRecurringBills}
                          comparison={monthComparison}
                          hideValues={hideValues}
                          animationsEnabled={effectiveAnimationsEnabled}
                          resetKey={pageResetKey}
                          onEditIncome={handleOpenIncomeModalDefault}
                          onAddIncome={handleOpenIncomeModalDefault}
                          onAddExpense={handleQuickAddExpenseNav}
                          onOpenCards={() => setFinanceSubTab('cards')}
                          onOpenSubscriptions={() => setFinanceSubTab('subscriptions')}
                        />

                        {/* Subtle Negative Balance Alert */}
                        {summary.totalRemaining < 0 && (
                          <aside
                            aria-label="Aviso de saldo negativo"
                            className="px-4 py-3 rounded-[22px] bg-rose-50/75 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5"
                          >
                            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                            <p className="leading-relaxed">
                              Seus gastos passaram da renda deste mês. Ajuste ou lance uma entrada para equilibrar.
                            </p>
                          </aside>
                        )}
                      </div>

                      {/* Right Column: Clean Ledger Feed */}
                      <LedgerList
                        monthData={currentMonthData}
                        creditCards={activeCreditCards}
                        hideValues={hideValues}
                        onAddNew={handleQuickAddExpenseNav}
                        onEditExpense={handleOpenEditExpense}
                        onDeleteExpense={handleDeleteExpense}
                        onEditIncome={handleCalendarEditIncome}
                        onDeleteIncome={handleDeleteIncomeEntry}
                      />
                    </div>
                  )}

                  {financeSubTab === 'cards' && (
                    <CreditCardsView
                      appData={appDataWithActiveMonth}
                      currentMonth={currentMonth}
                      currentYear={currentYear}
                      hideValues={hideValues}
                      animationsEnabled={effectiveAnimationsEnabled}
                      onAddCard={() => setCardModalState({ isOpen: true, card: null })}
                      onEditCard={(card) => setCardModalState({ isOpen: true, card })}
                      onAddExpenseOnCard={handleOpenAddExpenseOnCard}
                      onTogglePaidInvoice={handleTogglePaidInvoice}
                      onEditExpense={handleOpenEditCardExpense}
                      onDeleteExpense={handleDeleteExpense}
                    />
                  )}

                  {financeSubTab === 'subscriptions' && (
                    <SubscriptionsView
                      templates={appData.recurringTemplates || []}
                      creditCards={activeCreditCards}
                      currentMonth={currentMonth}
                      currentYear={currentYear}
                      appliedIds={currentMonthData.appliedRecurringIds || []}
                      hideValues={hideValues}
                      animationsEnabled={effectiveAnimationsEnabled}
                      onAddTemplate={handleAddSubscriptionTemplate}
                      onUpdateTemplate={handleUpdateRecurringTemplate}
                      onToggleTemplate={handleToggleRecurringTemplate}
                      onDeleteTemplate={handleDeleteRecurringTemplate}
                    />
                  )}

                  {financeSubTab === 'limits' && (
                    <LimitsAndGoalsView
                      summary={summary}
                      categories={currentMonthData.categories}
                      prevMonth={prevMonthInfo.month}
                      prevYear={prevMonthInfo.year}
                      hasPrevCategories={hasPrevCategories}
                      prevCategoriesCount={prevBudgetCategoriesCount}
                      hideValues={hideValues}
                      animationsEnabled={effectiveAnimationsEnabled}
                      resetKey={pageResetKey}
                      onCreateCategory={handleOpenNewCategoryModal}
                      onAddPresetCategory={handleAddPresetCategory}
                      onSeedDefaultCategories={handleSeedDefaultCategories}
                      onCopyPreviousMonth={handleCopyFromPrevious}
                      onReorderCategories={handleReorderCategories}
                      onAddExpense={handleOpenAddExpenseForCategory}
                      onEditCategory={handleOpenEditCategory}
                      onEditExpense={handleOpenEditExpense}
                      onDeleteExpense={handleDeleteExpense}
                    />
                  )}

                  {financeSubTab === 'raiox' && (
                    <StatementRaioxView
                      categories={currentMonthData.categories}
                      creditCards={activeCreditCards}
                      existingSubscriptionNames={existingSubscriptionNames}
                      currentMonth={currentMonth}
                      currentYear={currentYear}
                      hideValues={hideValues}
                      onImportItems={handleImportRaioxItems}
                      onCreateSubscription={handleCreateSubscriptionFromRaiox}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* Aba Agenda (Compromissos + Movimentações) */}
          {activeTab === 'calendar' && (
              <ExpensesCalendar
                currentMonth={currentMonth}
                currentYear={currentYear}
                monthData={currentMonthData}
                creditCards={activeCreditCards}
                appointments={appData.appointments || []}
                openAppointmentToken={homeAppointmentCreateToken}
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
                onAddAppointment={handleAddAppointment}
                onUpdateAppointment={handleUpdateAppointment}
                onToggleAppointment={handleToggleAppointment}
                onDeleteAppointment={handleDeleteAppointment}
                onLaunchAppointmentExpense={handleLaunchAppointmentExpense}
              />
          )}

          {/* Aba Rotina & Hábitos */}
          {activeTab === 'routine' && (
              <RoutineView
                habits={appData.habits || []}
                animationsEnabled={effectiveAnimationsEnabled}
                openCreateToken={homeHabitCreateToken}
                onAddHabit={handleAddHabit}
                onUpdateHabit={handleUpdateHabit}
                onToggleHabitDate={handleToggleHabitDate}
                onDeleteHabit={handleDeleteHabit}
              />
          )}

          {/* Aba Cofrinhos (Metas) */}
          {activeTab === 'goals' && (
              <MetasView
                categories={currentMonthData.categories}
                allMonths={appDataWithActiveMonth.months}
                currentMonth={currentMonth}
                currentYear={currentYear}
                profile={profile}
                hideValues={hideValues}
                animationsEnabled={effectiveAnimationsEnabled}
                onOpenNewCofrinho={handleOpenNewCofrinhoModal}
                onEditCofrinho={handleOpenEditCategory}
                onDeleteCofrinho={handleDeleteCategory}
                onOpenCofrinhoExpense={handleOpenAddExpenseForCategory}
                onOpenCofrinhoWithdraw={handleOpenCofrinhoWithdraw}
                onOpenProfile={() => handleChangeTab('profile')}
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
                onImport={handleImportData}
                onReset={handleResetData}
                animationsEnabled={animationsEnabled}
                onToggleAnimations={setAnimationsEnabled}
                theme={theme}
                onChangeTheme={handleSettingsChangeTheme}
                onOpenTutorial={handleOpenTutorial}
              />
          )}
          </motion.div>
        </AnimatePresence>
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
        lockedKind={categoryModalState.lockedKind}
        isOpen={categoryModalState.isOpen}
        animationsEnabled={animationsEnabled}
        onClose={() => setCategoryModalState({ isOpen: false, category: null })}
        onSave={handleSaveCategory}
        onDelete={handleDeleteCategory}
      />

      {/* Credit Card Modal */}
      <CreditCardModal
        card={cardModalState.card}
        isOpen={cardModalState.isOpen}
        onClose={() => setCardModalState({ isOpen: false, card: null })}
        onSave={handleSaveCreditCard}
        onDelete={handleDeleteCreditCard}
      />

      {/* Expense Modal (supports optional category, direct expenses, credit cards, installments & recurring) */}
      {(() => {
        const modalMonthData =
          (expenseModalState.sourceMonthKey &&
            appDataWithActiveMonth.months[expenseModalState.sourceMonthKey]) ||
          currentMonthData;
        return (
          <ExpenseModal
            category={expenseModalState.category}
            categories={modalMonthData.categories}
            directExpenses={modalMonthData.directExpenses || []}
            creditCards={activeCreditCards}
            allMonths={appData.months}
            recurringTemplates={appData.recurringTemplates || []}
            currentMonth={modalMonthData.month}
            currentYear={modalMonthData.year}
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
                defaultCardId: '',
                editingExpense: null,
              })
            }
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onAddInstallments={handleAddInstallments}
            onAddRecurringExpense={handleAddRecurringExpense}
            onDeleteExpense={(catId, expId) =>
              handleDeleteExpense(catId, expId, expenseModalState.sourceMonthKey)
            }
            onOpenCreateCategory={() =>
              setCategoryModalState({ isOpen: true, category: null, lockedKind: 'budget' })
            }
            defaultDate={expenseModalState.defaultDate}
            defaultKind={expenseModalState.defaultKind}
            defaultCardId={expenseModalState.defaultCardId}
            defaultAmount={expenseModalState.defaultAmount}
            defaultDescription={expenseModalState.defaultDescription}
          />
        );
      })()}

      {/* Onboarding Tutorial Modal */}
      <OnboardingTutorialModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={handleCompleteOnboarding}
        activeTab={activeTab}
        financeSubTab={financeSubTab}
        onNavigateTab={handleChangeTab}
        onNavigateFinanceSubTab={setFinanceSubTab}
        animationsEnabled={animationsEnabled}
      />

      {/* Undo Toast for quick recovery of deletions */}
      <UndoToast
        item={undoToastItem}
        onUndo={handleUndoDelete}
        onDismiss={dismissUndoToast}
      />

      {/* Barra de Navegação Inferior — desliza suavemente com CSS transform leve */}
      <div className="fixed bottom-0 left-0 right-0 z-[45] pointer-events-none">
        <BottomNav
          activeTab={activeTab}
          financeSubTab={financeSubTab}
          onChangeTab={handleChangeTab}
          onChangeFinanceSubTab={setFinanceSubTab}
          animationsEnabled={animationsEnabled}
        />
      </div>
    </div>
  );
}
