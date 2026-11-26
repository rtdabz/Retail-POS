import {
  Skeleton,
  SkeletonCard,
  SkeletonChart,
  SkeletonKpiCard,
  SkeletonListCard,
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';
import { ChartSkeleton } from './ChartSkeleton';
import {
  CircularProgressSkeleton,
  GoalProgressSkeleton,
  ProgressBarSkeleton,
  ProgressGroupSkeleton,
  SegmentedProgressSkeleton,
} from './ProgressSkeleton';

const REPORT_BREAKDOWN_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-40', hasSubtext: true },
  { widthClass: 'w-16', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-16', align: 'right' },
];

/** Skeleton matching the Overview tab body (KPIs, Chart, Top Products, Business Summary). */
export function OverviewTabSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading overview tab">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonKpiCard key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <SkeletonChart />
        </div>
        <div className="xl:col-span-4">
          <SkeletonListCard rows={5} variant="ranked" headerAction className="h-full" />
        </div>
      </div>

      {/* Business summary strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SkeletonCard hasHeader={false} contentClassName="space-y-3 p-4">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-7 w-7" radius="lg" />
            <Skeleton className="h-3 w-28" radius="sm" />
          </div>
          <SegmentedProgressSkeleton segments={4} />
        </SkeletonCard>

        <SkeletonCard hasHeader={false} contentClassName="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-7" radius="lg" />
              <Skeleton className="h-3 w-28" radius="sm" />
            </div>
            <Skeleton className="h-3 w-20" radius="sm" />
          </div>
          <ProgressBarSkeleton size="md" />
        </SkeletonCard>

        <SkeletonStatTile />
      </div>
    </div>
  );
}

/** Skeleton matching the Attentions tab (alerts summary, stock health bar, stock warnings). */
export function AttentionsTabSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading attentions tab">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonCard hasHeader={false} contentClassName="space-y-2.5 p-4">
        <Skeleton className="h-3.5 w-44" radius="sm" />
        <SegmentedProgressSkeleton segments={4} />
      </SkeletonCard>

      <SkeletonToolbar leftSlots={2} rightSlots={1} searchWidthClass="w-60" />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <SkeletonListCard rows={6} variant="alert" headerAction showFooter />
        </div>
        <div className="xl:col-span-5">
          <SkeletonListCard rows={4} variant="alert" headerAction />
        </div>
      </div>
    </div>
  );
}

/** Skeleton matching the Dashboard Reports tab (KPI/goal/circular strip, Recharts, table). */
export function ReportsTabSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading dashboard reports">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonKpiCard />
        <SkeletonKpiCard />
        <GoalProgressSkeleton />
        <SkeletonCard hasHeader={false} contentClassName="flex items-center p-4">
          <CircularProgressSkeleton size="md" />
        </SkeletonCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <ChartSkeleton variant="donut" />
        </div>
        <div className="xl:col-span-6">
          <ChartSkeleton variant="composed" showSummaryStrip={false} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <SkeletonCard headerAction contentClassName="p-5">
            <ProgressGroupSkeleton rows={4} />
          </SkeletonCard>
        </div>
        <div className="xl:col-span-7">
          <ChartSkeleton variant="bar" showSummaryStrip={false} />
        </div>
      </div>

      <SkeletonTable
        rows={5}
        columns={REPORT_BREAKDOWN_COLUMNS}
        showHeaderBar
        showFilterPills={false}
      />
    </div>
  );
}

/** Skeleton matching the Dashboard Activity tab (recent transactions + store activity feed). */
export function ActivityTabSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12" role="status" aria-busy="true" aria-label="Loading activity tab">
      <div className="xl:col-span-8">
        <SkeletonTable rows={6} />
      </div>
      <div className="xl:col-span-4">
        <SkeletonCard headerAction className="flex flex-col" contentClassName="divide-y divide-zinc-100 p-0 dark:divide-zinc-800">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3 px-5 py-3">
              <Skeleton className="mt-0.5 h-7 w-7 shrink-0" radius="lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-44" radius="sm" />
                <Skeleton className="h-3 w-32" radius="sm" />
              </div>
              <Skeleton className="h-3 w-12" radius="sm" />
            </div>
          ))}
        </SkeletonCard>
      </div>
    </div>
  );
}

/**
 * Full-page skeleton mirroring the tabbed Dashboard shell
 * (context bar + 4-tab strip + OverviewTabSkeleton).
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading dashboard">
      {/* Top store context & action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Skeleton className="h-5 w-28" radius="md" />
          <Skeleton className="h-3.5 w-64" radius="sm" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24" radius="lg" />
          <Skeleton className="h-8 w-28" radius="lg" />
          <Skeleton className="h-8 w-36" radius="lg" />
        </div>
      </div>

      {/* Dashboard Tab Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-zinc-200/80 pb-2.5">
        <Skeleton className="h-8 w-24" radius="lg" />
        <Skeleton className="h-8 w-28" radius="lg" />
        <Skeleton className="h-8 w-24" radius="lg" />
        <Skeleton className="h-8 w-24" radius="lg" />
      </div>

      <OverviewTabSkeleton />
    </div>
  );
}
