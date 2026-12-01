import { useEffect, useMemo, useRef, useState } from 'react';
import { interpolateCurrencyGroup, interpolateCurrencyValue } from '../utils/animationMath';

type FrameListener = (now: number) => void;

const frameListeners = new Set<FrameListener>();
let sharedRafId: number | null = null;

function flushSharedFrame(now: number) {
  sharedRafId = null;
  if (frameListeners.size === 0) return;

  const snapshot = Array.from(frameListeners);
  for (const listener of snapshot) {
    listener(now);
  }

  if (frameListeners.size > 0 && sharedRafId === null && typeof requestAnimationFrame !== 'undefined') {
    sharedRafId = requestAnimationFrame(flushSharedFrame);
  }
}

export function subscribeSharedAnimationFrame(listener: FrameListener): () => void {
  frameListeners.add(listener);
  if (sharedRafId === null && typeof requestAnimationFrame !== 'undefined') {
    sharedRafId = requestAnimationFrame(flushSharedFrame);
  }

  return () => {
    frameListeners.delete(listener);
    if (frameListeners.size === 0 && sharedRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(sharedRafId);
      sharedRafId = null;
    }
  };
}

let cachedReducedMotion: boolean | null = null;
const reducedMotionListeners = new Set<(val: boolean) => void>();

export function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  if (cachedReducedMotion === null) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    cachedReducedMotion = mq.matches;
    mq.addEventListener?.('change', (e) => {
      cachedReducedMotion = e.matches;
      reducedMotionListeners.forEach((cb) => cb(e.matches));
    });
  }
  return cachedReducedMotion;
}

export function subscribePrefersReducedMotion(cb: (val: boolean) => void): () => void {
  getPrefersReducedMotion();
  reducedMotionListeners.add(cb);
  return () => {
    reducedMotionListeners.delete(cb);
  };
}

function buildZeroMap<T extends Record<string, number>>(targets: T): T {
  const out: Record<string, number> = {};
  for (const k of Object.keys(targets)) {
    out[k] = 0;
  }
  return out as T;
}

function areCurrencyMapsEqual<T extends Record<string, number>>(a: T, b: T): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (Math.round((a[k] ?? 0) * 100) !== Math.round((b[k] ?? 0) * 100)) {
      return false;
    }
  }
  return true;
}

/**
 * Animates a whole dictionary of numeric values in ONE shared requestAnimationFrame loop
 * and ONE React state update per frame, avoiding dozens of concurrent per-metric RAF loops.
 */
export function useCountUpGroup<T extends Record<string, number>>(
  targets: T,
  enabled: boolean,
  resetKey?: string | number,
  durationMs: number = 560
): T {
  const [displayValues, setDisplayValues] = useState<T>(() =>
    enabled ? buildZeroMap(targets) : targets
  );
  const currentRef = useRef<T>(enabled ? buildZeroMap(targets) : targets);
  const lastResetKeyRef = useRef<string | number | undefined>(resetKey);

  // Serialize target signature so inline objects don't restart identical animations
  const targetSignature = useMemo(() => {
    return Object.entries(targets)
      .map(([k, v]) => `${k}:${Math.round((v ?? 0) * 100)}`)
      .join('|');
  }, [targets]);

  useEffect(() => {
    if (!enabled || getPrefersReducedMotion()) {
      currentRef.current = targets;
      lastResetKeyRef.current = resetKey;
      setDisplayValues((prev) => (areCurrencyMapsEqual(prev, targets) ? prev : targets));
      return;
    }

    const isReset = lastResetKeyRef.current !== resetKey;
    if (isReset) {
      lastResetKeyRef.current = resetKey;
      const zeros = buildZeroMap(targets);
      currentRef.current = zeros;
      setDisplayValues((prev) => (areCurrencyMapsEqual(prev, zeros) ? prev : zeros));
    }

    const startSnapshot = { ...currentRef.current } as T;
    if (areCurrencyMapsEqual(startSnapshot, targets)) {
      currentRef.current = targets;
      setDisplayValues((prev) => (areCurrencyMapsEqual(prev, targets) ? prev : targets));
      return;
    }

    let startTime: number | null = null;
    let unsubscribe: (() => void) | null = null;

    unsubscribe = subscribeSharedAnimationFrame((now) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const nextMap = interpolateCurrencyGroup(startSnapshot, targets, progress);

      if (!areCurrencyMapsEqual(currentRef.current, nextMap)) {
        currentRef.current = nextMap;
        setDisplayValues(nextMap);
      }

      if (progress >= 1) {
        currentRef.current = targets;
        setDisplayValues((prev) => (areCurrencyMapsEqual(prev, targets) ? prev : targets));
        unsubscribe?.();
      }
    });

    return () => {
      unsubscribe?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetSignature, enabled, resetKey, durationMs]);

  return displayValues;
}

/**
 * Single-value count-up backed by the shared global requestAnimationFrame clock.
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

  useEffect(() => {
    const commitDisplay = (val: number) => {
      const nextCents = Math.round(val * 100);
      if (nextCents !== committedCentsRef.current) {
        committedCentsRef.current = nextCents;
        setDisplayValue(val);
      }
    };

    if (!enabled || getPrefersReducedMotion()) {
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
    let unsubscribe: (() => void) | null = null;

    unsubscribe = subscribeSharedAnimationFrame((now) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const nextVal = interpolateCurrencyValue(startValue, target, progress);
      currentRef.current = nextVal;
      commitDisplay(nextVal);

      if (progress >= 1) {
        unsubscribe?.();
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, [target, enabled, resetKey, durationMs]);

  return displayValue;
}
