import {
  SkeletonKpiCard,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const INVENTORY_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-20' },
  { widthClass: 'w-40', hasSubtext: true },
  { widthClass: 'w-16', isBadge: true },
  { widthClass: 'w-28', hasSubtext: true },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
];

/** Dedicated skeleton layout for Warehouse Inventory & Stock Control screens. */
export function InventorySkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading warehouse inventory"
    >
      <SkeletonToolbar leftSlots={3} rightSlots={2} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonKpiCard key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={8}
        columns={INVENTORY_COLUMNS}
        showHeaderBar
        showFilterPills
        showPagination
      />
    </div>
  );
}
