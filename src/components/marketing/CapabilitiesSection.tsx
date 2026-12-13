import {
  ArrowRight,
  BarChart3,
  ReceiptText,
  Scale,
  ScanBarcode,
  Truck,
} from 'lucide-react';
import { Reveal } from './Reveal';

const CAPABILITY_ROWS = [
  {
    icon: ScanBarcode,
    name: 'Point of Sale Checkout',
    scope: 'Retail kg & Wholesale sack',
    summary:
      'Switch catalog views between retail kilogram pricing and wholesale sack/bag pricing, accept mixed lines on a single receipt, and scan barcodes directly from desktop registers.',
    highlights: ['Mixed retail & sack lines', 'Grid & table catalog views', 'Barcode register ready'],
  },
  {
    icon: Scale,
    name: 'Base-Kilogram Inventory',
    scope: 'Single source of physical truth',
    summary:
      'Track warehouse stock in kilograms across every SKU. Wholesale sack sales, receiving docks, and cycle count adjustments convert automatically using each product’s sack capacity.',
    highlights: ['Automatic kg conversion', 'Bay & bin tracking', 'Reorder point thresholds'],
  },
  {
    icon: Truck,
    name: 'Purchasing & Mill Receiving',
    scope: 'Pending, partial & received POs',
    summary:
      'Issue supplier purchase orders by wholesale unit count, inspect incoming mill deliveries, and credit converted kilograms directly to bay inventory.',
    highlights: ['Mill PO lifecycle', 'Partial delivery support', 'Supplier lead-time logs'],
  },
  {
    icon: ReceiptText,
    name: 'Sales History & Credit Ledger',
    scope: 'Immutable receipt snapshots',
    summary:
      'Retain original unit prices, selling units, and kilogram conversions on every receipt even after price updates. Process refunds cleanly with automatic stock restoration.',
    highlights: ['Price-locked receipts', 'Farm & wholesale credit', '80mm / 58mm print output'],
  },
  {
    icon: BarChart3,
    name: 'Reporting & Role Access',
    scope: 'Category revenue & exports',
    summary:
      'Monitor category revenue shares, payment method breakdowns, CSV exports, and staff terminal permissions for Owners and cashiers.',
    highlights: ['Category sales mix', 'CSV ledger exports', 'Role-scoped terminals'],
  },
];

export function CapabilitiesSection() {
  return (
    <section
      id="capabilities"
      className="scroll-mt-16 border-b border-[#E2E8F0] bg-[#F8FCFA] py-16 lg:py-20"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-12">
        {/* Left Sticky Narrative & Architecture Summary */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <Reveal>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#15803D]">
                Core Capabilities
              </p>
              <h2 className="mt-2 font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[#1F2937] sm:text-[28px] sm:leading-[1.18]">
                Operational precision from receiving dock to counter
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#475569]">
                Every workflow writes to the same base-kilogram ledger so loose counter weights,
                full sacks, mill receipts, and customer returns stay reconciled without manual
                re-entry.
              </p>
            </Reveal>

            <Reveal delayMs={90}>
              <div className="mt-7 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <span className="text-xs font-semibold text-[#1F2937]">
                    Unified Conversion Model
                  </span>
                  <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-medium text-[#14532D]">
                    Base Unit: kg
                  </span>
                </div>

                <div className="mt-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0]/80 bg-[#F8FAFC] px-3 py-2">
                    <div>
                      <div className="font-medium text-[#1F2937]">Wholesale Sack / Bag</div>
                      <div className="text-[11px] text-[#64748B]">10 kg · 25 kg · 50 kg</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                    <div className="text-right font-semibold text-[#14532D] tabular-nums">
                      Auto-multiplied kg
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0]/80 bg-[#F8FAFC] px-3 py-2">
                    <div>
                      <div className="font-medium text-[#1F2937]">Loose Counter Sale</div>
                      <div className="text-[11px] text-[#64748B]">0.5 kg increments</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                    <div className="text-right font-semibold text-[#14532D] tabular-nums">
                      Direct kg deduction
                    </div>
                  </div>
                </div>

                <p className="mt-3.5 text-[11px] leading-5 text-[#64748B]">
                  Stock caps block overselling across mixed retail and wholesale cart lines before
                  tender is accepted.
                </p>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Right Scannable Capability Ledger */}
        <div className="lg:col-span-7">
          <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(20,83,45,0.04)]">
            {CAPABILITY_ROWS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.name} delayMs={idx * 55}>
                  <div className="group p-5 transition-colors duration-150 hover:bg-[#F0FDF4]/55 sm:p-6">
                    <div className="flex items-start gap-4">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#16A34A]/20 bg-[#F0FDF4] text-[#15803D] transition-colors duration-150 group-hover:bg-[#DCFCE7] group-hover:text-[#14532D]">
                        <Icon className="h-4.5 w-4.5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-[#1F2937]">{item.name}</h3>
                          <span className="text-[11px] font-medium text-[#15803D]">
                            {item.scope}
                          </span>
                        </div>

                        <p className="mt-1.5 text-[13px] leading-5.5 text-[#475569]">
                          {item.summary}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.highlights.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569] transition-colors group-hover:border-[#16A34A]/20 group-hover:bg-white"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
