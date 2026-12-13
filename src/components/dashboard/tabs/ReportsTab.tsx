import { stockSummary } from '../../../utils/unitConversion';
import { periodSales } from '../../../services/salesMetrics';
import { ArrowUpRight } from 'lucide-react';
import { useAllRecords } from '../../../hooks/usePosStore';
import type { DashboardOverviewPayload } from '../../../services/dashboardService';
import type { NavItemId } from '../../../types/dashboard';
import {
  CATEGORY_PALETTE,
  CHART_COLORS,
  formatCurrency,
  formatCurrencyCompact,
} from '../../analytics';
import {
  BarChart,
  ChartContainer,
  ChartLegend,
  ComposedChart,
  DonutChart,
} from '../../charts';
import { CircularProgress, GoalProgress, ProgressBar, ProgressGroup } from '../../progress';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/Card';

interface ReportsTabProps {
  data: DashboardOverviewPayload;
  onNavigate: (id: NavItemId) => void;
}

export function ReportsTab({ data, onNavigate }: ReportsTabProps) {
  const store = useAllRecords();
  const todaySalesNumeric = data.todaySales;
  const month = periodSales(store, '30d').completed;
  const inventoryValue = store.products.reduce(
    (s, p) => s + (p.stockKg / (p.sackWeightKg || 1)) * p.wholesalePrice,
    0
  );
  const activeProducts = store.products.filter(p => p.active && !p.archivedAt);
  const healthySkus = activeProducts.filter((p) => p.stockKg > p.reorderPointKg).length;
  const healthyRatio =
    activeProducts.length > 0 ? (healthySkus / activeProducts.length) * 100 : 100;

  const donutData = data.categoryReport.map((cat, idx) => ({
    name: cat.category.split(' (')[0],
    value: cat.revenueToday,
    color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    supportingText: `${formatCurrency(cat.revenueToday, 0)} (${cat.sharePercent}%)`,
  }));

  const paymentChartData = data.paymentBreakdown.map((item) => ({
    method: item.method === 'Bank Transfer' ? 'Transfer' : item.method,
    amount: item.amount,
    count: item.count,
  }));

  const categoryProgressItems = data.categoryReport.map((cat, idx) => ({
    id: cat.category,
    label: cat.category,
    value: cat.sharePercent,
    max: 100,
    supportingText: `${cat.skus} SKUs · ${cat.stockSummary}`,
    showPercent: true,
    tone: (idx === 0 ? 'brand' : idx === 1 ? 'success' : 'neutral') as
      | 'brand'
      | 'success'
      | 'neutral',
  }));

  const productBarData = data.topProducts.map((p) => ({
    name: p.name.split(' ').slice(0, 2).join(' '),
    revenue: p.revenue,
    unitsSold: p.unitsSold,
  }));

  return (
    <div className="space-y-5">
      {/* Top Analytical KPI, Goal & Circular Health Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="text-xs font-medium text-zinc-500">30-Day Gross Revenue</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
            {formatCurrency(month.reduce((sum, tx) => sum + tx.amount, 0))}
          </div>
          <div className="mt-1.5 text-[11.5px] text-zinc-500 tabular-nums">
            {month.length} completed receipts
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="text-xs font-medium text-zinc-500">Inventory Stock Value</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
            {formatCurrency(inventoryValue)}
          </div>
          <div className="mt-1.5 text-[11.5px] text-zinc-500 tabular-nums">
            {stockSummary(store.products)} across {store.products.length} SKUs
          </div>
        </div>

        <GoalProgress
          title="Daily Sales Target"
          achieved={todaySalesNumeric}
          target={store.settings.dailySalesTarget}
          formatValue={(v) => formatCurrency(v, 0)}
        />

        <div className="flex items-center justify-between rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <CircularProgress
            value={healthyRatio}
            max={100}
            size="md"
            tone={healthyRatio >= 80 ? 'brand' : 'warning'}
            label="Stock Health Coverage"
            sublabel={`${healthySkus} of ${activeProducts.length} active SKUs healthy`}
          />
          <Badge variant={healthyRatio >= 80 ? 'success' : 'warning'}>
            {healthyRatio >= 80 ? 'Healthy' : 'Attention'}
          </Badge>
        </div>
      </div>

      {/* Primary Recharts Visualization Row: Donut Chart + Composed Payment Chart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <ChartContainer
            title="Category Revenue Distribution"
            description="Today's sales contribution by product category"
            height={210}
            headerAction={
              <Button size="sm" variant="ghost" onClick={() => onNavigate('reports')}>
                Full Reports
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            }
          >
            <DonutChart
              data={donutData}
              height={200}
              centerValue={formatCurrency(donutData.reduce((sum, item) => sum + item.value, 0), 0)}
              centerLabel="Before VAT"
              valueFormatter={(v) => formatCurrency(v)}
            />
          </ChartContainer>
        </div>

        <div className="xl:col-span-6">
          <ChartContainer
            title="Transaction & Payment Breakdown"
            description="Paid receipts by payment method today"
            height={210}
            legend={
              <ChartLegend
                items={[
                  { key: 'amount', label: 'Amount', color: CHART_COLORS.brand },
                  { key: 'count', label: 'Receipts', color: CHART_COLORS.slate },
                ]}
              />
            }
            headerAction={
              <Button size="sm" variant="ghost" onClick={() => onNavigate('sales-history')}>
                Sales History
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            }
          >
            <ComposedChart
              data={paymentChartData}
              xKey="method"
              barKey="amount"
              barName="Amount"
              lineKey="count"
              lineName="Receipts"
              height={210}
              leftAxisFormatter={formatCurrencyCompact}
              rightAxisFormatter={(v) => String(Math.round(v))}
              tooltipValueFormatter={(val, name) =>
                name === 'Amount' ? formatCurrency(val) : `${val} receipts`
              }
            />
          </ChartContainer>
        </div>
      </div>

      {/* Secondary Analytics Row: Category Inventory ProgressGroup + Top Product BarChart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <Card className="flex h-full flex-col">
            <CardHeader>
              <div>
                <CardTitle>Inventory Capacity &amp; Share</CardTitle>
                <CardDescription>Stock units and revenue mix per category</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('inventory')}>
                Inventory
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1">
              <ProgressGroup items={categoryProgressItems} animateCounter />
            </CardContent>
          </Card>
        </div>

        <div className="xl:col-span-7">
          <ChartContainer
            title="Top Product Revenue Comparison"
            description="Daily revenue across top-selling products"
            height={220}
            headerAction={
              <Button size="sm" variant="ghost" onClick={() => onNavigate('products')}>
                Products
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            }
          >
            <BarChart
              data={productBarData}
              xKey="name"
              height={220}
              yAxisFormatter={formatCurrencyCompact}
              tooltipValueFormatter={(v) => formatCurrency(v)}
              series={[{ dataKey: 'revenue', name: 'Revenue', color: CHART_COLORS.brand }]}
            />
          </ChartContainer>
        </div>
      </div>

      {/* Product Performance Summary Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Product Performance Summary</CardTitle>
            <CardDescription>Unit velocity, gross sales, and remaining stock cover</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => onNavigate('products')}>
            Manage Products
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                <th className="py-2.5 pl-5 pr-3">Product &amp; SKU</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Velocity Share</th>
                <th className="px-3 py-2.5 text-right">Units Sold</th>
                <th className="px-3 py-2.5 text-right">Revenue</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Stock Cover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
              {data.topProducts.map((prod) => (
                <tr key={prod.id} className="transition-colors hover:bg-[#F0FDF4]">
                  <td className="py-3 pl-5 pr-3">
                    <div className="font-medium text-zinc-900">{prod.name}</div>
                    <div className="text-[11px] text-zinc-500">
                      {prod.sku} · {prod.packSize}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                      {prod.category}
                    </Badge>
                  </td>
                  <td className="w-40 px-3 py-3">
                    <ProgressBar
                      value={prod.sharePercent}
                      max={100}
                      size="sm"
                      tone={prod.category === 'Rice' ? 'brand' : 'neutral'}
                      ariaLabel={`${prod.name} velocity share`}
                    />
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-zinc-900 tabular-nums">
                    {prod.unitsSold}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(prod.revenue)}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right">
                    <Badge variant={prod.stockRemaining <= 15 ? 'warning' : 'success'} dot>
                      {prod.stockRemaining} left
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
