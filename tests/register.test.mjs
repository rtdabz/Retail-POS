import { createServer } from 'vite';
import assert from 'node:assert/strict';
import test from 'node:test';
import { presetsFor, units } from '../src/data/units.ts';
import { getAvailableSellingUnits } from '../src/utils/unitConversion.ts';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
});
const { buildDashboardOverview } = await server.ssrLoadModule('/src/services/posStore.ts');
const { periodSales } = await server.ssrLoadModule('/src/services/salesMetrics.ts');
const { readDrafts, saveDrafts } = await server.ssrLoadModule('/src/services/orderDrafts.ts');
const { createEngine } = await server.ssrLoadModule('/src/services/storeEngine.ts');
const { POS_SEED_STATE } = await server.ssrLoadModule('/src/data/posSeedData.ts');
const posStore = createEngine(POS_SEED_STATE, { id: 'test', name: 'Tester' });
await server.close();

const store = posStore.getState();
const product = store.products.find(p => p.active && p.stockKg > 1);
const cart = [{ productId: product.id, sellingType: 'Retail', quantity: 1 }];
const draft = { customerId: 'cust-walkin', sellingMode: 'Retail', cart };

test('cashier stock lookup and checkout count only complete packs', () => {
  const packs = (stockKg, sackWeightKg) => getAvailableSellingUnits({stockKg, sackWeightKg}, 'Wholesale');
  assert.equal(packs(2500, 25), 100);
  assert.equal(packs(49.99, 25), 1);
  assert.equal(packs(0.3, 0.1), 3);
  assert.equal(packs(0, 25), 0);
});

test('partial delivery posts only delivered packs and rejects stale or excessive counts', () => {
  const engine = createEngine(store, { id: 'owner', name: 'Owner' });
  const other = store.products.find(p => p.id !== product.id);
  const po = engine.createPurchaseOrder({
    supplierId: store.suppliers[0].id, expectedDate: '2026-12-15',
    lines: [product, other].map(p => ({ productId: p.id, orderedQty: 10, unitCost: 25 })),
  });
  const order = () => engine.getState().purchaseOrders.find(p => p.id === po.id);
  const stock = p => engine.getState().products.find(item => item.id === p.id).stockKg;
  const initial = engine.getState();
  for (const invalid of [[0, 0], [1], [1, 11], [-1, 1], [1, 0.5]]) {
    assert.throws(() => engine.receivePurchaseOrder(po.id, invalid));
    assert.equal(engine.getState(), initial);
  }
  engine.receivePurchaseOrder(po.id, [2, 0], [0, 0]);
  assert.equal(order().status, 'Partial');
  assert.equal(stock(product), product.stockKg + 2 * product.sackWeightKg);
  assert.equal(stock(other), other.stockKg);
  assert.equal(engine.getState().stockMovements.length, initial.stockMovements.length + 1);
  assert.throws(() => engine.receivePurchaseOrder(po.id, [2, 0], [0, 0]), /changed/);
  assert.throws(() => engine.receivePurchaseOrder(po.id, [9, 0]), /remaining/);
  engine.receivePurchaseOrder(po.id, [8, 10], [2, 0]);
  assert.equal(order().status, 'Received');
  assert.equal(stock(product), product.stockKg + 10 * product.sackWeightKg);
  assert.equal(stock(other), other.stockKg + 10 * other.sackWeightKg);
  assert.throws(() => engine.receivePurchaseOrder(po.id), /no longer open/);
});

test('stock count accepts explicit zero and rejects stale or invalid adjustments', () => {
  const engine = createEngine(store, { id: 'owner', name: 'Owner' });
  const input = { productId: product.id, mode: 'deduct', quantity: 1, reason: 'Damage', expectedStock: product.stockKg };
  const initial = engine.getState();
  for (const patch of [{ quantity: 0 }, { reason: '  ' }, { quantity: product.stockKg + 1 },
    { unit: 'wholesale', quantity: 0.5 }, { expectedStock: 0 }, { mode: 'set', quantity: NaN }]) {
    assert.throws(() => engine.adjustStock({ ...input, ...patch }));
    assert.equal(engine.getState(), initial);
  }
  engine.adjustStock({ ...input, mode: 'set', quantity: 0, reason: 'Physical count' });
  assert.equal(engine.getState().stockMovements[0].newStock, 0);
  assert.equal(engine.getState().stockMovements[0].quantityDelta, -product.stockKg);
});

