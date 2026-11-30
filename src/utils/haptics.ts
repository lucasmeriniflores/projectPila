export type HapticPreset = 'tap' | 'selection' | 'success' | 'ai' | 'warning';

const HAPTIC_PATTERNS: Record<HapticPreset, number | number[]> = {
  tap: 10,
  selection: 14,
  success: [12, 32, 18],
  ai: [14, 24, 14],
  warning: [20, 28, 20],
};

export function getHapticPattern(preset: HapticPreset): number | number[] {
  return HAPTIC_PATTERNS[preset];
}

export interface HapticNavigatorLike {
  vibrate?: (pattern: number | number[]) => boolean;
}

export function triggerHaptic(
  preset: HapticPreset,
  animationsEnabled: boolean = true,
  nav: HapticNavigatorLike | undefined = typeof navigator !== 'undefined'
    ? navigator
    : undefined
): boolean {
  if (!animationsEnabled) return false;
  if (!nav || typeof nav.vibrate !== 'function') return false;

  try {
    const pattern = getHapticPattern(preset);
    const result = nav.vibrate(pattern);
    return result !== false;
  } catch {
    return false;
  }
}
