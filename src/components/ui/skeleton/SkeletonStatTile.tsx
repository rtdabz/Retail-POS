import { Skeleton } from './Skeleton';
import { SkeletonCard } from './SkeletonCard';

/** Compact summary tile skeleton built on top of SkeletonCard. */
export function SkeletonStatTile() {
  return (
    <SkeletonCard hasHeader={false} contentClassName="flex items-center justify-between px-4 py-3">
      <div className="space-y-1.5">
        <Skeleton className="h-3 w-24" radius="sm" />
        <Skeleton className="h-5 w-28" radius="sm" />
      </div>
      <Skeleton className="h-6 w-16" radius="md" />
    </SkeletonCard>
  );
}