test('period breakdowns include yesterday and inactive SKUs stay out of stock alerts', () => {
  const now = new Date(2026, 11, 13, 12);
  const engine = createEngine(store, { id: 'owner', name: 'Owner' });
  const tx = engine.completeSale({ customerId: draft.customerId, items: cart, paymentMethod: 'Cash', amountTendered: 10000 });
  const state = { ...store, products: [{ ...product, active: false, stockKg: 0 }],
    transactions: [{ ...tx, soldAt: new Date(2026, 11, 12, 12).toISOString() }] };
  const day = buildDashboardOverview(state, periodSales(state, 'today', now));
  const week = buildDashboardOverview(state, periodSales(state, '7d', now));
  assert.deepEqual(day.topProducts, []);
  assert.deepEqual(week.outOfStockItems, []);
  assert.equal(week.topProducts[0].revenue, tx.lines[0].lineTotal);
  assert.equal(week.categoryReport.reduce((s, c) => s + c.revenueToday, 0), tx.lines[0].lineTotal);
  assert.equal(week.paymentBreakdown.find(p => p.method === 'Cash').amount, tx.amount);
});

test('archiving keeps sale totals and refunds restore stock under the same product ID', () => {
  const engine = createEngine({ ...store, transactions: [], purchaseOrders: [] }, {id: 'owner', name: 'Owner'});
  const sale = engine.completeSale({customerId: draft.customerId, items: cart, paymentMethod: 'Cash', amountTendered: 10000});
  engine.setArchived('products', product.id, true);
  const overview = buildDashboardOverview(engine.getState());
  assert.equal(overview.todaySales, sale.amount);
  assert.equal(overview.topProducts[0].id, product.id);
  assert.throws(() => engine.addProduct(product), /archived/);
  engine.refundTransaction(sale.id);
  const item = () => engine.getState().products.find(p => p.id === product.id);
  assert.equal(item().stockKg, product.stockKg);
  assert.ok(item().archivedAt);
  engine.setArchived('products', product.id, false);
  assert.equal(item().archivedAt, undefined);
  assert.equal(item().active, product.active);
});

test('packaging defaults map each category to its base unit and capacity', () => {
  assert.equal(units.length, 19);
  for (const [category, base, capacities] of [
    ['Rice', 'kg', [25, 50, 5, 10]],
    ['Beverages', 'bottle', [12, 24]],
    ['Food & Grocery', 'pc', [24, 48]],
    ['Dairy & Eggs', 'pc', [30, 12]],
    ['Snacks & Sweets', 'pack', [12, 24]],
  ]) {
    const presets = presetsFor(category);
    assert.ok(presets.every(p => p.retailUnit === base));
    assert.deepEqual(presets.map(p => Number(p.sackWeightKg)), capacities);
  }
});

test('cases and loose bottles share stock across sales, refunds and receiving', () => {
  const engine = createEngine({ ...store, transactions: [] }, { id: 'test', name: 'Tester' });
  const preset = presetsFor('Beverages')[1];
  const water = engine.addProduct({ ...product, ...preset, name: 'Water', category: 'Beverages',
    subcategory: 'Bottled Water', stockKg: 48, sackWeightKg: 24, retailPrice: 20, wholesalePrice: 400 });
  const stock = () => engine.getState().products.find(p => p.id === water.id).stockKg;
  const sell = items => engine.completeSale({ customerId: draft.customerId, items,
    paymentMethod: 'Cash', amountTendered: 10000 });
  const bottle = { productId: water.id, sellingType: 'Retail', quantity: 1 };
  assert.throws(() => sell([{ ...bottle, quantity: 0.5 }]), /whole number/);
  assert.throws(() => engine.updateProduct(water.id, { retailUnit: 'kg' }), /stock unit/);
  const sale = sell([bottle, { ...bottle, sellingType: 'Wholesale' }, ...cart]);
  assert.equal(stock(), 23);
  assert.equal(sale.totalWeightKg, 1);
  assert.equal(sale.lines[1].baseUnit, 'bottle');
  assert.equal(sale.lines[1].lineTotal, 400);
  assert.equal(buildDashboardOverview(engine.getState()).soldSummary, '25 bottles · 1 kg');
  engine.refundTransaction(sale.id);
  assert.equal(stock(), 48);
  const po = engine.createPurchaseOrder({ supplierId: store.suppliers[0].id, expectedDate: '2026-12-14',
    lines: [{ productId: water.id, orderedQty: 2, unitCost: 300 }] });
  engine.updateProduct(water.id, { sackWeightKg: 12, packSize: '12-bottle case' });
  engine.receivePurchaseOrder(po.id);
  assert.equal(stock(), 96);
  assert.equal(engine.getState().stockMovements[0].unit, 'bottle');
});

