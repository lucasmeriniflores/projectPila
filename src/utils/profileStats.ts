import { AppData, MonthData } from '../types/finance';
import { BadgeDefinition, UserProfile } from '../types/profile';
import { calculateMonthSummary, getMonthKey, MONTH_NAMES, SHORT_MONTH_NAMES } from './finance';
import { BADGE_DEFINITIONS, getBadgeTierIcon, isCreatorUsername } from './badges';

export interface MonthlyHistoryPoint {
  key: string;
  shortLabel: string;
  fullLabel: string;
  income: number;
  spent: number;
  savedGoals: number;
  net: number;
}

export interface ProfileNextMilestone {
  badgeDef: BadgeDefinition;
  currentTier: number;
  nextTierNumber: number;
  nextTierName: string;
  requirementLabel: string;
  iconEmoji: string;
}

export interface ProfileRankInfo {
  title: string;
  subtitle: string;
  tierPoints: number;
  maxTierPoints: number;
  progressPct: number;
}

export interface ProfileBannerEvolution {
  stageNumber: number; // 1..5, or 6 for creator
  stageName: string;
  tierBadgeText: string;
  nextStageHint: string;
  bannerBgClass: string;
  accentGlowClass: string;
  strokeColor: string;
  textColorClass: string;
  subtextColorClass: string;
  shimmerEnabled: boolean;
}

export interface ProfileFinancialOverview {
  maxIncome: number;
  maxIncomeLabel: string | null;
  maxSpent: number;
  maxSpentLabel: string | null;
  bestNetAmount: number;
  bestNetLabel: string | null;
  totalIncomeAllTime: number;
  totalSpentAllTime: number;
  totalSavedGoalsAllTime: number;
  averageSavingsRatePct: number;
  activeMonthsCount: number;
  monthlyHistory: MonthlyHistoryPoint[];
  unlockedCount: number;
  totalBadges: number;
  badgesProgressPct: number;
  rank: ProfileRankInfo;
  banner: ProfileBannerEvolution;
  nextMilestone: ProfileNextMilestone | null;
}

/**
 * Returns chronological list of saved months up to the current real month,
 * matching the same persistence rule as countSavedMonths so browsing future months never inflates stats.
 */
export function getRelevantProfileMonths(
  months: Record<string, MonthData> | undefined,
  referenceDate: Date = new Date()
): MonthData[] {
  if (!months) return [];
  const currentSerial = referenceDate.getFullYear() * 12 + (referenceDate.getMonth() + 1);

  return Object.values(months)
    .filter((m) => {
      if (!m || typeof m.month !== 'number' || typeof m.year !== 'number') return false;
      const serial = m.year * 12 + m.month;
      if (serial > currentSerial) return false;
      if (serial === currentSerial) return true;
      return (
        (Number(m.income) || 0) > 0 ||
        (m.incomes || []).length > 0 ||
        (m.categories || []).length > 0
      );
    })
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
}

function formatShortMonthYear(month: number, year: number): string {
  const m = SHORT_MONTH_NAMES[month - 1] || String(month);
  const yy = String(year).slice(-2);
  return `${m}/${yy}`;
}

function formatFullMonthYear(month: number, year: number): string {
  const m = MONTH_NAMES[month - 1] || `Mês ${month}`;
  return `${m} ${year}`;
}

/**
 * Derives user prestige rank from total unlocked tier points across standard badges.
 */
export function computeProfileRank(profile: UserProfile): ProfileRankInfo {
  const isCreator = isCreatorUsername(profile.username);
  const standardBadges = BADGE_DEFINITIONS.filter((b) => !b.isSpecial);
  const maxTierPoints = standardBadges.reduce((acc, b) => acc + b.tiers.length, 0);

  let tierPoints = 0;
  for (const badge of standardBadges) {
    const state = profile.unlockedBadges?.[badge.id];
    if (state && state.highestTier > 0) {
      tierPoints += Math.min(badge.tiers.length, state.highestTier);
    }
  }

  const progressPct = maxTierPoints > 0 ? Math.min(100, Math.round((tierPoints / maxTierPoints) * 100)) : 0;

  if (isCreator) {
    return {
      title: 'Arquiteto Pila',
      subtitle: 'Criador & Dono do ecossistema',
      tierPoints,
      maxTierPoints,
      progressPct,
    };
  }

  if (tierPoints >= 32) {
    return {
      title: 'Titã das Finanças',
      subtitle: 'Domínio completo de fluxo e reserva',
      tierPoints,
      maxTierPoints,
      progressPct,
    };
  }
  if (tierPoints >= 22) {
    return {
      title: 'Estrategista',
      subtitle: 'Consistência acima da média',
      tierPoints,
      maxTierPoints,
      progressPct,
    };
  }
  if (tierPoints >= 12) {
    return {
      title: 'Construtor',
      subtitle: 'Orçamento e metas no trilho',
      tierPoints,
      maxTierPoints,
      progressPct,
    };
  }
  if (tierPoints >= 5) {
    return {
      title: 'Organizador',
      subtitle: 'Primeiras conquistas desbloqueadas',
      tierPoints,
      maxTierPoints,
      progressPct,
    };
  }
  return {
    title: 'Iniciante',
    subtitle: 'Começando a organizar seus pilas',
    tierPoints,
    maxTierPoints,
    progressPct,
  };
}

