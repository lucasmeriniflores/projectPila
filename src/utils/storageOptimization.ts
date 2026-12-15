import { AppData, Category, Expense, MonthData } from '../types/finance';
import { UserProfile } from '../types/profile';

export const IDB_OVERFLOW_FLAG_KEY = 'sempila_app_data_idb_overflow_v1';
const IDB_DB_NAME = 'sempila_db_v1';
const IDB_STORE_NAME = 'app_state';
const IDB_MASTER_KEY = 'master';

export interface CompactOptions {
  /** Strip base64 customAvatarUrl from embedded appData.profile mirror (already stored in sempila_user_profile_v1) */
  stripAvatar?: boolean;
}

/**
 * Returns true if a MonthData contains any real user data (income, entries, categories, or applied recurring IDs).
 */
export function isMonthNonEmpty(month: MonthData | undefined | null): boolean {
  if (!month || typeof month !== 'object') return false;
  if ((Number(month.income) || 0) > 0) return true;
  if (Array.isArray(month.incomes) && month.incomes.length > 0) return true;
  if (Array.isArray(month.categories) && month.categories.length > 0) return true;
  if (Array.isArray(month.directExpenses) && month.directExpenses.length > 0) return true;
  if (Array.isArray(month.appliedRecurringIds) && month.appliedRecurringIds.length > 0) return true;
  return false;
}

function compactExpense(exp: Expense): Expense {
  const clean: Expense = {
    id: exp.id,
    amount: Number(exp.amount) || 0,
    date: exp.date,
    createdAt: exp.createdAt,
  };
  const trimmedDesc = typeof exp.description === 'string' ? exp.description.trim() : '';
  if (trimmedDesc) clean.description = trimmedDesc;
  if (exp.kind === 'refund') clean.kind = 'refund';
  if (exp.categoryId) clean.categoryId = exp.categoryId;
  if (exp.cardId) clean.cardId = exp.cardId;
  if (exp.invoiceMonthKey) clean.invoiceMonthKey = exp.invoiceMonthKey;
  if (exp.installmentGroupId) clean.installmentGroupId = exp.installmentGroupId;
  if (exp.installmentIndex !== undefined) clean.installmentIndex = exp.installmentIndex;
  if (exp.installmentTotal !== undefined) clean.installmentTotal = exp.installmentTotal;
  if (exp.recurringTemplateId) clean.recurringTemplateId = exp.recurringTemplateId;
  return clean;
}

function compactCategory(cat: Category): Category {
  const cleanExpenses = Array.isArray(cat.expenses) ? cat.expenses.map(compactExpense) : [];
  const clean: Category = {
    id: cat.id,
    name: cat.name,
    budgeted: Number(cat.budgeted) || 0,
    icon: cat.icon,
    expenses: cleanExpenses,
  };
  if (cat.color) clean.color = cat.color;
  if (cat.kind && cat.kind !== 'budget') clean.kind = cat.kind;
  else if (cat.kind === 'budget') clean.kind = 'budget';
  if (cat.goalTarget !== undefined && cat.goalTarget > 0) clean.goalTarget = cat.goalTarget;
  if (cat.goalInitialAmount !== undefined && cat.goalInitialAmount > 0) {
    clean.goalInitialAmount = cat.goalInitialAmount;
  }
  return clean;
}

function compactMonth(month: MonthData): MonthData {
  const cleanCategories = Array.isArray(month.categories)
    ? month.categories.map(compactCategory)
    : [];
  const clean: MonthData = {
    month: month.month,
    year: month.year,
    income: Number(month.income) || 0,
    categories: cleanCategories,
    updatedAt: month.updatedAt,
  };
  if (Array.isArray(month.incomes) && month.incomes.length > 0) {
    clean.incomes = month.incomes.map((inc) => {
      const nextInc = {
        id: inc.id,
        name: inc.name,
        amount: Number(inc.amount) || 0,
        createdAt: inc.createdAt,
        ...(inc.date ? { date: inc.date } : {}),
        ...(inc.recurringTemplateId ? { recurringTemplateId: inc.recurringTemplateId } : {}),
      };
      return nextInc;
    });
  }
  if (Array.isArray(month.directExpenses) && month.directExpenses.length > 0) {
    clean.directExpenses = month.directExpenses.map(compactExpense);
  }
  if (Array.isArray(month.appliedRecurringIds) && month.appliedRecurringIds.length > 0) {
    clean.appliedRecurringIds = month.appliedRecurringIds;
  }
  return clean;
}

