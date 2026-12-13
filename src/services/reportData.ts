import type { ChartPeriod } from '../types/dashboard';
import type { PosStoreState } from '../types/pos';
import type { periodSales } from './salesMetrics';

// Both export formats use the same local dates, product ordering and stock thresholds.
export function reportData(store: PosStoreState, period: ChartPeriod, sales: ReturnType<typeof periodSales>, now: Date) {
  const { series, byProduct, unpaid } = sales;
  const hourly = period === 'today';
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (hourly ? 0 : series.length - 1));
  const date = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const dates = hourly ? date(now) : `${date(start)} – ${date(now)}`;
  const counts = { 'In stock': 0, 'Low stock': 0, 'Out of stock': 0, Inactive: 0 };
  let lineSales = 0;
  let sold = 0;
  const products = store.products.map(p => {
    const status = !p.active || p.archivedAt ? 'Inactive' : p.stockKg <= 0 ? 'Out of stock'
      : p.stockKg <= p.reorderPointKg ? 'Low stock' : 'In stock';
    counts[status]++;
    const item = byProduct.get(p.id);
    lineSales += item?.revenue ?? 0;
    if (item && item.kg > 0) sold++;
    return [p.sku, p.name, p.category, p.subcategory ?? '', p.retailUnit,
      item?.kg ?? 0, item?.revenue ?? 0, p.stockKg, p.reorderPointKg, status] as const;
  });
  const total = series.reduce((sum, d) => sum + d.totalSales, 0);
  const receipts = sales.completed.length;
  const stockTime = `${date(now)} ${now.toLocaleTimeString('en-US')}`;
  return { hourly, start, dates, stockTime, series, counts, products, total, receipts, lineSales, sold, unpaid };
}