/**
 * Evolves the user's Profile Cover Banner visually based on unlocked achievements and rank tier points.
 */
export function getProfileBannerEvolution(
  unlockedCount: number,
  totalBadges: number,
  tierPoints: number,
  isCreator: boolean = false
): ProfileBannerEvolution {
  if (isCreator) {
    return {
      stageNumber: 6,
      stageName: 'Arquiteto Pila',
      tierBadgeText: `Criador · ${unlockedCount}/${totalBadges} conquistas`,
      nextStageHint: 'Edição exclusiva de fundador Pila',
      bannerBgClass:
        'bg-gradient-to-br from-zinc-900 via-amber-950/90 to-zinc-950 dark:from-[#120e07] dark:via-[#1f1708] dark:to-[#09090b]',
      accentGlowClass: 'bg-amber-400/25',
      strokeColor: 'rgba(251, 191, 36, 0.28)',
      textColorClass: 'text-amber-100',
      subtextColorClass: 'text-amber-300/80',
      shimmerEnabled: true,
    };
  }

  if (tierPoints >= 32 || unlockedCount >= 7) {
    return {
      stageNumber: 5,
      stageName: 'Lenda Dourada',
      tierBadgeText: `Nível 5 · ${tierPoints} pts`,
      nextStageHint: 'Estágio máximo desbloqueado',
      bannerBgClass:
        'bg-gradient-to-br from-amber-500 via-emerald-700 to-zinc-900 dark:from-[#261c09] dark:via-[#0d261d] dark:to-[#0b0d12]',
      accentGlowClass: 'bg-amber-300/30',
      strokeColor: 'rgba(251, 191, 36, 0.30)',
      textColorClass: 'text-white',
      subtextColorClass: 'text-amber-100/85',
      shimmerEnabled: true,
    };
  }

  if (tierPoints >= 22 || unlockedCount >= 6) {
    return {
      stageNumber: 4,
      stageName: 'Aurora Suprema',
      tierBadgeText: `Nível 4 · ${tierPoints} pts`,
      nextStageHint: 'Faltam 7 insígnias ou 32 níveis',
      bannerBgClass:
        'bg-gradient-to-br from-emerald-600 via-teal-700 to-indigo-900 dark:from-[#08241b] dark:via-[#0c222e] dark:to-[#13112b]',
      accentGlowClass: 'bg-cyan-400/25',
      strokeColor: 'rgba(45, 212, 191, 0.28)',
      textColorClass: 'text-white',
      subtextColorClass: 'text-cyan-100/85',
      shimmerEnabled: true,
    };
  }

  if (tierPoints >= 12 || unlockedCount >= 4) {
    return {
      stageNumber: 3,
      stageName: 'Fluxo Esmeralda',
      tierBadgeText: `Nível 3 · ${tierPoints} pts`,
      nextStageHint: 'Faltam 6 insígnias ou 22 níveis',
      bannerBgClass:
        'bg-gradient-to-br from-emerald-500 via-emerald-700 to-teal-900 dark:from-[#0a261b] dark:via-[#0b1f1a] dark:to-[#091216]',
      accentGlowClass: 'bg-emerald-300/25',
      strokeColor: 'rgba(52, 211, 153, 0.28)',
      textColorClass: 'text-white',
      subtextColorClass: 'text-emerald-100/85',
      shimmerEnabled: false,
    };
  }

  if (tierPoints >= 5 || unlockedCount >= 2) {
    return {
      stageNumber: 2,
      stageName: 'Primeiro Impulso',
      tierBadgeText: `Nível 2 · ${tierPoints} pts`,
      nextStageHint: 'Faltam 4 insígnias ou 12 níveis',
      bannerBgClass:
        'bg-gradient-to-br from-zinc-800 via-emerald-900/90 to-zinc-900 dark:from-[#121619] dark:via-[#0d1f19] dark:to-[#0b0b0f]',
      accentGlowClass: 'bg-emerald-400/20',
      strokeColor: 'rgba(16, 185, 129, 0.24)',
      textColorClass: 'text-white',
      subtextColorClass: 'text-emerald-200/80',
      shimmerEnabled: false,
    };
  }

  return {
    stageNumber: 1,
    stageName: 'Início Minimal',
    tierBadgeText: `Nível 1 · ${tierPoints} pts`,
    nextStageHint: 'Faltam 2 insígnias ou 5 níveis',
    bannerBgClass:
      'bg-gradient-to-br from-zinc-200 via-zinc-300 to-zinc-200 dark:from-[#16161b] dark:via-[#121216] dark:to-[#0b0b0e]',
    accentGlowClass: 'bg-zinc-400/20 dark:bg-white/10',
    strokeColor: 'rgba(113, 113, 122, 0.22)',
    textColorClass: 'text-zinc-900 dark:text-zinc-100',
    subtextColorClass: 'text-zinc-600 dark:text-zinc-400',
    shimmerEnabled: false,
  };
}

