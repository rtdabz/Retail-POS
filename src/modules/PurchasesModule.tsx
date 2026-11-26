import { PackageCheck, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { PurchasesSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { DetailsModal, FormModal } from '../components/ui/modal';
import { FormField, Input, Select, Textarea } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { PurchaseOrder } from '../types/pos';
import { formatKg, formatSellingQty } from '../utils/unitConversion';

interface PurchasesModuleProps {
  onNotify?: (message: string) => void;
}

type PoFilter = 'All' | PurchaseOrder['status'];

export default function PurchasesModule({ onNotify }: PurchasesModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-purchases',
    fetcher: (signal) => fetchModuleBootstrap('purchases', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PoFilter>('All');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [inspectPo, setInspectPo] = useState<PurchaseOrder | null>(null);

  const [supplierId, setSupplierId] = useState(store.suppliers[0]?.id ?? '');
  const [productId, setProductId] = useState(store.products[0]?.id ?? '');
  const [orderedQty, setOrderedQty] = useState('25');
  const [unitCost, setUnitCost] = useState('22.00');
  const [expectedDate, setExpectedDate] = useState('Nov 28, 2026');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.purchaseOrders.filter((po) => {
      if (statusFilter !== 'All' && po.status !== statusFilter) return false;
      if (!q) return true;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q)
      );
    });
  }, [store.purchaseOrders, search, statusFilter]);

  const pageSize = 6;
  const pagedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  const openOrdersCount = store.purchaseOrders.filter((p) => p.status !== 'Received').length;
  const incomingUnits = store.purchaseOrders
    .filter((p) => p.status !== 'Received')
    .reduce(
      (sum, po) =>
        sum + po.lines.reduce((s, l) => s + Math.max(0, l.orderedQty - l.receivedQty), 0),
      0
    );
  const openValue = store.purchaseOrders
    .filter((p) => p.status !== 'Received')
    .reduce((sum, po) => sum + po.totalCost, 0);

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(orderedQty);
    const cost = Number(unitCost);

    if (!supplierId || !productId || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(cost) || cost <= 0) {
      setFormError('Select a supplier/product and enter valid positive quantity and cost.');
      return;
    }

    const po = posStore.createPurchaseOrder({
      supplierId,
      expectedDate: expectedDate.trim() || 'Next Delivery',
      notes: notes.trim() || undefined,
      lines: [{ productId, orderedQty: qty, unitCost: cost }],
    });

    onNotify?.(`Purchase Order #${po.poNumber} created.`);
    setCreateOpen(false);
    setFormError(null);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<PurchasesSkeleton />}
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
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search PO # or supplier…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All' },
                { id: 'Pending', label: 'Pending' },
                { id: 'Partial', label: 'Partial' },
                { id: 'Received', label: 'Received' },
              ]}
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              size="xs"
            />
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New Purchase Order
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="Open Purchase Orders" value={openOrdersCount} />
          <StatTile label="Units Awaiting Delivery" value={incomingUnits} />
          <StatTile label="Open PO Value" value={formatCurrency(openValue)} />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Purchase Orders &amp; Receiving</CardTitle>
              <CardDescription>Mill restock orders and warehouse receiving logs</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {pagedOrders.length === 0 ? (
              <div className="flex h-44 items-center justify-center text-xs text-zinc-500">
                No purchase orders found.
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">PO #</th>
                    <th className="px-3 py-2.5">Supplier</th>
                    <th className="px-3 py-2.5">Items</th>
                    <th className="px-3 py-2.5">Expected</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Total Cost</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                  {pagedOrders.map((po) => (
                    <tr
                      key={po.id}
                      onClick={() => setInspectPo(po)}
                      className="cursor-pointer transition-colors hover:bg-[#F0FDF4]"
                    >
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums">
                        #{po.poNumber}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-zinc-900">{po.supplierName}</div>
                        <div className="text-[11px] text-zinc-500">Ordered {po.orderDate}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600">
                        {po.lines.map((l) => `${l.productName} × ${l.orderedQty}`).join(', ')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-600">
                        {po.expectedDate}
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={
                            po.status === 'Received'
                              ? 'success'
                              : po.status === 'Partial'
                              ? 'warning'
                              : 'neutral'
                          }
                          dot
                        >
                          {po.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-zinc-900 tabular-nums">
                        {formatCurrency(po.totalCost)}
                      </td>
                      <td
                        className="whitespace-nowrap py-3 pl-3 pr-5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {po.status !== 'Received' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              posStore.receivePurchaseOrder(po.id);
                              onNotify?.(
                                `Received remaining stock for #${po.poNumber} into warehouse.`
                              );
                            }}
                          >
                            <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Receive Stock
                          </Button>
                        ) : (
                          <span className="text-xs text-zinc-400">Completed</span>
                        )}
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
            totalItems={filteredOrders.length}
            onPageChange={setPage}
          />
        </Card>
      </div>

      <FormModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFormError(null);
        }}
        onSubmit={handleCreatePo}
        title="Create Purchase Order"
        description="Order rice sacks or feed bags from a registered supplier."
        size="md"
        submitLabel="Submit PO"
        error={formError}
      >
        <FormField label="Supplier" htmlFor="po-supplier" required>
          <Select
            id="po-supplier"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          >
            {store.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.leadTimeDays}d lead time)
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Product SKU" htmlFor="po-product" required>
          <Select
            id="po-product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {store.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku} · Stock: {formatKg(p.stockKg)} · {p.sackWeightKg} kg/{p.wholesaleUnit})
              </option>
            ))}
          </Select>
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Order Quantity" htmlFor="po-qty" required>
            <Input
              id="po-qty"
              type="number"
              min="1"
              value={orderedQty}
              onChange={(e) => setOrderedQty(e.target.value)}
            />
          </FormField>
          <FormField label="Unit Cost ($)" htmlFor="po-cost" required>
            <Input
              id="po-cost"
              type="number"
              step="0.01"
              min="0.01"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Expected Delivery Date" htmlFor="po-expected">
          <Input
            id="po-expected"
            value={expectedDate}
            onChange={(e) => setExpectedDate(e.target.value)}
          />
        </FormField>

        <FormField label="Dock / Delivery Notes" htmlFor="po-notes">
          <Textarea
            id="po-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional delivery instructions…"
          />
        </FormField>
      </FormModal>

      <DetailsModal
        open={inspectPo !== null}
        onClose={() => setInspectPo(null)}
        title={`Purchase Order #${inspectPo?.poNumber ?? ''}`}
        description={inspectPo?.supplierName}
        size="md"
      >
        {inspectPo && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-zinc-50 p-3 text-xs">
              <span>Status: <strong>{inspectPo.status}</strong></span>
              <span className="tabular-nums">Total: <strong>{formatCurrency(inspectPo.totalCost)}</strong></span>
            </div>

            <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80">
              {inspectPo.lines.map((line) => {
                const prod = store.products.find((p) => p.id === line.productId);
                const unitName = prod?.wholesaleUnit ?? 'unit';
                const weightPerUnit = prod?.sackWeightKg ?? 0;
                return (
                  <div key={line.productId} className="flex items-center justify-between p-3 text-xs">
                    <div>
                      <div className="font-medium text-zinc-900">{line.productName}</div>
                      <div className="text-[11px] text-zinc-500">
                        {line.sku} · {formatCurrency(line.unitCost)} / {unitName}
                        {weightPerUnit > 0 ? ` (${weightPerUnit} kg/${unitName})` : ''}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold text-zinc-900">
                        {formatSellingQty(line.receivedQty, unitName, 'Wholesale')} /{' '}
                        {formatSellingQty(line.orderedQty, unitName, 'Wholesale')}
                      </div>
                      {weightPerUnit > 0 && (
                        <div className="text-[11px] text-zinc-400">
                          {formatKg(line.orderedQty * weightPerUnit)} ordered
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {inspectPo.notes && (
              <div className="rounded-lg border border-zinc-200/80 p-3 text-xs text-zinc-600">
                <div className="text-[11px] font-medium text-zinc-400">Notes</div>
                <div className="mt-1">{inspectPo.notes}</div>
              </div>
            )}
          </div>
        )}
      </DetailsModal>
    </AsyncStateBoundary>
  );
}
