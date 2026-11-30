import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSizeLabel,
  isImageFile,
  isPdfFile,
  MAX_PDF_BYTES,
  normalizePdfDataUrl,
} from './attachmentUtils';

describe('attachmentUtils', () => {
  it('identifies PDF and image files by MIME type or filename extension', () => {
    assert.equal(isPdfFile({ type: 'application/pdf', name: 'extrato.pdf' }), true);
    assert.equal(isPdfFile({ type: '', name: 'Extrato_Novembro.PDF' }), true);
    assert.equal(isPdfFile({ type: 'image/png', name: 'print.png' }), false);

    assert.equal(isImageFile({ type: 'image/webp', name: 'print.webp' }), true);
    assert.equal(isImageFile({ type: '', name: 'foto.JPG' }), true);
    assert.equal(isImageFile({ type: 'application/pdf', name: 'extrato.pdf' }), false);
  });

  it('normalizes generic or missing base64 MIME prefixes to application/pdf when valid %PDF- header exists', () => {
    const validPdfBase64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF').toString('base64');
    const normalized = normalizePdfDataUrl(`data:application/octet-stream;base64,${validPdfBase64}`);
    assert.equal(normalized, `data:application/pdf;base64,${validPdfBase64}`);

    const emptyMime = normalizePdfDataUrl(`data:;base64,${validPdfBase64}`);
    assert.equal(emptyMime, `data:application/pdf;base64,${validPdfBase64}`);

    const invalidPayload = Buffer.from('NOT A PDF FILE').toString('base64');
    assert.equal(normalizePdfDataUrl(`data:application/pdf;base64,${invalidPayload}`), null);
    assert.equal(normalizePdfDataUrl('not-a-data-url'), null);
  });

  it('formats file sizes cleanly and keeps MAX_PDF_BYTES at 4MB', () => {
    assert.equal(MAX_PDF_BYTES, 4 * 1024 * 1024);
    assert.equal(formatFileSizeLabel(undefined), '');
    assert.equal(formatFileSizeLabel(512), '512 B');
    assert.equal(formatFileSizeLabel(150 * 1024), '150 KB');
    assert.equal(formatFileSizeLabel(2.5 * 1024 * 1024), '2,5 MB');
  });
});
