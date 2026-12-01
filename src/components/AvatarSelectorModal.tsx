import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Upload, Check } from 'lucide-react';
import { DEFAULT_AVATARS } from '../utils/profileStorage';
import { useAnimatedModal } from '../hooks/useAnimatedModal';

interface AvatarSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatarId: string;
  customAvatarUrl?: string;
  onSelectAvatar: (avatarId: string, customUrl?: string) => void;
}

export const AvatarSelectorModal: React.FC<AvatarSelectorModalProps> = ({
  isOpen,
  onClose,
  currentAvatarId,
  customAvatarUrl,
  onSelectAvatar,
}) => {
  const { isRendered, isClosing, handleClose } = useAnimatedModal({
    isOpen,
    onClose,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isRendered) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('A imagem deve ter no máximo 10MB.');
      return;
    }

    try {
      const { compressImageToDataUrl } = await import('../utils/imageCompression');
      const compressedBase64 = await compressImageToDataUrl(file, {
        maxWidth: 256,
        maxHeight: 256,
        quality: 0.82,
        mimeType: 'image/jpeg',
      });

      if (compressedBase64) {
        onSelectAvatar('custom', compressedBase64);
        handleClose();
      }
    } catch (err) {
      console.error('Failed to compress avatar image:', err);
      alert('Erro ao processar a imagem. Tente outra foto.');
    }
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-selector-title"
      className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/80 backdrop-blur-sm p-0 sm:p-4 ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#0e0e11] border border-zinc-200 dark:border-white/[0.08] p-5 shadow-2xl text-zinc-900 dark:text-zinc-100 max-h-[90vh] overflow-y-auto no-scrollbar space-y-4 ${
          isClosing ? 'animate-modal-sheet-out' : 'animate-modal-sheet'
        }`}
      >
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700/60 rounded-full mx-auto sm:hidden -mt-2 mb-1" />
        <div className="flex items-start justify-between pb-3 border-b border-zinc-200/60 dark:border-white/[0.06]">
          <div className="min-w-0">
            <h2 id="avatar-selector-title" className="text-sm font-bold text-zinc-900 dark:text-zinc-100 font-display tracking-tight">
              Escolha seu Avatar
            </h2>
            <span className="text-[11px] text-zinc-500 block mt-0.5">
              Selecione um ícone ou envie sua foto
            </span>
          </div>
          <button
            onClick={() => handleClose()}
            aria-label="Fechar"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*"
            className="hidden"
            id="custom-avatar-file-input"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3 px-3.5 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 transition cursor-pointer"
          >
            <div className="flex items-center gap-3">
              {currentAvatarId === 'custom' && customAvatarUrl ? (
                <img
                  src={customAvatarUrl}
                  alt="Custom Avatar"
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-zinc-900 dark:ring-white"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-zinc-200/80 dark:bg-white/[0.06] flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Upload className="w-4 h-4" />
                </div>
              )}
              <div className="text-left">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block">
                  {currentAvatarId === 'custom' ? 'Foto atual selecionada' : 'Enviar foto do dispositivo'}
                </span>
                <span className="text-[11px] text-zinc-500 block">
                  PNG ou JPG até 10 MB
                </span>
              </div>
            </div>
            {currentAvatarId === 'custom' && (
              <span className="w-5 h-5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block px-0.5">
            Coleção
          </span>
          <div className="grid grid-cols-4 gap-2.5">
            {DEFAULT_AVATARS.map((preset) => {
              const isSelected = currentAvatarId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectAvatar(preset.id);
                    handleClose();
                  }}
                  className={`group relative p-2 rounded-2xl flex flex-col items-center gap-1.5 transition cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-white/[0.08] ring-2 ring-zinc-900 dark:ring-white'
                      : 'hover:bg-zinc-50 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-full bg-gradient-to-br ${preset.bg} flex items-center justify-center text-2xl group-hover:scale-105 transition-transform`}
                  >
                    {preset.emoji}
                  </div>
                  <span className="text-[10px] font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-full text-center">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
