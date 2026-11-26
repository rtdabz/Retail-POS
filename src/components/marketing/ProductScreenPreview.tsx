import { useState } from 'react';
import { POS_SEED_STATE } from '../../data/posSeedData';
import { formatKg, formatSellingQty } from '../../utils/unitConversion';

type PreviewTabId = 'overview' | 'pos' | 'inventory' | 'purchasing';

const PREVIEW_TABS: { id: PreviewTabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pos', label: 'POS Checkout' },
  { id: 'inventory', label: 'Inventory (kg)' },
  { id: 'purchasing', label: 'Purchasing' },
];

/**
 * Interactive preview rendering real Rice & Feeds POS domain views and seed data
 * inside a desktop window frame.
 */
export function ProductScreenPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTabId>('pos');

  const sampleProducts = POS_SEED_STATE.products.slice(0, 4);
  const sampleTransactions = POS_SEED_STATE.transactions.slice(0, 4);
  const sampleOrders = POS_SEED_STATE.purchaseOrders.slice(0, 3);
  const sampleMovements = POS_SEED_STATE.stockMovements.slice(0, 3);

  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_14px_40px_-14px_rgba(20,83,45,0.14)]">
      {/* Window Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F0FDF4]/70 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#14532D]/25" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]/35" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]/50" />
          </div>
          <span className="text-xs font-medium text-[#1F2937]">
            Rice &amp; Feeds POS · Main Branch ({POS_SEED_STATE.settings.registerId})
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Application screen preview"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-0.5"
        >
          {PREVIEW_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                  selected
                    ? 'bg-[#16A34A] text-white'
                    : 'text-[#64748B] hover:bg-[#DCFCE7]/50 hover:text-[#14532D]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview Workspace Body */}
      <div className="grid grid-cols-1 bg-[#F0FDF4] md:grid-cols-12">
        {/* Compact Left Nav Mirror */}
        <aside className="hidden border-r border-[#15803D]/30 bg-[#14532D] p-3 text-white md:col-span-3 md:block lg:col-span-2">
          <div className="space-y-1 text-[11.5px]">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'pos', label: 'Point of Sale' },
              { id: 'inventory', label: 'Inventory' },
              { id: 'purchasing', label: 'Purchases' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as PreviewTabId)}
                className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#DCFCE7] font-semibold text-[#14532D]'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-6 border-t border-white/15 pt-3 text-[10.5px] text-[#DCFCE7]/80">
            <div className="font-medium text-white">Elena Santos</div>
            <div>Manager · Reg 01</div>
          </div>
        </aside>

        {/* Active Screen Frame */}
        <div className="p-4 sm:p-5 md:col-span-9 lg:col-span-10">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: "Today's Sales", value: '$4,535.80', sub: 'Rice & Feeds combined' },
                  { label: 'Transactions', value: '142', sub: 'Retail & wholesale receipts' },
                  { label: 'Inventory on Hand', value: '7,260 kg', sub: 'Across 10 active SKUs' },
                  { label: 'Low / Out SKUs', value: '7', sub: '2 depleted · 5 below min' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-lg border border-zinc-200/85 bg-white p-3"
                  >
                    <div className="text-[11px] font-medium text-zinc-500">{metric.label}</div>
                    <div className="mt-1 text-base font-semibold text-zinc-900 tabular-nums">
                      {metric.value}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-zinc-400">{metric.sub}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-zinc-200/85 bg-white">
                <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5 text-xs font-semibold text-zinc-900">
                  <span>Recent Store Receipts</span>
                  <span className="text-[11px] font-normal text-zinc-500">Base unit: kg</span>
                </div>
                <div className="divide-y divide-zinc-100 text-xs">
                  {sampleTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-zinc-900">
                          #{tx.receiptNo} · {tx.customer}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">{tx.itemsSummary}</div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-semibold text-zinc-900">${tx.amount.toFixed(2)}</div>
                        <div className="text-[10.5px] text-zinc-500">
                          {tx.pricingTier} · {tx.totalWeightKg} kg
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pos' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200/85 bg-white px-3 py-2">
                  <span className="text-xs font-medium text-zinc-700">
                    Counter Catalog · Dual Pricing Mode
                  </span>
                  <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 text-[11px] font-medium">
                    <span className="rounded bg-white px-2 py-0.5 text-zinc-900 shadow-2xs">
                      Retail (kg)
                    </span>
                    <span className="px-2 py-0.5 text-zinc-500">Wholesale (sack)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {sampleProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="rounded-lg border border-zinc-200/85 bg-white p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-zinc-900">{prod.name}</span>
                        <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 tabular-nums">
                          {formatKg(prod.stockKg)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                        {prod.sku} · 1 {prod.wholesaleUnit} = {prod.sackWeightKg} kg
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2 tabular-nums">
                        <div>
                          <span className="font-semibold text-zinc-900">
                            ${prod.retailPrice.toFixed(2)}/{prod.retailUnit}
                          </span>
                          <span className="mx-1.5 text-zinc-300">|</span>
                          <span className="text-zinc-600">
                            ${prod.wholesalePrice.toFixed(2)}/{prod.wholesaleUnit}
                          </span>
                        </div>
                        <span className="rounded border border-zinc-200 px-2 py-0.5 text-[10.5px] font-medium text-zinc-700">
                          + Add
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200/85 bg-white p-3.5 text-xs lg:col-span-4">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                  <span className="font-semibold text-zinc-900">Mixed Order Cart</span>
                  <span className="text-[10.5px] text-zinc-500">Register 01</span>
                </div>
                <div className="divide-y divide-zinc-100 py-1">
                  <div className="py-2">
                    <div className="flex justify-between font-medium text-zinc-900">
                      <span>Jasmine Fragrant Rice</span>
                      <span className="tabular-nums">$85.00</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 tabular-nums">
                      Wholesale · 2 sacks × $42.50 · 100 kg
                    </div>
                  </div>
                  <div className="py-2">
                    <div className="flex justify-between font-medium text-zinc-900">
                      <span>Jasmine Fragrant Rice</span>
                      <span className="tabular-nums">$4.80</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 tabular-nums">
                      Retail · 5 kg × $0.96 · 5 kg
                    </div>
                  </div>
                </div>
                <div className="mt-2 space-y-1 border-t border-zinc-100 pt-2.5 tabular-nums">
                  <div className="flex justify-between text-zinc-500">
                    <span>Deducted Inventory</span>
                    <span>105 kg</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-zinc-900">
                    <span>Total Due</span>
                    <span>$89.80</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-zinc-200/85 bg-white">
                <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5 text-xs font-semibold text-zinc-900">
                  <span>Base Warehouse Stock (kg)</span>
                  <span className="text-[11px] font-normal text-zinc-500">
                    Converted automatically across sacks &amp; retail
                  </span>
                </div>
                <div className="divide-y divide-zinc-100 text-xs">
                  {sampleProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2"
                    >
                      <div>
                        <div className="font-medium text-zinc-900">{p.name}</div>
                        <div className="text-[11px] text-zinc-500">
                          {p.warehouseBin} · {p.sackWeightKg} kg/{p.wholesaleUnit}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-zinc-900">{formatKg(p.stockKg)}</div>
                        <div className="text-[10.5px] text-zinc-500">
                          Min {formatKg(p.reorderPointKg)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200/85 bg-white px-3.5 py-2.5 text-xs">
                <div className="mb-1.5 font-semibold text-zinc-900">Recent Stock Ledger</div>
                <div className="space-y-1">
                  {sampleMovements.map((m) => (
                    <div key={m.id} className="flex justify-between text-[11px] text-zinc-600 tabular-nums">
                      <span>
                        {m.productName} ({m.type})
                      </span>
                      <span className={m.quantityDelta >= 0 ? 'font-medium text-emerald-700' : 'font-medium text-rose-600'}>
                        {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} kg → {m.newStock} kg
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'purchasing' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-lg border border-zinc-200/85 bg-white lg:col-span-7">
                <div className="border-b border-zinc-100 px-3.5 py-2.5 text-xs font-semibold text-zinc-900">
                  Supplier Purchase Orders
                </div>
                <div className="divide-y divide-zinc-100 text-xs">
                  {sampleOrders.map((po) => (
                    <div key={po.id} className="flex items-center justify-between px-3.5 py-2.5">
                      <div>
                        <div className="font-medium text-zinc-900">
                          #{po.poNumber} · {po.supplierName}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {po.lines
                            .map((l) => `${l.productName.split(' ')[0]} × ${formatSellingQty(l.orderedQty, 'sack', 'Wholesale')}`)
                            .join(', ')}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-zinc-900">${po.totalCost.toFixed(2)}</div>
                        <div className="text-[10.5px] text-zinc-500">{po.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs lg:col-span-5">
                <div className="font-semibold text-[#1F2937]">Daily Category Performance</div>
                <div className="mt-3 space-y-3 tabular-nums">
                  <div>
                    <div className="flex justify-between text-[11.5px]">
                      <span className="font-medium text-[#1F2937]">Rice Varieties</span>
                      <span className="font-semibold text-[#1F2937]">$3,360.40</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#DCFCE7]">
                      <div className="h-full w-[51%] bg-[#16A34A]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11.5px]">
                      <span className="font-medium text-[#1F2937]">Animal &amp; Aqua Feeds</span>
                      <span className="font-semibold text-[#1F2937]">$3,226.00</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#DCFCE7]">
                      <div className="h-full w-[49%] bg-[#64748B]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
