import {
  SkeletonCard,
  SkeletonStatTile,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const USER_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-32', hasAvatar: true, hasSubtext: true },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-28' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-24', align: 'right' },
  { widthClass: 'w-16', align: 'right' },
];

/** Dedicated skeleton matching the User Management & Roles module layout. */
export function UsersSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading user management"
    >
      <SkeletonToolbar leftSlots={2} rightSlots={1} searchWidthClass="w-72" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStatTile key={i} />
        ))}
      </div>

      <SkeletonTable
        rows={5}
        columns={USER_COLUMNS}
        showHeaderBar
        showFilterPills={false}
      />

      <SkeletonCard headerAction={false} contentClassName="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 rounded-lg border border-zinc-100 bg-zinc-50/70 p-3" />
        ))}
      </SkeletonCard>
    </div>
  );
}
