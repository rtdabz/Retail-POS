import { Skeleton, SkeletonCard } from '../ui/skeleton';

export function ProgressBarSkeleton({
  hasLabel = true,
  size = 'sm',
}: {
  hasLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const heightClass = size === 'sm' ? 'h-1.5' : size === 'md' ? 'h-2' : 'h-2.5';

  return (
    <div className="space-y-1.5" aria-hidden="true">
      {hasLabel && (
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3 w-32" radius="sm" />
          <Skeleton className="h-3 w-14" radius="sm" />
        </div>
      )}
      <Skeleton className={`w-full ${heightClass}`} radius="full" />
    </div>
  );
}

export function SegmentedProgressSkeleton({
  segments = 4,
  showLegend = true,
}: {
  segments?: number;
  showLegend?: boolean;
}) {
  return (
    <div className="space-y-2" aria-hidden="true">
      <Skeleton className="h-2 w-full" radius="full" />
      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {Array.from({ length: segments }).map((_, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Skeleton className="h-2 w-2" radius="full" />
              <Skeleton className="h-2.5 w-16" radius="sm" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CircularProgressSkeleton({
  size = 'md',
  hasLabel = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  hasLabel?: boolean;
}) {
  const dim = size === 'sm' ? 'h-11 w-11' : size === 'md' ? 'h-16 w-16' : 'h-21 w-21';

  return (
    <div className="inline-flex items-center gap-3" aria-hidden="true">
      <Skeleton className={`shrink-0 ${dim}`} radius="full" />
      {hasLabel && (
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-24" radius="sm" />
          <Skeleton className="h-2.5 w-16" radius="sm" />
        </div>
      )}
    </div>
  );
}

export function GoalProgressSkeleton() {
  return (
    <SkeletonCard hasHeader={false} contentClassName="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-28" radius="sm" />
          <Skeleton className="h-6 w-36" radius="sm" />
        </div>
        <Skeleton className="h-5 w-16" radius="md" />
      </div>
      <Skeleton className="h-2 w-full" radius="full" />
      <div className="flex justify-between">
        <Skeleton className="h-2.5 w-28" radius="sm" />
        <Skeleton className="h-2.5 w-16" radius="sm" />
      </div>
    </SkeletonCard>
  );
}

export function ProgressGroupSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <ProgressBarSkeleton key={i} size="md" />
      ))}
    </div>
  );
}
