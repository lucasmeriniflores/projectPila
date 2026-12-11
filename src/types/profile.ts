export type BadgeCategory =
  | 'cofrinho_builder'
  | 'habit_discipline'
  | 'agenda_planner'
  | 'smart_capture'
  | 'cards_control'
  | 'positive_balance'
  | 'app_usage_time'
  | 'creator_special';

export interface BadgeTier {
  tier: number;
  name: string;
  shortLabel: string;
  description: string;
  requirementLabel: string;
  iconName: string;
  themeColor: string;
  accentGlow: string;
  bgGradient: string;
  borderColor: string;
}

export interface BadgeDefinition {
  id: BadgeCategory;
  title: string;
  subtitle: string;
  categoryLabel: string;
  isSpecial?: boolean;
  tiers: BadgeTier[];
}

export interface UnlockedBadgeState {
  highestTier: number;
  unlockedAt: string;
  tierHistory: Record<number, string>;
}

export interface UserProfile {
  username: string;
  displayName?: string;
  avatarId: string;
  customAvatarUrl?: string;
  bio?: string;
  createdAt: string;
  unlockedBadges: Record<string, UnlockedBadgeState>;
}
