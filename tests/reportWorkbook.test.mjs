import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { buildReportWorkbook } from '../src/services/reportWorkbook.ts';
import { periodSales } from '../src/services/salesMetrics.ts';

const template = readFileSync(new URL('../src/services/retail-report.xlsx', import.meta.url));
const now = new Date(2026, 0, 2, 13, 5);
const settings = { storeName: 'Rice & Feed', branchName: 'Main' };
function report(period, products = [], transactions = []) {
  const store = { settings, products, transactions };
  const sales = periodSales(store, period, now);
  const payments = ['Cash', 'Bank Transfer', 'Card', 'Credit Terms'].map((method, i) => ({
    method, count: i ? 0 : sales.completed.length, amount: i ? 0 : sales.completed.reduce((s, t) => s + t.amount, 0),
  }));
  const files = unzipSync(buildReportWorkbook(template, store, period, sales, payments, now));
  const sheet = i => strFromU8(files[`xl/worksheets/sheet${i}.xml`]);
  return { summary: sheet(1), items: sheet(2), trend: sheet(3),
    chart: strFromU8(files['xl/drawings/charts/chart1.xml']) };
}

test('Excel report keeps literal product identifiers, filters and separate paid and unpaid totals', () => {
  const product = { id: 'rice', sku: '0001', name: '=A1 & <rice>', category: 'Rice',
    stockKg: 2, reorderPointKg: 2, retailUnit: 'kg', active: true };
  const tx = { status: 'Completed', soldAt: now, branchName: 'Main', amount: 95,
    lines: [{ productId: 'rice', weightKg: 2.5, lineTotal: 100 }] };
  const { summary, items, trend, chart } = report('7d',
    [product, { ...product, id: 'b', stockKg: 0 }, { ...product, id: 'c', archivedAt: '2025-12-01' }],
    [tx, { ...tx, status: 'Pending', amount: 82 }, { ...tx, status: 'Refunded' }, { ...tx, branchName: 'West' }]);
  assert.match(summary, /Rice &amp; Feed/);
  assert.match(summary, /Dec 27, 2025 – Jan 2, 2026/);
  assert.match(summary, /SUM\(Trend!D8:D14\)<\/x:f><x:v>95</);
  assert.match(summary, /r="F8"[^>]*><x:v>82</);
  assert.match(summary, /SUM\(Products!H8:H10\)<\/x:f><x:v>100</);
  assert.match(items, /autoFilter ref="B7:K10"/);
  assert.match(items, /sqref="K8:K10"/);
  assert.match(items, /state="frozen"/);
  assert.match(items, />0001</);
  assert.match(items, />=A1 &amp; &lt;rice&gt;</);
  assert.doesNotMatch(items, /<x:f>/);
  for (const status of ['Low stock', 'Out of stock', 'Inactive']) assert.ok(items.includes('>' + status + '<'));
  assert.match(trend, /r="D14"[^>]*><x:v>95</);
  assert.match(chart, /\$D\$8:\$D\$14/);
  assert.match(chart, /<c:pt idx="6"><c:v>95</);
});

test('empty reports have valid ranges, cached averages and chart points for every interval', () => {
  for (const [period, count] of [['today', 24], ['7d', 7], ['30d', 30]]) {
    const { summary, items, trend, chart } = report(period);
    assert.ok(summary.includes('SUM(Products!H8:H8)'));
    assert.ok(summary.includes('IFERROR(B8/C8,"n.a.")</x:f><x:v>n.a.</x:v>'));
    assert.doesNotMatch(items, /<x:row r="8"/);
    assert.equal(trend.match(/<x:f>IFERROR/g).length, count);
    assert.equal(chart.match(/<c:pt idx=/g).length, count * 2);
    assert.ok(chart.includes('$D$8:$D$' + (count + 7)));
  }
});

