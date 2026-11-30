export const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB (~5.33 MB base64, safely inside serverless & Express limits)

export type ChatAttachmentMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'application/pdf';

export interface ChatAttachmentPayload {
  kind: 'image' | 'pdf';
  dataUrl: string;
  mimeType: ChatAttachmentMimeType;
  name: string;
  sizeBytes?: number;
}

export function isPdfFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').trim().toLowerCase();
  const name = (file.name || '').trim();
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

export function isImageFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').trim().toLowerCase();
  const name = (file.name || '').trim();
  return (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(name)
  );
}

export function normalizePdfDataUrl(rawDataUrl: string): string | null {
  const trimmed = (rawDataUrl || '').trim();
  const match = /^data:([^;,]*)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) return null;

  const cleanBase64 = match[2].replace(/\s+/g, '');
  if (!cleanBase64) return null;

  // Verify %PDF- header ("JVBERi" in base64) so invalid renamed files are rejected cleanly
  if (!cleanBase64.startsWith('JVBERi')) {
    return null;
  }

  return `data:application/pdf;base64,${cleanBase64}`;
}

export function formatFileSizeLabel(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1).replace('.', ',')} MB`;
}
