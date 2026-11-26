import {
  SkeletonChart,
  SkeletonKpiCard,
  SkeletonListCard,
  SkeletonTable,
  SkeletonToolbar,
  type SkeletonTableColumn,
} from '../ui/skeleton';

const REPORT_TABLE_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-36' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-20', align: 'right' },
  { widthClass: 'w-24', align: 'right' },
  { widthClass: 'w-16', align: 'right' },
];

/** Skeleton layout for the Reports & Analytics module. */
export function ReportsSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Loading reports and analytics"
    >
      <SkeletonToolbar leftSlots={2} rightSlots={2} searchWidthClass="w-48" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonKpiCard key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <SkeletonChart />
        </div>
        <div className="xl:col-span-4">
          <SkeletonListCard rows={4} variant="progress" headerAction={false} className="h-full" />
        </div>
      </div>

      <SkeletonTable
        rows={5}
        columns={REPORT_TABLE_COLUMNS}
        showHeaderBar
        showFilterPills={false}
      />
    </div>
  );
}
