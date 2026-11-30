/**
 * Image compression utility to prevent LocalStorage QuotaExceededError.
 * Resizes avatar images to max 256x256 and compresses to JPEG ~15-25KB.
 */

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0 to 1
  mimeType?: string;
}

export async function compressImageToDataUrl(
  fileOrDataUrl: File | string,
  options: CompressImageOptions = {}
): Promise<string> {
  const {
    maxWidth = 256,
    maxHeight = 256,
    quality = 0.82,
    mimeType = 'image/jpeg',
  } = options;

  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      try {
        // Calculate square crop or aspect ratio fit
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        // Determine center square crop
        const minDimension = Math.min(targetWidth, targetHeight);
        const sourceX = (targetWidth - minDimension) / 2;
        const sourceY = (targetHeight - minDimension) / 2;

        const outputSize = Math.min(maxWidth, maxHeight, minDimension > 0 ? minDimension : 256);

        const canvas = document.createElement('canvas');
        canvas.width = outputSize;
        canvas.height = outputSize;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '');
          return;
        }

        // Draw cropped & resized square
        ctx.drawImage(
          img,
          sourceX,
          sourceY,
          minDimension,
          minDimension,
          0,
          0,
          outputSize,
          outputSize
        );

        // Convert to compact data URL
        const compressedDataUrl = canvas.toDataURL(mimeType, quality);
        resolve(compressedDataUrl);
      } catch (err) {
        console.warn('Canvas compression failed, falling back to original', err);
        if (typeof fileOrDataUrl === 'string') {
          resolve(fileOrDataUrl);
        } else {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(fileOrDataUrl);
        }
      }
    };

    img.onerror = () => {
      reject(new Error('Falha ao carregar imagem para compressão'));
    };

    if (typeof fileOrDataUrl === 'string') {
      img.src = fileOrDataUrl;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}

/**
 * Compresses a bank statement / receipt screenshot while preserving the full aspect ratio
 * (never crops edges where transaction lines or totals appear).
 */
export async function compressReceiptImageToDataUrl(
  fileOrDataUrl: File | string,
  options: CompressImageOptions = {}
): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const { maxWidth = 1280, maxHeight = 2240, quality = 0.86 } = options;
  const maxBase64DataUrlLength = 1_500_000;

  return new Promise((resolve, reject) => {
    const img = new Image();
    let objectUrlToRevoke: string | null = null;

    const cleanup = () => {
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
        objectUrlToRevoke = null;
      }
    };

    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width || 800;
        const origH = img.naturalHeight || img.height || 800;
        const scale = Math.min(1, maxWidth / origW, maxHeight / origH);
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error('Falha ao preparar imagem para leitura.'));
          return;
        }

        const renderAt = (w: number, h: number, mime: 'image/png' | 'image/webp' | 'image/jpeg', q?: number) => {
          canvas.width = w;
          canvas.height = h;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return q !== undefined ? canvas.toDataURL(mime, q) : canvas.toDataURL(mime);
        };

        // Prefer high-quality WebP first (~10x smaller than PNG with sharp OCR text)
        let chosenMime: 'image/png' | 'image/webp' | 'image/jpeg' | null = null;
        let dataUrl = '';

        const webpUrl = renderAt(targetW, targetH, 'image/webp', quality);
        if (webpUrl.startsWith('data:image/webp')) {
          if (webpUrl.length <= maxBase64DataUrlLength) {
            chosenMime = 'image/webp';
            dataUrl = webpUrl;
          } else {
            const webpReduced = renderAt(targetW, targetH, 'image/webp', 0.72);
            if (webpReduced.startsWith('data:image/webp') && webpReduced.length <= maxBase64DataUrlLength) {
              chosenMime = 'image/webp';
              dataUrl = webpReduced;
            }
          }
        }

        // Fallback for browsers without WebP canvas encoding (e.g. older Safari)
        if (!chosenMime) {
          const pngUrl = renderAt(targetW, targetH, 'image/png');
          if (pngUrl.length <= maxBase64DataUrlLength) {
            chosenMime = 'image/png';
            dataUrl = pngUrl;
          } else {
            for (const scaleStep of [0.8, 0.65]) {
              const w = Math.max(1, Math.round(targetW * scaleStep));
              const h = Math.max(1, Math.round(targetH * scaleStep));
              const scaledPng = renderAt(w, h, 'image/png');
              if (scaledPng.length <= maxBase64DataUrlLength) {
                chosenMime = 'image/png';
                dataUrl = scaledPng;
                break;
              }
            }
          }
        }

        if (!chosenMime) {
          chosenMime = 'image/jpeg';
          dataUrl = renderAt(targetW, targetH, 'image/jpeg', quality);
          for (const fallbackQuality of [0.74, 0.62]) {
            if (dataUrl.length <= maxBase64DataUrlLength) break;
            dataUrl = renderAt(targetW, targetH, 'image/jpeg', fallbackQuality);
          }
        }

        cleanup();
        resolve({ dataUrl, mimeType: chosenMime });
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Erro ao processar imagem.'));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(
        new Error(
          'Não foi possível abrir essa imagem neste navegador. Tente enviar uma print em PNG, JPG ou WebP.'
        )
      );
    };

    if (typeof fileOrDataUrl === 'string') {
      img.src = fileOrDataUrl;
    } else if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrlToRevoke = URL.createObjectURL(fileOrDataUrl);
      img.src = objectUrlToRevoke;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo selecionado.'));
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}