function compactProfileMirror(
  profile: UserProfile | undefined,
  stripAvatar: boolean
): UserProfile | undefined {
  if (!profile) return undefined;
  if (!stripAvatar || !profile.customAvatarUrl) {
    return profile;
  }
  const { customAvatarUrl: _omitted, ...rest } = profile;
  return rest;
}

/**
 * Produces a compact, non-mutating copy of AppData for storage/export:
 * - Prunes empty placeholder months (preserving at least the most recent month if all are empty)
 * - Strips empty optional arrays and blank expense descriptions
 * - Optionally strips duplicated base64 customAvatarUrl from embedded profile mirror
 */
export function compactAppDataForStorage(
  data: AppData,
  options: CompactOptions = {}
): AppData {
  const { stripAvatar = true } = options;
  const sourceMonths = data.months || {};
  const entries = Object.entries(sourceMonths);

  const compactedMonths: Record<string, MonthData> = {};
  for (const [key, m] of entries) {
    if (isMonthNonEmpty(m)) {
      compactedMonths[key] = compactMonth(m);
    }
  }

  // If every month was empty, keep the latest month entry so structure remains valid
  if (Object.keys(compactedMonths).length === 0 && entries.length > 0) {
    const sortedKeys = entries.map(([k]) => k).sort();
    const latestKey = sortedKeys[sortedKeys.length - 1];
    const latestMonth = sourceMonths[latestKey];
    if (latestMonth) {
      compactedMonths[latestKey] = compactMonth(latestMonth);
    }
  }

  const nextData: AppData = {
    version: data.version || 2,
    months: compactedMonths,
  };

  if (Array.isArray(data.recurringTemplates) && data.recurringTemplates.length > 0) {
    nextData.recurringTemplates = data.recurringTemplates;
  }
  if (Array.isArray(data.creditCards) && data.creditCards.length > 0) {
    nextData.creditCards = data.creditCards;
  }
  if (data.paidInvoices && Object.keys(data.paidInvoices).length > 0) {
    nextData.paidInvoices = data.paidInvoices;
  }
  if (Array.isArray(data.habits) && data.habits.length > 0) {
    nextData.habits = data.habits;
  }
  if (Array.isArray(data.appointments) && data.appointments.length > 0) {
    nextData.appointments = data.appointments;
  }
  if (Array.isArray(data.goals) && data.goals.length > 0) {
    nextData.goals = data.goals;
  }

  const nextProfile = compactProfileMirror(data.profile, stripAvatar);
  if (nextProfile) {
    nextData.profile = nextProfile;
  }

  return nextData;
}

/**
 * Ensures hydrated AppData always has safe arrays (`incomes`, `categories`, `expenses`, `directExpenses`)
 * even when loaded from compacted JSON.
 */
export function hydrateAppDataFromStorage(raw: AppData): AppData {
  const hydratedMonths: Record<string, MonthData> = {};
  for (const [key, m] of Object.entries(raw.months || {})) {
    if (!m || typeof m !== 'object') continue;
    hydratedMonths[key] = {
      ...m,
      income: Number(m.income) || 0,
      incomes: Array.isArray(m.incomes) ? m.incomes : [],
      directExpenses: Array.isArray(m.directExpenses) ? m.directExpenses : [],
      categories: Array.isArray(m.categories)
        ? m.categories.map((cat) => ({
            ...cat,
            budgeted: Number(cat.budgeted) || 0,
            expenses: Array.isArray(cat.expenses) ? cat.expenses : [],
          }))
        : [],
      ...(Array.isArray(m.appliedRecurringIds)
        ? { appliedRecurringIds: m.appliedRecurringIds }
        : {}),
    };
  }

  return {
    version: raw.version || 2,
    months: hydratedMonths,
    ...(Array.isArray(raw.recurringTemplates)
      ? { recurringTemplates: raw.recurringTemplates }
      : {}),
    ...(Array.isArray(raw.creditCards)
      ? { creditCards: raw.creditCards }
      : {}),
    ...(raw.paidInvoices && typeof raw.paidInvoices === 'object'
      ? { paidInvoices: raw.paidInvoices }
      : {}),
    ...(Array.isArray(raw.habits) ? { habits: raw.habits } : {}),
    ...(Array.isArray(raw.appointments) ? { appointments: raw.appointments } : {}),
    ...(Array.isArray(raw.goals) ? { goals: raw.goals } : {}),
    ...(raw.profile ? { profile: raw.profile } : {}),
  };
}

