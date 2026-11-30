import JSZip from 'jszip';
import { MonthData } from '../types/finance';
import { MONTH_NAMES, calculateMonthSummary } from './finance';

function escapeXml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIndex0: number): string {
  let n = colIndex0;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

function cellRef(row1: number, col0: number): string {
  return `${colLetter(col0)}${row1}`;
}

function formatDateParts(
  rawDate: string | undefined,
  fallbackMonth: number,
  fallbackYear: number
): { sortKey: string; display: string } {
  const clean = rawDate ? rawDate.split('T')[0].trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-');
    return {
      sortKey: clean,
      display: `${d}/${m}/${y}`,
    };
  }
  const mm = String(fallbackMonth).padStart(2, '0');
  return {
    sortKey: `${fallbackYear}-${mm}-01`,
    display: `01/${mm}/${fallbackYear}`,
  };
}

interface CellSpec {
  row: number; // 1-indexed
  col: number; // 0-indexed
  style: number;
  type: 'str' | 'num' | 'formula';
  value: string | number;
  formula?: string;
}

function buildRowXml(rowNum: number, cells: CellSpec[], height?: number): string {
  const htAttr = height ? ` ht="${height}" customHeight="1"` : '';
  const sorted = [...cells].sort((a, b) => a.col - b.col);
  const cellsXml = sorted
    .map((c) => {
      const ref = cellRef(c.row, c.col);
      if (c.type === 'str') {
        return `<c r="${ref}" s="${c.style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
          c.value
        )}</t></is></c>`;
      }
      if (c.type === 'formula' && c.formula) {
        return `<c r="${ref}" s="${c.style}"><f>${escapeXml(c.formula)}</f><v>${Number(
          c.value
        )}</v></c>`;
      }
      return `<c r="${ref}" s="${c.style}"><v>${Number(c.value)}</v></c>`;
    })
    .join('');

  return `<row r="${rowNum}"${htAttr}>${cellsXml}</row>`;
}

function buildSheetXml(params: {
  rows: Array<{ rowNum: number; height?: number; cells: CellSpec[] }>;
  colWidths: number[];
  merges: string[];
  autoFilterRef?: string;
  drawingRelId?: string;
}): string {
  const colsXml = params.colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join('');

  const rowsXml = params.rows
    .sort((a, b) => a.rowNum - b.rowNum)
    .map((r) => buildRowXml(r.rowNum, r.cells, r.height))
    .join('');

  const mergesXml =
    params.merges.length > 0
      ? `<mergeCells count="${params.merges.length}">${params.merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join('')}</mergeCells>`
      : '';

  const autoFilterXml = params.autoFilterRef
    ? `<autoFilter ref="${params.autoFilterRef}"/>`
    : '';

  const drawingXml = params.drawingRelId
    ? `<drawing r:id="${params.drawingRelId}"/>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews>
    <sheetView workbookViewId="0" showGridLines="1"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${autoFilterXml}
  ${mergesXml}
  <pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
  ${drawingXml}
</worksheet>`;
}

/**
 * Style indices used across Sheet 1 & Sheet 2:
 *  0: Default
 *  1: Brand Title Banner (#09090B bg, bold 14pt #10B981, left align)
 *  2: Brand Subtitle Banner (#09090B bg, 9.5pt #A1A1AA, left align)
 *  3: Section Title (#18181B bg, bold 10.5pt #F4F4F5, left align)
 *  4: KPI Label (#18181B bg, bold 8.5pt #A1A1AA, center)
 *  5: KPI Value Emerald (#06281E bg, bold 12pt #34D399, center, R$ #,##0.00)
 *  6: KPI Value Rose (#2D0A14 bg, bold 12pt #FB7185, center, R$ #,##0.00)
 *  7: KPI Value Neutral (#111114 bg, bold 12pt #F4F4F5, center, R$ #,##0.00)
 *  8: Table Header Left (#065F46 bg, bold 10pt #FFFFFF, left)
 *  9: Table Header Center (#065F46 bg, bold 10pt #FFFFFF, center)
 * 10: Table Header Right (#065F46 bg, bold 10pt #FFFFFF, right)
 * 11: Row Receita Text Center (#071F17 bg, 10pt #E4E4E7, center)
 * 12: Row Receita Badge Center (#071F17 bg, bold 10pt #34D399, center)
 * 13: Row Receita Text Left (#071F17 bg, 10pt #F4F4F5, left)
 * 14: Row Receita Amount (+R$ emerald) (#071F17 bg, bold 10pt #34D399, right, +"R$ "#,##0.00)
 * 15: Row Despesa Text Center (#141418 bg, 10pt #E4E4E7, center)
 * 16: Row Despesa Badge Center (#141418 bg, bold 10pt #FB7185, center)
 * 17: Row Despesa Text Left (#141418 bg, 10pt #F4F4F5, left)
 * 18: Row Despesa Amount (-R$ rose) (#141418 bg, bold 10pt #FB7185, right, -"R$ "#,##0.00)
 * 19: Row Despesa Alt Text Center (#1B1B20 bg, 10pt #E4E4E7, center)
 * 20: Row Despesa Alt Badge Center (#1B1B20 bg, bold 10pt #FB7185, center)
 * 21: Row Despesa Alt Text Left (#1B1B20 bg, 10pt #F4F4F5, left)
 * 22: Row Despesa Alt Amount (-R$ rose) (#1B1B20 bg, bold 10pt #FB7185, right, -"R$ "#,##0.00)
 * 23: Total Footer Label (#09090B bg, bold 10pt #F4F4F5, left)
 * 24: Total Footer Emerald Amount (#09090B bg, bold 10.5pt #34D399, right, R$ #,##0.00)
 * 25: Total Footer Rose Amount (#09090B bg, bold 10.5pt #FB7185, right, R$ #,##0.00)
 * 26: Total Footer Neutral Amount (#09090B bg, bold 10.5pt #F4F4F5, right, R$ #,##0.00)
 * 27: Category Row Percent (#141418 bg, bold 10pt #A1A1AA, right, 0.0%)
 * 28: Category Row Alt Percent (#1B1B20 bg, bold 10pt #A1A1AA, right, 0.0%)
 * 29: Total Footer Percent (#09090B bg, bold 10.5pt #34D399, right, 0.0%)
 * 30: Category Row Positive Amount (#141418 bg, bold 10pt #34D399, right, R$ #,##0.00)
 * 31: Category Row Alt Positive Amount (#1B1B20 bg, bold 10pt #34D399, right, R$ #,##0.00)
 * 32: Category Row Negative Amount (#141418 bg, bold 10pt #FB7185, right, R$ #,##0.00)
 * 33: Category Row Alt Negative Amount (#1B1B20 bg, bold 10pt #FB7185, right, R$ #,##0.00)
 * 34: Category Row Neutral Amount (#141418 bg, 10pt #E4E4E7, right, R$ #,##0.00)
 * 35: Category Row Alt Neutral Amount (#1B1B20 bg, 10pt #E4E4E7, right, R$ #,##0.00)
 */
