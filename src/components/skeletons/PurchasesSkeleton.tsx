import {
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const PURCHASE_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-20' },
  { widthClass: 'w-36', hasSubtext: true },
  { widthClass: 'w-44', hasSubtext: true },
  { widthClass: 'w-24' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-24', align: 'right' },
];

/** Dedicated skeleton matching the Purchases & Receiving module layout. */
export function PurchasesSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading purchase orders"
    >
      <SkeletonToolbar leftSlots={2} rightSlots={1} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={6}
        columns={PURCHASE_COLUMNS}
        showHeaderBar
        showFilterPills
        showPagination
      />
    </div>
  );
}