/**
 * Builds a lightweight fallback cache (most recent 3 months) for localStorage when
 * full historical data exceeds localStorage's ~5MB quota and spills to IndexedDB.
 */
export function trimMonthsForLocalFallback(
  data: AppData,
  keepRecentCount: number = 3
): AppData {
  const keys = Object.keys(data.months || {}).sort();
  const keptKeys = new Set(keys.slice(-Math.max(1, keepRecentCount)));
  const trimmedMonths: Record<string, MonthData> = {};
  for (const key of keptKeys) {
    trimmedMonths[key] = data.months[key];
  }
  return compactAppDataForStorage(
    {
      ...data,
      months: trimmedMonths,
    },
    { stripAvatar: true }
  );
}

/**
 * O(k) structural equality check for badge maps, avoiding repeated JSON.stringify on every commit.
 */
export function areBadgeMapsEqual(
  a: UserProfile['unlockedBadges'] | undefined,
  b: UserProfile['unlockedBadges'] | undefined
): boolean {
  const mapA = a || {};
  const mapB = b || {};
  const keysA = Object.keys(mapA);
  const keysB = Object.keys(mapB);
  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    const valA = mapA[key];
    const valB = mapB[key];
    if (!valB) return false;
    if (valA.highestTier !== valB.highestTier) return false;
    if (valA.unlockedAt !== valB.unlockedAt) return false;
    const histA = valA.tierHistory || {};
    const histB = valB.tierHistory || {};
    const histKeysA = Object.keys(histA);
    const histKeysB = Object.keys(histB);
    if (histKeysA.length !== histKeysB.length) return false;
    for (const hk of histKeysA) {
      const tierNum = Number(hk);
      if (histA[tierNum] !== histB[tierNum]) return false;
    }
  }

  return true;
}

export interface IdleScheduler {
  schedule: () => void;
  flush: () => void;
  cancel: () => void;
}

/**
 * Schedules background work (e.g. JSON serialization / storage writes) after a short debounce
 * and during browser idle time, with an explicit synchronous `flush()` for pagehide/visibilitychange.
 */
export function createIdleScheduler(fn: () => void, delayMs: number = 400): IdleScheduler {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let idleId: number | null = null;
  let pending = false;

  const clearScheduled = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (
      idleId !== null &&
      typeof window !== 'undefined' &&
      typeof (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback ===
        'function'
    ) {
      (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      idleId = null;
    }
  };

  const runNow = () => {
    clearScheduled();
    if (!pending) return;
    pending = false;
    fn();
  };

  return {
    schedule: () => {
      pending = true;
      clearScheduled();
      timeoutId = setTimeout(() => {
        timeoutId = null;
        if (
          typeof window !== 'undefined' &&
          typeof (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
            .requestIdleCallback === 'function'
        ) {
          idleId = (
            window as Window & {
              requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
            }
          ).requestIdleCallback(
            () => {
              idleId = null;
              runNow();
            },
            { timeout: 1000 }
          );
        } else {
          runNow();
        }
      }, delayMs);
    },
    flush: () => {
      runNow();
    },
    cancel: () => {
      pending = false;
      clearScheduled();
    },
  };
}

function openOverflowDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOverflowAppDataToIDB(data: AppData): Promise<boolean> {
  const db = await openOverflowDB();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(data, IDB_MASTER_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(false);
    }
  });
}

export async function loadOverflowAppDataFromIDB(): Promise<AppData | null> {
  const db = await openOverflowDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(IDB_MASTER_KEY);
      req.onsuccess = () => {
        db.close();
        const result = req.result as AppData | undefined;
        resolve(result && result.months ? hydrateAppDataFromStorage(result) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}

export async function clearOverflowAppDataFromIDB(): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(IDB_OVERFLOW_FLAG_KEY);
    } catch {
      // ignore
    }
  }
  const db = await openOverflowDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).delete(IDB_MASTER_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}
