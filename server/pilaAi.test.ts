import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_TIER_MODEL_CHAIN,
  handlePilaChatRequest,
  shouldFallbackToNextModel,
} from './pilaAi.ts';

test('handlePilaChatRequest returns 503 MISSING_API_KEY when GEMINI_API_KEY is missing or placeholder', async () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    const res1 = await handlePilaChatRequest({ message: 'Oi Pila' });
    assert.equal(res1.status, 503);
    assert.equal(res1.body.errorCode, 'MISSING_API_KEY');

    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    const res2 = await handlePilaChatRequest({ message: 'Oi Pila' });
    assert.equal(res2.status, 503);
    assert.equal(res2.body.errorCode, 'MISSING_API_KEY');
  } finally {
    if (prev !== undefined) {
      process.env.GEMINI_API_KEY = prev;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('handlePilaChatRequest rejects empty input and invalid image payloads', async () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = 'AIzaTestFakeKeyForValidationOnly';

    const emptyRes = await handlePilaChatRequest({ message: '   ' });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.body.errorCode, 'EMPTY_INPUT');

    const badImageRes = await handlePilaChatRequest({
      message: 'Analise',
      image: { dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' },
    });
    assert.equal(badImageRes.status, 400);
    assert.equal(badImageRes.body.errorCode, 'INVALID_IMAGE');

    const hugeImageRes = await handlePilaChatRequest({
      message: 'Analise',
      image: { dataUrl: `data:image/png;base64,${'A'.repeat(6_000_005)}` },
    });
    assert.equal(hugeImageRes.status, 413);
    assert.equal(hugeImageRes.body.errorCode, 'IMAGE_TOO_LARGE');
  } finally {
    if (prev !== undefined) {
      process.env.GEMINI_API_KEY = prev;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('shouldFallbackToNextModel retries across free-tier models on 429/500/503/504/network but not 403/401', () => {
  assert.deepEqual(FREE_TIER_MODEL_CHAIN, ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
  assert.equal(shouldFallbackToNextModel(429, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(shouldFallbackToNextModel(500, 'INTERNAL'), true);
  assert.equal(shouldFallbackToNextModel(503, 'high demand'), true);
  assert.equal(shouldFallbackToNextModel(504, 'DEADLINE_EXCEEDED'), true);
  assert.equal(shouldFallbackToNextModel(0, 'fetch failed'), true);
  assert.equal(shouldFallbackToNextModel(403, 'PERMISSION_DENIED'), false);
  assert.equal(shouldFallbackToNextModel(401, 'API_KEY_INVALID'), false);
});

test('handlePilaChatRequest validates application/pdf attachments cleanly', async () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = 'AIzaTestFakeKeyForValidationOnly';

    const fakePdfRes = await handlePilaChatRequest({
      message: 'Analise',
      attachment: {
        dataUrl: `data:application/pdf;base64,${Buffer.from('NOT_A_PDF').toString('base64')}`,
        mimeType: 'application/pdf',
        name: 'falso.pdf',
      },
    });
    assert.equal(fakePdfRes.status, 400);
    assert.equal(fakePdfRes.body.errorCode, 'INVALID_PDF');

    const hugePdfRes = await handlePilaChatRequest({
      message: 'Analise',
      attachment: {
        dataUrl: `data:application/pdf;base64,JVBERi0xLjQK${'A'.repeat(6_000_005)}`,
        mimeType: 'application/pdf',
        name: 'gigante.pdf',
      },
    });
    assert.equal(hugePdfRes.status, 413);
    assert.equal(hugePdfRes.body.errorCode, 'IMAGE_TOO_LARGE');
  } finally {
    if (prev !== undefined) {
      process.env.GEMINI_API_KEY = prev;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});
