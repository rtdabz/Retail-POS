import { useAuth } from '../../../hooks/useAuth';
import { canAccessNav } from '../../../services/authService';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  PackageCheck,
} from 'lucide-react';
import { useState } from 'react';
import { usePosStore } from '../../../hooks/usePosStore';
import type { DashboardOverviewPayload } from '../../../services/dashboardService';
import type { NavItemId } from '../../../types/dashboard';
import { ProgressBar, SegmentedProgress } from '../../progress';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../ui/Card';
import { SegmentedControl } from '../../ui/SegmentedControl';

type AttentionFilter = 'All' | 'Out of Stock' | 'Low Stock' | 'Warnings';

const FILTER_OPTIONS: { id: AttentionFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Out of Stock', label: 'Out of Stock' },
  { id: 'Low Stock', label: 'Low Stock' },
  { id: 'Warnings', label: 'Warnings' },
];

interface AttentionsTabProps {
  initialFilter?: AttentionFilter;
  data: DashboardOverviewPayload;
  onNavigate: (id: NavItemId, sku?: string) => void;
}

export function AttentionsTab({ data, onNavigate, initialFilter }: AttentionsTabProps) {
  const store = usePosStore();
  const role = useAuth()?.role ?? 'Cashier';
  const [filter, setFilter] = useState<AttentionFilter>(initialFilter ?? 'All');

  const showStockPanel = filter === 'All' || filter === 'Out of Stock' || filter === 'Low Stock';
  const showWarningsPanel = filter === 'All' || filter === 'Warnings';

  const visibleOutOfStock = filter === 'Low Stock' ? [] : data.outOfStockItems;
  const visibleLowStock = filter === 'Out of Stock' ? [] : data.lowStockAlerts;

  const criticalLowCount = data.lowStockAlerts.filter((i) => i.severity === 'Critical').length;
  const standardLowCount = data.lowStockAlerts.length - criticalLowCount;
  const outCount = data.outOfStockItems.length;
  const totalSkus = store.products.filter(p => p.active).length;
  const healthyCount = Math.max(0, totalSkus - outCount - data.lowStockAlerts.length);

  return (
    <div className="space-y-5">
      {/* Compact Attention Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-zinc-200/85 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div>
            <div className="text-xs font-medium text-zinc-500">Out-of-Stock SKUs</div>
            <div className="mt-0.5 text-xl font-semibold text-zinc-900 tabular-nums">
              {outCount}
            </div>
          </div>
          <Badge variant="danger" dot>
            Immediate PO
          </Badge>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-zinc-200/85 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div>
            <div className="text-xs font-medium text-zinc-500">Low-Stock Alerts</div>
            <div className="mt-0.5 text-xl font-semibold text-zinc-900 tabular-nums">
              {data.lowStockAlerts.length}
            </div>
          </div>
          <Badge variant="warning" dot>
            {criticalLowCount} critical
          </Badge>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-zinc-200/85 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div>
            <div className="text-xs font-medium text-zinc-500">Inventory &amp; Store Warnings</div>
            <div className="mt-0.5 text-xl font-semibold text-zinc-900 tabular-nums">
              {data.inventoryWarnings.length}
            </div>
          </div>
          <Badge variant="neutral">Operational</Badge>
        </div>
      </div>

      {/* Warehouse Stock Status Segmented Bar */}
      <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-700">Warehouse SKU Stock Status ({totalSkus} SKUs)</span>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {healthyCount} healthy · {data.lowStockAlerts.length + outCount} needing attention
          </span>
        </div>
        <SegmentedProgress
          ariaLabel="Warehouse SKU health distribution"
          segments={[
            {
              id: 'healthy',
              label: 'Healthy',
              value: healthyCount,
              colorClass: 'bg-emerald-600',
              dotClass: 'bg-emerald-600',
              supportingText: `${healthyCount} SKUs`,
            },
            {
              id: 'low',
              label: 'Low Stock',
              value: standardLowCount,
              colorClass: 'bg-amber-500',
              dotClass: 'bg-amber-500',
              supportingText: `${standardLowCount} SKUs`,
            },
            {
              id: 'critical',
              label: 'Critical',
              value: criticalLowCount,
              colorClass: 'bg-rose-500',
              dotClass: 'bg-rose-500',
              supportingText: `${criticalLowCount} SKUs`,
            },
            {
              id: 'out',
              label: 'Out of Stock',
              value: outCount,
              colorClass: 'bg-zinc-800',
              dotClass: 'bg-zinc-800',
              supportingText: `${outCount} SKUs`,
            },
          ]}
        />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter attention alerts"
        />

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onNavigate('inventory')}>
            Open Inventory
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
          {canAccessNav(role, 'purchases') && <Button variant="primary" size="sm" onClick={() => onNavigate('purchases')}>
            <PackageCheck className="h-3.5 w-3.5" />
            Create Purchase Order
          </Button>}
        </div>
      </div>

      {/* Attentions Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {showStockPanel && (
          <div className={showWarningsPanel ? 'xl:col-span-7' : 'xl:col-span-12'}>
            <Card className="flex h-full flex-col">
              <CardHeader>
                <div>
                  <CardTitle>Out-of-Stock &amp; Low-Stock Products</CardTitle>
                  <CardDescription>
                    SKUs depleted or below warehouse reorder threshold
                  </CardDescription>
                </div>
                <Badge variant="danger">
                  {visibleOutOfStock.length + visibleLowStock.length} SKUs
                </Badge>
              </CardHeader>

              <CardContent className="flex-1 divide-y divide-zinc-100 p-0">
                {visibleOutOfStock.length === 0 && visibleLowStock.length === 0 ? (
                  <div className="flex h-48 flex-col items-center justify-center text-center">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    <p className="mt-2 text-xs font-medium text-zinc-900">No stock alerts match</p>
                  </div>
                ) : (
                  <>
                    {visibleOutOfStock.map((item) => (
                      <div
                        key={item.id}
                        className="bg-rose-50/35 px-5 py-3.5 transition-colors hover:bg-rose-50/60"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold text-zinc-900">
                                <button type="button" className="text-emerald-800 hover:underline"
                                  onClick={() => onNavigate('inventory', item.sku)}>{item.name}</button>
                              </div>
                              <div className="mt-0.5 text-[11px] text-zinc-500">
                                {item.sku} · {item.supplier} · Last sold {item.lastSold}
                              </div>
                            </div>
                          </div>
                          <Badge variant="danger" dot>
                            Out of Stock
                          </Badge>
                        </div>

                        <div className="mt-2.5 flex items-center gap-3 pl-6">
                          <div className="flex-1">
                            <ProgressBar
                              value={0}
                              max={item.reorderPoint}
                              size="sm"
                              tone="danger"
                              ariaLabel={`${item.name} stock level`}
                            />
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-rose-700 tabular-nums">
                            0 / {item.reorderPoint} {item.unitLabel}
                          </span>
                        </div>
                      </div>
                    ))}

                    {visibleLowStock.map((item) => {
                      const isCritical = item.severity === 'Critical';

                      return (
                        <div
                          key={item.id}
                          className="px-5 py-3 transition-colors hover:bg-[#F0FDF4]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-medium text-zinc-900">
                                <button type="button" className="text-emerald-800 hover:underline"
                                  onClick={() => onNavigate('inventory', item.sku)}>{item.name}</button>
                              </div>
                              <div className="mt-0.5 text-[11px] text-zinc-500">
                                {item.sku} · {item.supplier}
                              </div>
                            </div>

                            <Badge variant={isCritical ? 'danger' : 'warning'} dot>
                              {item.severity}
                            </Badge>
                          </div>

                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="flex-1">
                              <ProgressBar
                                value={item.currentStock}
                                max={item.reorderPoint}
                                size="sm"
                                tone={isCritical ? 'danger' : 'warning'}
                                ariaLabel={`${item.name} stock level`}
                              />
                            </div>
                            <span className="shrink-0 text-[11px] font-medium text-zinc-700 tabular-nums">
                              {item.currentStock} / {item.reorderPoint} {item.unitLabel}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {showWarningsPanel && (
          <div className={showStockPanel ? 'xl:col-span-5' : 'xl:col-span-12'}>
            <Card className="flex h-full flex-col">
              <CardHeader>
                <div>
                  <CardTitle>Inventory &amp; Operational Warnings</CardTitle>
                  <CardDescription>Quality, receiving, and credit notices</CardDescription>
                </div>
                <Badge variant="warning">{data.inventoryWarnings.length} active</Badge>
              </CardHeader>

              <CardContent className="flex-1 divide-y divide-zinc-100 p-0">
                {data.inventoryWarnings.map((warning) => (
                  <div
                    key={warning.id}
                    className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-zinc-50/70"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                            warning.severity === 'High'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-zinc-900">
                            {warning.title}
                          </div>
                          <p className="mt-0.5 text-xs leading-4 text-zinc-500">
                            {warning.detail}
                          </p>
                        </div>
                      </div>

                      <Badge variant={warning.severity === 'High' ? 'danger' : 'warning'}>
                        {warning.category}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between pl-8 text-[11px]">
                      <span className="text-zinc-400">{warning.time}</span>
                      {canAccessNav(role, warning.targetNav) && <button
                        type="button"
                        onClick={() => onNavigate(warning.targetNav)}
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        {warning.actionLabel}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
