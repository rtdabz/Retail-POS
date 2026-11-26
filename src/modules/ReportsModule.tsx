import { Download } from 'lucide-react';
import { useState } from 'react';
import {
  CATEGORY_PALETTE,
  CHART_COLORS,
  formatCurrency,
  formatCurrencyCompact,
} from '../components/analytics';
import {
  AreaChart,
  BarChart,
  ChartContainer,
  ChartLegend,
  ComposedChart,
  DonutChart,
} from '../components/charts';
import { CircularProgress, GoalProgress, ProgressBar, ProgressGroup } from '../components/progress';
import { ReportsSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { SALES_SERIES } from '../data/mockData';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { buildDashboardOverview } from '../services/posStore';
import type { ChartPeriod } from '../types/dashboard';

interface ReportsModuleProps {
  onNotify?: (message: string) => void;
}

const PERIOD_OPTIONS: { id: ChartPeriod; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
];

export default function ReportsModule({ onNotify }: ReportsModuleProps) {
  const store = usePosStore();
  const [period, setPeriod] = useState<ChartPeriod>('7d');

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-reports',
    fetcher: (signal) => fetchModuleBootstrap('reports', signal),
    keepPreviousData: true,
  });

  const overview = buildDashboardOverview(store);
  const series = SALES_SERIES[period];
  const periodRevenue = series.reduce((s, d) => s + d.totalSales, 0);
  const periodTx = series.reduce((s, d) => s + d.transactions, 0);

  const inventoryValue = store.products.reduce(
    (s, p) => s + (p.stockKg / (p.sackWeightKg || 1)) * p.wholesalePrice,
    0
  );
  const healthySkus = store.products.filter((p) => p.stockKg > p.reorderPointKg).length;
  const healthyRatio =
    store.products.length > 0 ? (healthySkus / store.products.length) * 100 : 100;

  const todaySalesAmount = Number(
    overview.kpis[0]?.value.replace(/[$,]/g, '') ?? 0
  );

  const donutData = overview.categoryReport.map((cat, idx) => ({
    name: cat.category.split(' (')[0],
    value: cat.revenueToday,
    color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    supportingText: `${formatCurrency(cat.revenueToday, 0)} (${cat.sharePercent}%)`,
  }));

  const paymentData = overview.paymentBreakdown.map((p) => ({
    method: p.method === 'Bank Transfer' ? 'Transfer' : p.method,
    amount: p.amount,
    count: p.count,
  }));

  const productBarData = overview.topProducts.map((p) => ({
    name: p.name.split(' ').slice(0, 2).join(' '),
    revenue: p.revenue,
  }));

  const handleExportCsv = () => {
    const header = 'SKU,Product,Category,Sold Today (kg),Revenue,Stock Remaining (kg)';
    const rows = store.products.map(
      (p) =>
        `${p.sku},"${p.name}",${p.category},${p.soldKgToday},${p.revenueToday.toFixed(2)},${p.stockKg}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rice-feeds-report-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${period} analytics report CSV.`);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<ReportsSkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            options={PERIOD_OPTIONS}
            value={period}
            onChange={setPeriod}
            ariaLabel="Report period"
          />

          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV Report
          </Button>
        </div>

        {/* 4 Analytical Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Period Gross Revenue</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-900 tabular-nums">
              {formatCurrency(periodRevenue)}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500 tabular-nums">
              {periodTx.toLocaleString()} completed orders
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Wholesale Inventory Value</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-900 tabular-nums">
              {formatCurrency(inventoryValue)}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              Cost-basis stock valuation across warehouse
            </div>
          </div>

          <GoalProgress
            title="Daily Revenue Goal"
            achieved={todaySalesAmount}
            target={store.settings.dailySalesTarget}
            formatValue={(v) => formatCurrency(v, 0)}
          />

          <div className="flex items-center justify-between rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <CircularProgress
              value={healthyRatio}
              max={100}
              size="md"
              tone={healthyRatio >= 80 ? 'brand' : 'warning'}
              label="Healthy SKU Ratio"
              sublabel={`${healthySkus} of ${store.products.length} SKUs`}
            />
            <Badge variant={healthyRatio >= 80 ? 'success' : 'warning'}>
              {healthyRatio >= 80 ? 'Optimal' : 'Attention'}
            </Badge>
          </div>
        </div>

        {/* Trend Area Chart + Category Donut */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <ChartContainer
              title="Revenue & Rice Velocity Trend"
              description="Gross store sales compared with rice staple revenue"
              height={220}
              legend={
                <ChartLegend
                  items={[
                    { key: 'total', label: 'Total Sales', color: CHART_COLORS.brand },
                    { key: 'rice', label: 'Rice Sales', color: CHART_COLORS.brandSoft, dashed: true },
                  ]}
                />
              }
            >
              <AreaChart
                data={series}
                xKey="label"
                height={220}
                yAxisFormatter={formatCurrencyCompact}
                tooltipValueFormatter={(v) => formatCurrency(v)}
                series={[
                  { dataKey: 'totalSales', name: 'Total Sales', color: CHART_COLORS.brand },
                  {
                    dataKey: 'riceSales',
                    name: 'Rice Sales',
                    color: CHART_COLORS.brandSoft,
                    dashed: true,
                    showArea: false,
                  },
                ]}
              />
            </ChartContainer>
          </div>

          <div className="xl:col-span-5">
            <ChartContainer
              title="Category Revenue Mix"
              description="Rice vs. animal & aqua feeds today"
              height={220}
            >
              <DonutChart
                data={donutData}
                height={200}
                centerValue={formatCurrency(todaySalesAmount, 0)}
                centerLabel="Today"
                valueFormatter={(v) => formatCurrency(v)}
              />
            </ChartContainer>
          </div>
        </div>

        {/* Payment ComposedChart + Product Revenue BarChart */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <ChartContainer
              title="Payment Tender & Volume"
              description="Settlement totals vs. transaction counts"
              height={215}
              legend={
                <ChartLegend
                  items={[
                    { key: 'amount', label: 'Amount', color: CHART_COLORS.brand },
                    { key: 'count', label: 'Receipts', color: CHART_COLORS.slate },
                  ]}
                />
              }
            >
              <ComposedChart
                data={paymentData}
                xKey="method"
                barKey="amount"
                barName="Amount"
                lineKey="count"
                lineName="Receipts"
                height={215}
                leftAxisFormatter={formatCurrencyCompact}
                tooltipValueFormatter={(val, name) =>
                  name === 'Amount' ? formatCurrency(val) : `${val} receipts`
                }
              />
            </ChartContainer>
          </div>

          <div className="xl:col-span-6">
            <ChartContainer
              title="Top Product Revenue"
              description="Daily sales revenue by top-moving SKU"
              height={215}
            >
              <BarChart
                data={productBarData}
                xKey="name"
                height={215}
                yAxisFormatter={formatCurrencyCompact}
                tooltipValueFormatter={(v) => formatCurrency(v)}
                series={[{ dataKey: 'revenue', name: 'Revenue', color: CHART_COLORS.brand }]}
              />
            </ChartContainer>
          </div>
        </div>

        {/* Category Progress & Top SKU Table */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-4">
            <Card className="h-full">
              <CardHeader>
                <div>
                  <CardTitle>Category Contribution</CardTitle>
                  <CardDescription>Today&apos;s share by product line</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <ProgressGroup
                  animateCounter
                  items={overview.categoryReport.map((c, idx) => ({
                    id: c.category,
                    label: c.category,
                    value: c.sharePercent,
                    max: 100,
                    supportingText: `${c.skus} SKUs · ${c.stockUnits} units`,
                    showPercent: true,
                    tone: idx === 0 ? 'brand' : 'neutral',
                  }))}
                />
              </CardContent>
            </Card>
          </div>

          <div className="xl:col-span-8">
            <Card className="overflow-hidden">
              <CardHeader>
                <div>
                  <CardTitle>SKU Performance Breakdown</CardTitle>
                  <CardDescription>Live sales velocity and remaining warehouse cover</CardDescription>
                </div>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                      <th className="py-2.5 pl-5 pr-3">Product</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Share</th>
                      <th className="px-3 py-2.5 text-right">Units</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                    {overview.topProducts.map((p) => (
                      <tr key={p.id} className="transition-colors hover:bg-[#F0FDF4]">
                        <td className="py-2.5 pl-5 pr-3 font-medium text-zinc-900">{p.name}</td>
                        <td className="px-3 py-2.5">
                          <Badge variant={p.category === 'Rice' ? 'brand' : 'neutral'}>
                            {p.category}
                          </Badge>
                        </td>
                        <td className="w-36 px-3 py-2.5">
                          <ProgressBar value={p.sharePercent} max={100} size="sm" />
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{p.unitsSold}</td>
                        <td className="py-2.5 pl-3 pr-5 text-right font-semibold text-zinc-900 tabular-nums">
                          {formatCurrency(p.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AsyncStateBoundary>
  );
}
