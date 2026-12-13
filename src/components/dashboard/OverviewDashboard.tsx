import { useAuth } from '../../hooks/useAuth';
import { authService, canAccessNav } from '../../services/authService';
import { Download, RefreshCw, ScanBarcode } from 'lucide-react';
import { lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useAsyncQuery } from '../../hooks/useAsyncQuery';
import { useAllRecords } from '../../hooks/usePosStore';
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
  onNavigate: (id: NavItemId, sku?: string) => void;
}

export function OverviewDashboard({ onNavigate }: OverviewDashboardProps) {
  const role = useAuth()?.role ?? 'Cashier';
  const [filter, setFilter] = useState<'All' | 'Low Stock' | 'Out of Stock'>('All');
  const [day, setDay] = useState(() => new Date().toDateString());
  useEffect(() => {
    const timer = window.setInterval(() => setDay(new Date().toDateString()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const store = useAllRecords();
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

  const snapshot = useMemo(() => data && ({
    overview: buildDashboardOverview(store),
    updated: new Date().toLocaleTimeString(),
  }), [data, store, day]);
  const liveData = snapshot?.overview;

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
          {!store.products.some(p => !p.archivedAt) && <section className="rounded-xl border border-emerald-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Prepare your register</h2>
            <p className="my-2 text-sm text-slate-600">Set the store name, add your first product and open a cash shift before selling. Your Owner account can also run checkout.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onNavigate('settings')}>Store profile</Button>
              <Button variant="primary" onClick={() => onNavigate('add-product')}>Add products</Button>
              <Button onClick={() => onNavigate('users')}>Add a cashier</Button>
            </div>
          </section>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="success" dot>
                {store.settings.registerId} · Local store
              </Badge>
              <span className="text-xs text-zinc-500">
                {store.settings.branchName} · {day} · Updated {snapshot?.updated}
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
                onClick={() => { void authService.refresh().then(refetch).catch(() => {}); }}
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
              {canAccessNav(role, 'reports') && <Button
                variant="outline"
                size="sm"
                onMouseEnter={() => preloadModule('reports')}
                onFocus={() => preloadModule('reports')}
                onClick={() => onNavigate('reports')}
              >
                <Download className="h-3.5 w-3.5 text-zinc-500" />
                Daily Report
              </Button>}
              {canAccessNav(role, 'pos') && <Button variant="primary" size="sm" onClick={() => onNavigate('pos')}>
                <ScanBarcode className="h-3.5 w-3.5" />
                Open POS Register
              </Button>}
            </div>
          </div>

          {/* SaaS Tab Navigation */}
          <DashboardTabs
            activeTab={activeTab}
            onSelectTab={tab => { setFilter('All'); setActiveTab(tab); }}
            onPreloadTab={preloadTab}
            attentionCount={attentionCount}
          />

          {/* Active Tab Content (avoids reloading full dashboard on tab switch) */}
          <div key={activeTab} role="tabpanel" className="animate-saas-fade">
            {activeTab === 'overview' && (
              <OverviewTab data={liveData} onSelectTab={setActiveTab} onStockFilter={next => {
                setFilter(next);
                setActiveTab('attentions');
              }} />
            )}

            {activeTab === 'attentions' && (
              <LazyBoundary resetKey="attentions" fallback={<AttentionsTabSkeleton />}>
                <LazyAttentionsTab initialFilter={filter} data={liveData} onNavigate={onNavigate} />
              </LazyBoundary>
            )}

            {activeTab === 'reports' && canAccessNav(role, 'reports') && (
              <LazyBoundary resetKey="reports" fallback={<ReportsTabSkeleton />}>
                <LazyReportsTab data={liveData} onNavigate={onNavigate} />
              </LazyBoundary>
            )}

            {activeTab === 'activity' && canAccessNav(role, 'sales-history') && (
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
