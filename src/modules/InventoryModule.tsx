import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatWeightKg } from '../components/analytics';
import { ProgressBar, SegmentedProgress } from '../components/progress';
import { InventorySkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormModal } from '../components/ui/modal';
import { FormField, Input, Select } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { Product } from '../types/pos';
import { formatKg, formatSackEquivalent, formatSellingQty, roundKg } from '../utils/unitConversion';

interface InventoryModuleProps {
  onNotify?: (message: string) => void;
}

type InventoryTab = 'levels' | 'movements';
type StockHealthFilter = 'All' | 'Healthy' | 'Low' | 'Out';

export default function InventoryModule({ onNotify }: InventoryModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-inventory',
    fetcher: (signal) => fetchModuleBootstrap('inventory', signal),
    keepPreviousData: true,
  });

  const [viewTab, setViewTab] = useState<InventoryTab>('levels');
  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState<StockHealthFilter>('All');
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct' | 'set'>('add');
  const [adjustUnit, setAdjustUnit] = useState<'kg' | 'wholesale'>('wholesale');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustReason, setAdjustReason] = useState('Warehouse cycle count adjustment');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const totalApproxPacks = store.products.reduce(
    (s, p) => s + Math.floor(p.stockKg / (p.sackWeightKg > 0 ? p.sackWeightKg : 1)),
    0
  );
  const totalWeightKg = roundKg(store.products.reduce((s, p) => s + p.stockKg, 0));
  const outCount = store.products.filter((p) => p.stockKg <= 0).length;
  const lowCount = store.products.filter(
    (p) => p.stockKg > 0 && p.stockKg <= p.reorderPointKg
  ).length;
  const healthyCount = Math.max(0, store.products.length - outCount - lowCount);

  const filteredLevels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.products.filter((p) => {
      const isOut = p.stockKg <= 0;
      const isLow = p.stockKg > 0 && p.stockKg <= p.reorderPointKg;
      if (healthFilter === 'Out' && !isOut) return false;
      if (healthFilter === 'Low' && !isLow) return false;
      if (healthFilter === 'Healthy' && (isOut || isLow)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.warehouseBin.toLowerCase().includes(q)
      );
    });
  }, [store.products, search, healthFilter]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.stockMovements.filter((m) => {
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q)
      );
    });
  }, [store.stockMovements, search]);

  const pageSize = 7;
  const activeRows = viewTab === 'levels' ? filteredLevels : filteredMovements;
  const pagedLevels = filteredLevels.slice((page - 1) * pageSize, page * pageSize);
  const pagedMovements = filteredMovements.slice((page - 1) * pageSize, page * pageSize);

  const openAdjustDialog = (product?: Product) => {
    const target = product ?? store.products[0];
    if (!target) return;
    setAdjustTarget(target);
    setAdjustMode('add');
    setAdjustUnit('wholesale');
    setAdjustQty('10');
    setAdjustReason('Warehouse cycle count / restock');
    setAdjustError(null);
  };

  const handleConfirmAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Number(adjustQty);
    if (!Number.isFinite(qty) || qty < 0 || (adjustMode !== 'set' && qty === 0)) {
      setAdjustError('Enter a valid positive adjustment quantity.');
      return;
    }

    posStore.adjustStock({
      productId: adjustTarget.id,
      mode: adjustMode,
      quantity: qty,
      unit: adjustUnit,
      reason: adjustReason.trim() || 'Manual stock adjustment',
    });

    onNotify?.(`Updated stock for ${adjustTarget.name}.`);
    setAdjustTarget(null);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<InventorySkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search SKU, bin, or movement reason…"
            />
            <SegmentedControl
              options={[
                { id: 'levels', label: 'Stock Levels' },
                { id: 'movements', label: 'Stock Movements' },
              ]}
              value={viewTab}
              onChange={(val) => {
                setViewTab(val);
                setPage(1);
              }}
              size="xs"
            />
            {viewTab === 'levels' && (
              <SegmentedControl
                options={[
                  { id: 'All', label: 'All' },
                  { id: 'Healthy', label: 'Healthy' },
                  { id: 'Low', label: 'Low' },
                  { id: 'Out', label: 'Out' },
                ]}
                value={healthFilter}
                onChange={(val) => {
                  setHealthFilter(val);
                  setPage(1);
                }}
                size="xs"
              />
            )}
          </div>

          <Button variant="primary" size="sm" onClick={() => openAdjustDialog()}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Adjust Stock
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Base Inventory (kg)</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-900 tabular-nums">
              {formatWeightKg(totalWeightKg)}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">Across {store.products.length} SKUs</div>
          </div>
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Whole Sacks &amp; Bags</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-900 tabular-nums">
              {totalApproxPacks.toLocaleString('en-US')}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">Wholesale-pack equivalent on hand</div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
            <div className="text-xs font-medium text-[#64748B]">Low-Stock Watch</div>
            <div className="mt-2 text-2xl font-semibold text-[#D97706] tabular-nums">{lowCount}</div>
            <div className="mt-1 text-[11px] text-[#64748B]">At or below reorder threshold</div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
            <div className="text-xs font-medium text-[#64748B]">Out of Stock</div>
            <div className="mt-2 text-2xl font-semibold text-[#DC2626] tabular-nums">{outCount}</div>
            <div className="mt-1 text-[11px] text-[#64748B]">Immediate restock needed</div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-[#1F2937]">Warehouse Stock Distribution</span>
            <span className="text-[11px] text-[#64748B] tabular-nums">
              {healthyCount} healthy · {lowCount} low · {outCount} depleted
            </span>
          </div>
          <SegmentedProgress
            segments={[
              { id: 'healthy', label: 'Healthy', value: healthyCount, colorClass: 'bg-[#16A34A]', dotClass: 'bg-[#16A34A]' },
              { id: 'low', label: 'Low Stock', value: lowCount, colorClass: 'bg-[#D97706]', dotClass: 'bg-[#D97706]' },
              { id: 'out', label: 'Out of Stock', value: outCount, colorClass: 'bg-[#DC2626]', dotClass: 'bg-[#DC2626]' },
            ]}
          />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>
                {viewTab === 'levels' ? 'Warehouse Stock Levels' : 'Stock Movement Ledger'}
              </CardTitle>
              <CardDescription>
                {viewTab === 'levels'
                  ? 'Live sack counts, bin locations, and reorder thresholds'
                  : 'Audit trail of sales deductions, PO receiving, and adjustments'}
              </CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {viewTab === 'levels' ? (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">SKU</th>
                    <th className="px-3 py-2.5">Item &amp; Bin</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Stock vs Reorder (kg)</th>
                    <th className="px-3 py-2.5">Health</th>
                    <th className="px-3 py-2.5 text-right">Wholesale Equiv.</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                  {pagedLevels.map((prod) => {
                    const isOut = prod.stockKg <= 0;
                    const isLow = prod.stockKg > 0 && prod.stockKg <= prod.reorderPointKg;

                    return (
                      <tr key={prod.id} className="transition-colors hover:bg-[#F0FDF4]">
                        <td className="whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums">
                          {prod.sku}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-zinc-900">{prod.name}</div>
                          <div className="text-[11px] text-zinc-500">
                            {prod.warehouseBin} · 1 {prod.wholesaleUnit} = {prod.sackWeightKg} kg
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                            {prod.category}
                          </Badge>
                        </td>
                        <td className="w-48 px-3 py-3">
                          <ProgressBar
                            value={prod.stockKg}
                            max={Math.max(1, prod.reorderPointKg * 2)}
                            supportingText={`${formatKg(prod.stockKg)} / min ${formatKg(prod.reorderPointKg)}`}
                            size="sm"
                            tone={isOut ? 'danger' : isLow ? 'warning' : 'brand'}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={isOut ? 'danger' : isLow ? 'warning' : 'success'} dot>
                            {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Healthy'}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-right text-xs text-zinc-600 tabular-nums">
                          {formatSackEquivalent(prod.stockKg, prod.sackWeightKg, prod.wholesaleUnit)}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openAdjustDialog(prod)}
                          >
                            Adjust
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">Product</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">Change</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                  {pagedMovements.map((mov) => (
                    <tr key={mov.id} className="transition-colors hover:bg-[#F0FDF4]">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-zinc-900">{mov.productName}</div>
                        <div className="text-[11px] text-zinc-500">{mov.sku}</div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={
                            mov.type === 'Restock' || mov.type === 'Return'
                              ? 'success'
                              : mov.type === 'Adjustment'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {mov.type}
                        </Badge>
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold tabular-nums ${
                          mov.quantityDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        <div>
                          {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta} kg
                        </div>
                        {mov.sourceQuantity !== undefined && mov.sourceUnit && mov.sourceUnit !== 'kg' && (
                          <div className="text-[10.5px] font-normal text-zinc-400">
                            ({formatSellingQty(mov.sourceQuantity, mov.sourceUnit)})
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-zinc-600 tabular-nums">
                        {mov.previousStock} kg → <strong className="text-zinc-900">{mov.newStock} kg</strong>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600">{mov.reason}</td>
                      <td className="py-3 pl-3 pr-5 text-right text-xs text-zinc-400 tabular-nums">
                        {mov.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={activeRows.length}
            onPageChange={setPage}
          />
        </Card>
      </div>

      <FormModal
        open={adjustTarget !== null}
        onClose={() => setAdjustTarget(null)}
        onSubmit={handleConfirmAdjustment}
        title="Adjust Warehouse Stock"
        description="Log a restock, damage deduction, or cycle count correction."
        size="md"
        submitLabel="Save Adjustment"
      >
        <FormField label="Product" htmlFor="adj-product">
          <Select
            id="adj-product"
            value={adjustTarget?.id ?? ''}
            onChange={(e) => {
              const found = store.products.find((p) => p.id === e.target.value) ?? null;
              setAdjustTarget(found);
            }}
          >
            {store.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatKg(p.stockKg)} ·{' '}
                {formatSackEquivalent(p.stockKg, p.sackWeightKg, p.wholesaleUnit)})
              </option>
            ))}
          </Select>
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Adjustment Type" htmlFor="adj-mode">
            <Select
              id="adj-mode"
              value={adjustMode}
              onChange={(e) => setAdjustMode(e.target.value as 'add' | 'deduct' | 'set')}
            >
              <option value="add">Add Stock (+)</option>
              <option value="deduct">Deduct / Damage (-)</option>
              <option value="set">Set Exact Count</option>
            </Select>
          </FormField>

          <FormField label="Entry Unit" htmlFor="adj-unit">
            <Select
              id="adj-unit"
              value={adjustUnit}
              onChange={(e) => setAdjustUnit(e.target.value as 'kg' | 'wholesale')}
            >
              <option value="wholesale">
                {adjustTarget?.wholesaleUnit ?? 'sack'} ({adjustTarget?.sackWeightKg ?? 25} kg)
              </option>
              <option value="kg">Kilograms (kg)</option>
            </Select>
          </FormField>

          <FormField label="Quantity" htmlFor="adj-qty" required error={adjustError ?? undefined}>
            <Input
              id="adj-qty"
              type="number"
              min="0"
              step={adjustUnit === 'kg' ? '0.5' : '1'}
              value={adjustQty}
              hasError={Boolean(adjustError)}
              onChange={(e) => {
                setAdjustQty(e.target.value);
                setAdjustError(null);
              }}
            />
          </FormField>
        </div>

        {adjustTarget && Number(adjustQty) > 0 && (
          <div className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600 tabular-nums">
            Base inventory impact:{' '}
            <strong className="text-zinc-900">
              {formatKg(
                Number(adjustQty) *
                  (adjustUnit === 'wholesale' ? adjustTarget.sackWeightKg : 1)
              )}
            </strong>{' '}
            ({adjustTarget.baseUnit})
          </div>
        )}

        <FormField label="Reason / Audit Note" htmlFor="adj-reason">
          <Input
            id="adj-reason"
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
          />
        </FormField>
      </FormModal>
    </AsyncStateBoundary>
  );
}
