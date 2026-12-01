import { useEffect, useRef, useState } from 'react';
import { interpolateCurrencyValue } from '../utils/animationMath';

/**
 * Counts up smoothly from 0 on mount or when `resetKey` changes (e.g. entering a page or switching months).
 * Subsequent value changes on the same screen animate smoothly from the current value to the new target.
 */
export function useCountUp(
  target: number,
  enabled: boolean,
  resetKey?: string | number,
  durationMs: number = 560
): number {
  const [displayValue, setDisplayValue] = useState<number>(() =>
    enabled ? 0 : target
  );
  const currentRef = useRef<number>(enabled ? 0 : target);
  const committedCentsRef = useRef<number>(Math.round((enabled ? 0 : target) * 100));
  const lastResetKeyRef = useRef<string | number | undefined>(resetKey);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const commitDisplay = (val: number) => {
      const nextCents = Math.round(val * 100);
      if (nextCents !== committedCentsRef.current) {
        committedCentsRef.current = nextCents;
        setDisplayValue(val);
      }
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!enabled || prefersReducedMotion) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      currentRef.current = target;
      lastResetKeyRef.current = resetKey;
      commitDisplay(target);
      return;
    }

    const isReset = lastResetKeyRef.current !== resetKey;
    if (isReset) {
      lastResetKeyRef.current = resetKey;
      currentRef.current = 0;
      commitDisplay(0);
    }

    const startValue = currentRef.current;
    if (Math.abs(target - startValue) < 0.005) {
      currentRef.current = target;
      commitDisplay(target);
      return;
    }

    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const nextVal = interpolateCurrencyValue(startValue, target, progress);
      currentRef.current = nextVal;
      commitDisplay(nextVal);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [target, enabled, resetKey, durationMs]);

  return displayValue;
}
