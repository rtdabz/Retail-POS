import {
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const SALES_HISTORY_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-20' },
  { widthClass: 'w-36', hasSubtext: true },
  { widthClass: 'w-44', hasSubtext: true },
  { widthClass: 'w-24' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
];

/** Skeleton layout for Sales History receipts and shift logs. */
export function SalesHistorySkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading sales history"
    >
      <SkeletonToolbar leftSlots={3} rightSlots={1} searchWidthClass="w-64" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={8}
        columns={SALES_HISTORY_COLUMNS}
        showHeaderBar
        showFilterPills
        showPagination
      />
    </div>
  );
}
