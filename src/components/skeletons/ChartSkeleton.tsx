import { Skeleton, SkeletonCard, SkeletonChart } from '../ui/skeleton';

interface ChartSkeletonProps {
  variant?: 'area' | 'line' | 'bar' | 'donut' | 'composed';
  showSummaryStrip?: boolean;
  className?: string;
}

/**
 * Standardized chart skeleton matching ChartContainer + Recharts plot heights.
 */
export function ChartSkeleton({
  variant = 'area',
  showSummaryStrip = true,
  className = '',
}: ChartSkeletonProps) {
  if (variant === 'donut') {
    return (
      <SkeletonCard headerAction={false} className={`flex flex-col ${className}`}>
        <div className="flex flex-col items-center gap-5 py-2 sm:flex-row sm:justify-between">
          <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
            <Skeleton className="h-40 w-40" radius="full" />
            <div className="absolute h-24 w-24 rounded-full bg-white" />
          </div>
          <div className="w-full flex-1 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-2.5 w-2.5" radius="full" />
                  <Skeleton className="h-3 w-32" radius="sm" />
                </div>
                <Skeleton className="h-3 w-16" radius="sm" />
              </div>
            ))}
          </div>
        </div>
      </SkeletonCard>
    );
  }

  return <SkeletonChart showSummaryStrip={showSummaryStrip} className={className} />;
}
