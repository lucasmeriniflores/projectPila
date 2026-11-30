export type BadgeCategory =
  | 'income_tier'
  | 'income_entries'
  | 'spent_amount'
  | 'active_days'
  | 'savings_rate'
  | 'category_mastery'
  | 'app_usage_time'
  | 'creator_special';

export interface BadgeTier {
  tier: number;
  name: string;
  shortLabel: string;
  description: string;
  requirementLabel: string;
  iconName: string;
  themeColor: string; // Tailwind color key e.g. 'amber', 'emerald', 'cyan', 'purple', 'rose', 'rainbow'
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
  unlockedAt: string; // ISO date of latest tier unlock
  tierHistory: Record<number, string>; // tier number -> formatted or ISO date when unlocked
}

export interface UserProfile {
  username: string; // without '@', e.g. "nevascaaw"
  displayName?: string;
  avatarId: string; // preset id e.g. 'avatar-1' or data-url for custom image
  customAvatarUrl?: string; // base64 data-url if uploaded custom image
  bio?: string;
  createdAt: string; // ISO date of user's first usage
  unlockedBadges: Record<string, UnlockedBadgeState>;
}
