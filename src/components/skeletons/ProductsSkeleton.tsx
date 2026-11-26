import {
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const PRODUCT_CATALOG_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-20' },
  { widthClass: 'w-44', hasSubtext: true },
  { widthClass: 'w-16', isBadge: true },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-14', align: 'right' },
];

/** Dedicated skeleton layout for the Products catalog & pricing module. */
export function ProductsSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading products catalog"
    >
      <SkeletonToolbar leftSlots={3} rightSlots={2} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={8}
        columns={PRODUCT_CATALOG_COLUMNS}
        showHeaderBar
        showFilterPills
        showPagination
      />
    </div>
  );
}
