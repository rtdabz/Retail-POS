import { Skeleton } from './Skeleton';
import { SkeletonCard } from './SkeletonCard';

interface SkeletonChartProps {
  showSummaryStrip?: boolean;
  className?: string;
}

const CHART_BAR_HEIGHTS = ['h-16', 'h-24', 'h-32', 'h-20', 'h-36', 'h-28', 'h-14'];

/** Chart card skeleton matching SalesChart.tsx height and summary metric strip. */
export function SkeletonChart({ showSummaryStrip = true, className = '' }: SkeletonChartProps) {
  return (
    <SkeletonCard headerAction className={`flex flex-col ${className}`}>
      {showSummaryStrip && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-3.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-6">
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-20" radius="sm" />
              <Skeleton className="h-5 w-28" radius="sm" />
            </div>
            <div className="h-7 w-px bg-zinc-200/80 dark:bg-zinc-800" />
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-16" radius="sm" />
              <Skeleton className="h-4 w-24" radius="sm" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-18" radius="sm" />
              <Skeleton className="h-4 w-24" radius="sm" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Skeleton className="h-3 w-20" radius="sm" />
            <Skeleton className="h-3 w-20" radius="sm" />
          </div>
        </div>
      )}

      {/* Plot area matching h-[225px] of SalesChart SVG */}
      <div className="flex h-[225px] flex-col justify-between pt-2">
        <div className="flex flex-1 items-end gap-3 px-4 pb-2">
          <div className="flex h-full flex-col justify-between py-2 pr-2">
            <Skeleton className="h-2.5 w-8" radius="sm" />
            <Skeleton className="h-2.5 w-8" radius="sm" />
            <Skeleton className="h-2.5 w-8" radius="sm" />
            <Skeleton className="h-2.5 w-6" radius="sm" />
          </div>
          <div className="grid flex-1 grid-cols-7 items-end gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            {CHART_BAR_HEIGHTS.map((heightClass, idx) => (
              <Skeleton key={idx} className={`w-full ${heightClass}`} radius="md" />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pl-14 pr-4">
          {CHART_BAR_HEIGHTS.map((_, idx) => (
            <Skeleton key={idx} className="h-2.5 w-8" radius="sm" />
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}
