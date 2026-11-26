import { Skeleton } from './Skeleton';

interface SkeletonToolbarProps {
  leftSlots?: number;
  rightSlots?: number;
  searchWidthClass?: string;
}

/** Shared filter & action toolbar skeleton used across catalog, table, and report modules. */
export function SkeletonToolbar({
  leftSlots = 2,
  rightSlots = 2,
  searchWidthClass = 'w-64 sm:w-72',
}: SkeletonToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3" aria-hidden="true">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className={`h-9 ${searchWidthClass}`} radius="lg" />
        {Array.from({ length: Math.max(0, leftSlots - 1) }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28" radius="lg" />
        ))}
      </div>

      {rightSlots > 0 && (
        <div className="flex items-center gap-2">
          {Array.from({ length: rightSlots }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-28" radius="lg" />
          ))}
        </div>
      )}
    </div>
  );
}
