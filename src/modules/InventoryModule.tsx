import { packContents } from '../utils/unitConversion';
import { BranchSelector } from '../components/layout/BranchSelector';
import { StockTable } from './StockTable';
import { RepackRice } from './RepackRice';
import { StockLookup } from './StockLookup';
import { EmptyRecords } from '../components/ui/EmptyRecords';
import { useAuth } from '../hooks/useAuth';
import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { roundKg, stockSummary } from '../utils/unitConversion';
import { allowsFractions } from '../data/units';
import { SegmentedProgress } from '../components/progress';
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
import { useAllRecords, usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { Product } from '../types/pos';
import { formatKg, formatSackEquivalent, formatSellingQty } from '../utils/unitConversion';

interface InventoryModuleProps {
  initialSku?: string;
  onNavigate: (page: 'add-product') => void;
  onNotify?: (message: string) => void;
}

type InventoryTab = 'levels' | 'movements';
type StockHealthFilter = 'All' | 'Healthy' | 'Low' | 'Out';

export default function InventoryModule(props: InventoryModuleProps) {
  const session = useAuth();
  return session && session.role !== 'Cashier' ? <StockManagement {...props} /> : <StockLookup initialSku={props.initialSku} />;
}

function StockManagement({ onNotify, onNavigate, initialSku = '' }: InventoryModuleProps) {
  const store = usePosStore();
  const owner = useAuth()?.role === 'Owner';
  const { products: allProducts } = useAllRecords();
  const archivedStock = allProducts.filter(p => p.archivedAt && p.stockKg > 0);

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-inventory',
    fetcher: (signal) => fetchModuleBootstrap('inventory', signal),
    keepPreviousData: true,
  });

  const [viewTab, setViewTab] = useState<InventoryTab>('levels');
  const [search, setSearch] = useState(initialSku);
  const [healthFilter, setHealthFilter] = useState<StockHealthFilter>('All');
  const [page, setPage] = useState(1);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct' | 'set'>('add');
  const [adjustUnit, setAdjustUnit] = useState<'kg' | 'wholesale'>('wholesale');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  const totalApproxPacks = allProducts.reduce(
    (s, p) => s + Math.floor(p.stockKg / (p.sackWeightKg > 0 ? p.sackWeightKg : 1)),
    0
  );
  const activeProducts = store.products.filter(p => p.active);
  const outCount = activeProducts.filter((p) => p.stockKg <= 0).length;
  const lowCount = activeProducts.filter(
    (p) => p.stockKg > 0 && p.stockKg <= p.reorderPointKg
  ).length;
  const healthyCount = Math.max(0, activeProducts.length - outCount - lowCount);

  const filteredLevels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.products.filter((p) => {
      if (!p.active && healthFilter !== 'All') return false;
      const isOut = p.stockKg <= 0;
      const isLow = p.stockKg > 0 && p.stockKg <= p.reorderPointKg;
      if (healthFilter === 'Out' && !isOut) return false;
      if (healthFilter === 'Low' && !isLow) return false;
      if (healthFilter === 'Healthy' && (isOut || isLow)) return false;
      if (!q) return true;
      if (initialSku && search === initialSku) return p.sku === initialSku;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subcategory?.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.warehouseBin.toLowerCase().includes(q)
      );
    });
  }, [store.products, search, healthFilter, initialSku]);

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
    setAdjustOpen(true);
    setAdjustTarget(product ?? null);
    setAdjustMode('add');
    setAdjustUnit('wholesale');
    setAdjustQty('');
    setAdjustReason('');
  };

  const amount = roundKg(Number(adjustQty) * (adjustUnit === 'wholesale' ? adjustTarget?.sackWeightKg ?? 1 : 1));
  const balance = roundKg(adjustMode === 'set' ? amount :
    (adjustTarget?.stockKg ?? 0) + (adjustMode === 'add' ? amount : -amount));
  const qty = Number(adjustQty);
  const wholeOnly = adjustUnit === 'wholesale' || !allowsFractions(adjustTarget?.retailUnit ?? '');
  const adjustError = !adjustQty ? undefined :
    !Number.isFinite(amount) || qty < 0 || (adjustMode !== 'set' && amount === 0)
      ? (adjustMode === 'set' ? 'Enter zero or more.' : 'Enter a positive quantity.')
      : wholeOnly && !Number.isInteger(qty) ? 'Enter whole units.' : undefined;
  const invalid = !adjustTarget || !adjustQty.trim() || !adjustReason.trim() || Boolean(adjustError) || balance < 0;

  const handleConfirmAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || invalid) return;
    await posStore.adjustStock({
      productId: adjustTarget.id,
      expectedStock: adjustTarget.stockKg,
      mode: adjustMode,
      quantity: qty,
      unit: adjustUnit,
      reason: adjustReason.trim(),
    });

    onNotify?.(`Updated stock for ${adjustTarget.name}.`);
    setAdjustOpen(false);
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
            <BranchSelector />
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

          <RepackRice key={store.branchId} products={activeProducts} onNotify={onNotify} />
          <Button variant="primary" size="sm" disabled={!store.products.length} onClick={() => openAdjustDialog()}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Adjust Stock
          </Button>
        </div>

        {archivedStock.length > 0 && (
          <details className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <summary className="cursor-pointer font-medium">Stock totals include {archivedStock.length} archived SKU(s) · {stockSummary(archivedStock)}</summary>
            <p className="mt-2">Restore these items in Products → Archived to adjust or sell them.</p>
            {archivedStock.map(p => <p key={p.id}>{p.sku} · {p.name} · {formatKg(p.stockKg, p.retailUnit)}</p>)}
          </details>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Base Inventory</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-900 tabular-nums">
              {stockSummary(allProducts)}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">Across {allProducts.length} SKUs</div>
          </div>
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="text-xs font-medium text-zinc-500">Wholesale packs</div>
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
            <span className="font-medium text-[#1F2937]">Active stock distribution</span>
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
                  ? `${store.settings.branchName} ? Live stock counts, bin locations, and reorder thresholds`
                  : 'Audit trail of sales deductions, PO receiving, and adjustments'}
              </CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {viewTab === 'levels' ? (
              <StockTable view="management" products={pagedLevels}
                empty={<EmptyRecords noun="products" create={owner ? () => onNavigate('add-product') : undefined} action="Add first product"
                  filtered={store.products.length > 0} reset={() => { setSearch(''); setHealthFilter('All'); setPage(1); }} />}
                action={product => <Button size="sm" variant="outline" onClick={() => openAdjustDialog(product)}>Adjust</Button>}
              />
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
                  {!pagedMovements.length && <tr><td colSpan={10}><EmptyRecords noun="stock movements" filtered={store.stockMovements.length > 0} reset={() => { setSearch(''); setHealthFilter('All'); setPage(1); }} /></td></tr>}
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
                          {mov.operation === 'sendTransfer' ? 'Transfer out' :
                            mov.operation === 'receiveTransfer' ? 'Transfer in' :
                            mov.operation === 'voidTransaction' ? 'Void' :
                            mov.operation === 'addProduct' ? 'Opening' :
                            mov.operation === 'adjustStock' ? 'Adjustment' : mov.type}
                        </Badge>
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold tabular-nums ${
                          mov.quantityDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        <div>
                          {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta} {mov.unit}
                        </div>
                        {mov.sourceQuantity !== undefined && mov.sourceUnit && mov.sourceUnit !== mov.unit && (
                          <div className="text-[10.5px] font-normal text-zinc-400">
                            ({formatSellingQty(mov.sourceQuantity, mov.sourceUnit)})
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-zinc-600 tabular-nums">
                        {mov.previousStock} {mov.unit} → <strong className="text-zinc-900">{mov.newStock} {mov.unit}</strong>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600">{mov.reason}</td>
                      <td className="py-3 pl-3 pr-5 text-right text-xs text-zinc-400 tabular-nums">
                        {mov.createdAt ? new Date(mov.createdAt).toLocaleString() : mov.timestamp}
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
        open={adjustOpen} submitDisabled={invalid}
        onClose={() => setAdjustOpen(false)}
        onSubmit={handleConfirmAdjustment}
        title="Adjust Warehouse Stock"
        description="Log a restock, damage deduction, or cycle count correction."
        size="lg"
        submitLabel="Save Adjustment"
      >
        <FormField required label="Product" htmlFor="adj-product">
          <Select
            id="adj-product"
            value={adjustTarget?.id ?? ''}
            onChange={(e) => {
              const found = store.products.find((p) => p.id === e.target.value) ?? null;
              openAdjustDialog(found ?? undefined);
            }}
          >
            <option value="" disabled>Choose a product</option>
            {store.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatKg(p.stockKg, p.retailUnit)} ·{' '}
                {formatSackEquivalent(p.stockKg, p.sackWeightKg, p.wholesaleUnit)})
              </option>
            ))}
          </Select>
        </FormField>

        {adjustTarget && <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_2fr_1fr]">
          <FormField label="Adjustment Type" htmlFor="adj-mode">
            <Select
              id="adj-mode"
              value={adjustMode}
              onChange={(e) => { setAdjustMode(e.target.value as 'add' | 'deduct' | 'set'); setAdjustQty(''); }}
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
              onChange={(e) => { setAdjustUnit(e.target.value as 'kg' | 'wholesale'); setAdjustQty(''); }}
            >
              <option value="wholesale">
                {adjustTarget.wholesaleUnit} ({packContents(adjustTarget)})
              </option>
              {!adjustTarget.netWeightKg && <option value="kg">Base unit ({adjustTarget.retailUnit})</option>}
            </Select>
          </FormField>

          <FormField label="Quantity" htmlFor="adj-qty" required error={adjustError}>
            <Input
              id="adj-qty"
              type="number"
              min="0"
              step={adjustUnit === 'kg' && allowsFractions(adjustTarget?.retailUnit ?? '') ? '0.01' : '1'}
              required value={adjustQty}
              hasError={Boolean(adjustError)}
              onChange={(e) => {
                setAdjustQty(e.target.value);
              }}
            />
          </FormField>
        </div>}

        {adjustTarget && !adjustError && adjustQty !== '' && (
          <div role="status" className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm tabular-nums">
            <p>Current stock · {formatKg(adjustTarget.stockKg, adjustTarget.retailUnit)}</p>
            <p>{adjustMode === 'set' ? 'Counted' : adjustMode === 'add' ? 'Adding' : 'Deducting'} · {formatKg(amount, adjustTarget.retailUnit)}</p>
            {balance < 0 ? <p className="text-red-700">Cannot deduct more than available stock.</p> :
              <strong className={balance === 0 ? 'text-amber-800' : 'text-emerald-800'}>
                {balance === 0 ? 'This will mark the product out of stock.' : 'New stock · ' + formatKg(balance, adjustTarget.retailUnit)}
              </strong>}
          </div>
        )}

        <FormField required label="Reason / Audit Note" htmlFor="adj-reason">
          <Input
            id="adj-reason"
            required value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
          />
        </FormField>
      </FormModal>
    </AsyncStateBoundary>
  );
}
