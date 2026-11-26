import { useMemo, useState } from 'react';
import { useAsyncQuery } from '../../hooks/useAsyncQuery';
import { fetchSalesSeries } from '../../services/dashboardService';
import type { ChartPeriod } from '../../types/dashboard';
import {
  CHART_COLORS,
  formatCurrency,
  formatCurrencyCompact,
  formatQuantity,
} from '../analytics';
import { AreaChart, ChartContainer, ChartLegend, LineChart } from '../charts';
import { ChartSkeleton } from '../skeletons';
import { AsyncStateBoundary } from '../ui/AsyncStateBoundary';
import { SegmentedControl } from '../ui/SegmentedControl';

const PERIOD_OPTIONS: { id: ChartPeriod; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
];

type ChartMetricView = 'revenue' | 'transactions';

const METRIC_OPTIONS: { id: ChartMetricView; label: string }[] = [
  { id: 'revenue', label: 'Revenue' },
  { id: 'transactions', label: 'Orders' },
];

export function SalesChart() {
  const [period, setPeriod] = useState<ChartPeriod>('7d');
  const [metricView, setMetricView] = useState<ChartMetricView>('revenue');

  const { data, status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: `sales-chart-${period}`,
    fetcher: (signal) => fetchSalesSeries(period, signal),
    keepPreviousData: true,
    isEmpty: (series) => series.length === 0,
  });

  const series = data ?? [];

  const stats = useMemo(() => {
    const total = series.reduce((sum, d) => sum + d.totalSales, 0);
    const rice = series.reduce((sum, d) => sum + d.riceSales, 0);
    const feeds = series.reduce((sum, d) => sum + d.feedSales, 0);
    const tx = series.reduce((sum, d) => sum + d.transactions, 0);
    return { total, rice, feeds, tx };
  }, [series]);

  const legendItems =
    metricView === 'revenue'
      ? [
          { key: 'total', label: 'Total Revenue', color: CHART_COLORS.brand },
          { key: 'rice', label: 'Rice Baseline', color: CHART_COLORS.brandSoft, dashed: true },
        ]
      : [{ key: 'orders', label: 'Receipts Count', color: CHART_COLORS.slate }];

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<ChartSkeleton variant="area" />}
      error={error}
      onRetry={refetch}
      emptyTitle="No sales data for this period"
      emptyDescription="Try switching to another timeframe or check back after the next register shift."
    >
      <ChartContainer
        title="Sales Performance"
        description={
          metricView === 'revenue'
            ? 'Gross POS revenue & rice vs. feeds category split'
            : 'Completed register receipts volume across period'
        }
        isRefetching={isRefetching}
        height={225}
        headerAction={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              options={METRIC_OPTIONS}
              value={metricView}
              onChange={setMetricView}
              size="xs"
              ariaLabel="Chart metric"
            />
            <SegmentedControl
              options={PERIOD_OPTIONS}
              value={period}
              onChange={setPeriod}
              ariaLabel="Sales timeframe"
            />
          </div>
        }
        summaryStrip={
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-[11px] font-medium text-zinc-500">Period Revenue</div>
              <div className="mt-0.5 text-lg font-semibold tracking-tight text-zinc-900 tabular-nums">
                {formatCurrency(stats.total)}
              </div>
            </div>
            <div className="h-7 w-px bg-zinc-200/80" />
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Rice Sales
              </div>
              <div className="mt-0.5 text-sm font-semibold text-zinc-800 tabular-nums">
                {formatCurrency(stats.rice, 0)}
                <span className="ml-1 text-[11px] font-normal text-zinc-400">
                  ({stats.total > 0 ? Math.round((stats.rice / stats.total) * 100) : 0}%)
                </span>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <span className="h-2 w-2 rounded-full bg-zinc-400" />
                Feeds Sales
              </div>
              <div className="mt-0.5 text-sm font-semibold text-zinc-800 tabular-nums">
                {formatCurrency(stats.feeds, 0)}
                <span className="ml-1 text-[11px] font-normal text-zinc-400">
                  ({stats.total > 0 ? Math.round((stats.feeds / stats.total) * 100) : 0}%)
                </span>
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-[11px] font-medium text-zinc-500">Receipts</div>
              <div className="mt-0.5 text-sm font-semibold text-zinc-800 tabular-nums">
                {formatQuantity(stats.tx)}
              </div>
            </div>
          </div>
        }
        legend={<ChartLegend items={legendItems} />}
      >
        {metricView === 'revenue' ? (
          <AreaChart
            data={series}
            xKey="label"
            height={225}
            yAxisFormatter={formatCurrencyCompact}
            tooltipValueFormatter={(val) => formatCurrency(val)}
            tooltipLabelFormatter={(lbl, raw) => String(raw?.fullLabel ?? lbl)}
            tooltipFooterRenderer={(raw) => (
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Transactions</span>
                <span className="font-medium text-zinc-800">
                  {String(raw.transactions ?? 0)} receipts
                </span>
              </div>
            )}
            series={[
              {
                dataKey: 'totalSales',
                name: 'Total Sales',
                color: CHART_COLORS.brand,
              },
              {
                dataKey: 'riceSales',
                name: 'Rice Sales',
                color: CHART_COLORS.brandSoft,
                dashed: true,
                showArea: false,
              },
            ]}
          />
        ) : (
          <LineChart
            data={series}
            xKey="label"
            height={225}
            yAxisFormatter={(v) => String(Math.round(v))}
            tooltipValueFormatter={(val) => `${val} receipts`}
            tooltipLabelFormatter={(lbl, raw) => String(raw?.fullLabel ?? lbl)}
            tooltipFooterRenderer={(raw) => (
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Period Revenue</span>
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(Number(raw.totalSales ?? 0))}
                </span>
              </div>
            )}
            series={[
              {
                dataKey: 'transactions',
                name: 'Transactions',
                color: CHART_COLORS.slate,
              },
            ]}
          />
        )}
      </ChartContainer>
    </AsyncStateBoundary>
  );
}
