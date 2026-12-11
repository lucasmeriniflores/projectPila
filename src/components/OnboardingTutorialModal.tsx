import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PilaMascot } from './PilaMascot';
import { ActiveTab } from './BottomNav';
import { FinanceSubTab } from './FinanceSubTabs';
import { PilaMood } from '../utils/pilaBehavior';
import { computeTourSpotlightAndCard, TourLayoutResult, TourPlacement } from '../utils/tourLayout';

interface OnboardingTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  activeTab: ActiveTab;
  financeSubTab?: FinanceSubTab;
  onNavigateTab: (tab: ActiveTab) => void;
  onNavigateFinanceSubTab?: (sub: FinanceSubTab) => void;
  animationsEnabled?: boolean;
}

interface TourStep {
  id: string;
  targetId: string;
  tab: ActiveTab;
  financeSubTab?: FinanceSubTab;
  tag: string;
  title: string;
  description: string;
  mood: PilaMood;
  lookTarget: { x: number; y: number };
  preferredPlacement: TourPlacement;
  isFixedTarget?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'header-pila',
    targetId: 'header-pila',
    tab: 'home',
    tag: 'OI, EU SOU O PILA!',
    title: 'Seu parceiro no controle do mês',
    description:
      'Eu fico aqui no topo acompanhando seu dia e suas finanças. Toque em mim para voltar ao Meu Dia ou segure para esconder os valores!',
    mood: 'happy',
    lookTarget: { x: 0, y: -2.2 },
    preferredPlacement: 'below',
    isFixedTarget: true,
  },
  {
    id: 'summary-income',
    targetId: 'summary-income',
    tab: 'budget',
    financeSubTab: 'overview',
    tag: 'RENDA & SALDO',
    title: 'Anote o dinheiro que entra',
    description:
      'Toque aqui para cadastrar seu salário, Pix recebidos ou extras. Logo abaixo você acompanha os Gastos e o Saldo atual em tempo real.',
    mood: 'happy',
    lookTarget: { x: 0, y: -2.0 },
    preferredPlacement: 'below',
  },
  {
    id: 'summary-planning',
    targetId: 'summary-planning',
    tab: 'budget',
    financeSubTab: 'overview',
    tag: 'PLANEJAMENTO',
    title: 'Veja quanto ainda está livre',
    description:
      'Essa barra mostra quanto da sua renda já foi gasto, o que vence em breve e quanto ainda sobrou livre no mês.',
    mood: 'curious',
    lookTarget: { x: 0, y: -2.0 },
    preferredPlacement: 'below',
  },
  {
    id: 'categories-section',
    targetId: 'categories-section',
    tab: 'budget',
    financeSubTab: 'limits',
    tag: 'CATEGORIAS',
    title: 'Organize seus gastos por área',
    description:
      'Suas categorias já vêm prontas — como Comida, Mercado e Lazer — para acompanhar quanto saiu em cada área, sem limites nem travas.',
    mood: 'happy',
    lookTarget: { x: 0, y: -1.8 },
    preferredPlacement: 'below',
  },
  {
    id: 'cofrinhos-hero',
    targetId: 'cofrinhos-hero',
    tab: 'goals',
    tag: 'COFRINHOS',
    title: 'Guarde com objetivo visual',
    description:
      'Crie cofrinhos com meta mensal e acompanhe o Pila encher o anel até conquistar cada reserva ou sonho.',
    mood: 'happy',
    lookTarget: { x: 0, y: -1.8 },
    preferredPlacement: 'below',
  },
  {
    id: 'calendar-board',
    targetId: 'calendar-board',
    tab: 'calendar',
    tag: 'CALENDÁRIO',
    title: 'Acompanhe cada dia do mês',
    description:
      'Aqui você vê quando entrou dinheiro (verde), compromissos, reservas (ciano) ou gastos (vermelho). Toque em qualquer dia para detalhar.',
    mood: 'curious',
    lookTarget: { x: 0, y: -2.0 },
    preferredPlacement: 'below',
  },
  {
    id: 'profile-banner',
    targetId: 'profile-banner',
    tab: 'profile',
    tag: 'PERFIL & NÍVEL',
    title: 'Seu banner evolui com você',
    description:
      'Personalize seu nome e foto. Conforme você organiza seu mês e desbloqueia conquistas, seu banner sobe de nível e ganha novos visuais!',
    mood: 'happy',
    lookTarget: { x: 0, y: -2.0 },
    preferredPlacement: 'below',
  },
  {
    id: 'bottom-nav-bar',
    targetId: 'bottom-nav-bar',
    tab: 'budget',
    financeSubTab: 'overview',
    tag: 'ATALHOS RÁPIDOS',
    title: 'Navegação limpa onde você precisa',
    description:
      'Use a barra inferior para navegar entre Meu Dia, Agenda, Hábito, Financeiro e Metas. Segure Financeiro para abrir Resumo, Cartões, Contas, Categorias e Raio-X!',
    mood: 'happy',
    lookTarget: { x: 0, y: 2.2 },
    preferredPlacement: 'above',
    isFixedTarget: true,
  },
];

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  isOpen,
  onClose,
  onComplete,
  activeTab,
  financeSubTab,
  onNavigateTab,
  onNavigateFinanceSubTab,
  animationsEnabled = true,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [stepTapSignal, setStepTapSignal] = useState(0);
  const [layout, setLayout] = useState<TourLayoutResult | null>(null);
  const [measuredCardHeight, setMeasuredCardHeight] = useState(215);

  const cardRef = useRef<HTMLDivElement>(null);
  const scrolledStepRef = useRef<string | null>(null);
  const activeTabRef = useRef<ActiveTab>(activeTab);
  activeTabRef.current = activeTab;
  const financeSubTabRef = useRef<FinanceSubTab | undefined>(financeSubTab);
  financeSubTabRef.current = financeSubTab;

  const currentStep = TOUR_STEPS[currentStepIndex] || TOUR_STEPS[0];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === TOUR_STEPS.length - 1;

  // Reset to step 0 when opening
  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
      scrolledStepRef.current = null;
    } else {
      setLayout(null);
      scrolledStepRef.current = null;
    }
  }, [isOpen]);

  // Switch app tab & finance sub-tab automatically to match the active tour step
  useEffect(() => {
    if (!isOpen) return;
    if (activeTabRef.current !== currentStep.tab) {
      onNavigateTab(currentStep.tab);
    }
    if (
      currentStep.tab === 'budget' &&
      currentStep.financeSubTab &&
      onNavigateFinanceSubTab &&
      financeSubTabRef.current !== currentStep.financeSubTab
    ) {
      onNavigateFinanceSubTab(currentStep.financeSubTab);
    }
  }, [isOpen, currentStep.tab, currentStep.financeSubTab, onNavigateTab, onNavigateFinanceSubTab]);

  // Keep accurate height of the floating speech card for collision-free placement
  useLayoutEffect(() => {
    if (!isOpen || !cardRef.current) return;
    const h = Math.round(cardRef.current.getBoundingClientRect().height);
    if (h > 80 && Math.abs(h - measuredCardHeight) > 4) {
      setMeasuredCardHeight(h);
    }
  }, [isOpen, currentStepIndex, measuredCardHeight]);

  const measureTarget = useCallback(
    (allowScroll: boolean) => {
      if (!isOpen) return;
      const el = document.querySelector(`[data-tour-id="${currentStep.targetId}"]`) as HTMLElement | null;
      if (!el) return;

      const viewport = {
        width: window.innerWidth,
        height: window.innerHeight,
      };

      if (allowScroll && scrolledStepRef.current !== currentStep.id) {
        scrolledStepRef.current = currentStep.id;
        if (currentStep.id === 'header-pila' || currentStep.id === 'summary-income') {
          if (window.scrollY > 4) {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        } else if (!currentStep.isFixedTarget) {
          const initialRect = el.getBoundingClientRect();
          const idealTop = 114;
          if (initialRect.top < 108 || initialRect.bottom > viewport.height - 220) {
            const targetScrollTop = Math.max(0, window.scrollY + initialRect.top - idealTop);
            window.scrollTo({ top: targetScrollTop, behavior: 'auto' });
          }
        }
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const nextLayout = computeTourSpotlightAndCard(
        {
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        },
        viewport,
        {
          padding: currentStep.id === 'bottom-nav-bar' ? 4 : 6,
          estimatedCardHeight: measuredCardHeight,
          preferredPlacement: currentStep.preferredPlacement,
        }
      );
      setLayout(nextLayout);
    },
    [isOpen, currentStep, measuredCardHeight]
  );

  // Measure target on open, step switch, tab transitions, DOM mount, resize, and scroll
  useEffect(() => {
    if (!isOpen) return;

    let rafId: number | null = null;
    let initTimer: number | null = null;
    let settleTimer: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let observedEl: HTMLElement | null = null;

    setLayout(null);

    const attachAndMeasure = () => {
      const el = document.querySelector(`[data-tour-id="${currentStep.targetId}"]`) as HTMLElement | null;
      if (!el) return;

      if (el !== observedEl) {
        resizeObserver?.disconnect();
        observedEl = el;
        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => measureTarget(false));
          });
          resizeObserver.observe(el);
        }
      }

      measureTarget(true);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => measureTarget(true), 180);
    };

    const scheduleMeasure = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => measureTarget(false));
    };

    // Wait briefly when switching tabs so Framer Motion exit/enter (130ms each) can mount target
    initTimer = window.setTimeout(attachAndMeasure, currentStep.isFixedTarget ? 20 : 180);

    const mutationObserver = new MutationObserver(() => {
      if (!observedEl || !document.body.contains(observedEl)) {
        attachAndMeasure();
      }
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    const fallbackTimer = window.setTimeout(attachAndMeasure, 340);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (initTimer !== null) window.clearTimeout(initTimer);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.clearTimeout(fallbackTimer);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure);
    };
  }, [isOpen, currentStep.id, currentStep.targetId, currentStep.isFixedTarget, activeTab, financeSubTab, measureTarget]);

  const finishTour = useCallback(() => {
    if (activeTabRef.current !== 'home') {
      onNavigateTab('home');
    }
    onComplete();
    onClose();
  }, [onNavigateTab, onComplete, onClose]);

  // Escape key closes/skips tour cleanly
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishTour();
      } else if (e.key === 'ArrowRight') {
        if (currentStepIndex < TOUR_STEPS.length - 1) {
          setCurrentStepIndex((prev) => prev + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentStepIndex > 0) {
          setCurrentStepIndex((prev) => prev - 1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStepIndex, finishTour]);

  if (!isOpen) return null;

  const handleNext = () => {
    if (isLastStep) {
      finishTour();
    } else {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  // Fallback centered coordinates only for the brief moment before DOM measurement completes
  const fallbackWidth = typeof window !== 'undefined' ? Math.min(372, window.innerWidth - 24) : 340;
  const cardPositionStyle: React.CSSProperties = layout
    ? {
        width: `${layout.card.width}px`,
        left: `${layout.card.left}px`,
        ...(layout.card.placement === 'above'
          ? { bottom: `${layout.card.bottom}px` }
          : { top: `${layout.card.top}px` }),
      }
    : {
        width: `${fallbackWidth}px`,
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      };

  const isTailOnTop = layout ? layout.card.placement === 'below' : false;
  const isTailOnBottom = layout ? layout.card.placement === 'above' : false;

  const tourNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-modal-title"
      data-testid="pila-guided-tour"
      className="fixed inset-0 z-[70]"
    >
      {/* Click shield over background UI */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 ${layout ? 'bg-transparent' : 'bg-zinc-950/75'}`}
      />

      {/* Live Spotlight Cutout around highlighted UI element */}
      {layout && (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          data-tour-target={currentStep.targetId}
          className="fixed pointer-events-none rounded-2xl ring-2 ring-white/90 shadow-[0_0_0_9999px_rgba(9,9,11,0.72)] transition-opacity duration-150 ease-out"
          style={{
            top: `${layout.spotlight.top}px`,
            left: `${layout.spotlight.left}px`,
            width: `${layout.spotlight.width}px`,
            height: `${layout.spotlight.height}px`,
          }}
        />
      )}

      {/* Pila Speech Card */}
      <div
        key={currentStep.id}
        ref={cardRef}
        data-testid="tour-speech-card"
        style={cardPositionStyle}
        className="fixed z-[52] rounded-2xl bg-white dark:bg-[#121217] border border-zinc-200 dark:border-white/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.32)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] text-zinc-900 dark:text-zinc-100 p-4 transition-opacity duration-150 ease-out"
      >
        {/* Directional speech tail pointing straight toward the highlighted element */}
        {layout && isTailOnTop && (
          <span
            aria-hidden="true"
            style={{ left: `${layout.card.pointerX}px` }}
            className="absolute -top-[7px] -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#121217] border-l border-t border-zinc-200 dark:border-white/[0.14]"
          />
        )}
        {layout && isTailOnBottom && (
          <span
            aria-hidden="true"
            style={{ left: `${layout.card.pointerX}px` }}
            className="absolute -bottom-[7px] -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#121217] border-r border-b border-zinc-200 dark:border-white/[0.14]"
          />
        )}

        {/* Top Progress Bars */}
        <div
          className="grid gap-1 mb-3"
          style={{ gridTemplateColumns: `repeat(${TOUR_STEPS.length}, minmax(0, 1fr))` }}
        >
          {TOUR_STEPS.map((step, idx) => (
            <button
              key={step.id}
              type="button"
              onClick={() => setCurrentStepIndex(idx)}
              aria-label={`Ir para passo ${idx + 1}: ${step.title}`}
              className="h-1.5 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 cursor-pointer"
            >
              <div
                className={`h-full transition-colors duration-300 ${
                  idx <= currentStepIndex ? 'bg-zinc-900 dark:bg-white' : 'bg-transparent'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Mascot + Step Tag + Skip */}
        <div className="flex items-start gap-3">
          <div className="shrink-0 pt-0.5">
            <PilaMascot
              size={46}
              mood={currentStep.mood}
              lookTarget={currentStep.lookTarget}
              celebrateSignal={stepTapSignal}
              animationsEnabled={animationsEnabled}
              interactive
              onTap={() => setStepTapSignal((s) => s + 1)}
              ariaLabel="Pila guiando o tutorial"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-display truncate">
                {currentStep.tag} · {currentStepIndex + 1}/{TOUR_STEPS.length}
              </span>
              <button
                type="button"
                onClick={finishTour}
                className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white px-2 py-1 -mr-1.5 -mt-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer shrink-0"
              >
                Pular
              </button>
            </div>

            <h2
              id="tutorial-modal-title"
              className="text-sm sm:text-[15px] font-bold text-zinc-950 dark:text-white font-display tracking-tight leading-snug mt-0.5"
            >
              {currentStep.title}
            </h2>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1.5 leading-relaxed font-sans">
              {currentStep.description}
            </p>
          </div>
        </div>

        {/* Navigation Footer */}
        <div className="mt-3.5 pt-3 border-t border-zinc-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStepIndex(idx)}
                aria-label={`Ir para passo ${idx + 1}`}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-150 cursor-pointer ${
                  idx === currentStepIndex
                    ? 'w-4 bg-zinc-900 dark:bg-white'
                    : 'w-1.5 bg-zinc-300 dark:bg-zinc-700 hover:bg-zinc-400 dark:hover:bg-zinc-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isFirstStep && (
              <button
                type="button"
                onClick={handlePrev}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer active:scale-95"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Voltar</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer shadow-sm active:scale-95"
            >
              <span>{isLastStep ? 'Começar a Usar!' : 'Avançar'}</span>
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(tourNode, document.body) : tourNode;
};
