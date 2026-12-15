import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Flame,
  Instagram,
  MoreVertical,
  PiggyBank,
  ScanLine,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { PilaMascot } from './PilaMascot';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { parseQuickEntryText } from '../utils/quickEntryParser';
import { formatBRL } from '../utils/finance';
import {
  BubbleAnchor,
  CHAPTER_SPEECH,
  CompanionMotionState,
  StoryChapter,
  computeCompanionMotion,
  getMoodForChapter,
  resolveActiveChapterFromOffsets,
} from '../utils/landingCompanion';

interface LandingSiteProps {
  onEnterApp: () => void;
}

const NAV_ITEMS: Array<{ id: string; chapter: StoryChapter; label: string }> = [
  { id: 'como-funciona', chapter: 'quick-entry', label: 'Finanças' },
  { id: 'raiox', chapter: 'raiox', label: 'Raio-X' },
  { id: 'agenda', chapter: 'agenda', label: 'Agenda' },
  { id: 'habitos', chapter: 'habitos', label: 'Hábitos' },
  { id: 'cofrinhos', chapter: 'cofrinhos', label: 'Cofrinhos' },
  { id: 'baixar', chapter: 'baixar', label: 'Baixar' },
];

const CHAPTER_ORDER: StoryChapter[] = [
  'hero',
  'quick-entry',
  'raiox',
  'agenda',
  'habitos',
  'cofrinhos',
  'baixar',
];

const SAMPLE_CATEGORIES = [
  { id: 'c1', name: 'Transporte', budgeted: 400, icon: 'car', color: '#06b6d4', kind: 'budget' as const, expenses: [] },
  { id: 'c2', name: 'Mercado', budgeted: 900, icon: 'shopping-cart', color: '#3b82f6', kind: 'budget' as const, expenses: [] },
  { id: 'c3', name: 'Assinaturas', budgeted: 200, icon: 'repeat', color: '#8b5cf6', kind: 'budget' as const, expenses: [] },
  { id: 'c4', name: 'Comida', budgeted: 600, icon: 'utensils', color: '#10b981', kind: 'budget' as const, expenses: [] },
];

const SAMPLE_CARDS = [
  { id: 'nubank', name: 'Nubank', limit: 5000, closingDay: 15, dueDay: 22, color: 'violet' as const },
  { id: 'inter', name: 'Inter', limit: 3000, closingDay: 10, dueDay: 17, color: 'amber' as const },
];

const QUICK_SAMPLES = [
  'uber 28,90',
  'mercado 214,50 no nubank',
  'netflix 55,90',
  'pix recebido 850',
];

const INITIAL_AGENDA_ITEMS = [
  { id: 'a1', title: 'Internet Fibra', meta: 'Conta fixa · Vence hoje · R$ 119,90', done: false },
  { id: 'a2', title: 'Dentista — Revisão', meta: '18 de Junho · 14:30', done: true },
  { id: 'a3', title: 'Fatura Nubank', meta: '22 de Junho · Lembrete automático', done: false },
];

const INITIAL_HABIT_ITEMS = [
  { id: 'h1', title: 'Anotar gastos do dia', streak: 7, done: true },
  { id: 'h2', title: 'Beber 2L de água', streak: 12, done: true },
  { id: 'h3', title: 'Ler 15 minutos', streak: 4, done: false },
];

