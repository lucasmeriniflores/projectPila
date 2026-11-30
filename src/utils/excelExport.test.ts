import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { exportMonthSummaryAsXLSX } from './excelExport';
import { MonthData } from '../types/finance';

test('exportMonthSummaryAsXLSX builds valid OOXML workbook with styled sheets and charts tab', async () => {
  const monthData: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [
      { id: 'i2', name: 'Pix Davi', amount: 10, date: '2026-11-10', createdAt: 2 },
      { id: 'i1', name: 'Salário', amount: 1425, date: '2026-11-06', createdAt: 1 },
    ],
    categories: [
      {
        id: 'c1',
        name: 'Rolês',
        budgeted: 375,
        icon: 'beer',
        expenses: [
          { id: 'e2', amount: 75, description: 'Lan House', date: '2026-11-14', createdAt: 4 },
          { id: 'e1', amount: 200, description: 'pix', date: '2026-11-06', createdAt: 3 },
        ],
      },
      {
        id: 'c2',
        name: 'Carro',
        budgeted: 100,
        icon: 'car',
        expenses: [
          { id: 'e3', amount: 50, description: 'Combustível', date: '2026-11-06', createdAt: 5 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const bytes = await exportMonthSummaryAsXLSX(monthData);
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 1000);

  const zip = await JSZip.loadAsync(bytes);

  const expectedParts = [
    '[Content_Types].xml',
    '_rels/.rels',
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/styles.xml',
    'xl/worksheets/sheet1.xml',
    'xl/worksheets/sheet2.xml',
    'xl/worksheets/_rels/sheet2.xml.rels',
    'xl/drawings/drawing1.xml',
    'xl/drawings/_rels/drawing1.xml.rels',
    'xl/charts/chart1.xml',
    'xl/charts/chart2.xml',
  ];

  for (const part of expectedParts) {
    assert.ok(zip.file(part), `Missing OOXML part: ${part}`);
  }

  const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
  assert.ok(workbookXml.includes('name="Resumo e Lançamentos"'));
  assert.ok(workbookXml.includes('name="Gráfico de Gastos"'));

  const stylesXml = await zip.file('xl/styles.xml')!.async('string');
  assert.ok(stylesXml.includes('val="Segoe UI"'));
  assert.ok(stylesXml.includes('FFFFFFFF')); // Clean white base
  assert.ok(stylesXml.includes('FFF4F4F5')); // Light zinc accent
  assert.ok(stylesXml.includes('FF18181B')); // Pila Noir
  assert.ok(stylesXml.includes('FFE11D48')); // Pila Rose
  assert.ok(!stylesXml.includes('fgColor rgb="FF09090B"')); // No black cell fills

  const sheet1Xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.ok(sheet1Xml.includes('showGridLines="1"'));
  assert.ok(sheet1Xml.includes('PILA  •  RESUMO'));
  // Strict OOXML ordering: autoFilter must precede mergeCells
  const autoFilterIdx = sheet1Xml.indexOf('<autoFilter');
  const mergeCellsIdx = sheet1Xml.indexOf('<mergeCells');
  assert.ok(autoFilterIdx !== -1 && mergeCellsIdx !== -1);
  assert.ok(autoFilterIdx < mergeCellsIdx, 'autoFilter must appear before mergeCells in OOXML');

  // Verify chronological + alphabetical ordering in Sheet 1
  const idxCarro = sheet1Xml.indexOf('Combustível'); // 06/11 Carro
  const idxRenda = sheet1Xml.indexOf('Salário'); // 06/11 Renda
  const idxRoles = sheet1Xml.indexOf('>pix<'); // 06/11 Rolês
  const idxPixDavi = sheet1Xml.indexOf('Pix Davi'); // 10/11
  const idxLanHouse = sheet1Xml.indexOf('Lan House'); // 14/11
  assert.ok(idxCarro > 0 && idxRenda > idxCarro && idxRoles > idxRenda);
  assert.ok(idxPixDavi > idxRoles && idxLanHouse > idxPixDavi);

  // Verify summary formulas exist on Sheet 1
  assert.ok(sheet1Xml.includes('SUMIF(B9:B13,&quot;Receita&quot;,E9:E13)'));
  assert.ok(
    sheet1Xml.includes(
      'SUMIF(B9:B13,&quot;Despesa&quot;,E9:E13)-SUMIF(B9:B13,&quot;Reembolso&quot;,E9:E13)'
    )
  );

  const sheet2Xml = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
  assert.ok(sheet2Xml.includes('<drawing r:id="rId1"/>'));
  assert.ok(sheet2Xml.includes('GASTOS POR CATEGORIA'));
  assert.ok(sheet2Xml.includes('SUM(B6:B7)'));
  assert.ok(sheet2Xml.includes('SUM(C6:C7)'));

  const chart1Xml = await zip.file('xl/charts/chart1.xml')!.async('string');
  assert.ok(chart1Xml.includes('<c:barChart>'));
  assert.ok(chart1Xml.includes("'Gráfico de Gastos'!$A$6:$A$7"));
  assert.ok(chart1Xml.includes("'Gráfico de Gastos'!$B$6:$B$7"));
  assert.ok(chart1Xml.includes("'Gráfico de Gastos'!$C$6:$C$7"));
  assert.ok(chart1Xml.includes('27272A'));
  assert.ok(chart1Xml.includes('F43F5E'));
  assert.ok(chart1Xml.includes('typeface="Segoe UI"'));
  assert.ok(!chart1Xml.includes('val="09090B"'));

  const chart2Xml = await zip.file('xl/charts/chart2.xml')!.async('string');
  assert.ok(chart2Xml.includes('<c:doughnutChart>'));
  assert.ok(chart2Xml.includes("'Gráfico de Gastos'!$C$6:$C$7"));
  assert.ok(chart2Xml.includes('<c:showPercent val="1"/>'));
  assert.ok(chart2Xml.includes('typeface="Segoe UI"'));
  assert.ok(!chart2Xml.includes('val="09090B"'));
});

test('exportMonthSummaryAsXLSX handles fixed income fallback and empty month safely', async () => {
  const emptyMonth: MonthData = {
    month: 6,
    year: 2026,
    income: 1800,
    categories: [],
    updatedAt: new Date().toISOString(),
  };

  const bytes = await exportMonthSummaryAsXLSX(emptyMonth);
  const zip = await JSZip.loadAsync(bytes);

  const sheet1Xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.ok(sheet1Xml.includes('Renda fixa mensal'));
  assert.ok(sheet1Xml.includes('<v>1800</v>'));

  const sheet2Xml = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
  assert.ok(sheet2Xml.includes('Sem categorias'));

  const chart1Xml = await zip.file('xl/charts/chart1.xml')!.async('string');
  assert.ok(chart1Xml.includes('<c:ptCount val="1"/>'));
});

test('exportMonthSummaryAsXLSX handles category refunds accurately in rows, totals, and charts', async () => {
  const monthWithRefund: MonthData = {
    month: 11,
    year: 2026,
    income: 0,
    incomes: [{ id: 'i1', name: 'Salário', amount: 2000, date: '2026-11-05', createdAt: 1 }],
    categories: [
      {
        id: 'c1',
        name: 'Rolês',
        budgeted: 300,
        icon: 'sparkles',
        expenses: [
          { id: 'e1', amount: 450, description: 'Conta do bar', date: '2026-11-10', createdAt: 2 },
          {
            id: 'e2',
            amount: 300,
            description: 'Pix dos amigos',
            date: '2026-11-11',
            createdAt: 3,
            kind: 'refund',
          },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const bytes = await exportMonthSummaryAsXLSX(monthWithRefund);
  const zip = await JSZip.loadAsync(bytes);

  const sheet1Xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.ok(sheet1Xml.includes('>Reembolso<'));
  assert.ok(sheet1Xml.includes('Pix dos amigos'));
  // Net total spent cached as 150
  assert.ok(sheet1Xml.includes('<v>150</v>'));

  const sheet2Xml = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
  // Category table and chart reflect net spent 150
  assert.ok(sheet2Xml.includes('<v>150</v>'));

  const chart1Xml = await zip.file('xl/charts/chart1.xml')!.async('string');
  assert.ok(chart1Xml.includes('<c:pt idx="0"><c:v>150</c:v></c:pt>'));
});
