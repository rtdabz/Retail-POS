import { Skeleton } from './Skeleton';
import { SkeletonCard } from './SkeletonCard';

interface SkeletonListCardProps {
  rows?: number;
  variant?: 'ranked' | 'alert' | 'progress';
  headerAction?: boolean;
  showFooter?: boolean;
  className?: string;
}

/**
 * Reusable card skeleton for ranked lists, low-stock alerts, and category breakdown panels.
 */
export function SkeletonListCard({
  rows = 5,
  variant = 'ranked',
  headerAction = true,
  showFooter = false,
  className = '',
}: SkeletonListCardProps) {
  const isAlert = variant === 'alert';
  const isProgress = variant === 'progress';

  return (
    <SkeletonCard
      headerAction={headerAction}
      className={`flex flex-col ${className}`}
      contentClassName={
        isAlert
          ? 'flex-1 divide-y divide-zinc-100 p-0 dark:divide-zinc-800'
          : 'flex-1 space-y-3.5 p-5 pt-4'
      }
    >
      {Array.from({ length: rows }).map((_, i) => {
        if (isAlert) {
          return (
            <div key={i} className="px-5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-36" radius="sm" />
                  <Skeleton className="h-2.5 w-40" radius="sm" />
                </div>
                <Skeleton className="h-5 w-16" radius="md" />
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <Skeleton className="h-1.5 flex-1" radius="full" />
                <Skeleton className="h-3 w-24" radius="sm" />
              </div>
            </div>
          );
        }

        if (isProgress) {
          return (
            <div key={i} className="space-y-2">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-3.5 w-28" radius="sm" />
                <Skeleton className="h-3.5 w-16" radius="sm" />
              </div>
              <Skeleton className="h-2 w-full" radius="full" />
            </div>
          );
        }

        return (
          <div key={i} className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Skeleton className="mt-0.5 h-5 w-5 shrink-0" radius="md" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-36" radius="sm" />
                  <Skeleton className="h-3 w-28" radius="sm" />
                </div>
              </div>
              <div className="flex flex-col items-end space-y-1.5">
                <Skeleton className="h-3.5 w-16" radius="sm" />
                <Skeleton className="h-2.5 w-14" radius="sm" />
              </div>
            </div>
            <Skeleton className="h-1.5 w-full" radius="full" />
          </div>
        );
      })}

      {showFooter && (
        <div className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
          <Skeleton className="mx-auto h-3.5 w-36" radius="sm" />
        </div>
      )}
    </SkeletonCard>
  );
}
