import React, { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PilaMascot } from './PilaMascot';
import {
  PilaContextInput,
  getPilaMoodFromContext,
  pickPrivacyBubbleMessage,
} from '../utils/pilaBehavior';
import { shouldCancelPendingHold } from '../utils/privacyGesture';

interface PilaHeaderCompanionProps {
  context: PilaContextInput;
  animationsEnabled?: boolean;
  paused?: boolean;
  celebrateSignal?: number;
  showWordmark?: boolean;
  hideValues?: boolean;
  onToggleHideValues?: () => void;
  onGoHome?: () => void;
}

const PILA_PRIVACY_HOLD_MS = 300;

const PilaHeaderCompanionComponent: React.FC<PilaHeaderCompanionProps> = ({
  context,
  animationsEnabled = true,
  paused = false,
  celebrateSignal = 0,
  showWordmark = false,
  hideValues = false,
  onToggleHideValues,
  onGoHome,
}) => {
  const mood = getPilaMoodFromContext(context);
  const effectiveMood = hideValues ? 'privacy' : mood;

  const [privacyBubble, setPrivacyBubble] = useState<string | null>(null);
  const [isPressingHold, setIsPressingHold] = useState(false);

  const holdTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const msgIndexRef = useRef(-1);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const hideValuesRef = useRef(hideValues);
  hideValuesRef.current = hideValues;

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsPressingHold(false);
  };

  const showBubbleFor = (msg: string, ms: number) => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    setPrivacyBubble(msg);
    bubbleTimerRef.current = window.setTimeout(() => {
      setPrivacyBubble(null);
      bubbleTimerRef.current = null;
    }, ms);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!onToggleHideValues) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    suppressClickRef.current = false;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    setIsPressingHold(true);

    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      setIsPressingHold(false);
      suppressClickRef.current = true;

      const wasHidden = hideValuesRef.current;
      onToggleHideValues();

      if (!wasHidden) {
        const picked = pickPrivacyBubbleMessage(msgIndexRef.current);
        msgIndexRef.current = picked.index;
        showBubbleFor(picked.message, 3800);
      } else {
        setPrivacyBubble(null);
      }
    }, PILA_PRIVACY_HOLD_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!startPosRef.current || holdTimerRef.current === null) return;
    if (shouldCancelPendingHold(startPosRef.current, { x: e.clientX, y: e.clientY })) {
      clearHoldTimer();
      startPosRef.current = null;
    }
  };

  const handlePointerEnd = () => {
    clearHoldTimer();
    startPosRef.current = null;
  };

  const handleClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onGoHome?.();
  };

  return (
    <div className="relative flex items-center justify-center">
      <button
        type="button"
        data-tour-id="header-pila"
        data-privacy-active={hideValues ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onContextMenu={(e) => {
          if (onToggleHideValues) e.preventDefault();
        }}
        onClick={handleClick}
        aria-label="Ir para Meu Dia (segure para ocultar valores)"
        title="Toque para ir ao Meu Dia · Segure para ocultar/mostrar valores"
        className={`group relative flex items-center gap-2 rounded-full px-3 py-1 hover:bg-zinc-200/55 dark:hover:bg-white/[0.06] active:scale-95 transition-[transform,background-color] duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 whitespace-nowrap shrink-0 select-none ${
          isPressingHold ? 'scale-95' : ''
        }`}
      >
        <PilaMascot
          size={showWordmark ? 24 : 26}
          mood={effectiveMood}
          animationsEnabled={animationsEnabled}
          paused={paused}
          celebrateSignal={celebrateSignal}
          isHoldingPrivacy={isPressingHold}
          ariaLabel=""
          className="shrink-0"
        />
        {showWordmark && (
          <span className="text-[15px] font-bold text-zinc-950 dark:text-white tracking-tight leading-none font-display">
            Pila
          </span>
        )}
      </button>

      <AnimatePresence>
        {privacyBubble && (
          <motion.div
            key={privacyBubble}
            role="status"
            data-testid="pila-privacy-bubble"
            onClick={() => setPrivacyBubble(null)}
            initial={
              animationsEnabled
                ? { opacity: 0, y: -8, scale: 0.9 }
                : false
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              animationsEnabled
                ? { opacity: 0, y: -6, scale: 0.92 }
                : undefined
            }
            transition={
              animationsEnabled
                ? { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0 }
            }
            className="absolute top-[calc(100%+10px)] left-1/2 -translate-x-1/2 z-50 w-max max-w-[250px] px-3.5 py-2 rounded-2xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11.5px] font-medium leading-snug text-center shadow-xl border border-white/10 dark:border-zinc-200 cursor-pointer origin-top"
          >
            <span
              aria-hidden="true"
              className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-zinc-950 dark:bg-white border-l border-t border-white/10 dark:border-zinc-200"
            />
            <span className="relative z-10 block">{privacyBubble}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const PilaHeaderCompanion = memo(PilaHeaderCompanionComponent);
