import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { reportData } from './reportData.ts';
import type { PaymentBreakdownItem, ChartPeriod } from '../types/dashboard';
import type { PosStoreState } from '../types/pos';
import type { periodSales } from './salesMetrics';

type Value = string | number;
type Cell = Value | { formula: string; result: Value };

function xml(text: string) {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Only the bundled template is parsed. Store text is always a literal cell, never a formula.
function cell(ref: string, style: string, data: Cell) {
  const value = typeof data === 'object' ? data.result : data;
  const formula = typeof data === 'object' ? `<x:f>${xml(data.formula)}</x:f>` : '';
  const attrs = `r="${ref}" s="${style}"`;
  if (typeof value === 'string' && !formula) {
    return `<x:c ${attrs} t="inlineStr"><x:is><x:t xml:space="preserve">${xml(value)}</x:t></x:is></x:c>`;
  }
  return `<x:c ${attrs} t="${typeof value === 'string' ? 'str' : 'n'}">${formula}<x:v>${xml(String(value))}</x:v></x:c>`;
}

function average(row: number, sum: number, count: number, columns = 'DE') {
  return {
    formula: `IFERROR(${columns[0]}${row}/${columns[1]}${row},"n.a.")`,
    result: count ? sum / count : 'n.a.',
  };
}

// Rows 8 and 9 of each detail sheet are the two alternating row styles.
function detailSheet(sheet: string, banner: string, rows: (readonly Cell[])[], products: boolean) {
  const prototypes = sheet.match(/<x:row r="[89]"[^>]*>.*?<\/x:row>/g);
  if (prototypes?.length !== 2) throw new Error('Missing report row styles');
  const styles = prototypes.map(row => Array.from(row.matchAll(/ s="(\d+)"/g), m => m[1]));
  const last = Math.max(8, 7 + rows.length);
  const filter = products ? `<x:autoFilter ref="B7:K${last}"/>` : '';
  return sheet.replace('sqref="K8:K9"', `sqref="K8:K${last}"`)
    .replace('</x:sheetData>', `</x:sheetData>${filter}`)
    .replace('<x:v>Store</x:v>', () => `<x:v>${xml(banner)}</x:v>`)
    .replace(prototypes.join(''), () => rows.map((values, i) => {
      const row = i + 8;
      const cells = values.map((value, j) =>
        cell(String.fromCharCode(66 + j) + row, styles[i % 2][j], value));
      // Let Excel fit wrapped product names and categories automatically.
      return `<x:row r="${row}"${products ? '' : ' ht="14" customHeight="1"'}>${cells.join('')}</x:row>`;
    }).join(''));
}

function chartSeries(chart: string, labels: string[], totals: number[]) {
  const points = (values: Value[]) => `<c:ptCount val="${values.length}"/>` +
    values.map((v, i) => `<c:pt idx="${i}"><c:v>${xml(String(v))}</c:v></c:pt>`).join('');
  return chart.replaceAll(/\$([CD])\$9/g, (_, c) => `$${c}$${7 + totals.length}`)
    .replace('<c:ptCount val="0" />', () => points(labels))
    .replace('<c:ptCount val="0" />', () => points(totals));
}

export function buildReportWorkbook(template: Uint8Array, store: PosStoreState,
  period: ChartPeriod, sales: ReturnType<typeof periodSales>, payments: PaymentBreakdownItem[], now: Date) {
  const files = unzipSync(template);
  const { hourly, start, dates, stockTime, series, counts, products, total, receipts, lineSales, sold, unpaid } =
    reportData(store, period, sales, now);
  const branch = `${store.settings.storeName}  ·  ${store.settings.branchName}`;
  const serial = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / 86400000 + 25569;
  const trend = series.map((d, i) => [
    serial + (hourly ? i / 24 : i), d.label, d.totalSales, d.transactions,
    average(i + 8, d.totalSales, d.transactions),
  ]);
  const end = Math.max(8, 7 + products.length);
  const summary: Record<string, Cell> = {
    B5: branch, F5: dates,
    B8: { formula: `SUM(Trend!D8:D${7 + series.length})`, result: total },
    C8: { formula: `SUM(Trend!E8:E${7 + series.length})`, result: receipts },
    D8: average(8, total, receipts, 'BC'), F8: unpaid,
    G8: { formula: `SUM(Products!H8:H${end})`, result: lineSales },
    H8: { formula: `COUNTIF(Products!G8:G${end},">0")`, result: sold },
  };
  payments.forEach(({ method, count, amount }, i) => {
    summary['B' + (12 + i)] = method;
    summary['C' + (12 + i)] = count;
    summary['D' + (12 + i)] = amount;
  });
  Object.entries(counts).forEach(([status, count], i) => {
    const r = 12 + i;
    summary['F' + r] = status;
    summary['G' + r] = { formula: `COUNTIF(Products!K8:K${end},F${r})`, result: count };
    summary['H' + r] = { formula: `IFERROR(G${r}/SUM(G12:G15),"n.a.")`,
      result: products.length ? count / products.length : 'n.a.' };
  });

  function update(path: string, transform: (source: string) => string) {
    files[path] = strToU8(transform(strFromU8(files[path])));
  }
  update('xl/worksheets/sheet1.xml', sheet => sheet.replace(
    /<x:c r="(\w+)" s="(\d+)"(?:\/>| t="\w+">.*?<\/x:c>)/g,
    (original, ref, style) => ref in summary ? cell(ref, style, summary[ref]) : original));
  update('xl/worksheets/sheet2.xml', sheet => detailSheet(sheet,
    `Sales  ·  ${dates}     |     Stock as of ${stockTime}     |     Quantities in base units`, products, true));
  update('xl/worksheets/sheet3.xml', sheet => detailSheet(sheet,
    `${hourly ? 'Hourly' : 'Daily'} paid sales  ·  ${dates}`, trend, false));
  update('xl/drawings/charts/chart1.xml', chart => chartSeries(chart,
    series.map(d => d.label), series.map(d => d.totalSales)));
  return zipSync(files, { level: 4 });
}

