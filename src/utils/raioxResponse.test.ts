import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRaioxApiResponse } from './raioxResponse';

test('parseRaioxApiResponse parses valid JSON payloads cleanly', () => {
  const res = parseRaioxApiResponse(
    200,
    true,
    'application/json',
    JSON.stringify({ reply: 'Pronto!', actions: [{ description: 'Uber', amount: 24.5 }] })
  );
  assert.equal(res.ok, true);
  assert.equal(res.data?.reply, 'Pronto!');
  assert.equal(res.data?.actions?.length, 1);
});

test('parseRaioxApiResponse catches HTML doctype responses without throwing SyntaxError', () => {
  const res = parseRaioxApiResponse(
    200,
    true,
    'text/html; charset=utf-8',
    '<!doctype html><html><body>SPA Fallback</body></html>'
  );
  assert.equal(res.ok, false);
  assert.match(res.errorMessage || '', /HTML|CSV\/OFX/i);
});

test('parseRaioxApiResponse handles 413 and 504 HTML gateway pages gracefully', () => {
  const err413 = parseRaioxApiResponse(413, false, 'text/html', '<html>413 Too Large</html>');
  assert.equal(err413.ok, false);
  assert.match(err413.errorMessage || '', /grande demais/i);

  const err504 = parseRaioxApiResponse(504, false, 'text/html', '<!DOCTYPE html><title>504</title>');
  assert.equal(err504.ok, false);
  assert.match(err504.errorMessage || '', /demorou para responder/i);
});

test('parseRaioxApiResponse propagates structured JSON errors from backend', () => {
  const err503 = parseRaioxApiResponse(
    503,
    false,
    'application/json',
    JSON.stringify({ errorCode: 'MISSING_API_KEY', error: 'Chave ausente.' })
  );
  assert.equal(err503.ok, false);
  assert.equal(err503.errorMessage, 'Chave ausente.');
});
