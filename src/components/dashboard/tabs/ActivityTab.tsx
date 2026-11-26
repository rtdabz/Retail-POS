import { Boxes, Package, Server } from 'lucide-react';
import { lazy, useEffect, useState, type ComponentType } from 'react';
import type { DashboardOverviewPayload } from '../../../services/dashboardService';
import type { NavItemId, StoreActivityItem } from '../../../types/dashboard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/Card';
import { LazyBoundary } from '../../ui/LazyBoundary';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { SkeletonTable } from '../../ui/skeleton';

const loadRecentTransactions = () =>
  import('../RecentTransactions').then((m) => ({ default: m.RecentTransactions }));

const LazyRecentTransactions = lazy(loadRecentTransactions);

type ActivityFilter = 'All' | StoreActivityItem['category'];

const ACTIVITY_FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Inventory', label: 'Inventory' },
  { id: 'Products', label: 'Products' },
  { id: 'System', label: 'System' },
];

const ACTIVITY_ICONS: Record<
  StoreActivityItem['category'],
  ComponentType<{ className?: string }>
> = {
  Inventory: Boxes,
  Products: Package,
  System: Server,
};

interface ActivityTabProps {
  data: DashboardOverviewPayload;
  onNavigate: (id: NavItemId) => void;
}

export function ActivityTab({ data, onNavigate }: ActivityTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<ActivityFilter>('All');

  useEffect(() => {
    void loadRecentTransactions();
  }, []);

  const filteredActivities =
    categoryFilter === 'All'
      ? data.activityLog
      : data.activityLog.filter((item) => item.category === categoryFilter);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className="xl:col-span-8">
        <LazyBoundary fallback={<SkeletonTable rows={6} />}>
          <LazyRecentTransactions
            transactions={data.recentTransactions}
            onNavigate={onNavigate}
          />
        </LazyBoundary>
      </div>

      <div className="xl:col-span-4">
        <Card className="flex h-full flex-col">
          <CardHeader className="flex-wrap">
            <div>
              <CardTitle>Store &amp; Inventory Activity</CardTitle>
              <CardDescription>Stock updates, product changes, and sync logs</CardDescription>
            </div>
            <SegmentedControl
              options={ACTIVITY_FILTERS}
              value={categoryFilter}
              onChange={setCategoryFilter}
              size="xs"
              ariaLabel="Filter store activities"
            />
          </CardHeader>

          <CardContent className="flex-1 divide-y divide-[#E2E8F0]/80 p-0">
            {filteredActivities.length === 0 ? (
              <div className="flex h-48 items-center justify-center px-5 text-xs text-[#64748B]">
                No {categoryFilter.toLowerCase()} events recorded today.
              </div>
            ) : (
              filteredActivities.map((event) => {
                const Icon = ACTIVITY_ICONS[event.category];
                return (
                  <div
                    key={event.id}
                    className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-[#F0FDF4]"
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        event.category === 'Inventory'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : event.category === 'Products'
                          ? 'bg-[#F0FDF4] text-[#14532D] ring-1 ring-inset ring-[#E2E8F0]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-zinc-900">
                          {event.title}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-zinc-400 tabular-nums">
                          {event.timestamp}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-4 text-zinc-500">
                        {event.description}
                      </p>
                      <p className="mt-1 text-[10.5px] font-medium text-zinc-400">
                        {event.category} · {event.actor}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
