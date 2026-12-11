import React, { memo, useEffect, useId, useRef, useState } from 'react';
import {
  PilaActivity,
  PilaDespairLevel,
  PilaMood,
  PilaReactionPolarity,
  clampPilaEyeOffset,
} from '../utils/pilaBehavior';
import {
  getPrefersReducedMotion,
  subscribePrefersReducedMotion,
} from '../hooks/useCountUp';

// Shared page visibility subscription across all PilaMascot instances
const visibilityListeners = new Set<(hidden: boolean) => void>();
let visibilityListenerAttached = false;

function getIsPageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

function subscribePageVisibility(cb: (hidden: boolean) => void): () => void {
  if (typeof document !== 'undefined' && !visibilityListenerAttached) {
    visibilityListenerAttached = true;
    document.addEventListener('visibilitychange', () => {
      const hidden = document.visibilityState === 'hidden';
      visibilityListeners.forEach((fn) => fn(hidden));
    });
  }
  visibilityListeners.add(cb);
  return () => {
    visibilityListeners.delete(cb);
  };
}

export interface PilaMascotProps {
  size?: number;
  mood?: PilaMood;
  animationsEnabled?: boolean;
  paused?: boolean;
  interactive?: boolean;
  lookTarget?: { x: number; y: number } | null;
  celebrateSignal?: number;
  externalWink?: boolean;
  despairLevel?: PilaDespairLevel;
  despairIntensity?: number;
  reactionPolarity?: PilaReactionPolarity;
  isHoldingPrivacy?: boolean;
  onTap?: () => void;
  className?: string;
  ariaLabel?: string;
}

const GLANCE_TARGETS: Array<{ x: number; y: number }> = [
  { x: 0, y: 0 },
  { x: -3.2, y: -0.6 },
  { x: 3.4, y: -0.4 },
  { x: 0, y: 1.8 },
  { x: -2.4, y: 1.4 },
  { x: 2.8, y: 1.2 },
  { x: 0, y: -1.6 },
  { x: 0, y: 0 },
];

const HAPPY_ACTIVITY_SEQUENCE: PilaActivity[] = [
  'idle',
  'hop',
  'tilt-right',
  'idle',
  'coin-flip',
  'tilt-left',
  'roll-peek',
];

const NEUTRAL_ACTIVITY_SEQUENCE: PilaActivity[] = [
  'idle',
  'tilt-right',
  'idle',
  'hop',
  'tilt-left',
  'coin-flip',
  'idle',
  'roll-peek',
];

