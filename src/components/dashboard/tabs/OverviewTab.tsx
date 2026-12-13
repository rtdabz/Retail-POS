import { AlertTriangle, ArrowRight, Banknote, Scale } from 'lucide-react';
import { lazy, useEffect } from 'react';
import { usePosStore } from '../../../hooks/usePosStore';
import type { DashboardOverviewPayload } from '../../../services/dashboardService';
import type { DashboardTabId } from '../../../types/dashboard';
import { ProgressBar, SegmentedProgress } from '../../progress';
import { ChartSkeleton } from '../../skeletons';
import { LazyBoundary } from '../../ui/LazyBoundary';
import { SkeletonListCard } from '../../ui/skeleton';
import { SummaryCards } from '../SummaryCards';

const loadSalesChart = () =>
  import('../SalesChart').then((m) => ({ default: m.SalesChart }));
const loadTopProducts = () =>
  import('../TopProducts').then((m) => ({ default: m.TopProducts }));

const LazySalesChart = lazy(loadSalesChart);
const LazyTopProducts = lazy(loadTopProducts);

interface OverviewTabProps {
  data: DashboardOverviewPayload;
  onStockFilter: (filter: 'Low Stock' | 'Out of Stock') => void;
  onSelectTab: (tab: DashboardTabId) => void;
}

const PAYMENT_SEGMENT_STYLE: Record<string, { colorClass: string; dotClass: string }> = {
  Cash: { colorClass: 'bg-[#16A34A]', dotClass: 'bg-[#16A34A]' },
  'Bank Transfer': { colorClass: 'bg-[#15803D]', dotClass: 'bg-[#15803D]' },
  Card: { colorClass: 'bg-[#14532D]', dotClass: 'bg-[#14532D]' },
  'Credit Terms': { colorClass: 'bg-[#64748B]', dotClass: 'bg-[#64748B]' },
};

export function OverviewTab({ data, onSelectTab, onStockFilter }: OverviewTabProps) {
  const store = usePosStore();

  useEffect(() => {
    void loadSalesChart();
    void loadTopProducts();
  }, []);

  const todaySalesNumeric = data.todaySales;

  const criticalCount = data.lowStockAlerts.filter((i) => i.severity === 'Critical').length;
  const outOfStockCount = data.outOfStockItems.length;
  const totalAttentionCount =
    data.lowStockAlerts.length + data.outOfStockItems.length + data.inventoryWarnings.length;

  const paymentSegments = data.paymentBreakdown.map((item) => ({
    id: item.method,
    label: item.method === 'Bank Transfer' ? 'Transfer' : item.method,
    value: item.amount,
    supportingText: `${item.sharePercent}%`,
    ...(PAYMENT_SEGMENT_STYLE[item.method] ?? {}),
  }));

  return (
    <div className="space-y-5">
      {/* 4 Summary KPI Cards */}
      <SummaryCards metrics={data.kpis} />

      {/* Primary Analytics Row: Recharts Sales Chart + Top Selling Products */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <LazyBoundary fallback={<ChartSkeleton variant="area" />}>
            <LazySalesChart />
          </LazyBoundary>
        </div>
        <div className="xl:col-span-4">
          <LazyBoundary
            fallback={<SkeletonListCard rows={5} variant="ranked" headerAction className="h-full" />}
          >
            <LazyTopProducts products={data.topProducts} />
          </LazyBoundary>
        </div>
      </div>

      {/* Compact Business Summary Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Banknote className="h-3.5 w-3.5" />
            </span>
            <div className="text-xs font-medium text-zinc-500">Paid orders today</div>
          </div>

          <div className="mt-3">
            {data.todaySales > 0 ? <SegmentedProgress
              segments={paymentSegments}
              size="sm"
              ariaLabel="Payment mix distribution"
            /> : <p className="text-sm text-slate-500">No paid orders yet</p>}
            <p className="mt-2 text-xs text-slate-600">Unpaid credit today · ₱{data.unpaid.toFixed(2)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                <Scale className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium text-zinc-500">Daily Revenue Goal</span>
            </div>
            <span className="text-[11px] font-medium text-zinc-500 tabular-nums">
              {data.soldSummary} moved
            </span>
          </div>

          <div className="mt-3">
            <ProgressBar
              value={todaySalesNumeric}
              max={store.settings.dailySalesTarget}
              label={`₱${todaySalesNumeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              supportingText={`/ ₱${store.settings.dailySalesTarget.toLocaleString('en-US')} target`}
              showPercent
              animateCounter
              size="md"
              tone="brand"
            />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                totalAttentionCount > 0
                  ? 'bg-amber-50 text-[#D97706]'
                  : 'bg-[#DCFCE7] text-[#15803D]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#64748B]">Attention Queue</div>
              <div className="mt-1 text-sm font-semibold text-[#1F2937] tabular-nums">
                <button className="underline underline-offset-4" onClick={() => onStockFilter('Out of Stock')}>{outOfStockCount} out of stock</button>
                {' · '}
                <button className="underline underline-offset-4" onClick={() => onStockFilter('Low Stock')}>{data.lowStockAlerts.length} low ({criticalCount} critical)</button>
              </div>
              <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                {totalAttentionCount} total alerts awaiting review
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('attentions')}
            className="inline-flex shrink-0 items-center gap-1 self-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#15803D] transition-colors hover:bg-[#F0FDF4] active:scale-[0.985] cursor-pointer"
          >
            Review
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
