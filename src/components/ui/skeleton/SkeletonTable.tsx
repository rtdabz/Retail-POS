import { Skeleton } from './Skeleton';
import { SkeletonAvatar } from './SkeletonAvatar';

export interface SkeletonTableColumn {
  widthClass?: string;
  align?: 'left' | 'right';
  hasAvatar?: boolean;
  hasSubtext?: boolean;
  isBadge?: boolean;
}

interface SkeletonTableProps {
  rows?: number;
  columns?: SkeletonTableColumn[];
  showHeaderBar?: boolean;
  showFilterPills?: boolean;
  showPagination?: boolean;
  fillHeight?: boolean;
  className?: string;
}

const DEFAULT_COLUMNS: SkeletonTableColumn[] = [
  { widthClass: 'w-20' },
  { widthClass: 'w-32', hasSubtext: true },
  { widthClass: 'w-44', hasSubtext: true },
  { widthClass: 'w-20' },
  { widthClass: 'w-20', isBadge: true },
  { widthClass: 'w-16', align: 'right' },
  { widthClass: 'w-14', align: 'right' },
];

/** Reusable table skeleton preserving header, filter, and row proportions. */
export function SkeletonTable({
  rows = 6,
  columns = DEFAULT_COLUMNS,
  showHeaderBar = true,
  showFilterPills = true,
  showPagination = false,
  fillHeight = false,
  className = '',
}: SkeletonTableProps) {
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-zinc-800 dark:bg-zinc-900 ${
        fillHeight ? 'flex h-full min-h-0 flex-col' : ''
      } ${className}`.trim()}
    >
      {showHeaderBar && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" radius="sm" />
            <Skeleton className="h-3 w-52" radius="sm" />
          </div>
          {showFilterPills && (
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-40" radius="lg" />
              <Skeleton className="h-7 w-16" radius="lg" />
            </div>
          )}
        </div>
      )}

      <div className={fillHeight ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'overflow-x-auto'}>
        <table
          className={
            fillHeight
              ? 'w-full table-fixed flex h-full min-h-0 flex-col border-collapse text-left'
              : 'w-full border-collapse text-left'
          }
        >
          <thead className={fillHeight ? 'shrink-0' : undefined}>
            <tr
              className={`border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/50 ${
                fillHeight
                  ? 'grid w-full grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,2.1fr)] items-center'
                  : ''
              }`}
            >
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  className={`py-2.5 ${idx === 0 ? 'pl-5 pr-3' : idx === columns.length - 1 ? 'pl-3 pr-5' : 'px-3'}`}
                >
                  <Skeleton
                    className={`h-2.5 ${col.widthClass ?? 'w-20'} ${col.align === 'right' ? 'ml-auto' : ''}`}
                    radius="sm"
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            className={`divide-y divide-zinc-100 dark:divide-zinc-800 ${
              fillHeight ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : ''
            }`}
          >
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <tr
                key={rowIdx}
                className={
                  fillHeight
                    ? 'grid min-h-[48px] w-full flex-1 grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,2.1fr)] items-center'
                    : undefined
                }
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={colIdx}
                    className={`py-3 ${colIdx === 0 ? 'pl-5 pr-3' : colIdx === columns.length - 1 ? 'pl-3 pr-5' : 'px-3'}`}
                  >
                    {col.isBadge ? (
                      <Skeleton className="h-5 w-20" radius="md" />
                    ) : col.hasAvatar ? (
                      <div className="flex items-center gap-2.5">
                        <SkeletonAvatar size="sm" />
                        <div className="space-y-1.5">
                          <Skeleton className={`h-3.5 ${col.widthClass ?? 'w-28'}`} radius="sm" />
                          {col.hasSubtext && <Skeleton className="h-2.5 w-20" radius="sm" />}
                        </div>
                      </div>
                    ) : (
                      <div className={col.align === 'right' ? 'flex flex-col items-end' : ''}>
                        <Skeleton className={`h-3.5 ${col.widthClass ?? 'w-24'}`} radius="sm" />
                        {col.hasSubtext && <Skeleton className="mt-1.5 h-2.5 w-16" radius="sm" />}
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPagination && (
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-100 px-5 py-3 dark:border-zinc-800">
          <Skeleton className="h-3 w-36" radius="sm" />
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-7 w-16" radius="lg" />
            <Skeleton className="h-7 w-16" radius="lg" />
          </div>
        </div>
      )}
    </div>
  );
}
