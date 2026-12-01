import React, { memo, useState, useMemo } from 'react';
import {
  Camera,
  Edit2,
  Check,
  X,
  Crown,
  Calendar,
  Award,
  Target,
  ChevronRight,
} from 'lucide-react';
import { UserProfile, BadgeDefinition } from '../types/profile';
import { AppData } from '../types/finance';
import { BADGE_DEFINITIONS, isCreatorUsername, normalizeUsername } from '../utils/badges';
import { DEFAULT_AVATARS } from '../utils/profileStorage';
import { computeProfileFinancialOverview } from '../utils/profileStats';
import { BadgeCard } from './BadgeCard';
import { BadgeDetailModal } from './BadgeDetailModal';
import { AvatarSelectorModal } from './AvatarSelectorModal';
import { PilaMascot } from './PilaMascot';
import { formatBRL } from '../utils/finance';
import { maskMoney } from '../utils/privacy';
import { useCountUpGroup } from '../hooks/useCountUp';
import { useMountProgress } from '../hooks/useMountProgress';
import { forceUnlockBodyScroll } from '../utils/scrollLock';

interface ProfileViewProps {
  profile: UserProfile;
  appData: AppData;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
}

const ProfileViewComponent: React.FC<ProfileViewProps> = ({
  profile,
  appData,
  onUpdateProfile,
  hideValues = false,
  animationsEnabled = true,
  resetKey = 'profile',
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempUsername, setTempUsername] = useState(profile.username || '');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<BadgeDefinition | null>(null);
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [selectedHistoryKey, setSelectedHistoryKey] = useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      forceUnlockBodyScroll();
    };
  }, []);

  const isCreator = isCreatorUsername(profile.username);

  const overview = useMemo(
    () => computeProfileFinancialOverview(profile, appData),
    [profile, appData]
  );

  const {
    maxIncome: animatedMaxIncome,
    maxSpent: animatedMaxSpent,
    savedGoals: animatedSavedGoals,
    bestNet: animatedBestNet,
  } = useCountUpGroup(
    {
      maxIncome: overview.maxIncome,
      maxSpent: overview.maxSpent,
      savedGoals: overview.totalSavedGoalsAllTime,
      bestNet: overview.bestNetAmount,
    },
    animationsEnabled,
    resetKey
  );
  const animatedBadgesProgress = useMountProgress(
    overview.badgesProgressPct,
    animationsEnabled,
    resetKey
  );
  const animatedRankProgress = useMountProgress(
    overview.rank.progressPct,
    animationsEnabled,
    resetKey
  );

  const avatarPreset =
    DEFAULT_AVATARS.find((a) => a.id === profile.avatarId) || DEFAULT_AVATARS[0];

  const handleSaveUsername = () => {
    const clean = normalizeUsername(tempUsername);
    onUpdateProfile((prev) => ({
      ...prev,
      username: clean,
    }));
    setIsEditingName(false);
  };

  const handleSelectAvatar = (avatarId: string, customUrl?: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      avatarId,
      customAvatarUrl: customUrl || prev.customAvatarUrl,
    }));
  };

  const filteredBadges = useMemo(() => {
    return BADGE_DEFINITIONS.filter((badge) => {
      const state = profile.unlockedBadges?.[badge.id];
      const isUnlocked = state && state.highestTier > 0;

      if (badgeFilter === 'unlocked') return isUnlocked;
      if (badgeFilter === 'locked') return !isUnlocked;
      return true;
    });
  }, [badgeFilter, profile.unlockedBadges]);

  const unlockedBadgesCount = overview.unlockedCount;
  const lockedBadgesCount = Math.max(0, overview.totalBadges - unlockedBadgesCount);

  const memberSinceDate = useMemo(() => {
    try {
      const d = new Date(profile.createdAt || Date.now());
      return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    } catch {
      return 'Novembro de 2026';
    }
  }, [profile.createdAt]);

  const activeHistoryPoint = useMemo(() => {
    if (overview.monthlyHistory.length === 0) return null;
    if (selectedHistoryKey) {
      const match = overview.monthlyHistory.find((p) => p.key === selectedHistoryKey);
      if (match) return match;
    }
    return overview.monthlyHistory[overview.monthlyHistory.length - 1];
  }, [overview.monthlyHistory, selectedHistoryKey]);

  const maxHistoryBarValue = useMemo(() => {
    let maxVal = 1;
    for (const pt of overview.monthlyHistory) {
      if (pt.income > maxVal) maxVal = pt.income;
      if (pt.spent > maxVal) maxVal = pt.spent;
    }
    return maxVal;
  }, [overview.monthlyHistory]);

  return (
    <div className="pb-6 lg:grid lg:grid-cols-[340px_1fr] lg:gap-7 lg:items-start space-y-5 lg:space-y-0">
      {/* Left Column: Identity Hero + Next Milestone */}
      <div className="space-y-4 lg:sticky lg:top-24">
        <section
          data-tour-id="profile-banner"
          aria-label="Informações do Perfil"
          className="overflow-hidden rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07]"
        >
          {/* Dynamic Evolving Banner */}
          <div
            data-testid="profile-evolving-banner"
            data-banner-stage={overview.banner.stageNumber}
            className={`relative h-28 overflow-hidden px-4 pt-3.5 pb-3 flex flex-col justify-between transition-colors duration-500 ${overview.banner.bannerBgClass}`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-10 -right-10 w-44 h-44 rounded-full blur-2xl ${overview.banner.accentGlowClass}`}
            />
            {overview.banner.stageNumber >= 3 && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -bottom-12 left-10 w-36 h-36 rounded-full blur-2xl opacity-70 ${overview.banner.accentGlowClass}`}
              />
            )}

            <svg
              aria-hidden="true"
              viewBox="0 0 400 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
            >
              <path
                d="M0 92 Q 110 62, 220 82 T 400 66"
                fill="none"
                stroke={overview.banner.strokeColor}
                strokeWidth="1.5"
              />
              {overview.banner.stageNumber >= 2 && (
                <path
                  d="M0 105 Q 140 78, 260 96 T 400 84"
                  fill="none"
                  stroke={overview.banner.strokeColor}
                  strokeWidth="1.2"
                />
              )}
              {overview.banner.stageNumber >= 3 && (
                <circle
                  cx="335"
                  cy="38"
                  r="26"
                  fill="none"
                  stroke={overview.banner.strokeColor}
                  strokeWidth="1.2"
                />
              )}
              {overview.banner.stageNumber >= 4 && (
                <circle
                  cx="335"
                  cy="38"
                  r="42"
                  fill="none"
                  stroke={overview.banner.strokeColor}
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
              )}
              {overview.banner.stageNumber >= 5 && (
                <path
                  d="M 280 18 L 283 25 L 290 28 L 283 31 L 280 38 L 277 31 L 270 28 L 277 25 Z"
                  fill={overview.banner.strokeColor}
                />
              )}
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider font-display block truncate ${overview.banner.subtextColorClass}`}
                >
                  {overview.banner.tierBadgeText}
                </span>
                <p
                  className={`text-sm font-bold font-display tracking-tight truncate mt-0.5 ${overview.banner.textColorClass}`}
                >
                  {overview.banner.stageName}
                </p>
              </div>
              <span
                className={`text-[10px] font-medium text-right shrink-0 tabular-nums ${overview.banner.subtextColorClass}`}
              >
                {overview.unlockedCount}/{overview.totalBadges} insígnias
              </span>
            </div>

            <p
              className={`relative z-10 text-[10px] text-right pl-[88px] leading-snug ${overview.banner.subtextColorClass}`}
            >
              {overview.banner.nextStageHint}
            </p>
          </div>

          {/* Identity Content */}
          <div className="px-5 pb-5 pt-0 space-y-3.5">
            <div className="flex items-end justify-start -mt-8 relative z-10">
              <div className="relative group shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  aria-label="Alterar foto de perfil"
                  className={`relative w-[72px] h-[72px] rounded-2xl overflow-hidden bg-zinc-100 dark:bg-[#15151a] flex items-center justify-center cursor-pointer transition-transform group-hover:scale-[1.03] active:scale-95 outline-none border-[3px] border-white dark:border-[#101013] shadow-sm ${
                    isCreator
                      ? 'ring-2 ring-amber-400'
                      : 'ring-1 ring-zinc-200/80 dark:ring-white/[0.14]'
                  }`}
                >
                  {profile.avatarId === 'custom' && profile.customAvatarUrl ? (
                    <img
                      src={profile.customAvatarUrl}
                      alt={profile.username ? `Foto de ${profile.username}` : 'Avatar do usuário'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${avatarPreset.bg} flex items-center justify-center text-2xl select-none`}
                    >
                      {avatarPreset.emoji}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Camera className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  aria-label="Escolher avatar"
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white dark:bg-[#18181f] border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-200 flex items-center justify-center shadow-xs cursor-pointer transition active:scale-95"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {!isEditingName ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {profile.username ? (
                        <>
                          <h2 className="text-base font-bold text-zinc-900 dark:text-white font-display tracking-tight truncate max-w-[210px]">
                            @{profile.username}
                          </h2>
                          {isCreator && (
                            <span
                              title="Criador & Dono do App"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider"
                            >
                              <Crown className="w-3 h-3" />
                              <span>Criador</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setTempUsername(profile.username || '');
                              setIsEditingName(true);
                            }}
                            aria-label="Editar nome de usuário"
                            className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTempUsername('');
                            setIsEditingName(true);
                          }}
                          aria-label="Definir nome de usuário"
                          className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer group"
                        >
                          <span className="text-base font-bold font-display">@seu_nome</span>
                          <Edit2 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {overview.rank.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                        <Calendar className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span>Desde {memberSinceDate}</span>
                      </span>
                    </div>
                  </div>
                ) : (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                    Nome de usuário
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1 min-w-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-xs select-none">
                        @
                      </span>
                      <input
                        type="text"
                        value={tempUsername}
                        onChange={(e) => setTempUsername(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveUsername();
                          if (e.key === 'Escape') setIsEditingName(false);
                        }}
                        autoFocus
                        placeholder="seu_nome"
                        className="w-full pl-7 pr-3 py-1.5 rounded-full bg-zinc-50 dark:bg-[#09090c] border border-zinc-300 dark:border-white/[0.12] text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveUsername}
                      aria-label="Confirmar nome"
                      className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-zinc-950 cursor-pointer active:scale-95 transition shrink-0"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTempUsername(profile.username || '');
                        setIsEditingName(false);
                      }}
                      aria-label="Cancelar edição"
                      className="p-2 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 cursor-pointer active:scale-95 transition shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="shrink-0 pt-0.5">
                <PilaMascot
                  size={36}
                  mood={overview.averageSavingsRatePct >= 0 ? 'happy' : 'concerned'}
                  animationsEnabled={animationsEnabled}
                  interactive
                  ariaLabel="Pila no perfil"
                />
              </div>
            </div>

            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-500 dark:text-zinc-400 truncate">
                  {overview.rank.subtitle}
                </span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 font-display tabular-nums shrink-0">
                  {overview.rank.tierPoints}/{overview.rank.maxTierPoints}
                </span>
              </div>
              <div className="w-full h-1 rounded-full bg-zinc-200/80 dark:bg-zinc-800/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                  style={{
                    width: `${animatedRankProgress}%`,
                    transition: animationsEnabled
                      ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'none',
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Next Milestone */}
        {overview.nextMilestone && (
          <button
            type="button"
            onClick={() => setSelectedBadge(overview.nextMilestone!.badgeDef)}
            className="w-full text-left rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.14] p-4 transition flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-white/[0.06] flex items-center justify-center text-lg shrink-0">
                {overview.nextMilestone.iconEmoji}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <Target className="w-3 h-3 shrink-0" />
                  <span>Próximo marco · Nível {overview.nextMilestone.nextTierNumber}</span>
                </div>
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-display truncate mt-0.5">
                  {overview.nextMilestone.nextTierName}
                </p>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  {overview.nextMilestone.requirementLabel}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>
        )}
      </div>

      {/* Right Column: Unified Histórico + Badges */}
      <div className="space-y-6">
        {/* Unified Histórico Card (4 unboxed records + 6-month chart) */}
        <section aria-label="Resumo Histórico e Recordes" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-display">
              Histórico
            </h3>
            <span className="text-[11px] text-zinc-500 font-display tabular-nums">
              {overview.activeMonthsCount}{' '}
              {overview.activeMonthsCount === 1 ? 'mês' : 'meses'}
              {overview.totalIncomeAllTime > 0 && (
                <>
                  {' · '}
                  <span
                    className={
                      overview.averageSavingsRatePct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-rose-600 dark:text-rose-400 font-semibold'
                    }
                  >
                    {hideValues ? '••%' : `${overview.averageSavingsRatePct}%`} sobra
                  </span>
                </>
              )}
            </span>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] divide-y divide-zinc-200/60 dark:divide-white/[0.06] overflow-hidden">
            {/* Top Recordes Strip */}
            <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Maior renda
                </span>
                <span className="mt-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 font-display block truncate tabular-nums">
                  {maskMoney(formatBRL(animatedMaxIncome), hideValues)}
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block truncate">
                  {overview.maxIncomeLabel || '—'}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Maior giro
                </span>
                <span className="mt-0.5 text-sm font-bold text-rose-600 dark:text-rose-400 font-display block truncate tabular-nums">
                  {maskMoney(formatBRL(animatedMaxSpent), hideValues)}
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block truncate">
                  {overview.maxSpentLabel || '—'}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Total guardado
                </span>
                <span className="mt-0.5 text-sm font-bold text-cyan-600 dark:text-cyan-400 font-display block truncate tabular-nums">
                  {maskMoney(formatBRL(animatedSavedGoals), hideValues)}
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block truncate">
                  cofrinhos
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                  Melhor sobra
                </span>
                <span
                  className={`mt-0.5 text-sm font-bold font-display block truncate tabular-nums ${
                    overview.bestNetAmount < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {maskMoney(formatBRL(animatedBestNet), hideValues)}
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 block truncate">
                  {overview.bestNetLabel || '—'}
                </span>
              </div>
            </div>

            {/* Interactive 6-month Cashflow Chart */}
            {overview.monthlyHistory.length > 0 && activeHistoryPoint && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 font-display block truncate">
                      {activeHistoryPoint.fullLabel}
                    </span>
                    <div className="mt-0.5 flex items-center gap-3 text-[11px] font-display tabular-nums">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        +{maskMoney(formatBRL(activeHistoryPoint.income), hideValues)}
                      </span>
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                        -{maskMoney(formatBRL(activeHistoryPoint.spent), hideValues)}
                      </span>
                      <span
                        className={`font-semibold ${
                          activeHistoryPoint.net >= 0
                            ? 'text-zinc-900 dark:text-white'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        Saldo{' '}
                        {maskMoney(
                          formatBRL(Math.abs(activeHistoryPoint.net)),
                          hideValues,
                          activeHistoryPoint.net >= 0 ? '+' : '-'
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-[10px] text-zinc-500 shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                      <span>Entrou</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
                      <span>Gastou</span>
                    </span>
                  </div>
                </div>

                <div
                  className="grid gap-1.5 items-end"
                  style={{
                    gridTemplateColumns: `repeat(${overview.monthlyHistory.length}, minmax(0, 1fr))`,
                  }}
                >
                  {overview.monthlyHistory.map((pt) => {
                    const isSelected = pt.key === activeHistoryPoint.key;
                    const incPct = Math.max(8, Math.round((pt.income / maxHistoryBarValue) * 100));
                    const spentPct = Math.max(8, Math.round((pt.spent / maxHistoryBarValue) * 100));
                    return (
                      <button
                        key={pt.key}
                        type="button"
                        onClick={() => setSelectedHistoryKey(pt.key)}
                        aria-label={`Ver resumo de ${pt.fullLabel}`}
                        aria-pressed={isSelected}
                        className={`w-full max-w-[72px] mx-auto flex flex-col items-center gap-1.5 py-2 px-2.5 rounded-xl transition cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-100/90 dark:bg-white/[0.06]'
                            : 'hover:bg-zinc-50 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        <div className="h-14 w-full flex items-end justify-center gap-1">
                          <div
                            className="w-2 rounded-t-sm bg-emerald-500/90 dark:bg-emerald-400 transition-[height,opacity] duration-300"
                            style={{
                              height: pt.income > 0 ? `${incPct}%` : '4px',
                              opacity: pt.income > 0 ? 1 : 0.25,
                            }}
                          />
                          <div
                            className="w-2 rounded-t-sm bg-rose-500/90 dark:bg-rose-400 transition-[height,opacity] duration-300"
                            style={{
                              height: pt.spent > 0 ? `${spentPct}%` : '4px',
                              opacity: pt.spent > 0 ? 1 : 0.25,
                            }}
                          />
                        </div>
                        <span
                          className={`text-[10px] font-display truncate max-w-full ${
                            isSelected
                              ? 'font-bold text-zinc-900 dark:text-white'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {pt.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Badges Gallery */}
        <section aria-label="Insígnias e Conquistas" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Award className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-display truncate">
                Insígnias · {overview.unlockedCount}/{overview.totalBadges}
              </h3>
            </div>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 font-display tabular-nums shrink-0">
              {overview.badgesProgressPct}%
            </span>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-white/[0.07] p-4 space-y-3">
            <div className="w-full h-1 rounded-full bg-zinc-200/80 dark:bg-zinc-800/80 overflow-hidden">
              <div
                data-testid="profile-badges-progress"
                className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                style={{
                  width: `${animatedBadgesProgress}%`,
                  transition: animationsEnabled
                    ? 'width 620ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-[#09090c] rounded-full">
              <button
                type="button"
                onClick={() => setBadgeFilter('all')}
                className={`py-1.5 px-2 text-[11px] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  badgeFilter === 'all'
                    ? 'bg-white dark:bg-[#18181e] text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                }`}
              >
                Todas ({overview.totalBadges})
              </button>
              <button
                type="button"
                onClick={() => setBadgeFilter('unlocked')}
                className={`py-1.5 px-2 text-[11px] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  badgeFilter === 'unlocked'
                    ? 'bg-white dark:bg-[#18181e] text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                }`}
              >
                Obtidas ({unlockedBadgesCount})
              </button>
              <button
                type="button"
                onClick={() => setBadgeFilter('locked')}
                className={`py-1.5 px-2 text-[11px] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  badgeFilter === 'locked'
                    ? 'bg-white dark:bg-[#18181e] text-zinc-900 dark:text-zinc-200 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                }`}
              >
                Faltam ({lockedBadgesCount})
              </button>
            </div>
          </div>

          {filteredBadges.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#101013] border border-dashed border-zinc-200 dark:border-white/[0.08] p-6 text-center space-y-1.5">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-display">
                {badgeFilter === 'unlocked'
                  ? 'Nenhuma insígnia desbloqueada ainda'
                  : 'Todas as insígnias já foram conquistadas!'}
              </p>
              <p className="text-[11px] text-zinc-500">
                {badgeFilter === 'unlocked'
                  ? 'Registre suas entradas e gastos do mês para liberar conquistas.'
                  : 'Você completou toda a galeria de conquistas do Pila.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredBadges.map((badgeDef) => {
                const badgeState = profile.unlockedBadges?.[badgeDef.id];
                return (
                  <BadgeCard
                    key={badgeDef.id}
                    badgeDef={badgeDef}
                    badgeState={badgeState}
                    onClick={() => setSelectedBadge(badgeDef)}
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      <AvatarSelectorModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatarId={profile.avatarId}
        customAvatarUrl={profile.customAvatarUrl}
        onSelectAvatar={handleSelectAvatar}
      />

      <BadgeDetailModal
        badgeDef={selectedBadge}
        badgeState={selectedBadge ? profile.unlockedBadges?.[selectedBadge.id] : undefined}
        isOpen={!!selectedBadge}
        onClose={() => setSelectedBadge(null)}
      />
    </div>
  );
};

export const ProfileView = memo(ProfileViewComponent);
