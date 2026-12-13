import assert from 'node:assert/strict';
import test from 'node:test';
import { reportData } from '../src/services/reportData.ts';
import { reportCsv, productCsv } from '../src/services/reportCsv.ts';
import { periodSales } from '../src/services/salesMetrics.ts';

const now = new Date(2026, 11, 13, 14);
const settings = { storeName: 'Retail POS', branchName: 'Main' };
const product = { id: '1', sku: 'RIC-1', name: 'Jasmine rice', category: 'Rice', retailUnit: 'kg',
  active: true, stockKg: 3, reorderPointKg: 5 };

const methods = ['Cash', 'Bank Transfer', 'Card', 'Credit Terms'];
const payments = methods.map(method => ({ method, amount: 0, count: 0, sharePercent: 0 }));

test('Today uses the daily summary, excludes refunds and separates credit from line sales', () => {
  const tx = { soldAt: now, branchName: 'Main', status: 'Completed', amount: 95,
    lines: [{ productId: '1', weightKg: 2.5, lineTotal: 100 }] };
  const store = { settings, products: [product], transactions: [tx, { ...tx, status: 'Pending', amount: 70 },
    { ...tx, status: 'Refunded' }, { ...tx, branchName: 'Other' }] };
  const data = reportData(store, 'today', periodSales(store, 'today', now), now);
  const csv = reportCsv(data, settings.storeName, settings.branchName, [
    { method: 'Cash', count: 1, amount: 95, sharePercent: 100 }, ...payments.slice(1),
  ]);
  const rows = csv.trimEnd().split('\r\n');
  assert.ok(rows[0].startsWith('\uFEFFSales and stock report'));
  assert.match(rows[2], /"Stock as of  ·  Dec 13, 2026 2:00:00 PM"/);
  assert.equal(rows[3], ','.repeat(15));
  assert.ok(rows[4].startsWith('Sales Summary'));
  assert.ok(rows[6].startsWith('PHP 95.00,,,1,,PHP 95.00,,,PHP 70.00,,,PHP 100.00,,,1'));
  assert.match(rows[9], /^01 \/ Payments Received,+02 \/ Stock at Export/);
  assert.ok(rows[11].startsWith('Cash,,,1,,PHP 95.00,,,100%,,In stock'));
  assert.ok(rows[12].includes('Low stock,,,1,,100.0%'));
  assert.ok(rows[16].startsWith('03 / Daily Sales'));
  assert.ok(rows[18].startsWith('"Sun · Dec 13, 2026",,,1,,PHP 95.00,,,PHP 95.00'));
  assert.ok(rows[20].startsWith('04 / Product Performance'));
  assert.equal(rows[22], 'RIC-1,,Rice,,,,kg,2.500,PHP 100.00,,,3.000,5.000,Low stock,,Jasmine rice');
  assert.equal(productCsv(data), '\uFEFFSKU,Product,Category,Subcategory,Base Unit,Sold in period,Line sales,Stock Remaining\r\nRIC-1,Jasmine rice,Rice,,kg,2.5,100.00,3\r\n');
});

test('multiple products retain base units, special characters, stock and reorder levels', () => {
  const store = { settings, products: [product, { ...product, id: '2', sku: '002', retailUnit: 'can',
    stockKg: 0, reorderPointKg: 10, name: ' =1,"Café"\nlarge' }], transactions: [] };
  const data = reportData(store, '7d', periodSales(store, '7d', now), now);
  const report = reportCsv(data, '@shop', 'Main', payments);
  for (const csv of [report, productCsv(data)]) assert.ok(csv.includes('"\' =1,""Café""\nlarge"'));
  assert.ok(report.includes("Store,,'@shop"));
  assert.ok(report.includes('002,,Rice,,,,can,0.000,PHP 0.00,,,0.000,10.000,Out of stock'));
  assert.ok(report.includes('Low stock,,,1,,50.0%'));
});

test('empty reports cover every calendar date across year boundaries and keep section headers', () => {
  const store = { settings, products: [], transactions: [] };
  const end = new Date(2027, 0, 2, 15);
  for (const [period, count] of [['7d', 7], ['30d', 30]]) {
    const data = reportData(store, period, periodSales(store, period, end), end);
    const report = reportCsv(data, 'Store', 'Main', payments);
    const dates = report.split('\r\n').filter(row => /^"\w{3} · /.test(row));
    assert.equal(dates.length, count);
    assert.ok(dates.at(-1).startsWith('"Sat · Jan 2, 2027"'));
    assert.ok(dates.every(row => row.includes(',,,0,,PHP 0.00,,,N/A')));
    for (const label of [...methods, 'In stock', 'Low stock', 'Out of stock', 'Inactive', '04 / Product Performance',
      'SKU,,Category,,Subcategory,,Unit,Sold,Line Sales,,,Stock,Reorder,Status,,Product']) assert.ok(report.includes(label));
  }
});

