import { UserProfile } from '../types/profile';

export const PROFILE_STORAGE_KEY = 'sempila_user_profile_v1';

export const DEFAULT_AVATARS = [
  { id: 'avatar-1', label: 'Lobo Cyber', emoji: '🐺', bg: 'from-blue-600 to-indigo-900', border: 'border-blue-500' },
  { id: 'avatar-2', label: 'Midas Dourado', emoji: '👑', bg: 'from-amber-500 to-yellow-900', border: 'border-amber-400' },
  { id: 'avatar-3', label: 'Touro do Mercado', emoji: '🐂', bg: 'from-zinc-600 to-zinc-950', border: 'border-zinc-400' },
  { id: 'avatar-4', label: 'Diamante Puro', emoji: '💎', bg: 'from-cyan-500 to-blue-900', border: 'border-cyan-400' },
  { id: 'avatar-5', label: 'Fênix Ardente', emoji: '🔥', bg: 'from-rose-600 to-orange-900', border: 'border-rose-500' },
  { id: 'avatar-6', label: 'Dragão Cósmico', emoji: '🐉', bg: 'from-cyan-600 to-slate-900', border: 'border-cyan-400' },
  { id: 'avatar-7', label: 'Fantasma Neon', emoji: '⚡', bg: 'from-purple-600 to-fuchsia-950', border: 'border-purple-400' },
  { id: 'avatar-8', label: 'Cosmo Estelar', emoji: '🌌', bg: 'from-indigo-600 to-purple-950', border: 'border-indigo-400' },
];

export function getDefaultProfile(): UserProfile {
  return {
    username: '', // Start completely empty as requested
    displayName: '',
    avatarId: 'avatar-1',
    bio: '',
    createdAt: new Date().toISOString(),
    unlockedBadges: {},
  };
}

export function loadUserProfile(): UserProfile {
  if (typeof window === 'undefined') {
    return getDefaultProfile();
  }

  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const profile: UserProfile = {
          username: parsed.username || '',
          displayName: parsed.displayName || '',
          avatarId: parsed.avatarId || 'avatar-1',
          customAvatarUrl: parsed.customAvatarUrl,
          bio: parsed.bio || '',
          createdAt: parsed.createdAt || new Date().toISOString(),
          unlockedBadges: parsed.unlockedBadges || {},
        };

        // Self-heal: If existing customAvatarUrl is huge (> 80KB), asynchronously compress it
        if (profile.customAvatarUrl && profile.customAvatarUrl.length > 80 * 1024) {
          import('./imageCompression').then(({ compressImageToDataUrl }) => {
            compressImageToDataUrl(profile.customAvatarUrl!, {
              maxWidth: 256,
              maxHeight: 256,
              quality: 0.8,
            }).then((compressed) => {
              if (compressed && compressed.length < profile.customAvatarUrl!.length) {
                profile.customAvatarUrl = compressed;
                saveUserProfile(profile);
              }
            }).catch(() => {});
          }).catch(() => {});
        }

        return profile;
      }
    }
  } catch (err) {
    console.error('Failed to read user profile from storage:', err);
  }

  const defaultProf = getDefaultProfile();
  saveUserProfile(defaultProf);
  return defaultProf;
}

export function saveUserProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch (err: unknown) {
    console.error('Failed to save user profile, attempting quota recovery:', err);
    // Quota Exceeded Recovery
    try {
      // If saving failed due to quota and customAvatarUrl is present, strip custom avatar and save profile
      const safeProfile = { ...profile };
      if (safeProfile.customAvatarUrl) {
        delete safeProfile.customAvatarUrl;
        safeProfile.avatarId = 'avatar-1';
      }
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(safeProfile));
    } catch (innerErr) {
      console.error('Critical: Unable to save profile even after quota recovery:', innerErr);
    }
  }
}
