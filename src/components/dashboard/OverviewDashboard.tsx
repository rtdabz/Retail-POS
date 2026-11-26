import { Download, RefreshCw, ScanBarcode } from 'lucide-react';
import { lazy, useCallback, useState } from 'react';
import { useAsyncQuery } from '../../hooks/useAsyncQuery';
import { usePosStore } from '../../hooks/usePosStore';
import { preloadModule } from '../../modules/moduleRegistry';
import { buildDashboardOverview } from '../../services/posStore';
import { fetchDashboardOverview } from '../../services/dashboardService';
import type { DashboardTabId, NavItemId } from '../../types/dashboard';
import {
  ActivityTabSkeleton,
  AttentionsTabSkeleton,
  DashboardSkeleton,
  ReportsTabSkeleton,
} from '../skeletons';
import { AsyncStateBoundary } from '../ui/AsyncStateBoundary';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { LazyBoundary } from '../ui/LazyBoundary';
import { DashboardTabs } from './DashboardTabs';
import { OverviewTab } from './tabs/OverviewTab';

const loadAttentionsTab = () =>
  import('./tabs/AttentionsTab').then((m) => ({ default: m.AttentionsTab }));
const loadReportsTab = () =>
  import('./tabs/ReportsTab').then((m) => ({ default: m.ReportsTab }));
const loadActivityTab = () =>
  import('./tabs/ActivityTab').then((m) => ({ default: m.ActivityTab }));

const LazyAttentionsTab = lazy(loadAttentionsTab);
const LazyReportsTab = lazy(loadReportsTab);
const LazyActivityTab = lazy(loadActivityTab);

const preloadedTabs = new Set<DashboardTabId>(['overview']);

interface OverviewDashboardProps {
  onNavigate: (id: NavItemId) => void;
}

export function OverviewDashboard({ onNavigate }: OverviewDashboardProps) {
  const store = usePosStore();
  const [activeTab, setActiveTab] = useState<DashboardTabId>('overview');

  const preloadTab = useCallback((tab: DashboardTabId) => {
    if (preloadedTabs.has(tab)) return;
    preloadedTabs.add(tab);

    const loader =
      tab === 'attentions'
        ? loadAttentionsTab
        : tab === 'reports'
        ? loadReportsTab
        : tab === 'activity'
        ? loadActivityTab
        : null;

    if (loader) {
      void loader().catch(() => {
        preloadedTabs.delete(tab);
      });
    }
  }, []);

  const { data, status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'dashboard-overview',
    fetcher: fetchDashboardOverview,
    keepPreviousData: true,
    isEmpty: (payload) =>
      payload.kpis.length === 0 &&
      payload.topProducts.length === 0 &&
      payload.recentTransactions.length === 0 &&
      payload.lowStockAlerts.length === 0,
  });

  const liveData = data ? buildDashboardOverview(store) : undefined;

  const attentionCount = liveData
    ? liveData.outOfStockItems.length +
      liveData.lowStockAlerts.length +
      liveData.inventoryWarnings.length
    : 0;

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<DashboardSkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      emptyTitle="No dashboard activity yet"
      emptyDescription="Sales metrics, recent receipts, and stock alerts will appear here once transactions begin."
    >
      {liveData && (
        <div className="space-y-5">
          {/* Consistent Dashboard Header & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="success" dot>
                {store.settings.registerId} Open
              </Badge>
              <span className="text-xs text-zinc-500">
                {store.settings.branchName} · Shift started 7:30 AM
              </span>
              {isRefetching && (
                <span className="text-[11px] font-medium text-emerald-700">
                  Refreshing metrics…
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={refetch}
                disabled={isRefetching}
                aria-label="Refresh dashboard metrics"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-zinc-500 ${
                    isRefetching ? 'animate-spin motion-reduce:animate-none' : ''
                  }`}
                />
                {isRefetching ? 'Refreshing' : 'Refresh'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onMouseEnter={() => preloadModule('reports')}
                onFocus={() => preloadModule('reports')}
                onClick={() => onNavigate('reports')}
              >
                <Download className="h-3.5 w-3.5 text-zinc-500" />
                Daily Report
              </Button>
              <Button variant="primary" size="sm" onClick={() => onNavigate('pos')}>
                <ScanBarcode className="h-3.5 w-3.5" />
                Open POS Register
              </Button>
            </div>
          </div>

          {/* SaaS Tab Navigation */}
          <DashboardTabs
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onPreloadTab={preloadTab}
            attentionCount={attentionCount}
          />

          {/* Active Tab Content (avoids reloading full dashboard on tab switch) */}
          <div key={activeTab} role="tabpanel" className="animate-saas-fade">
            {activeTab === 'overview' && (
              <OverviewTab data={liveData} onSelectTab={setActiveTab} />
            )}

            {activeTab === 'attentions' && (
              <LazyBoundary resetKey="attentions" fallback={<AttentionsTabSkeleton />}>
                <LazyAttentionsTab data={liveData} onNavigate={onNavigate} />
              </LazyBoundary>
            )}

            {activeTab === 'reports' && (
              <LazyBoundary resetKey="reports" fallback={<ReportsTabSkeleton />}>
                <LazyReportsTab data={liveData} onNavigate={onNavigate} />
              </LazyBoundary>
            )}

            {activeTab === 'activity' && (
              <LazyBoundary resetKey="activity" fallback={<ActivityTabSkeleton />}>
                <LazyActivityTab data={liveData} onNavigate={onNavigate} />
              </LazyBoundary>
            )}
          </div>
        </div>
      )}
    </AsyncStateBoundary>
  );
}
