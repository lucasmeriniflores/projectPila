import React, { memo } from 'react';
import { Crown, Lock, Check } from 'lucide-react';
import { BadgeDefinition, UnlockedBadgeState } from '../types/profile';
import { getBadgeTierIcon } from '../utils/badges';
import { useMountProgress } from '../hooks/useMountProgress';

interface BadgeCardProps {
  badgeDef: BadgeDefinition;
  badgeState?: UnlockedBadgeState;
  animationsEnabled?: boolean;
  onClick: () => void;
}

const BadgeCardComponent: React.FC<BadgeCardProps> = ({
  badgeDef,
  badgeState,
  animationsEnabled = true,
  onClick,
}) => {
  const highestTierNum = badgeState?.highestTier || 0;
  const isUnlocked = highestTierNum > 0;
  const currentTier = badgeDef.tiers.find((t) => t.tier === highestTierNum) || badgeDef.tiers[0];
  const totalTiers = badgeDef.tiers.length;
  const isSpecial = !!badgeDef.isSpecial;

  const renderIcon = () => {
    if (isSpecial) {
      return <Crown className="w-4 h-4 text-amber-500 dark:text-amber-300" />;
    }
    if (!isUnlocked) {
      return <Lock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />;
    }
    const icon = getBadgeTierIcon(badgeDef.id, highestTierNum);
    return <span className="text-base select-none leading-none">{icon}</span>;
  };

  const progressPct =
    totalTiers > 0 ? Math.min(100, Math.round((highestTierNum / totalTiers) * 100)) : 0;
  const animatedProgressPct = useMountProgress(progressPct, animationsEnabled);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full text-left p-3.5 rounded-[22px] liquid-glass-card transition-[border-color,opacity,transform] duration-150 cursor-pointer select-none active:scale-[0.98] flex flex-col justify-between gap-2.5 min-h-[116px] ${
        isSpecial && isUnlocked
          ? 'col-span-2 sm:col-span-3 !bg-gradient-to-br from-amber-100/75 via-white/75 to-amber-50/75 dark:from-amber-950/55 dark:via-white/[0.06] dark:to-amber-900/30 !border-amber-300/80 dark:!border-amber-400/45'
          : isUnlocked
          ? 'hover:!border-emerald-500/40'
          : 'opacity-75 hover:opacity-100'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            isSpecial && isUnlocked
              ? 'bg-amber-400/20 text-amber-600 dark:text-amber-300'
              : isUnlocked
              ? 'bg-zinc-900/[0.06] dark:bg-white/[0.09]'
              : 'bg-zinc-900/[0.04] dark:bg-white/[0.05]'
          }`}
        >
          {renderIcon()}
        </div>

        <span
          className={`text-[10px] font-semibold font-display tabular-nums ${
            isSpecial && isUnlocked
              ? 'text-amber-700 dark:text-amber-300'
              : isUnlocked
              ? 'text-zinc-600 dark:text-zinc-300'
              : 'text-zinc-400 dark:text-zinc-500'
          }`}
        >
          {isSpecial ? 'Exclusiva' : `${highestTierNum}/${totalTiers}`}
        </span>
      </div>

      <div className="min-w-0">
        <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 block truncate">
          {badgeDef.categoryLabel}
          {isUnlocked && !isSpecial ? ` · ${currentTier.shortLabel}` : ''}
        </span>
        <h4
          className={`text-xs font-bold line-clamp-2 mt-0.5 font-display leading-tight min-h-[28px] ${
            isSpecial
              ? 'text-amber-700 dark:text-amber-300'
              : isUnlocked
              ? 'text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          {isUnlocked ? currentTier.name : badgeDef.title}
        </h4>
      </div>

      <div className="space-y-1.5">
        {!isSpecial && (
          <div
            className="w-full h-1 rounded-full bg-zinc-900/[0.08] dark:bg-white/[0.06] overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
              style={{
                width: `${animatedProgressPct}%`,
                transition: animationsEnabled
                  ? 'width 600ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'none',
              }}
            />
          </div>
        )}

        <div className="text-[10px]">
          {isUnlocked ? (
            <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-medium truncate">
              <Check className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {(badgeState?.unlockedAt || 'Conquistado')
                  .replace(/\s+de\s+([a-zç]{3})[a-zç]*\s+de\s+/i, ' $1 ')
                  .replace(/\s+de\s+/i, ' ')}
              </span>
            </span>
          ) : (
            <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1 truncate">
              <Lock className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{badgeDef.tiers[0]?.requirementLabel || 'Bloqueado'}</span>
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export const BadgeCard = memo(BadgeCardComponent);
