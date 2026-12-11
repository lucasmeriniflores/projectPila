import React from 'react';
import { Crown, Check, Lock, Calendar } from 'lucide-react';
import { BadgeDefinition, UnlockedBadgeState } from '../types/profile';
import { getBadgeTierIcon } from '../utils/badges';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { ModalShell } from './ModalShell';

interface BadgeDetailModalProps {
  badgeDef: BadgeDefinition | null;
  badgeState?: UnlockedBadgeState;
  isOpen: boolean;
  onClose: () => void;
}

export const BadgeDetailModal: React.FC<BadgeDetailModalProps> = ({
  badgeDef,
  badgeState,
  isOpen,
  onClose,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  if (!isRendered || !badgeDef) return null;

  const highestTierNum = badgeState?.highestTier || 0;
  const currentTier = badgeDef.tiers.find((t) => t.tier === highestTierNum) || badgeDef.tiers[0];
  const isUnlocked = highestTierNum > 0;
  const totalTiers = badgeDef.tiers.length;

  const renderBadgeIcon = (tierNum: number = highestTierNum) => {
    if (badgeDef.isSpecial) {
      return <Crown className="w-9 h-9 text-amber-500 dark:text-amber-300" />;
    }

    const icon = getBadgeTierIcon(badgeDef.id, tierNum > 0 ? tierNum : 1);
    return <span className="text-3xl select-none leading-none">{icon}</span>;
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="badge-modal-title"
      title=""
      variant="center"
      maxWidthClassName="max-w-sm sm:max-w-md"
      closeAriaLabel="Fechar modal de conquista"
      headerLeft={
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-display">
          {badgeDef.categoryLabel}
          {' · '}
          {badgeDef.isSpecial
            ? 'Exclusiva'
            : `${highestTierNum}/${totalTiers}`}
        </span>
      }
      footer={
        <div className="p-4 border-t border-zinc-200/60 dark:border-white/[0.08] shrink-0">
          <button
            type="button"
            onClick={() => handleClose()}
            className="w-full py-2.5 rounded-full bg-zinc-900/[0.06] hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      }
    >

        <div className="flex-1 overflow-y-auto p-5 space-y-5 overscroll-contain">
          <div className="flex flex-col items-center justify-center text-center">
            <div
              className={`w-18 h-18 rounded-full flex items-center justify-center ${
                badgeDef.isSpecial
                  ? 'bg-gradient-to-br from-amber-50 via-purple-50 to-zinc-100 dark:from-amber-950/70 dark:via-purple-950/60 dark:to-zinc-900/80 ring-2 ring-amber-400/60'
                  : isUnlocked
                  ? `${currentTier.bgGradient} ring-1 ring-zinc-900/10 dark:ring-white/15`
                  : 'bg-zinc-900/[0.05] dark:bg-white/[0.06] text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {renderBadgeIcon(highestTierNum)}
            </div>

            <span className="mt-3 text-[10px] font-bold tracking-wider uppercase font-display text-zinc-500 dark:text-zinc-400">
              {badgeDef.isSpecial
                ? 'DONO'
                : isUnlocked
                ? currentTier.shortLabel
                : 'BLOQUEADO'}
            </span>

            <h3
              id="badge-modal-title"
              className="mt-1 text-base font-bold text-zinc-900 dark:text-white font-display"
            >
              {isUnlocked ? currentTier.name : badgeDef.title}
            </h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
              {isUnlocked ? currentTier.description : badgeDef.subtitle}
            </p>

            {isUnlocked && badgeState?.unlockedAt && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                <Calendar className="w-3.5 h-3.5" />
                <span>Conquistado em {badgeState.unlockedAt}</span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-zinc-200/60 dark:border-white/[0.08]">
            <span className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block mb-1">
              Níveis da Insígnia
            </span>

            <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.06]">
              {badgeDef.tiers.map((tier) => {
                const isTierAchieved = highestTierNum >= tier.tier;
                const achievedDate = badgeState?.tierHistory?.[tier.tier];

                return (
                  <div
                    key={tier.tier}
                    className={`py-3 flex items-start gap-3 ${isTierAchieved ? '' : 'opacity-60'}`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isTierAchieved
                          ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950'
                          : 'bg-zinc-900/[0.06] dark:bg-white/[0.07] text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {isTierAchieved ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block">
                        {tier.name}
                      </span>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                        {tier.description}
                      </p>
                      {achievedDate && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block mt-1">
                          Desbloqueado em {achievedDate}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
    </ModalShell>
  );
};
