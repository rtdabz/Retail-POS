import { remainingSale } from './returns.ts';
import type { ChartPeriod, SalesDataPoint } from '../types/dashboard';
import type { PosStoreState, PosTransaction } from '../types/pos';

// Local calendar dates match the register clock used on receipts.
function dayKey(d: Date) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
}

export function transactionTime(tx: PosTransaction) {
  if (tx.soldAt) return new Date(tx.soldAt);
  // Older receipts stored the display date and 12-hour clock separately.
  return new Date(tx.transactionDate ? tx.transactionDate + ' ' + tx.timestamp : NaN);
}

export function periodSales(store: PosStoreState, period: ChartPeriod, now = new Date()) {
  const hourly = period === 'today';
  const count = hourly ? 24 : period === '7d' ? 7 : 30;
  const days = new Map<string, number>();
  const series: SalesDataPoint[] = Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (hourly ? 0 : count - 1 - i));
    days.set(dayKey(d), i);
    const label = hourly ? String(i).padStart(2, '0') + ':00'
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { label, fullLabel: hourly ? d.toLocaleDateString() + ' ' + label : d.toDateString(),
      totalSales: 0, transactions: 0, riceSales: 0 };
  });
  const categories = new Map(store.products.map(p => [p.id, p.category]));
  const byProduct = new Map<string, { revenue: number; kg: number }>();
  const completed: PosTransaction[] = [];
  let unpaid = 0;
  for (const original of store.transactions) {
    const tx = remainingSale(original);
    if (tx.status === 'Refunded') continue;
    if (store.branchId && tx.branchId ? store.branchId !== tx.branchId :
        tx.branchName ? tx.branchName !== store.settings.branchName : tx.registerId !== store.settings.registerId) continue;
    const date = transactionTime(tx);
    const index = days.get(dayKey(date));
    if (index === undefined) continue;
    if (tx.status === 'Pending') {
      unpaid += tx.amount;
      continue;
    }
    completed.push(tx);
    const bucket = series[hourly ? date.getHours() : index];
    bucket.transactions++;
    bucket.totalSales += tx.amount;
    for (const line of tx.lines) {
      const item = byProduct.get(line.productId) ?? { revenue: 0, kg: 0 };
      item.kg += line.weightKg;
      item.revenue += line.lineTotal;
      byProduct.set(line.productId, item);
      const category = categories.get(line.productId);
      if (category === 'Rice') bucket.riceSales += line.lineTotal;
    }
  }
  return { series, completed, byProduct, unpaid };
}
