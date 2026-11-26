import {
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const SUPPLIER_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-36', hasSubtext: true },
  { widthClass: 'w-28', isBadge: true },
  { widthClass: 'w-32', hasSubtext: true },
  { widthClass: 'w-28', hasSubtext: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-20', isBadge: true },
];

/** Dedicated skeleton matching the Suppliers directory module layout. */
export function SuppliersSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading suppliers directory"
    >
      <SkeletonToolbar leftSlots={2} rightSlots={1} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={6}
        columns={SUPPLIER_COLUMNS}
        showHeaderBar
        showFilterPills={false}
        showPagination
      />
    </div>
  );
}
