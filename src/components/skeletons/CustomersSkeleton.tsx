import {
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const CUSTOMER_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-32', hasAvatar: true, hasSubtext: true },
  { widthClass: 'w-24', isBadge: true },
  { widthClass: 'w-32', hasSubtext: true },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
];

/** Skeleton layout for the Customers directory module. */
export function CustomersSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading customers"
    >
      <SkeletonToolbar leftSlots={2} rightSlots={1} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={7}
        columns={CUSTOMER_COLUMNS}
        showHeaderBar
        showFilterPills={false}
        showPagination
      />
    </div>
  );
}