const HEADER_FONT_STYLE: React.CSSProperties = {
  fontFamily: "'Space Grotesk', var(--font-sans)",
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getBubbleFlexClass(anchor: BubbleAnchor): string {
  switch (anchor) {
    case 'left':
      return 'flex-row-reverse items-center';
    case 'right':
      return 'flex-row items-center';
    case 'top':
      return 'flex-col-reverse items-center';
    case 'bottom':
      return 'flex-col items-center';
  }
}

/**
 * Smoothly reveals children inside the scroll container when entering view
 * and gracefully fades/scales them away when scrolled past.
 */
const RevealBlock: React.FC<{
  children: React.ReactNode;
  scrollRoot: HTMLDivElement | null;
  className?: string;
  delayMs?: number;
}> = ({ children, scrollRoot, className = '', delayMs = 0 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  });

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setVisible(entry.isIntersecting);
        }
      },
      {
        root: scrollRoot,
        threshold: 0.08,
        rootMargin: '-2% 0px -2% 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [scrollRoot]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
        visible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-6 scale-[0.985]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const LandingSite: React.FC<LandingSiteProps> = ({ onEnterApp }) => {
  const { isInstallable, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollRootEl, setScrollRootEl] = useState<HTMLDivElement | null>(null);
  const scrollAnimRef = useRef<number>(0);

  // Scroll-snapping disabled temporarily during programmatic header smooth jumps
  const [isProgrammaticScroll, setIsProgrammaticScroll] = useState(false);

  // Scroll-guided roving mascot state
  const [activeChapter, setActiveChapter] = useState<StoryChapter>('hero');
  const [motion, setMotion] = useState<CompanionMotionState>(() =>
    computeCompanionMotion({ scrollY: 0, maxScroll: 2400, activeChapter: 'hero' })
  );
  const [pilaCelebrate, setPilaCelebrate] = useState(0);
  const [heroWink, setHeroWink] = useState(false);

  // Interactive Chapter 01: Quick Entry
  const [quickInput, setQuickInput] = useState('uber 28,90');

  // Interactive Chapter 02: Raio-X preview mode
  const [raioxTab, setRaioxTab] = useState<'ai' | 'csv'>('ai');

  // Interactive Chapter 03: Agenda
  const [agendaItems, setAgendaItems] = useState(INITIAL_AGENDA_ITEMS);

  // Interactive Chapter 04: Hábitos
  const [habitItems, setHabitItems] = useState(INITIAL_HABIT_ITEMS);

  // Interactive Chapter 05: Cofrinho + Privacy
  const [savedAmount, setSavedAmount] = useState(1850);
  const savingsGoal = 5000;
  const [privacyPreviewHidden, setPrivacyPreviewHidden] = useState(false);

  const sectionRefs = useRef<Record<StoryChapter, HTMLElement | null>>({
    hero: null,
    'quick-entry': null,
    raiox: null,
    agenda: null,
    habitos: null,
    cofrinhos: null,
    baixar: null,
  });

  // Wink briefly shortly after landing loads
  useEffect(() => {
    const t1 = window.setTimeout(() => setHeroWink(true), 700);
    const t2 = window.setTimeout(() => setHeroWink(false), 1150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Measure active chapter & compute Pila roaming choreography inside scroll container
  const syncScrollAndCompanion = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scrollTop = container.scrollTop;
    const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
    const containerRect = container.getBoundingClientRect();
    const viewportCenter = containerRect.top + containerRect.height * 0.5;

    const chapterCenters: Array<{ chapter: StoryChapter; centerOffset: number }> = [];
    for (const chapter of CHAPTER_ORDER) {
      const node = sectionRefs.current[chapter];
      if (node) {
        const rect = node.getBoundingClientRect();
        chapterCenters.push({
          chapter,
          centerOffset: rect.top + rect.height * 0.5,
        });
      }
    }

    const resolvedChapter = resolveActiveChapterFromOffsets(chapterCenters, viewportCenter);
    setActiveChapter(resolvedChapter);
    setMotion(
      computeCompanionMotion({
        scrollY: scrollTop,
        maxScroll,
        activeChapter: resolvedChapter,
        reducedMotion: prefersReducedMotion,
      })
    );
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    setScrollRootEl(container);

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScrollAndCompanion();
      });
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    syncScrollAndCompanion();

    return () => {
      container.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrollAnimRef.current) window.cancelAnimationFrame(scrollAnimRef.current);
    };
  }, [syncScrollAndCompanion]);

  const smoothScrollToChapter = useCallback((chapter: StoryChapter) => {
    const container = scrollContainerRef.current;
    const targetEl = sectionRefs.current[chapter];
    if (!container || !targetEl) return;

    if (scrollAnimRef.current) {
      window.cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = 0;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const containerRect = container.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const targetScrollTop = Math.max(
      0,
      Math.min(
        container.scrollHeight - container.clientHeight,
        container.scrollTop + (targetRect.top - containerRect.top)
      )
    );

    if (prefersReduced) {
      container.scrollTop = targetScrollTop;
      setActiveChapter(chapter);
      return;
    }

    setIsProgrammaticScroll(true);
    setActiveChapter(chapter);

    const startY = container.scrollTop;
    const delta = targetScrollTop - startY;
    if (Math.abs(delta) < 2) {
      setIsProgrammaticScroll(false);
      return;
    }

    const duration = Math.min(820, Math.max(420, Math.abs(delta) * 0.25));
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      container.scrollTop = startY + delta * easeInOutCubic(progress);
      if (progress < 1) {
        scrollAnimRef.current = window.requestAnimationFrame(step);
      } else {
        scrollAnimRef.current = 0;
        setIsProgrammaticScroll(false);
      }
    };

    scrollAnimRef.current = window.requestAnimationFrame(step);
  }, []);

  const parsedQuickPreview = useMemo(() => {
    return parseQuickEntryText(quickInput, {
      categories: SAMPLE_CATEGORIES,
      cards: SAMPLE_CARDS,
      month: 6,
      year: 2026,
      today: new Date(2026, 5, 14),
    });
  }, [quickInput]);

  const handleTriggerInstall = async () => {
    if (isInstallable && !isIOS) {
      const installed = await install();
      if (!installed) {
        setShowInstallGuide(true);
      }
      return;
    }
    setShowInstallGuide(true);
  };

  const handleToggleAgenda = (id: string) => {
    setAgendaItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
    setPilaCelebrate((c) => c + 1);
  };

  const handleToggleHabit = (id: string) => {
    setHabitItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              done: !item.done,
              streak: item.done ? Math.max(0, item.streak - 1) : item.streak + 1,
            }
          : item
      )
    );
    setPilaCelebrate((c) => c + 1);
  };

  const handleDepositPreview = () => {
    setSavedAmount((prev) => (prev >= savingsGoal ? 1250 : Math.min(savingsGoal, prev + 350)));
    setPilaCelebrate((c) => c + 1);
  };

  const handleTogglePrivacyPreview = () => {
    setPrivacyPreviewHidden((prev) => !prev);
  };

  const handleHeaderNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    chapter: StoryChapter
  ) => {
    e.preventDefault();
    smoothScrollToChapter(chapter);
  };

  const companionMood = getMoodForChapter(activeChapter, privacyPreviewHidden);
  const companionSpeech = privacyPreviewHidden
    ? 'Olhos fechados! Valores escondidos na tela.'
    : CHAPTER_SPEECH[activeChapter];

  const savingsPct = Math.round((savedAmount / savingsGoal) * 100);
  const doneHabitsCount = habitItems.filter((h) => h.done).length;
  const pendingAgendaCount = agendaItems.filter((a) => !a.done).length;

  const mobileWalkX = Math.round(Math.sin(motion.progress * Math.PI * 4) * 16);

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-[#f7f7f5] dark:bg-[#07080a] text-zinc-950 dark:text-zinc-50 font-sans selection:bg-emerald-500/20">
      {/* Strict 3-Zone Top Bar with Space Grotesk Typography */}
      <header
        style={HEADER_FONT_STYLE}
        className="shrink-0 z-40 border-b border-zinc-200/70 dark:border-white/[0.06] bg-[#f7f7f5]/90 dark:bg-[#07080a]/90 backdrop-blur-xl"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#topo"
            onClick={(e) => handleHeaderNavClick(e, 'hero')}
            className="text-lg font-bold tracking-[-0.03em] text-zinc-950 dark:text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          >
            Pila
          </a>

          <nav
            aria-label="Navegação do site"
            className="hidden lg:flex items-center gap-6 text-[13.5px] font-medium tracking-[-0.01em]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeChapter === item.chapter;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleHeaderNavClick(e, item.chapter)}
                  className={`relative py-1 transition-colors duration-200 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-zinc-950 dark:text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-emerald-500 transition-all duration-300 ${
                      isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onEnterApp}
            className="h-9 px-4 rounded-full bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Ver o app</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* DESKTOP ROVING PILA COMPANION: varied corner/shoulder choreography synced to locked section */}
      <div
        data-testid="landing-roaming-pila"
        data-active-chapter={activeChapter}
        data-pila-mood={companionMood}
        data-side={motion.side}
        data-bubble-anchor={motion.bubbleAnchor}
        aria-live="polite"
        style={{
          left: `${motion.viewportXPercent}%`,
          top: `${motion.viewportYPercent}%`,
        }}
        className={`hidden xl:flex fixed z-30 -translate-x-1/2 -translate-y-1/2 pointer-events-none gap-2.5 transition-[opacity,left,top] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${getBubbleFlexClass(
          motion.bubbleAnchor
        )} ${motion.visible ? 'opacity-100' : 'opacity-0'}`}
      >
        <div
          className="pointer-events-auto transition-transform duration-200 ease-out will-change-transform shrink-0"
          style={{
            transform: `translateY(${motion.bobY}px) rotate(${motion.tiltDeg}deg) scale(${motion.scale})`,
          }}
        >
          <PilaMascot
            size={68}
            mood={companionMood}
            interactive
            animationsEnabled
            lookTarget={motion.lookTarget}
            celebrateSignal={pilaCelebrate}
            onTap={() => setPilaCelebrate((c) => c + 1)}
            ariaLabel="Mascote Pila passeando pelo site"
          />
        </div>

        <div
          className={`pointer-events-auto relative max-w-[195px] rounded-2xl border border-zinc-200/90 dark:border-white/[0.12] bg-white/95 dark:bg-[#111318]/95 backdrop-blur-xl px-3.5 py-2.5 shadow-lg shadow-black/10 dark:shadow-black/50 transition-all duration-300 ${
            motion.bubbleAnchor === 'left'
              ? 'text-right'
              : motion.bubbleAnchor === 'right'
              ? 'text-left'
              : 'text-center'
          }`}
        >
          <p className="text-xs leading-snug font-medium text-zinc-800 dark:text-zinc-100">
            {companionSpeech}
          </p>
        </div>
      </div>

      {/* MOBILE / TABLET ROVING PILA COMPANION: anchored smoothly at bottom edge */}
      <div
        aria-live="polite"
        style={{
          transform: `translate3d(0, ${motion.visible ? 0 : 18}px, 0)`,
        }}
        className={`xl:hidden fixed bottom-3 inset-x-0 z-30 flex justify-center px-3 pointer-events-none transition-[opacity,transform] duration-300 ${
          motion.visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          style={{
            transform: `translateX(${mobileWalkX}px)`,
          }}
          className="pointer-events-auto inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-2xl border border-zinc-200/90 dark:border-white/[0.12] bg-white/95 dark:bg-[#111318]/95 backdrop-blur-xl shadow-lg shadow-black/15 dark:shadow-black/60 max-w-[min(340px,calc(100vw-44px))] transition-transform duration-150 ease-out"
        >
          <div
            className="transition-transform duration-150 ease-out shrink-0"
            style={{ transform: `rotate(${motion.tiltDeg}deg)` }}
          >
            <PilaMascot
              size={36}
              mood={companionMood}
              interactive
              animationsEnabled
              lookTarget={motion.lookTarget}
              celebrateSignal={pilaCelebrate}
              onTap={() => setPilaCelebrate((c) => c + 1)}
              ariaLabel="Mascote Pila acompanhando a navegação"
            />
          </div>
          <p className="text-[11.5px] leading-snug font-medium text-zinc-800 dark:text-zinc-100">
            {companionSpeech}
          </p>
        </div>
      </div>

      {/* SNAP-LOCKING SCROLL STAGE */}
      <main
        ref={scrollContainerRef}
        data-testid="landing-scroll-stage"
        className={`flex-1 overflow-y-auto overflow-x-hidden ${
          isProgrammaticScroll ? 'snap-none' : 'snap-y snap-mandatory'
        }`}
      >
        {/* HERO STAGE */}
        <section
          id="topo"
          data-chapter="hero"
          ref={(el) => {
            sectionRefs.current.hero = el;
          }}
          className="relative min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 py-10 flex flex-col items-center justify-center text-center"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[min(92vw,620px)] h-64 rounded-full bg-emerald-500/[0.09] dark:bg-emerald-400/[0.08] blur-3xl -z-10"
          />

          <h1
            className="font-display font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.08] flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 max-w-2xl"
            style={{ fontSize: 'clamp(2.35rem, 5.4vw, 4.1rem)', textWrap: 'balance' }}
          >
            <span>Conheça</span>
            <span className="inline-flex items-center justify-center align-middle">
              <PilaMascot
                size={76}
                mood={privacyPreviewHidden ? 'privacy' : 'happy'}
                interactive
                animationsEnabled
                externalWink={heroWink}
                celebrateSignal={pilaCelebrate}
                onTap={() => setPilaCelebrate((c) => c + 1)}
                ariaLabel="Toque no Pila"
              />
            </span>
            <span>o Pila</span>
          </h1>

          <p className="mt-6 max-w-xl text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Seu parceiro de bolso para organizar finanças, agenda, hábitos e metas em um só lugar,
            sem planilhas chatas.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onEnterApp}
              className="h-12 px-7 rounded-full bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-sm whitespace-nowrap shrink-0"
            >
              <span>Ver o app</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleTriggerInstall}
              className="h-12 px-6 rounded-full border border-zinc-300/90 dark:border-white/[0.14] bg-white/70 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] text-zinc-900 dark:text-zinc-100 text-sm font-semibold inline-flex items-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar aplicativo</span>
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <span>100% offline no celular</span>
            <span aria-hidden="true">·</span>
            <span>Sem cadastro obrigatório</span>
            <span aria-hidden="true">·</span>
            <span>Grátis</span>
          </div>
        </section>

        {/* CHAPTER 01: Quick Entry Demo */}
        <section
          id="como-funciona"
          data-chapter="quick-entry"
          ref={(el) => {
            sectionRefs.current['quick-entry'] = el;
          }}
          className="min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 xl:py-10 flex flex-col justify-center space-y-6"
        >
          <RevealBlock scrollRoot={scrollRootEl} className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              01. Finanças e registro em texto
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Lançou em segundos, sem formulário infinito
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
              Digite um gasto ou entrada do jeito que você fala. O Pila entende o valor, a
              categoria e até qual cartão você usou.
            </p>
          </RevealBlock>

          <RevealBlock
            scrollRoot={scrollRootEl}
            delayMs={80}
            className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="landing-quick-input" className="sr-only">
                Teste um lançamento rápido
              </label>
              <input
                id="landing-quick-input"
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Ex.: uber 28,90 ou mercado 210 no nubank"
                className="flex-1 min-w-0 h-11 px-4 rounded-2xl border border-zinc-200/90 dark:border-white/[0.1] bg-zinc-50/70 dark:bg-white/[0.04] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="button"
                onClick={() => setPilaCelebrate((c) => c + 1)}
                className="h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" />
                <span>Simular lançamento</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {QUICK_SAMPLES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuickInput(sample);
                    setPilaCelebrate((c) => c + 1);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    quickInput === sample
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'bg-zinc-900/[0.05] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.1]'
                  }`}
                >
                  {sample}
                </button>
              ))}
            </div>

            {parsedQuickPreview.valid && parsedQuickPreview.amount > 0 ? (
              <div className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                    {parsedQuickPreview.description}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {parsedQuickPreview.kind === 'income'
                      ? 'Entrada no mês'
                      : parsedQuickPreview.matchedCategoryName || 'Gasto direto'}
                    {parsedQuickPreview.matchedCardName
                      ? ` · Cartão ${parsedQuickPreview.matchedCardName}`
                      : ' · Saldo / Conta'}
                  </p>
                </div>
                <span
                  className={`text-lg font-bold font-display tabular-nums ${
                    parsedQuickPreview.kind === 'income'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-950 dark:text-white'
                  }`}
                >
                  {parsedQuickPreview.kind === 'income' ? '+' : '-'}
                  {formatBRL(parsedQuickPreview.amount)}
                </span>
              </div>
            ) : (
              <p className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.07] text-xs text-zinc-500 dark:text-zinc-400">
                Digite um nome e um valor (ex.: &ldquo;cafe 14,50&rdquo;) para ver como o Pila organiza.
              </p>
            )}
          </RevealBlock>
        </section>

        {/* CHAPTER 02: Raio-X de Faturas */}
        <section
          id="raiox"
          data-chapter="raiox"
          ref={(el) => {
            sectionRefs.current.raiox = el;
          }}
          className="min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 xl:py-10 flex flex-col justify-center space-y-6"
        >
          <RevealBlock scrollRoot={scrollRootEl} className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              02. Raio-X inteligente
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Faturas e extratos separados por cartão e mês certo
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
              Suba print, PDF, CSV ou OFX. O Raio-X encontra assinaturas esquecidas e lança uma
              fatura de junho direto em junho, mesmo se você estiver vendo outro mês.
            </p>
          </RevealBlock>

          <RevealBlock
            scrollRoot={scrollRootEl}
            delayMs={80}
            className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Fatura de Junho · Destino automático: Junho de 2026</span>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-900/[0.05] dark:bg-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setRaioxTab('ai')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    raioxTab === 'ai'
                      ? 'bg-white dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Print / PDF (IA)
                </button>
                <button
                  type="button"
                  onClick={() => setRaioxTab('csv')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    raioxTab === 'csv'
                      ? 'bg-white dark:bg-white/15 text-zinc-950 dark:text-white shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  CSV / OFX
                </button>
              </div>
            </div>

            <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06] text-xs">
              {(raioxTab === 'ai'
                ? [
                    { name: 'Netflix.com', meta: 'Saída · Nubank · Assinaturas · 14/06', value: '-R$ 55,90', positive: false },
                    { name: 'Uber *Centro', meta: 'Saída · Inter · Transporte · 10/06', value: '-R$ 32,50', positive: false },
                    { name: 'Estorno Farmácia', meta: 'Estorno · Nubank · Saúde · 20/06', value: '+R$ 42,00', positive: true },
                  ]
                : [
                    { name: 'Mercado Extra', meta: 'Saída · Saldo / Conta · Mercado · 18/06', value: '-R$ 210,00', positive: false },
                    { name: 'Smart Fit', meta: 'Saída · Nubank · Assinatura detectada · 02/06', value: '-R$ 119,90', positive: false },
                    { name: 'Salário Junho', meta: 'Entrada · Saldo do mês · 05/06', value: '+R$ 4.500,00', positive: true },
                  ]
              ).map((row) => (
                <div key={row.name} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-950 dark:text-white truncate">
                      {row.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {row.meta}
                    </p>
                  </div>
                  <span
                    className={`font-bold font-display tabular-nums shrink-0 ${
                      row.positive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* CHAPTER 03: Agenda */}
        <section
          id="agenda"
          data-chapter="agenda"
          ref={(el) => {
            sectionRefs.current.agenda = el;
          }}
          className="min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 xl:py-10 flex flex-col justify-center space-y-6"
        >
          <RevealBlock scrollRoot={scrollRootEl} className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              03. Agenda do mês
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Compromissos e contas a vencer lado a lado
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
              Veja faturas, boletos e horários da semana sem esquecer nenhum vencimento.
            </p>
          </RevealBlock>

          <RevealBlock
            scrollRoot={scrollRootEl}
            delayMs={80}
            className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Próximos eventos da semana</span>
              </div>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                {pendingAgendaCount === 0
                  ? 'Tudo em dia'
                  : `${pendingAgendaCount} pendente${pendingAgendaCount > 1 ? 's' : ''}`}
              </span>
            </div>

            <div className="space-y-2">
              {agendaItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleAgenda(item.id)}
                  aria-pressed={item.done}
                  className="w-full text-left rounded-2xl border border-zinc-200/70 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.02] hover:bg-zinc-100/80 dark:hover:bg-white/[0.05] px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        item.done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-zinc-300 dark:border-white/25'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate transition-colors ${
                          item.done
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-950 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {item.meta}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {item.done ? 'Feito' : 'Marcar'}
                  </span>
                </button>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* CHAPTER 04: Hábitos */}
        <section
          id="habitos"
          data-chapter="habitos"
          ref={(el) => {
            sectionRefs.current.habitos = el;
          }}
          className="min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 xl:py-10 flex flex-col justify-center space-y-6"
        >
          <RevealBlock scrollRoot={scrollRootEl} className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              04. Hábitos diários
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Rotina simples que vira consistência todos os dias
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
              Marque seus hábitos diários junto com o Pila e acompanhe sua ofensiva crescer.
            </p>
          </RevealBlock>

          <RevealBlock
            scrollRoot={scrollRootEl}
            delayMs={80}
            className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <Flame className="w-4 h-4 text-amber-500" />
                <span>Check-in de hoje</span>
              </div>
              <span className="text-xs font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                {doneHabitsCount}/{habitItems.length} concluídos
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {habitItems.map((habit) => (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => handleToggleHabit(habit.id)}
                  aria-pressed={habit.done}
                  className={`text-left rounded-2xl border p-3.5 sm:p-4 flex sm:flex-col items-center sm:items-stretch justify-between gap-3 transition cursor-pointer ${
                    habit.done
                      ? 'border-emerald-500/40 bg-emerald-500/[0.07]'
                      : 'border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02] hover:bg-zinc-100/70 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 sm:w-full">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {habit.streak} dias seguidos
                    </span>
                    <span
                      className={`hidden sm:flex w-5 h-5 rounded-full items-center justify-center transition-colors ${
                        habit.done
                          ? 'bg-emerald-500 text-white'
                          : 'border border-zinc-300 dark:border-white/25'
                      }`}
                    >
                      {habit.done && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white leading-snug">
                    {habit.title}
                  </p>
                  <span
                    className={`sm:hidden w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      habit.done
                        ? 'bg-emerald-500 text-white'
                        : 'border border-zinc-300 dark:border-white/25'
                    }`}
                  >
                    {habit.done && <Check className="w-3 h-3" />}
                  </span>
                </button>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* CHAPTER 05: Cofrinhos & Privacidade Bento */}
        <section
          id="cofrinhos"
          data-chapter="cofrinhos"
          ref={(el) => {
            sectionRefs.current.cofrinhos = el;
          }}
          className="min-h-full snap-start snap-always max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 xl:py-10 flex flex-col justify-center space-y-5 sm:space-y-6"
        >
          <RevealBlock scrollRoot={scrollRootEl} className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              05. Metas e privacidade
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Guarde com metas reais e proteja os valores em público
            </h2>
          </RevealBlock>

          <RevealBlock
            scrollRoot={scrollRootEl}
            delayMs={80}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
          >
            {/* Cofrinho Card */}
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold font-display text-zinc-950 dark:text-white">
                    <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Cofrinho · Reserva</span>
                  </div>
                  <span className="text-xs font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                    {savingsPct}%
                  </span>
                </div>

                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white">
                  <span>{privacyPreviewHidden ? 'R$ •••••' : formatBRL(savedAmount)}</span>
                  <span className="text-xs font-sans font-normal tracking-normal text-zinc-500 dark:text-zinc-400">
                    de {privacyPreviewHidden ? 'R$ •••••' : formatBRL(savingsGoal)}
                  </span>
                </p>

                <div className="h-2.5 w-full rounded-full bg-zinc-900/[0.07] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out"
                    style={{ width: `${Math.min(100, savingsPct)}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleDepositPreview}
                className="h-10 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <span>{savedAmount >= savingsGoal ? 'Reiniciar meta' : 'Guardar + R$ 350,00'}</span>
              </button>
            </div>

            {/* Privacy Card */}
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold font-display text-zinc-950 dark:text-white">
                    <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Modo Privacidade</span>
                  </div>
                </div>

                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-2xl font-bold font-display tabular-nums text-zinc-950 dark:text-white">
                  <span>{privacyPreviewHidden ? 'R$ •••••' : 'R$ 4.820,00'}</span>
                  <span className="text-xs font-sans font-normal tracking-normal text-zinc-500 dark:text-zinc-400">
                    livre no mês
                  </span>
                </p>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Abriu o app no metrô ou perto de alguém? Segure o Pila no topo e ele fecha
                  os olhos para esconder todos os valores na hora.
                </p>
              </div>

              <button
                type="button"
                onClick={handleTogglePrivacyPreview}
                aria-pressed={privacyPreviewHidden}
                className="h-10 px-4 rounded-xl border border-zinc-300/80 dark:border-white/[0.14] hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.06] text-zinc-900 dark:text-zinc-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                {privacyPreviewHidden ? (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>Mostrar valores novamente</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Testar Pila escondendo valores</span>
                  </>
                )}
              </button>
            </div>
          </RevealBlock>
        </section>

        {/* CHAPTER 06: Final Download Stage + Integrated Footer */}
        <section
          id="baixar"
          data-chapter="baixar"
          ref={(el) => {
            sectionRefs.current.baixar = el;
          }}
          className="min-h-full snap-start snap-always flex flex-col justify-between pt-8 pb-20 xl:pb-0"
        >
          <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 flex flex-col justify-center py-6">
            <RevealBlock
              scrollRoot={scrollRootEl}
              className="rounded-[32px] border border-zinc-200/80 dark:border-white/[0.08] bg-white/85 dark:bg-white/[0.03] p-7 sm:p-10 text-center space-y-6"
            >
              <div className="inline-flex items-center justify-center">
                <Smartphone className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
              </div>

              <div className="max-w-lg mx-auto space-y-2">
                <h2
                  className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white"
                  style={{ textWrap: 'balance' }}
                >
                  Use no navegador ou baixe direto na tela inicial
                </h2>
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
                  Quando você instala o Pila no celular, ele abre direto no aplicativo em tela cheia
                  e funciona mesmo sem internet.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleTriggerInstall}
                  className="h-12 px-7 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-sm whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar aplicativo</span>
                </button>

                <button
                  type="button"
                  onClick={onEnterApp}
                  className="h-12 px-7 rounded-full bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Ver o app no navegador</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </RevealBlock>
          </div>

          {/* Landing Footer with @nevascaaw Instagram link */}
          <footer className="border-t border-zinc-200/70 dark:border-white/[0.06] py-6 px-4 sm:px-6">
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
              <div className="flex items-center gap-2.5">
                <span className="font-display font-bold text-sm text-zinc-950 dark:text-white">
                  Pila
                </span>
                <span aria-hidden="true">·</span>
                <span>Seus dados ficam no seu dispositivo</span>
              </div>

              <p className="flex items-center gap-1.5 text-center sm:text-right">
                <span>Desenvolvido por</span>
                <a
                  href="https://www.instagram.com/nevascaaw/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-zinc-800 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                >
                  <Instagram className="w-3.5 h-3.5" />
                  <span>@nevascaaw</span>
                </a>
              </p>
            </div>
          </footer>
        </section>
      </main>

      {/* PWA Download Guide Modal */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/80 p-4"
          onClick={() => setShowInstallGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="landing-install-title"
        >
          <div
            className="w-full max-w-sm rounded-[28px] liquid-glass-popover p-5 shadow-2xl text-zinc-900 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-zinc-200/70 dark:border-white/[0.08]">
              <div>
                <h3 id="landing-install-title" className="text-sm font-bold font-display">
                  Baixar Pila no aparelho
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {isIOS ? 'iPhone e iPad (Safari)' : 'Android, Chrome e Computador'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                aria-label="Fechar guia de download"
                className="w-9 h-9 rounded-full text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-zinc-700 dark:text-zinc-300">
              {isIOS ? (
                <>
                  <p className="rounded-2xl bg-zinc-900/[0.04] dark:bg-white/[0.05] p-3 leading-relaxed">
                    1. Toque em <strong>Compartilhar</strong>{' '}
                    <Share2 className="inline w-3.5 h-3.5 -mt-0.5" /> na barra do Safari.
                  </p>
                  <p className="rounded-2xl bg-zinc-900/[0.04] dark:bg-white/[0.05] p-3 leading-relaxed">
                    2. Escolha <strong>Adicionar à Tela de Início</strong> e confirme em{' '}
                    <strong>Adicionar</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="rounded-2xl bg-zinc-900/[0.04] dark:bg-white/[0.05] p-3 leading-relaxed">
                    1. Abra o menu do navegador{' '}
                    <MoreVertical className="inline w-3.5 h-3.5 -mt-0.5" /> ou o ícone de
                    instalação na barra de endereço.
                  </p>
                  <p className="rounded-2xl bg-zinc-900/[0.04] dark:bg-white/[0.05] p-3 leading-relaxed">
                    2. Toque em <strong>Instalar aplicativo</strong> ou{' '}
                    <strong>Adicionar à tela inicial</strong> para abrir o Pila direto sem este
                    site.
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowInstallGuide(false);
                  onEnterApp();
                }}
                className="flex-1 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ver o app agora
              </button>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="h-10 px-4 rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.08] text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