function buildStylesXml(): string {
  // Custom numFmtIds >= 164
  const fmtBRL = '&quot;R$ &quot;#,##0.00;-&quot;R$ &quot;#,##0.00;&quot;R$ &quot;0.00';
  const fmtBRLPlus = '+&quot;R$ &quot;#,##0.00';
  const fmtBRLMinus = '-&quot;R$ &quot;#,##0.00';
  const fmtPct = '0.0%';

  // Fonts (Segoe UI, high-contrast on light backgrounds):
  // 0: default zinc-900 10pt
  // 1: brand title 14pt bold #059669 (Emerald 600)
  // 2: subtitle 9.5pt #52525B (Zinc 600)
  // 3: section title 10.5pt bold #18181B (Zinc 900)
  // 4: kpi label 8.5pt bold #52525B (Zinc 600)
  // 5: kpi value emerald 12pt bold #059669 (Emerald 600)
  // 6: kpi value rose 12pt bold #E11D48 (Rose 600)
  // 7: kpi value neutral 12pt bold #18181B (Zinc 900)
  // 8: table header 10pt bold #FFFFFF
  // 9: body text #3F3F46 10pt
  // 10: body text #18181B 10pt
  // 11: body bold emerald #059669 10pt
  // 12: body bold rose #E11D48 10pt
  // 13: total bold #18181B 10.5pt
  // 14: total bold emerald #059669 10.5pt
  // 15: total bold rose #E11D48 10.5pt
  // 16: pct bold #52525B 10pt
  const font = (sz: number, color: string, bold = false) =>
    `<font>${bold ? '<b/>' : ''}<sz val="${sz}"/><color rgb="FF${color}"/><name val="Segoe UI"/></font>`;

  const fonts = [
    font(10, '18181B', false),
    font(14, '18181B', true),
    font(9.5, '52525B', false),
    font(10.5, '18181B', true),
    font(8.5, '52525B', true),
    font(12, '18181B', true),
    font(12, 'E11D48', true),
    font(12, '18181B', true),
    font(10, 'FFFFFF', true),
    font(10, '3F3F46', false),
    font(10, '18181B', false),
    font(10, '18181B', true),
    font(10, 'E11D48', true),
    font(10.5, '18181B', true),
    font(10.5, '18181B', true),
    font(10.5, 'E11D48', true),
    font(10, '52525B', true),
  ];

  // Fills: 0 and 1 are reserved by Excel (none, gray125)
  const solidFill = (hex: string) =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/></patternFill></fill>`;

  const fills = [
    `<fill><patternFill patternType="none"/></fill>`, // 0
    `<fill><patternFill patternType="gray125"/></fill>`, // 1
    solidFill('FFFFFF'), // 2: Clean White Banner & Footer base
    solidFill('F4F4F5'), // 3: Zinc 100 Section / Label / Footer
    solidFill('F4F4F5'), // 4: Soft Neutral KPI
    solidFill('FFF1F2'), // 5: Soft Rose KPI
    solidFill('FFFFFF'), // 6: Clean White Neutral KPI
    solidFill('18181B'), // 7: Pila Noir Table Header
    solidFill('F4F4F5'), // 8: Receita Row (Soft Zinc 100)
    solidFill('FFFFFF'), // 9: Despesa Row (White)
    solidFill('FAFAFA'), // 10: Despesa Alt Row (Zinc 50)
  ];

  // Borders:
  // 0: none
  // 1: thin zinc-200 (#E4E4E7) all sides
  // 2: header border (medium #18181B bottom, thin #18181B sides/top)
  // 3: banner bottom noir (#18181B medium bottom)
  // 4: total row border (medium #18181B top, thin #E4E4E7 bottom/sides)
  const borders = [
    `<border><left/><right/><top/><bottom/><diagonal/></border>`,
    `<border><left style="thin"><color rgb="FFE4E4E7"/></left><right style="thin"><color rgb="FFE4E4E7"/></right><top style="thin"><color rgb="FFE4E4E7"/></top><bottom style="thin"><color rgb="FFE4E4E7"/></bottom><diagonal/></border>`,
    `<border><left style="thin"><color rgb="FF18181B"/></left><right style="thin"><color rgb="FF18181B"/></right><top style="thin"><color rgb="FF18181B"/></top><bottom style="medium"><color rgb="FF18181B"/></bottom><diagonal/></border>`,
    `<border><left/><right/><top/><bottom style="medium"><color rgb="FF18181B"/></bottom><diagonal/></border>`,
    `<border><left style="thin"><color rgb="FFE4E4E7"/></left><right style="thin"><color rgb="FFE4E4E7"/></right><top style="medium"><color rgb="FF18181B"/></top><bottom style="thin"><color rgb="FFE4E4E7"/></bottom><diagonal/></border>`,
  ];

  const xf = (
    numFmtId: number,
    fontId: number,
    fillId: number,
    borderId: number,
    horizontal: 'left' | 'center' | 'right' = 'left'
  ) =>
    `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${horizontal}" vertical="center" wrapText="1"/></xf>`;

  const cellXfs = [
    xf(0, 0, 0, 0, 'left'), // 0: Default
    xf(0, 1, 2, 0, 'left'), // 1: Brand Title
    xf(0, 2, 2, 3, 'left'), // 2: Brand Subtitle
    xf(0, 3, 3, 1, 'left'), // 3: Section Title
    xf(0, 4, 3, 1, 'center'), // 4: KPI Label
    xf(164, 5, 4, 1, 'center'), // 5: KPI Value Emerald
    xf(164, 6, 5, 1, 'center'), // 6: KPI Value Rose
    xf(164, 7, 6, 1, 'center'), // 7: KPI Value Neutral
    xf(0, 8, 7, 2, 'left'), // 8: Table Header Left
    xf(0, 8, 7, 2, 'center'), // 9: Table Header Center
    xf(0, 8, 7, 2, 'right'), // 10: Table Header Right
    xf(0, 9, 8, 1, 'center'), // 11: Receita Center
    xf(0, 11, 8, 1, 'center'), // 12: Receita Badge
    xf(0, 10, 8, 1, 'left'), // 13: Receita Left
    xf(165, 11, 8, 1, 'right'), // 14: Receita Amount (+R$)
    xf(0, 9, 9, 1, 'center'), // 15: Despesa Center
    xf(0, 12, 9, 1, 'center'), // 16: Despesa Badge
    xf(0, 10, 9, 1, 'left'), // 17: Despesa Left
    xf(166, 12, 9, 1, 'right'), // 18: Despesa Amount (-R$)
    xf(0, 9, 10, 1, 'center'), // 19: Despesa Alt Center
    xf(0, 12, 10, 1, 'center'), // 20: Despesa Alt Badge
    xf(0, 10, 10, 1, 'left'), // 21: Despesa Alt Left
    xf(166, 12, 10, 1, 'right'), // 22: Despesa Alt Amount (-R$)
    xf(0, 13, 3, 4, 'left'), // 23: Total Label
    xf(164, 14, 3, 4, 'right'), // 24: Total Emerald
    xf(164, 15, 3, 4, 'right'), // 25: Total Rose
    xf(164, 13, 3, 4, 'right'), // 26: Total Neutral
    xf(167, 16, 9, 1, 'right'), // 27: Category Pct
    xf(167, 16, 10, 1, 'right'), // 28: Category Alt Pct
    xf(167, 14, 3, 4, 'right'), // 29: Total Pct
    xf(164, 11, 9, 1, 'right'), // 30: Category Pos Amount
    xf(164, 11, 10, 1, 'right'), // 31: Category Alt Pos Amount
    xf(164, 12, 9, 1, 'right'), // 32: Category Neg Amount
    xf(164, 12, 10, 1, 'right'), // 33: Category Alt Neg Amount
    xf(164, 9, 9, 1, 'right'), // 34: Category Neutral Amount
    xf(164, 9, 10, 1, 'right'), // 35: Category Alt Neutral Amount
  ];

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="4">
    <numFmt numFmtId="164" formatCode="${fmtBRL}"/>
    <numFmt numFmtId="165" formatCode="${fmtBRLPlus}"/>
    <numFmt numFmtId="166" formatCode="${fmtBRLMinus}"/>
    <numFmt numFmtId="167" formatCode="${fmtPct}"/>
  </numFmts>
  <fonts count="${fonts.length}">${fonts.join('')}</fonts>
  <fills count="${fills.length}">${fills.join('')}</fills>
  <borders count="${borders.length}">${borders.join('')}</borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${cellXfs.length}">${cellXfs.join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
}

