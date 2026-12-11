import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalShellProps {
  isOpen: boolean;
  isRendered: boolean;
  isClosing: boolean;
  onClose: () => void;
  titleId: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerLeft?: React.ReactNode;
  icon?: React.ReactNode;
  iconToneClassName?: string;
  maxWidthClassName?: string;
  variant?: 'sheet' | 'center';
  panelClassName?: string;
  footer?: React.ReactNode;
  closeAriaLabel?: string;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  isRendered,
  isClosing,
  onClose,
  titleId,
  title,
  subtitle,
  headerLeft,
  icon,
  iconToneClassName = 'bg-emerald-500/12 dark:bg-emerald-500/18 text-emerald-600 dark:text-emerald-400',
  maxWidthClassName = 'max-w-md',
  variant = 'sheet',
  panelClassName = '',
  footer,
  closeAriaLabel = 'Fechar',
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isRendered) return null;

  const isCenter = variant === 'center';
  const backdropClass = isCenter
    ? 'items-center p-4 bg-black/45 dark:bg-black/75 backdrop-blur-xs'
    : 'items-end sm:items-center p-0 sm:p-4 bg-black/55 dark:bg-black/80';

  const panelRadiusClass = isCenter
    ? 'rounded-[28px] max-h-[82vh] flex flex-col overflow-hidden'
    : 'rounded-t-[28px] sm:rounded-[28px] p-5 max-h-[92vh] overflow-y-auto no-scrollbar';

  const panelAnimClass = isCenter
    ? isClosing
      ? 'animate-modal-pop-out'
      : 'animate-modal-pop'
    : isClosing
    ? 'animate-modal-sheet-out'
    : 'animate-modal-sheet';

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-[70] flex justify-center ${backdropClass} ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClassName} ${panelRadiusClass} liquid-glass-popover shadow-2xl text-zinc-900 dark:text-zinc-100 ${panelAnimClass} ${panelClassName}`}
      >
        {!isCenter && (
          <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700/60 rounded-full mx-auto sm:hidden -mt-2 mb-3" />
        )}

        <div
          className={`flex items-start justify-between gap-2 ${
            isCenter
              ? 'px-5 py-3.5 border-b border-zinc-200/60 dark:border-white/[0.08] shrink-0 items-center'
              : 'pb-3.5 border-b border-zinc-200/60 dark:border-white/[0.06]'
          }`}
        >
          {headerLeft ? (
            headerLeft
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              {icon && (
                <div
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${iconToneClassName}`}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="text-sm font-bold text-zinc-950 dark:text-white font-display tracking-tight"
                >
                  {title}
                </h2>
                {subtitle && (
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mt-0.5 truncate">
                    {subtitle}
                  </span>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={closeAriaLabel}
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}

        {footer}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
