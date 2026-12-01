import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PilaMascot } from './PilaMascot';
import { APP_VERSION_LABEL } from '../config/version';

interface SplashScreenProps {
  onFinish?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const [isWinking, setIsWinking] = useState(false);
  const [visible, setVisible] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
    }
    return true;
  });

  useEffect(() => {
    if (!visible) {
      onFinish?.();
      return;
    }

    const isAnimationsDisabled =
      typeof document !== 'undefined' &&
      document.body.classList.contains('disable-animations');

    if (isAnimationsDisabled) {
      const fastTimer = setTimeout(() => {
        setVisible(false);
        onFinish?.();
      }, 100);
      return () => clearTimeout(fastTimer);
    }

    let cancelled = false;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (cancelled) return;
          setVisible(false);
          onFinish?.();
        },
      });

      if (logoRef.current) {
        tl.fromTo(
          logoRef.current,
          { opacity: 0, scale: 0.88, y: 12 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
          }
        );
      }

      // Pila gives a friendly asymmetric wink before revealing the app
      tl.call(() => {
        if (!cancelled) setIsWinking(true);
      }, undefined, '+=0.18');

      tl.to({}, { duration: 0.34 });

      tl.call(() => {
        if (!cancelled) setIsWinking(false);
      });

      if (containerRef.current) {
        tl.to(
          containerRef.current,
          {
            yPercent: -100,
            duration: 0.72,
            ease: 'expo.inOut',
          },
          '+=0.34'
        );
      }
    });

    return () => {
      cancelled = true;
      ctx.revert();
    };
  }, [onFinish, visible]);

  if (!visible) return null;

  return (
    <div
      ref={containerRef}
      role="status"
      aria-label="Carregando Pila"
      className="fixed inset-0 z-[10000] bg-[#fafafa] dark:bg-[#09090b] flex flex-col items-center justify-between select-none p-6 overflow-hidden"
    >
      <div className="w-full h-8" />

      <div className="absolute w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(24,24,27,0.06)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(255,255,255,0.06)_0%,transparent_70%)] pointer-events-none top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />

      <div
        ref={logoRef}
        className="relative z-10 flex flex-col items-center justify-center gap-4 p-0 m-0 border-0 outline-none ring-0"
      >
        <PilaMascot
          size={94}
          mood="happy"
          animationsEnabled
          externalWink={isWinking}
          ariaLabel="Pila"
        />
        <span className="text-2xl sm:text-[26px] font-bold font-display tracking-tight text-zinc-950 dark:text-white leading-none">
          Pila
        </span>
      </div>

      <div
        ref={footerRef}
        className="relative z-10 flex flex-col items-center gap-1 text-center pb-2 select-none"
      >
        <p className="text-[11px] text-zinc-500 font-sans tracking-wide">
          Desenvolvido por{' '}
          <a
            href="https://www.instagram.com/nevascaaw/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium transition-colors hover:underline"
          >
            @nevascaaw
          </a>
        </p>
        <span className="text-[10px] text-zinc-400 dark:text-zinc-700/60 font-mono tracking-wider">
          {APP_VERSION_LABEL}
        </span>
      </div>
    </div>
  );
};