interface CategoryChartRow {
  name: string;
  budgeted: number;
  spent: number;
  remaining: number;
  pct: number;
}

function buildBarChartXml(params: {
  sheetName: string;
  startRow: number;
  endRow: number;
  categories: CategoryChartRow[];
  title: string;
}): string {
  const quotedSheet = `'${params.sheetName.replace(/'/g, "''")}'`;
  const catRef = `${quotedSheet}!$A$${params.startRow}:$A$${params.endRow}`;
  const budgetRef = `${quotedSheet}!$B$${params.startRow}:$B$${params.endRow}`;
  const spentRef = `${quotedSheet}!$C$${params.startRow}:$C$${params.endRow}`;

  const strCachePts = params.categories
    .map((c, i) => `<c:pt idx="${i}"><c:v>${escapeXml(c.name)}</c:v></c:pt>`)
    .join('');

  const budgetCachePts = params.categories
    .map((c, i) => `<c:pt idx="${i}"><c:v>${c.budgeted}</c:v></c:pt>`)
    .join('');

  const spentCachePts = params.categories
    .map((c, i) => `<c:pt idx="${i}"><c:v>${Math.max(0, c.spent)}</c:v></c:pt>`)
    .join('');

  const count = params.categories.length;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="pt-BR"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1300" b="1"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr>
            <a:r><a:rPr lang="pt-BR" sz="1300" b="1"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:rPr><a:t>${escapeXml(params.title)}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="col"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="0"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx>
            <c:strRef>
              <c:f>${quotedSheet}!$B$5</c:f>
              <c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Orçado (R$)</c:v></c:pt></c:strCache>
            </c:strRef>
          </c:tx>
          <c:spPr>
            <a:solidFill><a:srgbClr val="27272A"/></a:solidFill>
            <a:ln><a:noFill/></a:ln>
          </c:spPr>
          <c:invertIfNegative val="0"/>
          <c:cat>
            <c:strRef>
              <c:f>${catRef}</c:f>
              <c:strCache><c:ptCount val="${count}"/>${strCachePts}</c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${budgetRef}</c:f>
              <c:numCache><c:formatCode>"R$" #,##0.00</c:formatCode><c:ptCount val="${count}"/>${budgetCachePts}</c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:ser>
          <c:idx val="1"/>
          <c:order val="1"/>
          <c:tx>
            <c:strRef>
              <c:f>${quotedSheet}!$C$5</c:f>
              <c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Gasto (R$)</c:v></c:pt></c:strCache>
            </c:strRef>
          </c:tx>
          <c:spPr>
            <a:solidFill><a:srgbClr val="F43F5E"/></a:solidFill>
            <a:ln><a:noFill/></a:ln>
          </c:spPr>
          <c:invertIfNegative val="0"/>
          <c:cat>
            <c:strRef>
              <c:f>${catRef}</c:f>
              <c:strCache><c:ptCount val="${count}"/>${strCachePts}</c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${spentRef}</c:f>
              <c:numCache><c:formatCode>"R$" #,##0.00</c:formatCode><c:ptCount val="${count}"/>${spentCachePts}</c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:gapWidth val="120"/>
        <c:overlap val="-15"/>
        <c:axId val="1001"/>
        <c:axId val="1002"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="1001"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="b"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="D4D4D8"/></a:solidFill></a:ln></c:spPr>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="3F3F46"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
        <c:crossAx val="1002"/>
        <c:crosses val="autoZero"/>
        <c:auto val="1"/>
        <c:lblAlgn val="ctr"/>
        <c:lblOffset val="100"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="1002"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="l"/>
        <c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E4E4E7"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>
        <c:numFmt formatCode="&quot;R$&quot; #,##0" sourceLinked="0"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:spPr><a:ln><a:noFill/></a:ln></c:spPr>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="52525B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
        <c:crossAx val="1001"/>
        <c:crosses val="autoZero"/>
        <c:crossBetween val="between"/>
      </c:valAx>
      <c:spPr>
        <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
        <a:ln><a:noFill/></a:ln>
      </c:spPr>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="b"/>
      <c:overlay val="0"/>
      <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="950" b="1"><a:solidFill><a:srgbClr val="3F3F46"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
    </c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="12700"><a:solidFill><a:srgbClr val="E4E4E7"/></a:solidFill></a:ln>
  </c:spPr>
  <c:txPr>
    <a:bodyPr/>
    <a:lstStyle/>
    <a:p><a:pPr><a:defRPr sz="950"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p>
  </c:txPr>
</c:chartSpace>`;
}

const CHART_PALETTE = [
  'E11D48', // Rose 600
  '27272A', // Zinc 800
  'D97706', // Amber 600
  '0284C7', // Sky 600
  '7C3AED', // Violet 600
  'DB2777', // Pink 600
  '0D9488', // Teal 600
  'EA580C', // Orange 600
  '4F46E5', // Indigo 600
  '65A30D', // Lime 600
];

function buildDoughnutChartXml(params: {
  sheetName: string;
  startRow: number;
  endRow: number;
  categories: CategoryChartRow[];
  title: string;
}): string {
  const quotedSheet = `'${params.sheetName.replace(/'/g, "''")}'`;
  const catRef = `${quotedSheet}!$A$${params.startRow}:$A$${params.endRow}`;
  const spentRef = `${quotedSheet}!$C$${params.startRow}:$C$${params.endRow}`;

  const strCachePts = params.categories
    .map((c, i) => `<c:pt idx="${i}"><c:v>${escapeXml(c.name)}</c:v></c:pt>`)
    .join('');

  const spentCachePts = params.categories
    .map((c, i) => `<c:pt idx="${i}"><c:v>${Math.max(0, c.spent)}</c:v></c:pt>`)
    .join('');

  const dPts = params.categories
    .map(
      (_, i) =>
        `<c:dPt><c:idx val="${i}"/><c:spPr><a:solidFill><a:srgbClr val="${
          CHART_PALETTE[i % CHART_PALETTE.length]
        }"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`
    )
    .join('');

  const count = params.categories.length;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="pt-BR"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1300" b="1"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr>
            <a:r><a:rPr lang="pt-BR" sz="1300" b="1"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:rPr><a:t>${escapeXml(params.title)}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:doughnutChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx>
            <c:strRef>
              <c:f>${quotedSheet}!$C$5</c:f>
              <c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Gasto (R$)</c:v></c:pt></c:strCache>
            </c:strRef>
          </c:tx>
          ${dPts}
          <c:dLbls>
            <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
            <c:showLegendKey val="0"/>
            <c:showVal val="0"/>
            <c:showCatName val="0"/>
            <c:showSerName val="0"/>
            <c:showPercent val="1"/>
            <c:showBubbleSize val="0"/>
          </c:dLbls>
          <c:cat>
            <c:strRef>
              <c:f>${catRef}</c:f>
              <c:strCache><c:ptCount val="${count}"/>${strCachePts}</c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${spentRef}</c:f>
              <c:numCache><c:formatCode>"R$" #,##0.00</c:formatCode><c:ptCount val="${count}"/>${spentCachePts}</c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:firstSliceAng val="0"/>
        <c:holeSize val="55"/>
      </c:doughnutChart>
      <c:spPr>
        <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
        <a:ln><a:noFill/></a:ln>
      </c:spPr>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="b"/>
      <c:overlay val="0"/>
      <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="950" b="1"><a:solidFill><a:srgbClr val="3F3F46"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
    </c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="12700"><a:solidFill><a:srgbClr val="E4E4E7"/></a:solidFill></a:ln>
  </c:spPr>
  <c:txPr>
    <a:bodyPr/>
    <a:lstStyle/>
    <a:p><a:pPr><a:defRPr sz="950"><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:latin typeface="Segoe UI"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p>
  </c:txPr>
