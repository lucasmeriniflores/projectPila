import { useEffect, useState } from 'react';
import { clampProgressPercent } from '../utils/animationMath';

/**
 * Returns 0 on initial frame and transitions to clamped target percentage on the next animation frame
 * so progress bars visually fill up every time a page mounts or `resetKey` changes.
 */
export function useMountProgress(
  targetPercent: number,
  enabled: boolean,
  resetKey?: string | number
): number {
  const clamped = clampProgressPercent(targetPercent);
  const [ready, setReady] = useState<boolean>(() => !enabled);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!enabled || prefersReducedMotion) {
      setReady(true);
      return;
    }

    setReady(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setReady(true);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [enabled, resetKey]);

  return ready ? clamped : 0;
}
