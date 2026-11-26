import { getPosViewPreference, type PosCatalogView } from '../../utils/posViewPreference';
import {
  Skeleton,
  SkeletonCard,
  SkeletonTable,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const POS_TABLE_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-36', hasAvatar: true, hasSubtext: true },
  { widthClass: 'w-24', hasSubtext: true },
  { widthClass: 'w-16', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
];

/**
 * Split-pane desktop skeleton for Point of Sale supporting both Grid and Table modes.
 */
export function PosCheckoutSkeleton({
  viewMode,
}: {
  viewMode?: PosCatalogView;
}) {
  const resolvedMode = viewMode ?? getPosViewPreference();

  return (
    <div
      className="flex flex-1 min-h-0 min-w-0 flex-col gap-5 overflow-hidden xl:grid xl:grid-cols-12 xl:grid-rows-[minmax(0,1fr)]"
      role="status"
      aria-busy="true"
      aria-label="Loading point of sale register"
    >
      {/* Left 8 cols: Barcode search, category filters, and Grid or Table catalog */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 overflow-hidden xl:col-span-8 xl:h-full">
        <SkeletonCard
          hasHeader={false}
          className="shrink-0"
          contentClassName="flex flex-wrap items-center justify-between gap-3 p-3.5"
        >
          <Skeleton className="h-9 min-w-[220px] flex-1" radius="lg" />
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-8 w-28" radius="lg" />
            <Skeleton className="h-8 w-24" radius="lg" />
            <Skeleton className="h-8 w-16" radius="lg" />
          </div>
        </SkeletonCard>

        {resolvedMode === 'table' ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <SkeletonTable
              rows={8}
              columns={POS_TABLE_COLUMNS}
              showHeaderBar={false}
              showFilterPills={false}
              showPagination={true}
              fillHeight={true}
            />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <div className="min-h-0 flex-1 overflow-hidden">
              <div className="grid min-h-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[repeat(2,minmax(215px,1fr))]">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <SkeletonCard
                    key={idx}
                    hasHeader={false}
                    contentClassName="flex flex-col justify-between p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-10 w-10" radius="lg" />
                        <Skeleton className="h-5 w-14" radius="md" />
                      </div>
                      <Skeleton className="h-5 w-16" radius="md" />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <Skeleton className="h-4 w-4/5" radius="sm" />
                      <Skeleton className="h-3 w-28" radius="sm" />
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                      <Skeleton className="h-5 w-16" radius="sm" />
                      <Skeleton className="h-8 w-16" radius="lg" />
                    </div>
                  </SkeletonCard>
                ))}
              </div>
            </div>
            <SkeletonCard
              hasHeader={false}
              className="shrink-0"
              contentClassName="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <Skeleton className="h-4 w-40" radius="sm" />
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-8 w-20" radius="lg" />
                <Skeleton className="h-8 w-8" radius="lg" />
                <Skeleton className="h-8 w-8" radius="lg" />
                <Skeleton className="h-8 w-16" radius="lg" />
              </div>
            </SkeletonCard>
          </div>
        )}
      </div>

      {/* Right 4 cols: Active Cart / Receipt Panel */}
      <div className="flex h-[46dvh] min-h-[290px] max-h-[420px] min-w-0 shrink-0 flex-col overflow-hidden xl:col-span-4 xl:h-full xl:max-h-none">
        <SkeletonCard
          headerAction
          className="flex h-full min-h-0 flex-col overflow-hidden"
          contentClassName="flex min-h-0 flex-1 flex-col justify-between space-y-4 overflow-hidden p-4"
        >
          <Skeleton className="h-10 w-full" radius="lg" />

          <div className="divide-y divide-zinc-100 border-y border-zinc-100">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 py-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-36" radius="sm" />
                  <Skeleton className="h-3 w-20" radius="sm" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-20" radius="md" />
                  <Skeleton className="h-4 w-14" radius="sm" />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-20" radius="sm" />
              <Skeleton className="h-3 w-16" radius="sm" />
            </div>
            <div className="flex justify-between">
              <Skeleton className="h-3 w-24" radius="sm" />
              <Skeleton className="h-3 w-14" radius="sm" />
            </div>
            <div className="flex justify-between border-t border-zinc-100 pt-2.5">
              <Skeleton className="h-5 w-16" radius="sm" />
              <Skeleton className="h-5 w-24" radius="sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <Skeleton className="h-10 w-full" radius="lg" />
            <Skeleton className="h-10 w-full" radius="lg" />
          </div>
        </SkeletonCard>
      </div>
    </div>
  );
}
