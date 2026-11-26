import { ArrowUpRight, CheckCircle2, PackageCheck } from 'lucide-react';
import { LOW_STOCK_ALERTS } from '../../data/mockData';
import type { LowStockItem, NavItemId } from '../../types/dashboard';
import { ProgressBar } from '../progress';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface LowStockAlertsProps {
  alerts?: LowStockItem[];
  onNavigate: (id: NavItemId) => void;
}

export function LowStockAlerts({
  alerts = LOW_STOCK_ALERTS,
  onNavigate,
}: LowStockAlertsProps) {
  const criticalCount = alerts.filter((i) => i.severity === 'Critical').length;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Low-Stock Alerts</CardTitle>
            {criticalCount > 0 && <Badge variant="danger">{criticalCount} critical</Badge>}
          </div>
          <CardDescription>Items at or below reorder threshold</CardDescription>
        </div>

        <Button size="sm" variant="ghost" onClick={() => onNavigate('inventory')}>
          Inventory
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>

      <CardContent className="flex-1 divide-y divide-zinc-100 p-0">
        {alerts.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center px-6 text-center">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <p className="mt-2 text-xs font-medium text-zinc-900">All stock levels healthy</p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              No SKUs are currently below their reorder threshold.
            </p>
          </div>
        ) : (
          alerts.map((item) => {
            const isCritical = item.severity === 'Critical';

            return (
              <div key={item.id} className="px-5 py-3 transition-colors hover:bg-[#F0FDF4]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-zinc-900">
                        {item.name}
                      </span>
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
                      ariaLabel={`${item.name} stock threshold`}
                    />
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-zinc-700 tabular-nums">
                    {item.currentStock} / {item.reorderPoint} {item.unitLabel}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </CardContent>

      <div className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-2.5">
        <button
          type="button"
          onClick={() => onNavigate('purchases')}
          className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
        >
          <PackageCheck className="h-3.5 w-3.5" />
          Review purchase orders
        </button>
      </div>
    </Card>
  );
}
