import { categoryNames } from '../data/categories';
import { periodSales } from './salesMetrics';
import type { PaymentMethod, PosStoreState } from '../types/pos';
import { stockSummary, quantitySummary, roundCurrency, roundKg } from '../utils/unitConversion';
export { posStore } from './workspace';
import type { DashboardOverviewPayload } from './dashboardService';
import type {
  CategoryReportItem,
  KpiMetric,
  LowStockItem,
  OutOfStockItem,
  PaymentBreakdownItem,
  TopProduct,
} from '../types/dashboard';
export function buildDashboardOverview(state: PosStoreState, sales = periodSales(state, 'today')): DashboardOverviewPayload {
  const { completed: activeTransactions, byProduct, unpaid } = sales;
  const todaySales = roundCurrency(activeTransactions.reduce((sum, t) => sum + t.amount, 0));
  const totalTxCount = activeTransactions.length;
  const totalWeightKg = roundKg(activeTransactions.reduce((sum, t) => sum + t.totalWeightKg, 0));

  const soldSummary = quantitySummary(activeTransactions.flatMap(t => t.lines));
  const activeProducts = state.products.filter(p => p.active && !p.archivedAt);
  const outOfStockProducts = activeProducts.filter((p) => p.stockKg <= 0);
  const lowStockProducts = activeProducts.filter(
    (p) => p.stockKg > 0 && p.stockKg <= p.reorderPointKg
  );

  const healthyPct =
    activeProducts.length > 0
      ? (
          ((activeProducts.length - outOfStockProducts.length - lowStockProducts.length) /
            activeProducts.length) *
          100
        ).toFixed(1)
      : '100.0';

  const categoryTotals = new Map(categoryNames.map(category => [
    category, { category, skus: 0, stockUnits: 0, revenueToday: 0 },
  ]));
  let lineRevenue = 0;
  for (const product of state.products) {
    const category = categoryTotals.has(product.category) ? product.category : 'Uncategorized';
    const totals = categoryTotals.get(category) ?? { category, skus: 0, stockUnits: 0, revenueToday: 0 };
    categoryTotals.set(category, totals);
    const revenue = byProduct.get(product.id)?.revenue ?? 0;
    totals.skus++;
    totals.stockUnits += product.stockKg;
    totals.revenueToday += revenue;
    lineRevenue += revenue;
  }
  const categoryReport: CategoryReportItem[] = Array.from(categoryTotals.values(), totals => ({
    ...totals,
    stockUnits: roundKg(totals.stockUnits),
    stockSummary: stockSummary(state.products.filter(p =>
      (categoryNames.includes(p.category) ? p.category : 'Uncategorized') === totals.category)),
    revenueToday: roundCurrency(totals.revenueToday),
    sharePercent: lineRevenue ? Math.round(totals.revenueToday / lineRevenue * 100) : 0,
  }));

  const kpis: KpiMetric[] = [
    {
      id: 'today-sales',
      label: "Today's Sales",
      value: `₱${todaySales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sublabel: `Categories sold today: ${categoryReport.filter(c => c.revenueToday > 0).length}`,
      delta: 'Paid',
      trend: 'neutral',
      tone: 'emerald',
    },
    {
      id: 'total-transactions',
      label: 'Paid orders today',
      value: String(totalTxCount),
      sublabel: `Avg. ticket ₱${(todaySales / Math.max(1, totalTxCount)).toFixed(2)} · ${soldSummary} moved`,
      delta: 'Today',
      trend: 'neutral',
      tone: 'zinc',
    },
    {
      id: 'products-in-stock',
      label: 'Inventory on Hand',
      value: stockSummary(activeProducts),
      sublabel: `Across ${activeProducts.length} active SKUs · ${healthyPct}% healthy`,
      delta: 'On hand',
      trend: 'neutral',
      tone: 'zinc',
    },
    {
      id: 'low-stock-items',
      label: 'Low & Out of Stock',
      value: String(lowStockProducts.length + outOfStockProducts.length),
      sublabel: `${outOfStockProducts.length} out of stock · ${lowStockProducts.length} low`,
      delta:
        lowStockProducts.length + outOfStockProducts.length > 0 ? 'Action needed' : 'Healthy',
      trend: lowStockProducts.length + outOfStockProducts.length > 0 ? 'down' : 'up',
      tone: lowStockProducts.length + outOfStockProducts.length > 0 ? 'amber' : 'emerald',
    },
  ];

  const sortedByRevenue = [...state.products]
    .map((p) => ({
      product: p,
      revenue: byProduct.get(p.id)?.revenue ?? 0,
    }))
    .filter(item => item.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const maxProdRevenue = Math.max(1, sortedByRevenue[0]?.revenue ?? 1);
  const topProducts: TopProduct[] = sortedByRevenue.map(({ product, revenue }) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category,
    packSize: product.packSize,
    unitsSold: roundKg(byProduct.get(product.id)?.kg ?? 0),
    unitLabel: product.retailUnit,
    revenue,
    sharePercent: Math.round((revenue / maxProdRevenue) * 100),
    stockRemaining: product.stockKg,
  }));

  const supplierMap = new Map(state.suppliers.map((s) => [s.id, s.name]));

  const lowStockAlerts: LowStockItem[] = lowStockProducts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    currentStock: p.stockKg,
    reorderPoint: p.reorderPointKg,
    unitLabel: p.retailUnit,
    supplier: supplierMap.get(p.supplierId) ?? 'Primary Supplier',
    severity: p.stockKg <= roundKg(p.reorderPointKg * 0.3) ? 'Critical' : 'Low',
  }));

  const outOfStockItems: OutOfStockItem[] = outOfStockProducts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    reorderPoint: p.reorderPointKg,
    unitLabel: p.retailUnit,
    supplier: supplierMap.get(p.supplierId) ?? 'Primary Supplier',
    lastSold: state.transactions.find(t => t.status !== 'Refunded' && t.lines.some(l => l.productId === p.id))?.transactionDate ?? '—',
  }));

  const methodTotals: Record<PaymentMethod, { count: number; amount: number }> = {
    Cash: { count: 0, amount: 0 },
    'Bank Transfer': { count: 0, amount: 0 },
    Card: { count: 0, amount: 0 },
    'Credit Terms': { count: 0, amount: 0 },
  };

  activeTransactions.forEach((tx) => {
    methodTotals[tx.paymentMethod].count += 1;
    methodTotals[tx.paymentMethod].amount += tx.amount;
  });

  const paymentSum = Math.max(
    1,
    Object.values(methodTotals).reduce((s, m) => s + m.amount, 0)
  );
  const paymentBreakdown: PaymentBreakdownItem[] = (
    ['Cash', 'Bank Transfer', 'Card', 'Credit Terms'] as PaymentMethod[]
  ).map((method) => ({
    method,
    count: methodTotals[method].count,
    amount: Number(methodTotals[method].amount.toFixed(2)),
    sharePercent: Math.round((methodTotals[method].amount / paymentSum) * 100),
  }));

  return {
    todaySales, totalWeightKg, soldSummary, unpaid,
    kpis,
    topProducts,
    recentTransactions: state.transactions.slice(0, 6).map(tx => ({ ...tx, quantitySummary: quantitySummary(tx.lines) })),
    lowStockAlerts,
    outOfStockItems,
    inventoryWarnings: state.warnings,
    paymentBreakdown,
    categoryReport,
    activityLog: state.activities.slice(0, 8),
  };
}
