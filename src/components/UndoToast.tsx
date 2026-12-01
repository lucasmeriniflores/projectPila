import React, { memo } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface UndoToastItem {
  id: string;
  message: string;
}

interface UndoToastProps {
  item: UndoToastItem | null;
  onUndo: () => void;
  onDismiss: () => void;
}

const UndoToastComponent: React.FC<UndoToastProps> = ({ item, onUndo, onDismiss }) => {
  const content = (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(max(0.85rem,calc(env(safe-area-inset-bottom)+0.45rem))+70px)] left-0 right-0 z-[60] pointer-events-none px-4"
    >
      <div className="max-w-md mx-auto flex justify-center">
        <AnimatePresence>
          {item && (
            <motion.div
              key={item.id}
              role="status"
              data-testid="undo-toast"
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 460, damping: 30 }}
              className="pointer-events-auto w-full max-w-sm rounded-2xl bg-zinc-900/95 dark:bg-[#17171d]/95 text-white border border-white/12 shadow-xl backdrop-blur-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5"
            >
              <span className="text-xs font-medium text-zinc-100 truncate font-sans">
                {item.message}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onUndo}
                  className="px-2.5 py-1 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 stroke-[2.5]" />
                  <span>Desfazer</span>
                </button>
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dispensar aviso"
                  className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

export const UndoToast = memo(UndoToastComponent);