</c:chartSpace>`;
}

function buildDrawingXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>5</xdr:col><xdr:colOff>152400</xdr:colOff><xdr:row>3</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>13</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>19</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="Gráfico Orçado vs Gasto"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId1"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>5</xdr:col><xdr:colOff>152400</xdr:colOff><xdr:row>20</xdr:row><xdr:rowOff>76200</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>13</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>37</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="3" name="Distribuição dos Gastos"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId2"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;
}

/**
 * Generates an organized, Pila-branded Excel (.xlsx) workbook buffer
 * for the selected month with:
 * - Sheet 1 ("Resumo e Lançamentos"): KPI summary + sorted incomes & expenses table
 * - Sheet 2 ("Gráfico de Gastos"): Category breakdown table + native Bar & Doughnut charts
 */
export async function exportMonthSummaryAsXLSX(monthData: MonthData): Promise<Uint8Array> {
  const summary = calculateMonthSummary(monthData);
  const monthLabel = MONTH_NAMES[monthData.month - 1] || String(monthData.month);
  const sheet1Name = 'Resumo e Lançamentos';
  const sheet2Name = 'Gráfico de Gastos';

  // --- Prepare sorted transactions for Sheet 1 ---
  interface TxRow {
    sortKey: string;
    dateDisplay: string;
    type: 'Receita' | 'Despesa' | 'Reembolso';
    category: string;
    description: string;
    amount: number;
  }

  const txRows: TxRow[] = [];

  if (monthData.incomes && monthData.incomes.length > 0) {
    for (const inc of monthData.incomes) {
      const { sortKey, display } = formatDateParts(inc.date, monthData.month, monthData.year);
      txRows.push({
        sortKey,
        dateDisplay: display,
        type: 'Receita',
        category: 'Renda',
        description: inc.name || 'Entrada de dinheiro',
        amount: Number(inc.amount) || 0,
      });
    }
  } else if (Number(monthData.income) > 0) {
    const { sortKey, display } = formatDateParts(undefined, monthData.month, monthData.year);
    txRows.push({
      sortKey,
      dateDisplay: display,
      type: 'Receita',
      category: 'Renda',
      description: 'Renda fixa mensal',
      amount: Number(monthData.income) || 0,
    });
  }

  for (const cat of monthData.categories || []) {
    for (const exp of cat.expenses || []) {
      const { sortKey, display } = formatDateParts(exp.date, monthData.month, monthData.year);
      const isRefund = exp.kind === 'refund';
      txRows.push({
        sortKey,
        dateDisplay: display,
        type: isRefund ? 'Reembolso' : 'Despesa',
        category: cat.name,
        description: exp.description?.trim() || (isRefund ? `Reembolso em ${cat.name}` : cat.name),
        amount: Number(exp.amount) || 0,
      });
    }
  }

  const typeOrder: Record<TxRow['type'], number> = {
    Receita: 0,
    Despesa: 1,
    Reembolso: 2,
  };

  txRows.sort((a, b) => {
    const dateCmp = a.sortKey.localeCompare(b.sortKey);
    if (dateCmp !== 0) return dateCmp;

    const catCmp = a.category.localeCompare(b.category, 'pt-BR');
    if (catCmp !== 0) return catCmp;

    if (a.type !== b.type) return typeOrder[a.type] - typeOrder[b.type];

    return a.description.localeCompare(b.description, 'pt-BR');
  });

  // --- Build Sheet 1 Rows ---
  const sheet1Rows: Array<{ rowNum: number; height?: number; cells: CellSpec[] }> = [
    {
      rowNum: 1,
      height: 34,
      cells: [
        {
          row: 1,
          col: 0,
          style: 1,
          type: 'str',
          value: `PILA  •  RESUMO DE ${monthLabel.toUpperCase()} DE ${monthData.year}`,
        },
        { row: 1, col: 1, style: 1, type: 'str', value: '' },
        { row: 1, col: 2, style: 1, type: 'str', value: '' },
        { row: 1, col: 3, style: 1, type: 'str', value: '' },
        { row: 1, col: 4, style: 1, type: 'str', value: '' },
      ],
    },
    {
      rowNum: 2,
      height: 20,
      cells: [
        {
          row: 2,
          col: 0,
          style: 2,
          type: 'str',
          value: 'Controle financeiro organizado por data e categoria',
        },
        { row: 2, col: 1, style: 2, type: 'str', value: '' },
        { row: 2, col: 2, style: 2, type: 'str', value: '' },
        { row: 2, col: 3, style: 2, type: 'str', value: '' },
        { row: 2, col: 4, style: 2, type: 'str', value: '' },
      ],
    },
    { rowNum: 3, height: 10, cells: [] },
    {
      rowNum: 4,
      height: 20,
      cells: [
        { row: 4, col: 0, style: 4, type: 'str', value: 'RECEITAS' },
        { row: 4, col: 1, style: 4, type: 'str', value: 'DESPESAS' },
        { row: 4, col: 2, style: 4, type: 'str', value: 'SALDO DO MÊS' },
        { row: 4, col: 3, style: 4, type: 'str', value: 'SEPARADO EM CATEGORIAS' },
        { row: 4, col: 4, style: 4, type: 'str', value: 'DINHEIRO LIVRE' },
      ],
    },
    {
      rowNum: 5,
      height: 28,
      cells: [
        { row: 5, col: 0, style: 5, type: 'num', value: summary.income },
        { row: 5, col: 1, style: 6, type: 'num', value: summary.totalSpent },
        {
          row: 5,
          col: 2,
          style: summary.totalRemaining >= 0 ? 5 : 6,
          type: 'num',
          value: summary.totalRemaining,
        },
        { row: 5, col: 3, style: 7, type: 'num', value: summary.totalBudgeted },
        {
          row: 5,
          col: 4,
          style: summary.freeMoney >= 0 ? 5 : 6,
          type: 'num',
          value: summary.freeMoney,
        },
      ],
    },
    { rowNum: 6, height: 12, cells: [] },
    {
      rowNum: 7,
      height: 24,
      cells: [
        {
          row: 7,
          col: 0,
          style: 3,
          type: 'str',
          value: 'LANÇAMENTOS DO MÊS (RECEITAS E DESPESAS)',
        },
        { row: 7, col: 1, style: 3, type: 'str', value: '' },
        { row: 7, col: 2, style: 3, type: 'str', value: '' },
        { row: 7, col: 3, style: 3, type: 'str', value: '' },
        { row: 7, col: 4, style: 3, type: 'str', value: '' },
      ],
    },
    {
      rowNum: 8,
      height: 24,
      cells: [
        { row: 8, col: 0, style: 9, type: 'str', value: 'Data' },
        { row: 8, col: 1, style: 9, type: 'str', value: 'Tipo' },
        { row: 8, col: 2, style: 8, type: 'str', value: 'Categoria' },
        { row: 8, col: 3, style: 8, type: 'str', value: 'Descrição' },
        { row: 8, col: 4, style: 10, type: 'str', value: 'Valor (R$)' },
      ],
    },
  ];

  const txStartRow = 9;
  let expenseRowToggle = 0;

  if (txRows.length === 0) {
    sheet1Rows.push({
      rowNum: txStartRow,
      height: 22,
      cells: [
        { row: txStartRow, col: 0, style: 15, type: 'str', value: '-' },
        { row: txStartRow, col: 1, style: 15, type: 'str', value: '-' },
        { row: txStartRow, col: 2, style: 17, type: 'str', value: '-' },
        {
          row: txStartRow,
          col: 3,
          style: 17,
          type: 'str',
          value: 'Nenhuma movimentação registrada neste mês',
        },
        { row: txStartRow, col: 4, style: 34, type: 'num', value: 0 },
      ],
    });
  } else {
    txRows.forEach((tx, idx) => {
      const r = txStartRow + idx;
      if (tx.type === 'Receita' || tx.type === 'Reembolso') {
        sheet1Rows.push({
          rowNum: r,
          height: 22,
          cells: [
            { row: r, col: 0, style: 11, type: 'str', value: tx.dateDisplay },
            { row: r, col: 1, style: 12, type: 'str', value: tx.type },
            { row: r, col: 2, style: 13, type: 'str', value: tx.category },
            { row: r, col: 3, style: 13, type: 'str', value: tx.description },
            { row: r, col: 4, style: 14, type: 'num', value: tx.amount },
          ],
        });
      } else {
        const isAlt = expenseRowToggle % 2 === 1;
        expenseRowToggle += 1;
        sheet1Rows.push({
          rowNum: r,
          height: 22,
          cells: [
            { row: r, col: 0, style: isAlt ? 19 : 15, type: 'str', value: tx.dateDisplay },
            { row: r, col: 1, style: isAlt ? 20 : 16, type: 'str', value: tx.type },
            { row: r, col: 2, style: isAlt ? 21 : 17, type: 'str', value: tx.category },
            { row: r, col: 3, style: isAlt ? 21 : 17, type: 'str', value: tx.description },
            { row: r, col: 4, style: isAlt ? 22 : 18, type: 'num', value: tx.amount },
          ],
        });
      }
    });
  }

  const txEndRow = txRows.length === 0 ? txStartRow : txStartRow + txRows.length - 1;
  const sumIncomeRow = txEndRow + 1;
  const sumExpenseRow = txEndRow + 2;
  const sumNetRow = txEndRow + 3;

  sheet1Rows.push(
    {
      rowNum: sumIncomeRow,
      height: 23,
      cells: [
        { row: sumIncomeRow, col: 0, style: 23, type: 'str', value: 'TOTAL DE RECEITAS' },
        { row: sumIncomeRow, col: 1, style: 23, type: 'str', value: '' },
        { row: sumIncomeRow, col: 2, style: 23, type: 'str', value: '' },
        { row: sumIncomeRow, col: 3, style: 23, type: 'str', value: '' },
        {
          row: sumIncomeRow,
          col: 4,
          style: 24,
          type: 'formula',
          formula: `SUMIF(B${txStartRow}:B${txEndRow},"Receita",E${txStartRow}:E${txEndRow})`,
          value: summary.income,
        },
      ],
    },
    {
      rowNum: sumExpenseRow,
      height: 23,
      cells: [
        { row: sumExpenseRow, col: 0, style: 23, type: 'str', value: 'TOTAL DE DESPESAS' },
        { row: sumExpenseRow, col: 1, style: 23, type: 'str', value: '' },
        { row: sumExpenseRow, col: 2, style: 23, type: 'str', value: '' },
        { row: sumExpenseRow, col: 3, style: 23, type: 'str', value: '' },
        {
          row: sumExpenseRow,
          col: 4,
          style: 25,
          type: 'formula',
          formula: `SUMIF(B${txStartRow}:B${txEndRow},"Despesa",E${txStartRow}:E${txEndRow})-SUMIF(B${txStartRow}:B${txEndRow},"Reembolso",E${txStartRow}:E${txEndRow})`,
          value: summary.totalSpent,
        },
      ],
    },
    {
      rowNum: sumNetRow,
      height: 24,
      cells: [
        { row: sumNetRow, col: 0, style: 23, type: 'str', value: 'SALDO DO MÊS' },
        { row: sumNetRow, col: 1, style: 23, type: 'str', value: '' },
        { row: sumNetRow, col: 2, style: 23, type: 'str', value: '' },
        { row: sumNetRow, col: 3, style: 23, type: 'str', value: '' },
        {
          row: sumNetRow,
          col: 4,
          style: summary.totalRemaining >= 0 ? 24 : 25,
          type: 'formula',
          formula: `E${sumIncomeRow}-E${sumExpenseRow}`,
          value: summary.totalRemaining,
        },
      ],
    }
  );

  const sheet1Xml = buildSheetXml({
    rows: sheet1Rows,
    colWidths: [16, 15, 22, 38, 20],
    merges: [
      'A1:E1',
      'A2:E2',
      'A7:E7',
      `A${sumIncomeRow}:D${sumIncomeRow}`,
      `A${sumExpenseRow}:D${sumExpenseRow}`,
      `A${sumNetRow}:D${sumNetRow}`,
    ],
    autoFilterRef: `A8:E${txEndRow}`,
  });

  // --- Prepare Category Table & Charts for Sheet 2 ---
  const categoryChartRows: CategoryChartRow[] = [...summary.categoriesSummary]
    .sort((a, b) => {
      if (b.spent !== a.spent) return b.spent - a.spent;
      return a.category.name.localeCompare(b.category.name, 'pt-BR');
    })
    .map((item) => {
      const budgeted = Number(item.category.budgeted) || 0;
      const spent = Number(item.spent) || 0;
      return {
        name: item.category.name,
        budgeted,
        spent,
        remaining: budgeted - spent,
        pct: budgeted > 0 ? spent / budgeted : spent > 0 ? 1 : 0,
      };
    });

  if (categoryChartRows.length === 0) {
    categoryChartRows.push({
      name: 'Sem categorias',
      budgeted: 0,
      spent: 0,
      remaining: 0,
      pct: 0,
    });
  }

  const sheet2Rows: Array<{ rowNum: number; height?: number; cells: CellSpec[] }> = [
    {
      rowNum: 1,
      height: 34,
      cells: [
        {
          row: 1,
          col: 0,
          style: 1,
          type: 'str',
          value: `PILA  •  GRÁFICO DE GASTOS — ${monthLabel.toUpperCase()} DE ${monthData.year}`,
        },
        ...Array.from({ length: 12 }, (_, idx) => ({
          row: 1,
          col: idx + 1,
          style: 1,
          type: 'str' as const,
          value: '',
        })),
      ],
    },
    {
      rowNum: 2,
      height: 20,
      cells: [
        {
          row: 2,
          col: 0,
          style: 2,
          type: 'str',
          value: 'Comparativo de orçamento vs. gastos realizados e distribuição por categoria',
        },
        ...Array.from({ length: 12 }, (_, idx) => ({
          row: 2,
          col: idx + 1,
          style: 2,
          type: 'str' as const,
          value: '',
        })),
      ],
    },
    { rowNum: 3, height: 10, cells: [] },
    {
      rowNum: 4,
      height: 24,
      cells: [
        { row: 4, col: 0, style: 3, type: 'str', value: 'GASTOS POR CATEGORIA' },
        { row: 4, col: 1, style: 3, type: 'str', value: '' },
        { row: 4, col: 2, style: 3, type: 'str', value: '' },
        { row: 4, col: 3, style: 3, type: 'str', value: '' },
        { row: 4, col: 4, style: 3, type: 'str', value: '' },
      ],
    },
    {
      rowNum: 5,
      height: 24,
      cells: [
        { row: 5, col: 0, style: 8, type: 'str', value: 'Categoria' },
        { row: 5, col: 1, style: 10, type: 'str', value: 'Orçado (R$)' },
        { row: 5, col: 2, style: 10, type: 'str', value: 'Gasto (R$)' },
        { row: 5, col: 3, style: 10, type: 'str', value: 'Restante (R$)' },
        { row: 5, col: 4, style: 10, type: 'str', value: '% Uso' },
      ],
    },
  ];

  const catStartRow = 6;
  categoryChartRows.forEach((cat, idx) => {
    const r = catStartRow + idx;
    const isAlt = idx % 2 === 1;
    sheet2Rows.push({
      rowNum: r,
      height: 22,
      cells: [
        { row: r, col: 0, style: isAlt ? 21 : 17, type: 'str', value: cat.name },
        { row: r, col: 1, style: isAlt ? 35 : 34, type: 'num', value: cat.budgeted },
        {
          row: r,
          col: 2,
          style: cat.spent > 0 ? (isAlt ? 33 : 32) : isAlt ? 35 : 34,
          type: 'num',
          value: cat.spent,
        },
        {
          row: r,
          col: 3,
          style: cat.remaining >= 0 ? (isAlt ? 31 : 30) : isAlt ? 33 : 32,
          type: 'formula',
          formula: `B${r}-C${r}`,
          value: cat.remaining,
        },
        {
          row: r,
          col: 4,
          style: isAlt ? 28 : 27,
          type: 'formula',
          formula: `IF(B${r}>0,C${r}/B${r},IF(C${r}>0,1,0))`,
          value: cat.pct,
        },
      ],
    });
  });

  const catEndRow = catStartRow + categoryChartRows.length - 1;
  const catTotalRow = catEndRow + 1;
  const totalBudgeted = categoryChartRows.reduce((s, c) => s + c.budgeted, 0);
  const totalSpent = categoryChartRows.reduce((s, c) => s + c.spent, 0);
  const totalRemaining = totalBudgeted - totalSpent;
  const totalPct = totalBudgeted > 0 ? totalSpent / totalBudgeted : totalSpent > 0 ? 1 : 0;

  sheet2Rows.push({
    rowNum: catTotalRow,
    height: 24,
    cells: [
      { row: catTotalRow, col: 0, style: 23, type: 'str', value: 'TOTAL' },
      {
        row: catTotalRow,
        col: 1,
        style: 26,
        type: 'formula',
        formula: `SUM(B${catStartRow}:B${catEndRow})`,
        value: totalBudgeted,
      },
      {
        row: catTotalRow,
        col: 2,
        style: 25,
        type: 'formula',
        formula: `SUM(C${catStartRow}:C${catEndRow})`,
        value: totalSpent,
      },
      {
        row: catTotalRow,
        col: 3,
        style: totalRemaining >= 0 ? 24 : 25,
        type: 'formula',
        formula: `SUM(D${catStartRow}:D${catEndRow})`,
        value: totalRemaining,
      },
      {
        row: catTotalRow,
        col: 4,
        style: 29,
        type: 'formula',
        formula: `IF(B${catTotalRow}>0,C${catTotalRow}/B${catTotalRow},0)`,
        value: totalPct,
      },
    ],
  });

  const sheet2Xml = buildSheetXml({
    rows: sheet2Rows,
    colWidths: [24, 16, 16, 16, 12, 11, 11, 11, 11, 11, 11, 11, 11],
    merges: ['A1:M1', 'A2:M2', 'A4:E4'],
    drawingRelId: 'rId1',
  });

  // --- Assemble OOXML package ---
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <workbookPr defaultThemeVersion="166925"/>
  <bookViews>
    <workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="14000"/>
  </bookViews>
  <sheets>
    <sheet name="${escapeXml(sheet1Name)}" sheetId="1" r:id="rId1"/>
    <sheet name="${escapeXml(sheet2Name)}" sheetId="2" r:id="rId2"/>
  </sheets>
  <calcPr calcId="191029"/>
</workbook>`
  );

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file('xl/styles.xml', buildStylesXml());
  zip.file('xl/worksheets/sheet1.xml', sheet1Xml);
  zip.file('xl/worksheets/sheet2.xml', sheet2Xml);

  zip.file(
    'xl/worksheets/_rels/sheet2.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`
  );

  zip.file('xl/drawings/drawing1.xml', buildDrawingXml());

  zip.file(
    'xl/drawings/_rels/drawing1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart2.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/charts/chart1.xml',
    buildBarChartXml({
      sheetName: sheet2Name,
      startRow: catStartRow,
      endRow: catEndRow,
      categories: categoryChartRows,
      title: `Orçado vs. Gasto por Categoria — ${monthLabel} ${monthData.year}`,
    })
  );

  zip.file(
    'xl/charts/chart2.xml',
    buildDoughnutChartXml({
      sheetName: sheet2Name,
      startRow: catStartRow,
      endRow: catEndRow,
      categories: categoryChartRows,
      title: `Distribuição dos Gastos — ${monthLabel} ${monthData.year}`,
    })
  );

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