test('catalog validates subcategories and reports grocery sales', () => {
  const engine = createEngine({ ...store, transactions: [] }, { id: 'test', name: 'Tester' });
  assert.throws(() => engine.addProduct({ ...product, category: 'Feeds' }), /valid product category/);
  const item = engine.addProduct({ ...product, category: 'Beverages', subcategory: 'Coffee' });
  assert.equal(item.subcategory, 'Coffee');
  assert.throws(() => engine.updateProduct(item.id, { category: 'Rice' }), /subcategory/);
  const sale = engine.completeSale({ customerId: draft.customerId,
    items: [{ ...cart[0], productId: item.id }], paymentMethod: 'Cash', amountTendered: 10000 });
  const report = buildDashboardOverview(engine.getState()).categoryReport;
  assert.deepEqual(report.map(c => c.category),
    ['Rice', 'Food & Grocery', 'Beverages', 'Snacks & Sweets', 'Dairy & Eggs']);
  const beverages = report.find(c => c.category === 'Beverages');
  assert.equal(beverages.revenueToday, sale.lines[0].lineTotal);
  assert.equal(beverages.sharePercent, 100);
  engine.updateProduct(item.id, { category: 'Dairy & Eggs', subcategory: '' });
  assert.equal(engine.getState().products.find(p => p.id === item.id).subcategory, undefined);
});

test('recovery isolates operators and keeps held orders separate', () => {
  saveDrafts('register-A/operator-1', { active: draft, held: [draft] });
  assert.equal(readDrafts('register-A/operator-1').active, draft);
  assert.equal(readDrafts('register-A/operator-2').active, undefined);
  saveDrafts('register-A/operator-1', { held: [draft] });
  assert.deepEqual(readDrafts('register-A/operator-1'), { held: [draft] });
});

test('invalid payments do not change stock or receipts', () => {
  const input = { customerId: draft.customerId, items: cart, paymentMethod: 'Cash', amountTendered: 0 };
  for (const invalid of [{}, { amountTendered: NaN }, { paymentMethod: 'Credit Terms' },
      { customerId: 'missing' }, { items: [] }, { amountTendered: 999.999 }]) {
    assert.throws(() => posStore.completeSale({ ...input, ...invalid }));
    assert.equal(posStore.getState(), store);
  }
});

test('paid sale reconciles to today, line totals and the chart', () => {
  const tx = posStore.completeSale({ customerId: draft.customerId, items: cart,
    paymentMethod: 'Cash', amountTendered: 10000 });
  const state = { ...posStore.getState(), transactions: [tx] };
  const overview = buildDashboardOverview(state);
  assert.equal(overview.todaySales, tx.amount);
  assert.equal(overview.topProducts[0].revenue, tx.lines[0].lineTotal);
  assert.equal(overview.totalWeightKg, 1);
  assert.equal(overview.paymentBreakdown.reduce((n, item) => n + item.amount, 0), tx.amount);
  assert.equal(periodSales(state, 'today').series.reduce((n, item) => n + item.totalSales, 0), tx.amount);
});

test('day boundaries, legacy dates, other branches, refunds and unpaid credit', () => {
  const now = new Date(2026, 11, 13, 12);
  const tx = { ...store.transactions[0], status: 'Completed', amount: 123,
    registerId: store.settings.registerId, transactionDate: 'Dec 13, 2026', timestamp: '12:15 AM' };
  const state = { ...store, transactions: [tx, { ...tx, transactionDate: 'Dec 12, 2026' },
    { ...tx, status: 'Refunded' }, { ...tx, status: 'Pending' }, { ...tx, branchName: 'Other' }] };
  const today = periodSales(state, 'today', now);
  assert.equal(today.series[0].totalSales, 123);
  assert.equal(today.unpaid, 123);
  assert.equal(today.completed.length, 1);
  assert.equal(periodSales(state, '7d', now).completed.length, 2);
  const empty = buildDashboardOverview({ ...store, transactions: [] });
  assert.equal(empty.todaySales, 0);
  assert.deepEqual(empty.topProducts, []);
  assert.ok(empty.paymentBreakdown.every(m => m.amount === 0 && m.count === 0));
});
