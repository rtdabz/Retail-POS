import { Skeleton, SkeletonCard } from '../ui/skeleton';

/** Skeleton layout for Store Settings and User Management screens. */
export function SettingsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      role="status"
      aria-busy="true"
      aria-label="Loading settings"
    >
      <div className="lg:col-span-3">
        <SkeletonCard hasHeader={false} contentClassName="space-y-1.5 p-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" radius="lg" />
          ))}
        </SkeletonCard>
      </div>

      <div className="space-y-5 lg:col-span-9">
        <SkeletonCard contentClassName="space-y-5 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-24" radius="sm" />
                <Skeleton className="h-9 w-full" radius="lg" />
              </div>
            ))}
          </div>
          <div className="flex justify-end border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <Skeleton className="h-9 w-28" radius="lg" />
          </div>
        </SkeletonCard>

        <SkeletonCard contentClassName="divide-y divide-zinc-100 p-0 dark:divide-zinc-800">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-44" radius="sm" />
                <Skeleton className="h-3 w-64" radius="sm" />
              </div>
              <Skeleton className="h-6 w-11" radius="full" />
            </div>
          ))}
        </SkeletonCard>
      </div>
    </div>
  );
}
