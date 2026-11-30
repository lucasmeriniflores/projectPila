import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PilaMascot } from './PilaMascot';
import { PilaContextInput, getPilaMoodFromContext } from '../utils/pilaBehavior';

interface PilaHeaderCompanionProps {
  context: PilaContextInput;
  animationsEnabled?: boolean;
  celebrateSignal?: number;
  showWordmark?: boolean;
  activePage?: 'app' | 'chat';
  onTogglePage?: () => void;
}

export const PilaHeaderCompanion: React.FC<PilaHeaderCompanionProps> = ({
  context,
  animationsEnabled = true,
  celebrateSignal = 0,
  showWordmark = false,
  activePage = 'app',
  onTogglePage,
}) => {
  const mood = getPilaMoodFromContext(context);
  const isChatPage = activePage === 'chat';

  return (
    <motion.button
      type="button"
      data-tour-id={isChatPage ? 'chat-header-pila' : 'header-pila'}
      onClick={() => onTogglePage?.()}
      whileTap={animationsEnabled ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      aria-label={isChatPage ? 'Voltar para o Orçamento' : 'Abrir Chat IA do Pila'}
      title={isChatPage ? 'Toque para voltar ao Orçamento' : 'Toque para abrir o Chat IA do Pila'}
      className="group relative flex items-center gap-2 rounded-full px-2 py-1 hover:bg-zinc-100/80 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/40 dark:focus-visible:ring-white/40 whitespace-nowrap shrink-0"
    >
      <PilaMascot
        size={showWordmark ? 28 : 30}
        mood={isChatPage ? 'happy' : mood}
        animationsEnabled={animationsEnabled}
        celebrateSignal={celebrateSignal}
        ariaLabel=""
        className="shrink-0"
      />
      {showWordmark && (
        <span className="text-[16px] font-bold text-zinc-950 dark:text-white tracking-tight leading-none font-display">
          {isChatPage ? 'Pila IA' : 'Pila'}
        </span>
      )}
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
        <span aria-hidden="true">·</span>
        <ArrowLeftRight
          className={`w-2.5 h-2.5 stroke-[2.2] transition-transform duration-300 ${
            isChatPage ? 'rotate-180' : 'rotate-0'
          }`}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isChatPage ? 'App' : 'IA'}
            initial={animationsEnabled ? { opacity: 0, y: -3 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={animationsEnabled ? { opacity: 0, y: 3 } : undefined}
            transition={{ duration: 0.14, ease: 'easeOut' }}
          >
            {isChatPage ? 'App' : 'IA'}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
};