const PilaMascotComponent: React.FC<PilaMascotProps> = ({
  size = 40,
  mood = 'normal',
  animationsEnabled = true,
  paused = false,
  interactive = false,
  lookTarget = null,
  celebrateSignal = 0,
  externalWink = false,
  despairLevel = 0,
  despairIntensity = 0,
  reactionPolarity = 'neutral',
  isHoldingPrivacy = false,
  onTap,
  className = '',
  ariaLabel = 'Mascote Pila',
}) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [eyeOffset, setEyeOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activity, setActivity] = useState<PilaActivity>('idle');
  const [activityTick, setActivityTick] = useState(0);
  const [burstAction, setBurstAction] = useState<'hop' | 'coin-flip' | null>(null);

  const coinClipId = useId();
  const activityStepRef = useRef(0);
  const glanceStepRef = useRef(0);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Respect OS prefers-reduced-motion & background tab visibility via shared singletons
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    getPrefersReducedMotion()
  );
  const [isPageHidden, setIsPageHidden] = useState(() => getIsPageHidden());

  useEffect(() => subscribePrefersReducedMotion(setPrefersReducedMotion), []);
  useEffect(() => subscribePageVisibility(setIsPageHidden), []);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  const canAnimate = animationsEnabled && !prefersReducedMotion && !paused && !isPageHidden;
  const resolvedPolarity: PilaReactionPolarity =
    despairLevel <= 0 ? 'neutral' : reactionPolarity === 'joy' ? 'joy' : 'despair';
  const isJoyReaction = resolvedPolarity === 'joy' && despairLevel > 0;
  const isDesperate = resolvedPolarity === 'despair' && despairLevel > 0;
  const isWorriedMood = mood === 'concerned' || mood === 'alert';

  // Natural blinking loop (paused during sleep, privacy, high despair, and happy crescent eyes)
  useEffect(() => {
    if (
      !canAnimate ||
      mood === 'privacy' ||
      mood === 'nap' ||
      (isDesperate && despairLevel >= 3) ||
      (isJoyReaction && despairLevel >= 3)
    ) {
      setIsBlinking(false);
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout>;
    let innerTimeoutId: ReturnType<typeof setTimeout>;
    let doubleTimeoutId: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const scheduleBlink = () => {
      const delay = isWorriedMood ? 1700 + Math.random() * 1900 : 2200 + Math.random() * 2600;
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        setIsBlinking(true);
        innerTimeoutId = setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);
          if (Math.random() < 0.24) {
            doubleTimeoutId = setTimeout(() => {
              if (cancelled) return;
              setIsBlinking(true);
              innerTimeoutId = setTimeout(() => {
                if (!cancelled) setIsBlinking(false);
                scheduleBlink();
              }, 125);
            }, 130);
          } else {
            scheduleBlink();
          }
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearTimeout(innerTimeoutId);
      clearTimeout(doubleTimeoutId);
    };
  }, [canAnimate, mood, despairLevel, isWorriedMood, isDesperate, isJoyReaction]);

  // Mood & balance-driven animation state + autonomous playful activity loop
  useEffect(() => {
    if (isDesperate) {
      setActivity(despairLevel >= 2 ? 'panic' : 'idle');
      return;
    }

    if (isJoyReaction) {
      setActivity('idle');
      return;
    }

    if (!canAnimate) {
      setActivity('idle');
      setEyeOffset({ x: 0, y: 0 });
      return;
    }

    if (mood === 'privacy' || mood === 'nap') {
      setActivity(mood === 'nap' ? 'nap' : 'idle');
      setEyeOffset({ x: 0, y: 0.6 });
      return;
    }

    if (mood === 'searching') {
      setActivity('search-scan');
      const searchTargets = [
        { x: -3.6, y: 0.3 },
        { x: 3.6, y: 0.3 },
        { x: -2.2, y: -1.1 },
        { x: 2.2, y: 1.0 },
      ];
      setEyeOffset(clampPilaEyeOffset(searchTargets[0].x, searchTargets[0].y));
      const searchTimer = setInterval(() => {
        if (lookTarget) return;
        glanceStepRef.current = (glanceStepRef.current + 1) % searchTargets.length;
        const next = searchTargets[glanceStepRef.current];
        setEyeOffset(clampPilaEyeOffset(next.x, next.y));
      }, 620);
      return () => clearInterval(searchTimer);
    }

    if (mood === 'empty') {
      setActivity('empty-wave');
      const emptyTargets = [
        { x: 0, y: -1.4 },
        { x: -2.6, y: -0.6 },
        { x: 2.6, y: -0.6 },
        { x: 0, y: 0.5 },
      ];
      setEyeOffset(clampPilaEyeOffset(emptyTargets[0].x, emptyTargets[0].y));
      const emptyTimer = setInterval(() => {
        if (lookTarget) return;
        glanceStepRef.current = (glanceStepRef.current + 1) % emptyTargets.length;
        const next = emptyTargets[glanceStepRef.current];
        setEyeOffset(clampPilaEyeOffset(next.x, next.y));
      }, 950);
      return () => clearInterval(emptyTimer);
    }

    if (mood === 'thinking') {
      setActivity('think-bob');
      const thinkTargets = [
        { x: 2.5, y: -1.8 },
        { x: -2.2, y: -1.8 },
        { x: 0, y: -1.6 },
      ];
      setEyeOffset(clampPilaEyeOffset(thinkTargets[0].x, thinkTargets[0].y));
      const thinkTimer = setInterval(() => {
        if (lookTarget) return;
        glanceStepRef.current = (glanceStepRef.current + 1) % thinkTargets.length;
        const next = thinkTargets[glanceStepRef.current];
        setEyeOffset(clampPilaEyeOffset(next.x, next.y));
      }, 780);
      return () => clearInterval(thinkTimer);
    }

    if (isWorriedMood) {
      setActivity('concerned');
      setEyeOffset(clampPilaEyeOffset(0, 0.8));

      const worriedGlanceTimer = setInterval(() => {
        if (lookTarget) return;
        const worriedTargets = [
          { x: -2.4, y: 0.8 },
          { x: 2.4, y: 0.8 },
          { x: 0, y: 1.4 },
        ];
        glanceStepRef.current = (glanceStepRef.current + 1) % worriedTargets.length;
        const next = worriedTargets[glanceStepRef.current];
        setEyeOffset(clampPilaEyeOffset(next.x, next.y));
      }, 1500);

      return () => clearInterval(worriedGlanceTimer);
    }

    setActivity('idle');
    const sequence = mood === 'happy' ? HAPPY_ACTIVITY_SEQUENCE : NEUTRAL_ACTIVITY_SEQUENCE;

    const glanceTimer = setInterval(() => {
      if (lookTarget) return;
      glanceStepRef.current = (glanceStepRef.current + 1) % GLANCE_TARGETS.length;
      const next = GLANCE_TARGETS[glanceStepRef.current];
      setEyeOffset(clampPilaEyeOffset(next.x, next.y));
    }, 1850);

    const activityTimer = setInterval(() => {
      activityStepRef.current = (activityStepRef.current + 1) % sequence.length;
      const nextAct = sequence[activityStepRef.current];
      setActivity(nextAct);
      setActivityTick((t) => t + 1);

      if (nextAct === 'tilt-left') {
        setEyeOffset(clampPilaEyeOffset(-3.2, -0.5));
      } else if (nextAct === 'tilt-right') {
        setEyeOffset(clampPilaEyeOffset(3.2, -0.5));
      } else if (nextAct === 'roll-peek') {
        setEyeOffset(clampPilaEyeOffset(3.5, 0.5));
      } else if (nextAct === 'hop' || nextAct === 'coin-flip') {
        setEyeOffset({ x: 0, y: -1.4 });
      }
    }, mood === 'happy' ? 2700 : 3200);

    return () => {
      clearInterval(glanceTimer);
      clearInterval(activityTimer);
    };
  }, [canAnimate, mood, lookTarget, isDesperate, isJoyReaction, despairLevel, isWorriedMood]);

  // Sync external celebrateSignal (e.g. income added, savings added, or parent trigger)
  useEffect(() => {
    if (!canAnimate || celebrateSignal <= 0) return;
    setBurstAction(celebrateSignal % 2 === 0 ? 'coin-flip' : 'hop');
    setActivityTick((t) => t + 1);
    const timer = setTimeout(() => setBurstAction(null), 820);
    return () => clearTimeout(timer);
  }, [celebrateSignal, canAnimate]);

  const resolvedLook = lookTarget ? clampPilaEyeOffset(lookTarget.x, lookTarget.y) : eyeOffset;
  const activeState: PilaActivity = burstAction || activity;

  const isSleeping = mood === 'nap' && !burstAction && !isDesperate && !isJoyReaction;
  const isPrivacyClosed = mood === 'privacy' && !isDesperate && !isJoyReaction;
  const isSearchingMood = mood === 'searching' && !burstAction && !isDesperate && !isJoyReaction;
  const isEmptyMood = mood === 'empty' && !burstAction && !isDesperate && !isJoyReaction;
  const isThinkingMood = mood === 'thinking' && !burstAction && !isDesperate && !isJoyReaction;
  const isSpinningBurst = burstAction === 'coin-flip';
  const showConcernedExpression =
    !isDesperate && !isJoyReaction && !isSleeping && !isPrivacyClosed && isWorriedMood;
  const showJoyCrescentEyes =
    ((isJoyReaction && despairLevel >= 3) || isSpinningBurst) && !isSleeping && !isPrivacyClosed;

  const baseEyesClosed = isPrivacyClosed || isBlinking;
  const leftClosed = !externalWink && baseEyesClosed && !isSleeping && !showJoyCrescentEyes && !(isDesperate && despairLevel >= 3);
  const rightClosed = (externalWink || baseEyesClosed) && !isSleeping && !showJoyCrescentEyes && !(isDesperate && despairLevel >= 3);

  // Dynamic eye sizing for calm, happy, concerned, or escalating expense concern
  const despairEyeScaleX = isDesperate
    ? despairLevel >= 4
      ? 1.2
      : despairLevel === 3
      ? 1.14
      : despairLevel === 2
      ? 1.07
      : 1.04
    : 1;
  const despairEyeScaleY = isDesperate
    ? despairLevel >= 4
      ? 1.26
      : despairLevel === 3
      ? 1.18
      : despairLevel === 2
      ? 1.06
      : 1.05
    : 1;

  const joyEyeScaleX = isJoyReaction ? (despairLevel >= 2 ? 1.08 : 1.04) : 1;
  const joyEyeScaleY = isJoyReaction ? (despairLevel >= 2 ? 1.06 : 1.04) : 1;

  const leftEyeScaleY = isDesperate
    ? leftClosed
      ? 0.1
      : despairEyeScaleY
    : isJoyReaction
    ? leftClosed
      ? 0.1
      : joyEyeScaleY
    : leftClosed
    ? 0.1
    : isHoldingPrivacy
    ? 0.52
    : showConcernedExpression
    ? 0.92
    : mood === 'happy' || burstAction || externalWink
    ? 0.94
    : 1;

  const leftEyeScaleX = isDesperate
    ? leftClosed
      ? 1.14
      : despairEyeScaleX
    : isJoyReaction
    ? leftClosed
      ? 1.14
      : joyEyeScaleX
    : leftClosed
    ? 1.14
    : isHoldingPrivacy
    ? 1.07
    : showConcernedExpression
    ? 1.04
    : mood === 'happy' || burstAction || externalWink
    ? 1.06
    : 1;

  const rightEyeScaleY = isDesperate
    ? rightClosed
      ? 0.1
      : despairEyeScaleY
    : isJoyReaction
    ? rightClosed
      ? 0.1
      : joyEyeScaleY
    : rightClosed
    ? 0.1
    : isHoldingPrivacy
    ? 0.52
    : showConcernedExpression
    ? 0.92
    : mood === 'happy' || burstAction
    ? 0.92
    : 1;

  const rightEyeScaleX = isDesperate
    ? rightClosed
      ? 1.14
      : despairEyeScaleX
    : isJoyReaction
    ? rightClosed
      ? 1.14
      : joyEyeScaleX
    : rightClosed
    ? externalWink
      ? 1.18
      : 1.14
    : isHoldingPrivacy
    ? 1.07
    : showConcernedExpression
    ? 1.04
    : mood === 'happy' || burstAction
    ? 1.06
    : 1;

  let bodyAnimClass = '';
  let tiltDeg = 0;
  const altSuffix = activityTick % 2 === 1 ? '-alt' : '';

  if (canAnimate) {
    if (isDesperate && despairLevel >= 2) {
      bodyAnimClass = 'pila-anim-panic';
    } else if (isJoyReaction) {
      bodyAnimClass = 'pila-anim-joy';
    } else if (activeState === 'hop') {
      bodyAnimClass = `pila-anim-hop${altSuffix}`;
    } else if (activeState === 'coin-flip') {
      bodyAnimClass = `pila-anim-coin-flip${altSuffix}`;
    } else if (activeState === 'search-scan') {
      bodyAnimClass = 'pila-anim-search-scan';
    } else if (activeState === 'empty-wave') {
      bodyAnimClass = 'pila-anim-empty-wave';
    } else if (activeState === 'think-bob') {
      bodyAnimClass = 'pila-anim-think-bob';
    } else if (activeState === 'roll-peek') {
      bodyAnimClass = `pila-anim-roll-peek${altSuffix}`;
    } else if (isSleeping) {
      bodyAnimClass = 'pila-anim-sleep';
    } else if (activeState === 'concerned' || showConcernedExpression) {
      bodyAnimClass = 'pila-anim-concerned';
    } else if (mood === 'happy') {
      bodyAnimClass = 'pila-anim-happy';
    } else {
      bodyAnimClass = 'pila-anim-idle';
    }

    if (externalWink) tiltDeg = -7;
    else if (isJoyReaction && despairLevel >= 3) tiltDeg = 6;
    else if (isJoyReaction && despairLevel >= 1) tiltDeg = 3;
    else if (isDesperate && despairLevel >= 4) tiltDeg = -5;
    else if (isDesperate && despairLevel >= 2) tiltDeg = -3;
    else if (activeState === 'tilt-left') tiltDeg = -10;
    else if (activeState === 'tilt-right') tiltDeg = 10;
    else if (mood === 'curious' && activeState === 'idle') tiltDeg = -6;
    else if (mood === 'privacy') tiltDeg = 5;
  }

  // Smooth dynamic motion CSS variables scaling smoothly with intensity (0..1)
  const clampedIntensity = Math.max(0, Math.min(1, despairIntensity));
  const motionStyle = canAnimate
    ? isDesperate && despairLevel >= 2
      ? ({
          '--pila-shake-x': `${(0.75 + clampedIntensity * 1.25).toFixed(2)}px`,
          '--pila-shake-y': `${(0.4 + clampedIntensity * 0.75).toFixed(2)}px`,
          '--pila-shake-rot': `${(1.1 + clampedIntensity * 1.9).toFixed(2)}deg`,
          '--pila-shake-dur': `${Math.round(520 - clampedIntensity * 220)}ms`,
        } as React.CSSProperties)
      : isJoyReaction
      ? ({
          '--pila-joy-dur': `${Math.round(1850 - clampedIntensity * 650)}ms`,
        } as React.CSSProperties)
      : undefined
    : undefined;

  const handleClick = () => {
    if (canAnimate) {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
      setBurstAction('coin-flip');
      setActivityTick((t) => t + 1);
      burstTimerRef.current = setTimeout(() => setBurstAction(null), 920);
    }
    onTap?.();
  };

  const outerRingClass = isJoyReaction
    ? despairLevel >= 3
      ? 'stroke-emerald-500 dark:stroke-emerald-400'
      : 'stroke-emerald-500/65 dark:stroke-emerald-400/65'
    : isDesperate && despairLevel >= 4
    ? 'stroke-rose-500 dark:stroke-rose-400'
    : showConcernedExpression || (isDesperate && despairLevel === 3)
    ? 'stroke-amber-500/80 dark:stroke-amber-400/75'
    : 'stroke-zinc-900/80 dark:stroke-transparent';

  const svgElement = (
    <div
      data-pila-mood={mood}
      data-pila-despair={isDesperate ? despairLevel : 0}
      data-pila-reaction={resolvedPolarity}
      data-pila-reaction-level={despairLevel}
      className={`relative inline-flex items-center justify-center select-none bg-transparent ${bodyAnimClass}`}
      style={{
        width: size,
        height: size,
        backgroundColor: 'transparent',
        ...motionStyle,
      }}
    >
      {/* Floating Zzz particles while Pila sleeps */}
      {isSleeping && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 -right-2.5 flex items-end font-display font-bold text-zinc-500 dark:text-zinc-300 leading-none select-none"
        >
          <span
            className={`${canAnimate ? 'pila-sleep-z-1' : 'opacity-80'} text-[8px]`}
          >
            z
          </span>
          <span
            className={`${canAnimate ? 'pila-sleep-z-2' : 'opacity-70'} text-[10px] -ml-0.5 -mb-0.5`}
          >
            z
          </span>
          <span
            className={`${canAnimate ? 'pila-sleep-z-3' : 'opacity-60'} text-[12px] -ml-0.5`}
          >
            Z
          </span>
        </div>
      )}

      {/* Floating ? badge when search finds nothing */}
      {isSearchingMood && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[10px] font-bold font-display flex items-center justify-center shadow-xs select-none ${
            canAnimate ? 'pila-float-badge' : ''
          }`}
        >
          ?
        </span>
      )}

      {/* Floating + badge when no categories exist yet */}
      {isEmptyMood && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white text-[11px] font-bold font-display flex items-center justify-center shadow-xs select-none ${
            canAnimate ? 'pila-float-badge' : ''
          }`}
        >
          +
        </span>
      )}

      {/* Subtle thinking dots when Pila IA is analyzing */}
      {isThinkingMood && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-1.5 -right-2 px-1 py-0.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[8px] font-bold font-display leading-none select-none ${
            canAnimate ? 'pila-float-badge' : ''
          }`}
        >
          ••
        </span>
      )}

      <div
        className="w-full h-full transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: tiltDeg !== 0 ? `rotate(${tiltDeg}deg)` : undefined,
        }}
      >
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          role={interactive ? undefined : 'img'}
          aria-label={interactive ? undefined : ariaLabel}
          aria-hidden={interactive ? true : undefined}
          className="w-full h-full overflow-visible bg-transparent"
        >
          {/* Celebration sparkles around coin when receiving high income / savings */}
          {isJoyReaction && despairLevel >= 3 && (
            <g fill="#10b981" opacity="0.9">
              <path d="M 14 14 L 16 19 L 21 21 L 16 23 L 14 28 L 12 23 L 7 21 L 12 19 Z" />
              <path d="M 86 12 L 87.6 16 L 91.6 17.6 L 87.6 19.2 L 86 23.2 L 84.4 19.2 L 80.4 17.6 L 84.4 16 Z" />
              {despairLevel >= 4 && (
                <path d="M 86 76 L 87.5 79.5 L 91 81 L 87.5 82.5 L 86 86 L 84.5 82.5 L 81 81 L 84.5 79.5 Z" />
              )}
            </g>
          )}

          {/* Panic comic stress lines around coin at max expense despair */}
          {isDesperate && despairLevel >= 4 && (
            <g stroke="#e11d48" strokeWidth="3" strokeLinecap="round" opacity="0.88">
              <line x1="8" y1="22" x2="17" y2="29" />
              <line x1="16" y1="9" x2="22" y2="18" />
              <line x1="92" y1="22" x2="83" y2="29" />
              <line x1="84" y1="9" x2="78" y2="18" />
            </g>
          )}

          {/* Outer white disc (exact silhouette of Pila) */}
          <circle
            cx="50"
            cy="50"
            r="45.5"
            fill="#ffffff"
            strokeWidth={
              (isDesperate && despairLevel >= 4) || (isJoyReaction && despairLevel >= 3)
                ? '2.3'
                : '1.75'
            }
            className={`transition-colors duration-200 ${outerRingClass}`}
          />

          {/* Inner concentric dark rim */}
          <circle
            cx="50"
            cy="50"
            r="36.2"
            fill="none"
            stroke="#09090b"
            strokeWidth="4.6"
          />

          {/* Facial features (Eyes & Brows ONLY — strictly mouthless) */}
          <g
            style={{
              transform: `translate(${isSleeping || isPrivacyClosed ? 0 : resolvedLook.x}px, ${
                isSleeping ? 1.5 : isPrivacyClosed ? 0.5 : resolvedLook.y
              }px)`,
              transition: canAnimate
                ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
            }}
          >
            {isSleeping ? (
              /* Cozy curved sleeping eyes */
              <g
                fill="none"
                stroke="#09090b"
                strokeWidth="3.2"
                strokeLinecap="round"
              >
                <path d="M 32.5 50 Q 39 55.5 45.5 50" />
                <path d="M 54.5 50 Q 61 55.5 67.5 50" />
              </g>
            ) : showJoyCrescentEyes ? (
              /* Happy arched ^_^ crescent eyes when high income / savings entered */
              <g
                fill="none"
                stroke="#09090b"
                strokeWidth="3.5"
                strokeLinecap="round"
              >
                <path d="M 32.5 52 Q 39 43.5 45.5 52" />
                <path d="M 54.5 52 Q 61 43.5 67.5 52" />
              </g>
            ) : (
              <>
                {/* Open eyes layer (smoothly squishes & fades when entering/exiting privacy mode) */}
                <g
                  style={{
                    opacity: isPrivacyClosed ? 0 : 1,
                    transition: canAnimate
                      ? 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'none',
                  }}
                >
                  {/* Left eye */}
                  <g transform="translate(39 50)">
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="4.7"
                      ry="7.6"
                      fill="#09090b"
                      style={{
                        transform: `scale(${leftEyeScaleX}, ${leftEyeScaleY})`,
                        transition: canAnimate
                          ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                          : 'none',
                      }}
                    />
                    {/* Shocked hollow pupil at high expense despair */}
                    {isDesperate && despairLevel >= 3 && (
                      <circle
                        cx={despairLevel >= 4 ? -0.5 : 0}
                        cy={despairLevel >= 4 ? 0.5 : 0}
                        r={despairLevel >= 4 ? 2 : 1.45}
                        fill="#ffffff"
                      />
                    )}
                    {/* Cheerful glint highlight for joyful inflows */}
                    {isJoyReaction && despairLevel >= 1 && !leftClosed && (
                      <circle
                        cx="1.3"
                        cy="-2.5"
                        r={despairLevel >= 2 ? 1.55 : 1.2}
                        fill="#ffffff"
                      />
                    )}
                  </g>

                  {/* Right eye */}
                  <g transform="translate(61 50)">
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="4.7"
                      ry="7.6"
                      fill="#09090b"
                      style={{
                        transform: `scale(${rightEyeScaleX}, ${rightEyeScaleY})`,
                        transition: canAnimate
                          ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                          : 'none',
                      }}
                    />
                    {isDesperate && despairLevel >= 3 && (
                      <circle
                        cx={despairLevel >= 4 ? 0.5 : 0}
                        cy={despairLevel >= 4 ? -0.5 : 0}
                        r={despairLevel >= 4 ? 2 : 1.45}
                        fill="#ffffff"
                      />
                    )}
                    {isJoyReaction && despairLevel >= 1 && !rightClosed && (
                      <circle
                        cx="1.3"
                        cy="-2.5"
                        r={despairLevel >= 2 ? 1.55 : 1.2}
                        fill="#ffffff"
                      />
                    )}
                  </g>
                </g>

                {/* Crisp curved closed eyelids (mounted continuously for bidirectional smooth transition) */}
                <g
                  data-pila-eyes={isPrivacyClosed ? 'closed' : undefined}
                  aria-hidden={!isPrivacyClosed}
                  fill="none"
                  stroke="#09090b"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  style={{
                    opacity: isPrivacyClosed ? 1 : 0,
                    transformOrigin: '50px 51px',
                    transform: isPrivacyClosed
                      ? 'scaleY(1) translateY(0px)'
                      : 'scaleY(0.35) translateY(-1.5px)',
                    transition: canAnimate
                      ? isPrivacyClosed
                        ? 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1) 40ms, transform 260ms cubic-bezier(0.22, 1, 0.36, 1) 20ms'
                        : 'opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'none',
                    pointerEvents: 'none',
                  }}
                >
                  <path d="M 32 49.5 Q 39 55.5 46 49.5" />
                  <path d="M 54 49.5 Q 61 55.5 68 49.5" />
                </g>

                {/* Worried / Concerned / Searching eyebrows */}
                {(showConcernedExpression || (isDesperate && despairLevel >= 2)) && (
                  <g
                    fill="none"
                    stroke="#09090b"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  >
                    <path
                      d={
                        isDesperate && despairLevel >= 3
                          ? 'M 32 37.5 Q 38 35.5 44 33'
                          : 'M 32.5 39 L 44.5 36.2'
                      }
                    />
                    <path
                      d={
                        isDesperate && despairLevel >= 3
                          ? 'M 68 37.5 Q 62 35.5 56 33'
                          : 'M 67.5 39 L 55.5 36.2'
                      }
                    />
                  </g>
                )}
                {isSearchingMood && (
                  <g
                    fill="none"
                    stroke="#09090b"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  >
                    <path d="M 33 36.5 Q 39 33.5 45 36.5" />
                    <path d="M 55 38.5 L 66 37.5" />
                  </g>
                )}
              </>
            )}
          </g>

          {/* Shiny diagonal sweep across coin when spinning */}
          {isSpinningBurst && canAnimate && (
            <g className="pointer-events-none" opacity="0.65">
              <defs>
                <clipPath id={coinClipId}>
                  <circle cx="50" cy="50" r="44" />
                </clipPath>
              </defs>
              <g clipPath={`url(#${coinClipId})`}>
                <rect
                  x="15"
                  y="-15"
                  width="22"
                  height="130"
                  fill="#ffffff"
                  className={`pila-shine-sweep${altSuffix}`}
                />
              </g>
            </g>
          )}

          {/* Sweat droplets ONLY for concerned balance or expense despair */}
          {(showConcernedExpression || (isDesperate && despairLevel >= 2)) && (
            <path
              d="M 73.5 28 C 73.5 28 77.2 33.4 77.2 35.6 A 3.7 3.7 0 1 1 69.8 35.6 C 69.8 33.4 73.5 28 73.5 28 Z"
              fill="#38bdf8"
              stroke="#09090b"
              strokeWidth="1.2"
            />
          )}
          {isDesperate && despairLevel >= 3 && (
            <path
              d="M 26.5 31 C 26.5 31 29.8 35.8 29.8 37.8 A 3.3 3.3 0 1 1 23.2 37.8 C 23.2 35.8 26.5 31 26.5 31 Z"
              fill="#38bdf8"
              stroke="#09090b"
              strokeWidth="1.2"
            />
          )}
        </svg>
      </div>
    </div>
  );

  if (!interactive) {
    return (
      <div className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        {svgElement}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      style={{
        backgroundColor: 'transparent',
        WebkitTapHighlightColor: 'transparent',
      }}
      className={`inline-flex items-center justify-center shrink-0 cursor-pointer appearance-none bg-transparent border-0 p-0 shadow-none outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/50 dark:focus-visible:ring-white/60 rounded-full ${className}`}
    >
      {svgElement}
    </button>
  );
};

export const PilaMascot = memo(PilaMascotComponent);
