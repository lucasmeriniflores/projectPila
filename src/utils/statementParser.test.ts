import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeStatementLines,
  detectStatementPeriodFromLines,
  detectStatementPeriodFromText,
  parseCSVContent,
  parseOFXContent,
} from './statementParser';

test('parseCSVContent parses Brazilian bank/card exports and skips summary lines', () => {
  const csv = [
    'Data;Descrição;Valor',
    '02/12/2026;Saldo Anterior;R$ 1.200,00',
    '05/12/2026;Netflix.com;-R$ 55,90',
    '06/12/2026;iFood *Burger;-68,50',
    '07/12/2026;Pix Recebido Cliente;R$ 850,00',
  ].join('\n');

  const lines = parseCSVContent(csv);
  assert.equal(lines.length, 3);
  assert.equal(lines[0].description, 'Netflix.com');
  assert.equal(lines[0].amount, 55.9);
  assert.equal(lines[0].type, 'expense');
  assert.equal(lines[0].isLikelySubscription, true);
  assert.equal(lines[1].suggestedCategory, 'Delivery & Lanches');
  assert.equal(lines[2].type, 'income');
  assert.equal(lines[2].amount, 850);
});

test('parseOFXContent extracts OFX STMTTRN blocks and analyzes subscriptions cleanly', () => {
  const ofx = `
<OFX>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261201120000
<TRNAMT>-119.90
<NAME>Smart Fit
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261202120000
<TRNAMT>-21.90
<MEMO>Spotify Brasil
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261203120000
<TRNAMT>-200.00
<MEMO>Supermercado Carrefour
</STMTTRN>
</BANKTRANLIST>
</OFX>`;

  const lines = parseOFXContent(ofx);
  assert.equal(lines.length, 3);

  const report = analyzeStatementLines(lines);
  assert.equal(report.totalSpent, 341.8);
  assert.equal(report.subscriptions.length, 2);
  assert.equal(report.subscriptionsMonthlyTotal, 141.8);
  assert.equal(report.topCategory?.name, 'Mercado');
});

test('parseCSVContent infers statement year from header/top rows for short DD/MM dates', () => {
  const csv = [
    'Extrato Junho 2026',
    'Data;Descrição;Valor',
    '10/06;Smart Fit;-119,90',
    '15/06;Supermercado;-250,00',
  ].join('\n');

  const lines = parseCSVContent(csv, { fallbackYear: 2025 });
  assert.equal(lines.length, 2);
  assert.equal(lines[0].date, '2026-06-10');
  assert.equal(lines[1].date, '2026-06-15');
});

test('parseCSVContent keeps explicit salary or Pix recebido as income even when card invoice mode is active', () => {
  const csv = [
    'Data;Descrição;Valor',
    '05/06/2026;Salário Empresa;4500,00',
    '06/06/2026;iFood *Lunch;48,90',
    '07/06/2026;Pix recebido João;120,00',
  ].join('\n');

  const lines = parseCSVContent(csv, { assumeCardInvoiceWhenUnsigned: true });
  assert.equal(lines.length, 3);
  assert.equal(lines[0].type, 'income');
  assert.equal(lines[1].type, 'expense');
  assert.equal(lines[2].type, 'income');
});

test('parseCSVContent parses Portuguese textual dates like 10 JUN and 10 de junho de 2026', () => {
  const csv = [
    'Fatura de Junho de 2026',
    'Data;Descrição;Valor',
    '10 JUN;Uber *Centro;29,80',
    '14/jun;Spotify Brasil;21,90',
    '18 de junho de 2026;Mercado Extra;140,00',
  ].join('\n');

  const lines = parseCSVContent(csv, {
    fallbackYear: 2026,
    assumeCardInvoiceWhenUnsigned: true,
  });
  assert.equal(lines.length, 3);
  assert.equal(lines[0].date, '2026-06-10');
  assert.equal(lines[1].date, '2026-06-14');
  assert.equal(lines[2].date, '2026-06-18');
  assert.deepEqual(detectStatementPeriodFromLines(lines), { month: 6, year: 2026 });
});

test('detectStatementPeriodFromText extracts month and year from headers and filenames', () => {
  assert.deepEqual(detectStatementPeriodFromText('Fatura de Junho de 2026 - Nubank'), {
    month: 6,
    year: 2026,
  });
  assert.deepEqual(detectStatementPeriodFromText('Extrato 06/2026 Inter.pdf', 2025), {
    month: 6,
    year: 2026,
  });
  assert.deepEqual(detectStatementPeriodFromText('fatura_jul_2025.png', 2026), {
    month: 7,
    year: 2025,
  });
  assert.equal(detectStatementPeriodFromText('Apenas compras avulsas', 2026), null);
});

