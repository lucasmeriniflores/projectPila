/**
 * Centralized Scroll Lock Manager
 * Prevents multiple modals from clobbering document.body.style.overflow
 * and guarantees clean unlocking when all modals close.
 */

let lockCount = 0;

export function lockBodyScroll(): void {
  lockCount++;
  if (typeof document !== 'undefined') {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }
}

export function unlockBodyScroll(): void {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }
}

export function forceUnlockBodyScroll(): void {
  lockCount = 0;
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }
}