/**
 * Finds the best next achievable badge tier for the user to aim at.
 * Prioritizes badges already started (highestTier > 0) so the user can level them up,
 * or falls back to the first unstarted standard badge.
 */
export function findNextProfileMilestone(profile: UserProfile): ProfileNextMilestone | null {
  const standardBadges = BADGE_DEFINITIONS.filter((b) => !b.isSpecial);

  // 1. Prefer badges already unlocked that have a next tier available
  let bestStarted: ProfileNextMilestone | null = null;
  let bestUnstarted: ProfileNextMilestone | null = null;

  for (const badge of standardBadges) {
    const currentTier = profile.unlockedBadges?.[badge.id]?.highestTier || 0;
    if (currentTier >= badge.tiers.length) continue;

    const nextTier = badge.tiers.find((t) => t.tier === currentTier + 1) || badge.tiers[0];
    if (!nextTier) continue;

    const candidate: ProfileNextMilestone = {
      badgeDef: badge,
      currentTier,
      nextTierNumber: nextTier.tier,
      nextTierName: nextTier.name,
      requirementLabel: nextTier.requirementLabel,
      iconEmoji: getBadgeTierIcon(badge.id, nextTier.tier),
    };

    if (currentTier > 0) {
      if (!bestStarted || currentTier < bestStarted.currentTier) {
        bestStarted = candidate;
      }
    } else if (!bestUnstarted) {
      bestUnstarted = candidate;
    }
  }

  return bestStarted || bestUnstarted;
}

/**
 * Computes complete financial & gamification overview for the modernized Profile tab.
 */
export function computeProfileFinancialOverview(
  profile: UserProfile,
  appData: AppData,
  referenceDate: Date = new Date()
): ProfileFinancialOverview {
  const relevantMonths = getRelevantProfileMonths(appData.months, referenceDate);

  let maxIncome = 0;
  let maxIncomeLabel: string | null = null;
  let maxSpent = 0;
  let maxSpentLabel: string | null = null;
  let bestNetAmount = 0;
  let bestNetLabel: string | null = null;

  let totalIncomeAllTime = 0;
  let totalSpentAllTime = 0;
  let totalSavedGoalsAllTime = 0;

  const historyPoints: MonthlyHistoryPoint[] = [];

  for (const m of relevantMonths) {
    const summary = calculateMonthSummary(m);
    const shortLabel = formatShortMonthYear(m.month, m.year);
    const fullLabel = formatFullMonthYear(m.month, m.year);

    if (summary.income > maxIncome) {
      maxIncome = summary.income;
      maxIncomeLabel = shortLabel;
    }
    if (summary.totalSpent > maxSpent) {
      maxSpent = summary.totalSpent;
      maxSpentLabel = shortLabel;
    }

    const net = summary.income - summary.totalSpent;
    if (summary.income > 0 && (bestNetLabel === null || net > bestNetAmount)) {
      bestNetAmount = net;
      bestNetLabel = shortLabel;
    }

    totalIncomeAllTime += summary.income;
    totalSpentAllTime += summary.totalSpent;
    totalSavedGoalsAllTime += summary.totalSavedGoals || 0;

    if (summary.income > 0 || summary.totalSpent > 0 || (summary.totalSavedGoals || 0) > 0) {
      historyPoints.push({
        key: getMonthKey(m.month, m.year),
        shortLabel,
        fullLabel,
        income: summary.income,
        spent: summary.totalSpent,
        savedGoals: summary.totalSavedGoals || 0,
        net,
      });
    }
  }

  const monthlyHistory = historyPoints.slice(-6);

  const averageSavingsRatePct =
    totalIncomeAllTime > 0
      ? Math.round(((totalIncomeAllTime - totalSpentAllTime) / totalIncomeAllTime) * 100)
      : 0;

  const unlockedCount = Object.values(profile.unlockedBadges || {}).filter(
    (b) => b && b.highestTier > 0
  ).length;
  const totalBadges = BADGE_DEFINITIONS.length;
  const badgesProgressPct =
    totalBadges > 0 ? Math.round((unlockedCount / totalBadges) * 100) : 0;

  const rank = computeProfileRank(profile);
  const banner = getProfileBannerEvolution(
    unlockedCount,
    totalBadges,
    rank.tierPoints,
    isCreatorUsername(profile.username)
  );

  return {
    maxIncome,
    maxIncomeLabel,
    maxSpent,
    maxSpentLabel,
    bestNetAmount,
    bestNetLabel,
    totalIncomeAllTime,
    totalSpentAllTime,
    totalSavedGoalsAllTime,
    averageSavingsRatePct,
    activeMonthsCount: relevantMonths.length,
    monthlyHistory,
    unlockedCount,
    totalBadges,
    badgesProgressPct,
    rank,
    banner,
    nextMilestone: findNextProfileMilestone(profile),
  };
}
