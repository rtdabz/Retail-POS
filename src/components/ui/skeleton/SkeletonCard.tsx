import type { ReactNode } from 'react';
import { Skeleton } from './Skeleton';

interface SkeletonCardProps {
  hasHeader?: boolean;
  headerAction?: boolean;
  children?: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Card shell skeleton mirroring Card.tsx borders, radius, and shadow tokens. */
export function SkeletonCard({
  hasHeader = true,
  headerAction = false,
  children,
  className = '',
  contentClassName = 'p-5',
}: SkeletonCardProps) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
    >
      {hasHeader && (
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" radius="sm" />
            <Skeleton className="h-3 w-52" radius="sm" />
          </div>
          {headerAction && <Skeleton className="h-7 w-24" radius="lg" />}
        </div>
      )}
      <div className={contentClassName}>{children}</div>
    </div>
  );
}

/** KPI metric card skeleton matching SummaryCards.tsx exact vertical rhythm. */
export function SkeletonKpiCard() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col justify-between rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-24" radius="sm" />
        <Skeleton className="h-7 w-7" radius="lg" />
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <Skeleton className="h-7 w-24" radius="md" />
        <Skeleton className="h-5 w-24" radius="md" />
      </div>

      <div className="mt-2 border-t border-zinc-100 pt-2 dark:border-zinc-800">
        <Skeleton className="h-3 w-40" radius="sm" />
      </div>
    </div>
  );
}
