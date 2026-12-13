import type { PaymentBreakdownItem } from '../types/dashboard';
import type { reportData } from './reportData';

type Report = ReturnType<typeof reportData>;
type Field = string | number;

function encode(value: Field) {
  if (typeof value === 'number') return String(value);
  const text = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// Pad section headings and spacer rows so every CSV record has the same field count.
function csv(rows: Field[][], width: number) {
  const lines = rows.map(row => {
    const fields = row.map(encode);
    while (fields.length < width) fields.push('');
    return fields.join(',');
  });
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// CSV has no saved column widths. Leave cells open for text to span Excel's default grid.
const width = 16;
function line(cells: Record<number, Field>) {
  return Array.from({ length: width }, (_, i) => cells[i] ?? '');
}

const amount = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (n: number) => `PHP ${amount.format(n)}`;
const average = (sum: number, n: number) => n ? money(sum / n) : 'N/A';
const quantity = (value: number) => value.toFixed(3);

export function productCsv(report: Report) {
  return csv([
    ['SKU', 'Product', 'Category', 'Subcategory', 'Base Unit', 'Sold in period', 'Line sales', 'Stock Remaining'],
    ...report.products.map(([sku, name, category, subcategory, unit, sold, sales, stock]) =>
      [sku, name, category, subcategory, unit, sold, sales.toFixed(2), stock]),
  ], 8);
}

export function reportCsv(report: Report, storeName: string, branchName: string, payments: PaymentBreakdownItem[]) {
  const { dates, stockTime, hourly, total, receipts, unpaid, lineSales, sold, counts, series, products } = report;
  // Today uses hourly buckets in Excel. Its summary already contains the day's totals.
  const days = hourly ? [{ totalSales: total, transactions: receipts }] : series;
  const dailyRows = days.map((day, i) => {
    const date = new Date(report.start.getFullYear(), report.start.getMonth(), report.start.getDate() + i);
    // A weekday prefix keeps Excel from converting dates into narrow #### cells.
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    const label = weekday + ' · ' + date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return line({ 0: label, 3: day.transactions, 5: money(day.totalSales),
      8: average(day.totalSales, day.transactions) });
  });

  const stock = Object.entries(counts);
  const breakdown = Array.from({ length: Math.max(stock.length, payments.length) }, (_, i) => {
    const payment = payments[i];
    const status = stock[i];
    return line({
      ...(payment && { 0: payment.method, 3: payment.count, 5: money(payment.amount),
        8: total ? `${payment.sharePercent}%` : 'N/A' }),
      ...(status && { 10: status[0], 13: status[1],
        15: products.length ? `${(100 * status[1] / products.length).toFixed(1)}%` : 'N/A' }),
    });
  });

  return csv([
    line({ 0: 'Sales and stock report', 10: 'Currency  ·  Philippine peso (PHP)' }),
    line({ 0: 'Store', 2: storeName, 10: 'Branch', 12: branchName }),
    line({ 0: `Reporting period  ·  ${dates}`, 10: `Stock as of  ·  ${stockTime}` }),
    [],
    ['Sales Summary'],
    line({ 0: 'Paid Sales', 3: 'Receipts', 5: 'Average Receipt', 8: 'Unpaid Credit', 11: 'Line Sales', 14: 'SKUs Sold' }),
    line({ 0: money(total), 3: receipts, 5: average(total, receipts), 8: money(unpaid), 11: money(lineSales), 14: sold }),
    ['Paid sales exclude refunds and unpaid credit. Line sales are before receipt discounts and tax.'],
    [],
    line({ 0: '01 / Payments Received', 10: '02 / Stock at Export' }),
    line({ 0: 'Payment Method', 3: 'Receipts', 5: 'Paid Sales', 8: 'Share', 10: 'Stock Status', 13: 'SKUs', 15: 'Share' }),
    ...breakdown,
    [],
    ['03 / Daily Sales'],
    line({ 0: 'Day', 3: 'Receipts', 5: 'Paid Sales', 8: 'Average Receipt' }),
    ...dailyRows,
    [],
    line({ 0: '04 / Product Performance', 5: 'Sold, stock and reorder quantities use each product’s base unit.' }),
    line({ 0: 'SKU', 2: 'Category', 4: 'Subcategory', 6: 'Unit', 7: 'Sold', 8: 'Line Sales', 11: 'Stock',
      12: 'Reorder', 13: 'Status', 15: 'Product' }),
    ...products.map(([sku, name, category, subcategory, unit, qty, sales, stockNow, reorder, status]) =>
      line({ 0: sku, 2: category, 4: subcategory, 6: unit, 7: quantity(qty), 8: money(sales),
        11: quantity(stockNow), 12: quantity(reorder), 13: status, 15: name })),
  ], width);
}
