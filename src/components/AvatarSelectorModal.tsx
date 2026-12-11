import React, { useRef, useState } from 'react';
import { Upload, Check } from 'lucide-react';
import { DEFAULT_AVATARS } from '../utils/profileStorage';
import { useAnimatedModal } from '../hooks/useAnimatedModal';
import { ModalShell } from './ModalShell';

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
  const [uploadError, setUploadError] = useState('');

  if (!isRendered) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('A imagem deve ter no máximo 10 MB.');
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
    } catch {
      setUploadError('Erro ao processar a imagem. Tente outra foto.');
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      isRendered={isRendered}
      isClosing={isClosing}
      onClose={() => handleClose()}
      titleId="avatar-selector-title"
      title="Escolha seu Avatar"
      subtitle="Selecione um ícone ou envie sua foto"
      panelClassName="space-y-4"
    >
        {uploadError && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
            {uploadError}
          </div>
        )}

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
    </ModalShell>
  );
};
