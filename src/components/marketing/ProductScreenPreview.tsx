import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Minus,
  Plus,
  RotateCcw,
  ScanBarcode,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { POS_SEED_STATE } from '../../data/posSeedData';
import { buildDashboardOverview } from '../../services/posStore';
import type { Product, ProductCategory, SellingType } from '../../types/pos';
import {
  formatKg,
  formatSackEquivalent,
  formatSellingQty,
  getSellingUnit,
  getUnitPrice,
  roundCurrency,
  roundKg,
  toBaseKg,
} from '../../utils/unitConversion';
import { formatCurrency } from '../analytics';
import { BrandLogo } from '../brand/BrandLogo';
import { ProductThumbnail } from '../pos/ProductThumbnail';
import { Badge } from '../ui/Badge';
import { SegmentedControl, type SegmentedOption } from '../ui/SegmentedControl';

type PreviewTabId = 'pos' | 'overview' | 'inventory' | 'purchasing';
type PreviewCategoryFilter = 'All' | ProductCategory;

interface PreviewCartLine {
  productId: string;
  sellingType: SellingType;
  quantity: number;
}

const PREVIEW_TABS: readonly SegmentedOption<PreviewTabId>[] = [
  { id: 'pos', label: 'POS Checkout' },
  { id: 'overview', label: 'Overview' },
  { id: 'inventory', label: 'Inventory (kg)' },
  { id: 'purchasing', label: 'Purchasing' },
];

const SIDEBAR_ITEMS: {
  id: PreviewTabId;
  label: string;
  group: 'Operations' | 'Catalog';
  badge?: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', group: 'Operations', icon: LayoutDashboard },
  { id: 'pos', label: 'Point of Sale', group: 'Operations', badge: 'Reg 01', icon: ScanBarcode },
  { id: 'inventory', label: 'Inventory', group: 'Catalog', icon: Boxes },
  { id: 'purchasing', label: 'Purchases', group: 'Catalog', icon: ClipboardList },
];

const INITIAL_CART: PreviewCartLine[] = [
  { productId: 'prod-1', sellingType: 'Wholesale', quantity: 2 },
  { productId: 'prod-1', sellingType: 'Retail', quantity: 5 },
];

const MODULE_META: Record<PreviewTabId, { title: string; subtitle: string }> = {
  pos: {
    title: 'Counter Register · Dual Pricing Mode',
    subtitle: 'Combine loose kilograms and wholesale sacks on one receipt',
  },
  overview: {
    title: 'Operations Overview · Shift Snapshot',
    subtitle: 'Live shift revenue, transaction volume, and category split',
  },
  inventory: {
    title: 'Warehouse Stock Ledger (Base: kg)',
    subtitle: 'Automatic sack-to-kg conversion across bays and receiving logs',
  },
  purchasing: {
    title: 'Supplier Purchasing & Mill Receiving',
    subtitle: 'Track pending, partial, and received mill deliveries',
  },
};

function isDefaultCart(cart: PreviewCartLine[]): boolean {
  if (cart.length !== INITIAL_CART.length) return false;
  return cart.every(
    (item, idx) =>
      item.productId === INITIAL_CART[idx].productId &&
      item.sellingType === INITIAL_CART[idx].sellingType &&
      item.quantity === INITIAL_CART[idx].quantity
  );
}

/**
 * Interactive application showcase rendering authentic Retail POS screens
 * and live seed store calculations inside a polished commercial frame.
 */
export function ProductScreenPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTabId>('pos');
  const [categoryFilter, setCategoryFilter] = useState<PreviewCategoryFilter>('All');
  const [sellingMode, setSellingMode] = useState<SellingType>('Retail');
  const [cart, setCart] = useState<PreviewCartLine[]>(INITIAL_CART);
  const [previewNote, setPreviewNote] = useState<string | null>(null);

  const overview = useMemo(() => buildDashboardOverview(POS_SEED_STATE), []);
  const catalogProducts = useMemo(() => POS_SEED_STATE.products.slice(0, 4), []);
  const filteredProducts = useMemo(
    () =>
      categoryFilter === 'All'
        ? catalogProducts
        : catalogProducts.filter((p) => p.category === categoryFilter),
    [catalogProducts, categoryFilter]
  );

  const productMap = useMemo(
    () => new Map<string, Product>(POS_SEED_STATE.products.map((p) => [p.id, p])),
    []
  );

  const cartSummary = useMemo(() => {
    let totalAmount = 0;
    let totalKg = 0;
    const modes = new Set<SellingType>();

    const detailedLines = cart
      .map((line) => {
        const product = productMap.get(line.productId);
        if (!product) return null;
        const unitPrice = getUnitPrice(product, line.sellingType);
        const unitLabel = getSellingUnit(product, line.sellingType);
        const weightKg = toBaseKg(product, line.sellingType, line.quantity);
        const lineTotal = roundCurrency(unitPrice * line.quantity);
        totalAmount = roundCurrency(totalAmount + lineTotal);
        totalKg = roundKg(totalKg + weightKg);
        modes.add(line.sellingType);
        return {
          ...line,
          product,
          unitPrice,
          unitLabel,
          weightKg,
          lineTotal,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    const tierLabel =
      modes.size > 1 ? 'Mixed' : modes.has('Wholesale') ? 'Wholesale' : 'Retail';

    return { detailedLines, totalAmount, totalKg, tierLabel };
  }, [cart, productMap]);

  const getProductCartKg = (productId: string, list: PreviewCartLine[]) => {
    return list.reduce((sum, line) => {
      if (line.productId !== productId) return sum;
      const product = productMap.get(productId);
      if (!product) return sum;
      return roundKg(sum + toBaseKg(product, line.sellingType, line.quantity));
    }, 0);
  };

  const handleAddLine = (product: Product, mode: SellingType) => {
    const stepQty = mode === 'Retail' ? 5 : 1;
    const addKg = toBaseKg(product, mode, stepQty);
    const usedKg = getProductCartKg(product.id, cart);
    if (roundKg(usedKg + addKg) > product.stockKg) {
      setPreviewNote(`Stock cap reached for ${product.name} (${formatKg(product.stockKg)} on hand).`);
      return;
    }

    setPreviewNote(null);
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.sellingType === mode
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: roundKg(item.quantity + stepQty) } : item
        );
      }
      return [...prev, { productId: product.id, sellingType: mode, quantity: stepQty }];
    });
  };

  const handleAdjustLine = (productId: string, mode: SellingType, deltaSteps: number) => {
    const product = productMap.get(productId);
    if (!product) return;
    const stepQty = mode === 'Retail' ? 1 : 1;
    const delta = deltaSteps * stepQty;

    setPreviewNote(null);
    setCart((prev) => {
      const target = prev.find((l) => l.productId === productId && l.sellingType === mode);
      if (!target) return prev;
      const nextQty = roundKg(target.quantity + delta);
      if (nextQty <= 0) {
        return prev.filter((l) => !(l.productId === productId && l.sellingType === mode));
      }
      if (delta > 0) {
        const addedKg = toBaseKg(product, mode, delta);
        const currentProductKg = getProductCartKg(productId, prev);
        if (roundKg(currentProductKg + addedKg) > product.stockKg) {
          setPreviewNote(`Insufficient stock in ${product.warehouseBin} for another unit.`);
          return prev;
        }
      }
      return prev.map((l) =>
        l.productId === productId && l.sellingType === mode ? { ...l, quantity: nextQty } : l
      );
    });
  };

  const handleRemoveLine = (productId: string, mode: SellingType) => {
    setPreviewNote(null);
    setCart((prev) =>
      prev.filter((l) => !(l.productId === productId && l.sellingType === mode))
    );
  };

  const handleResetCart = () => {
    setCart(INITIAL_CART);
    setPreviewNote(null);
  };

  const sampleOrders = POS_SEED_STATE.purchaseOrders.slice(0, 3);
  const sampleMovements = POS_SEED_STATE.stockMovements.slice(0, 4);
  const inventoryProducts = POS_SEED_STATE.products.slice(0, 5);
  const currentMeta = MODULE_META[activeTab];
  const modifiedCart = !isDefaultCart(cart);

  return (
    <div className="overflow-hidden rounded-xl border border-[#CBD5E1]/90 bg-white shadow-[0_22px_50px_-16px_rgba(20,83,45,0.16),0_4px_12px_-4px_rgba(15,23,42,0.06)]">
      {/* Commercial Desktop Window Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]/70" />
          </div>
          <div className="h-3.5 w-px bg-[#E2E8F0]" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-xs font-semibold text-[#1F2937]">
              Retail POS
            </span>
            <span className="hidden text-xs text-[#94A3B8] sm:inline">/</span>
            <span className="hidden truncate text-xs text-[#64748B] sm:inline">
              {POS_SEED_STATE.settings.branchName} · {POS_SEED_STATE.settings.registerId}
            </span>
          </div>
        </div>

        <div className="flex max-w-full items-center gap-2.5 overflow-x-auto pb-0.5 sm:pb-0">
          <span className="hidden items-center gap-1.5 rounded-full border border-[#16A34A]/20 bg-[#DCFCE7]/60 px-2.5 py-0.5 text-[11px] font-medium text-[#14532D] xl:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
            Scale Ready · Base: kg
          </span>
          <div className="shrink-0 whitespace-nowrap">
            <SegmentedControl
              options={PREVIEW_TABS}
              value={activeTab}
              onChange={setActiveTab}
              size="xs"
              ariaLabel="Application screen preview"
            />
          </div>
        </div>
      </div>

      {/* Application Frame Body */}
      <div className="grid grid-cols-1 bg-[#F0FDF4] md:grid-cols-12">
        {/* Authentic Deep Forest Sidebar Mirror (md+) */}
        <aside className="hidden flex-col justify-between border-r border-[#15803D]/35 bg-[#14532D] p-3 text-white md:col-span-3 md:flex lg:col-span-2">
          <div>
            <div className="mb-3 border-b border-white/10 pb-2.5">
              <BrandLogo
                size="sm"
                tone="dark"
                title="Retail POS"
                subtitle="Main Branch"
              />
            </div>

            {(['Operations', 'Catalog'] as const).map((group) => {
              const items = SIDEBAR_ITEMS.filter((item) => item.group === group);
              return (
                <div key={group} className="mb-3 last:mb-0">
                  <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#DCFCE7]/65">
                    {group}
                  </div>
                  <div className="space-y-0.5 text-[11.5px]">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150 cursor-pointer ${
                            isActive
                              ? 'bg-[#DCFCE7] font-semibold text-[#14532D] shadow-2xs'
                              : 'text-white/85 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? 'text-[#15803D]' : 'text-white/75'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge && (
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9.5px] font-medium ${
                                isActive
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-white/15 text-[#DCFCE7]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg bg-[#15803D]/35 px-2.5 py-2 ring-1 ring-white/15">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[10px] font-semibold text-[#14532D]">
                RD
              </span>
              <div className="min-w-0 text-[10.5px]">
                <div className="truncate font-semibold text-white">Richie Dadubo</div>
                <div className="truncate text-[#DCFCE7]/80">Owner · Reg 01</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Active Workspace Canvas */}
        <div className="p-3.5 sm:p-5 md:col-span-9 lg:col-span-10">
          {/* Inner Workspace Context Header */}
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <div>
              <h3 className="text-[13px] font-semibold text-[#1F2937]">{currentMeta.title}</h3>
              <p className="text-[11px] text-[#64748B]">{currentMeta.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
              <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-medium text-[#14532D]">
                Interactive Preview
              </span>
            </div>
          </div>

          <div key={activeTab} className="animate-saas-fade">
            {activeTab === 'pos' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left Catalog Column */}
                <div className="space-y-3 lg:col-span-7">
                  {/* POS Filter & Selling Mode Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,83,45,0.03)]">
                    <div className="flex flex-wrap items-center gap-1">
                      {['All', ...new Set(catalogProducts.map(p => p.category))].map((cat) => {
                        const selected = categoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategoryFilter(cat)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#DCFCE7] text-[#14532D]'
                                : 'text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#1F2937]'
                            }`}
                          >
                            {cat === 'All' ? 'All SKUs' : cat}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      role="group"
                      aria-label="Preview selling unit mode"
                      className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] font-medium"
                    >
                      {(['Retail', 'Wholesale'] as const).map((mode) => {
                        const active = sellingMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setSellingMode(mode)}
                            className={`rounded px-2 py-0.5 transition-all duration-150 cursor-pointer ${
                              active
                                ? 'bg-white font-semibold text-[#14532D] shadow-2xs ring-1 ring-[#16A34A]/20'
                                : 'text-[#64748B] hover:text-[#1F2937]'
                            }`}
                          >
                            {mode === 'Retail' ? 'Retail (kg)' : 'Wholesale (sack)'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Product Grid */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {filteredProducts.map((prod) => {
                      const isLow = prod.stockKg <= prod.reorderPointKg;
                      const isWholesale = sellingMode === 'Wholesale';
                      const addLabel = isWholesale
                        ? `+ 1 ${prod.wholesaleUnit}`
                        : '+ 5 kg';

                      return (
                        <div
                          key={prod.id}
                          className="group flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs shadow-[0_1px_2px_rgba(20,83,45,0.03)] transition-[border-color,box-shadow] duration-150 hover:border-[#16A34A]/45 hover:shadow-xs"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-start gap-2.5">
                                <ProductThumbnail category={prod.category} size="sm" />
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-[#1F2937]">
                                    {prod.name}
                                  </div>
                                  <div className="mt-0.5 text-[10.5px] text-[#64748B] tabular-nums">
                                    {prod.sku} · 1 {prod.wholesaleUnit} = {prod.sackWeightKg} kg
                                  </div>
                                </div>
                              </div>
                              <Badge
                                variant={isLow ? 'warning' : 'success'}
                                className="shrink-0 tabular-nums"
                              >
                                {formatKg(prod.stockKg)}
                              </Badge>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0]/80 pt-2.5 tabular-nums">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                                  !isWholesale
                                    ? 'bg-[#DCFCE7] font-semibold text-[#14532D]'
                                    : 'text-[#64748B]'
                                }`}
                              >
                                {formatCurrency(prod.retailPrice)}/{prod.retailUnit}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                                  isWholesale
                                    ? 'bg-[#DCFCE7] font-semibold text-[#14532D]'
                                    : 'text-[#64748B]'
                                }`}
                              >
                                {formatCurrency(prod.wholesalePrice)}/{prod.wholesaleUnit}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddLine(prod, sellingMode)}
                              className="shrink-0 rounded-md border border-[#16A34A]/30 bg-[#F0FDF4] px-2 py-1 text-[11px] font-semibold text-[#15803D] transition-colors duration-150 hover:bg-[#16A34A] hover:text-white active:scale-[0.97] cursor-pointer"
                            >
                              {addLabel}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Mixed Order Cart */}
                <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-5">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1F2937]">Mixed Order Cart</span>
                        <Badge variant="brand">{cartSummary.tierLabel}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        {modifiedCart && (
                          <button
                            type="button"
                            onClick={handleResetCart}
                            title="Reset sample order"
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-[#64748B] transition-colors hover:bg-[#F0FDF4] hover:text-[#14532D] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reset
                          </button>
                        )}
                        <span className="text-[10.5px] font-medium text-[#64748B]">Reg 01</span>
                      </div>
                    </div>

                    {cartSummary.detailedLines.length === 0 ? (
                      <div className="py-8 text-center text-[11.5px] text-[#64748B]">
                        Click <strong className="text-[#15803D]">+ 5 kg</strong> or{' '}
                        <strong className="text-[#15803D]">+ 1 sack</strong> on any SKU to preview
                        mixed counter billing.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E2E8F0]/80 py-1">
                        {cartSummary.detailedLines.map((line) => (
                          <div
                            key={`${line.productId}-${line.sellingType}`}
                            className="py-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[#1F2937]">
                                  {line.product.name}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#64748B] tabular-nums">
                                  <span
                                    className={`rounded px-1 py-px font-medium ${
                                      line.sellingType === 'Wholesale'
                                        ? 'bg-[#DCFCE7] text-[#14532D]'
                                        : 'bg-[#F1F5F9] text-[#475569]'
                                    }`}
                                  >
                                    {line.sellingType}
                                  </span>
                                  <span>
                                    {formatSellingQty(line.quantity, line.unitLabel, line.sellingType)} ×{' '}
                                    {formatCurrency(line.unitPrice)}
                                  </span>
                                  <span>·</span>
                                  <span className="font-medium text-[#15803D]">
                                    {formatKg(line.weightKg)}
                                  </span>
                                </div>
                              </div>
                              <div className="shrink-0 text-right font-semibold text-[#1F2937] tabular-nums">
                                {formatCurrency(line.lineTotal)}
                              </div>
                            </div>

                            <div className="mt-1.5 flex items-center justify-between">
                              <div className="inline-flex items-center rounded border border-[#E2E8F0] bg-[#F8FAFC]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAdjustLine(line.productId, line.sellingType, -1)
                                  }
                                  aria-label={`Decrease ${line.product.name} quantity`}
                                  className="flex h-5 w-5 items-center justify-center text-[#64748B] transition-colors hover:bg-[#DCFCE7] hover:text-[#14532D] cursor-pointer"
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                                <span className="min-w-8 px-1.5 text-center text-[11px] font-semibold text-[#1F2937] tabular-nums">
                                  {line.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAdjustLine(line.productId, line.sellingType, 1)
                                  }
                                  aria-label={`Increase ${line.product.name} quantity`}
                                  className="flex h-5 w-5 items-center justify-center text-[#64748B] transition-colors hover:bg-[#DCFCE7] hover:text-[#14532D] cursor-pointer"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveLine(line.productId, line.sellingType)
                                }
                                aria-label={`Remove ${line.product.name} line`}
                                className="rounded p-1 text-[#94A3B8] transition-colors hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {previewNote && (
                      <div className="mt-2 flex items-center gap-1.5 rounded-md border border-[#D97706]/25 bg-amber-50 px-2.5 py-1.5 text-[11px] text-[#D97706]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{previewNote}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 tabular-nums">
                    <div className="flex justify-between text-[11px] text-[#64748B]">
                      <span>Customer</span>
                      <span className="font-medium text-[#1F2937]">Walk-in Counter · Cash</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-[#64748B]">
                      <span>Deducted Inventory</span>
                      <span className="font-semibold text-[#15803D]">
                        {formatKg(cartSummary.totalKg)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-[#E2E8F0]/80 pt-2">
                      <span className="text-xs font-semibold text-[#1F2937]">Total Due</span>
                      <span className="text-base font-semibold tracking-tight text-[#14532D]">
                        {formatCurrency(cartSummary.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'overview' && (
              <div className="space-y-4">
                {/* KPI Grid */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {overview.kpis.map((metric) => {
                    const isWarning = metric.tone === 'amber';
                    return (
                      <div
                        key={metric.id}
                        className="rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-[0_1px_2px_rgba(20,83,45,0.03)]"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-medium text-[#64748B]">
                            {metric.label}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isWarning
                                ? 'bg-amber-50 text-[#D97706]'
                                : 'bg-[#DCFCE7] text-[#15803D]'
                            }`}
                          >
                            {metric.delta}
                          </span>
                        </div>
                        <div className="mt-1.5 text-base font-semibold tracking-tight text-[#1F2937] tabular-nums sm:text-lg">
                          {metric.value}
                        </div>
                        <div className="mt-0.5 truncate text-[10.5px] text-[#64748B] tabular-nums">
                          {metric.sublabel}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Receipts + Category Split */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-8">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5 text-xs font-semibold text-[#1F2937]">
                      <span>Recent Store Receipts</span>
                      <span className="text-[11px] font-normal text-[#64748B]">
                        Immutable snapshot · Base unit: kg
                      </span>
                    </div>
                    <div className="divide-y divide-[#E2E8F0]/70 text-xs">
                      {POS_SEED_STATE.transactions.slice(0, 4).map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F0FDF4]/60"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-medium text-[#1F2937]">
                                #{tx.receiptNo} · {tx.customer}
                              </span>
                              <Badge
                                variant={
                                  tx.status === 'Pending' ? 'warning' : 'success'
                                }
                              >
                                {tx.status}
                              </Badge>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#64748B]">
                              {tx.itemsSummary}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <div className="font-semibold text-[#1F2937]">
                              {formatCurrency(tx.amount)}
                            </div>
                            <div className="text-[10.5px] text-[#64748B]">
                              {tx.pricingTier} · {tx.totalWeightKg} kg
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-4">
                    <div className="font-semibold text-[#1F2937]">Category Revenue Share</div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Today&apos;s shift across active SKUs
                    </p>
                    <div className="mt-3.5 space-y-3.5 tabular-nums">
                      {overview.categoryReport.map((cat, idx) => (
                        <div key={cat.category}>
                          <div className="flex justify-between text-[11.5px]">
                            <span className="font-medium text-[#1F2937]">{cat.category}</span>
                            <span className="font-semibold text-[#1F2937]">
                              {formatCurrency(cat.revenueToday)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#DCFCE7]">
                            <div
                              className={`h-full rounded-full ${
                                idx === 0 ? 'bg-[#16A34A]' : 'bg-[#14532D]'
                              }`}
                              style={{ width: `${cat.sharePercent}%` }}
                            />
                          </div>
                          <div className="mt-1 flex justify-between text-[10.5px] text-[#64748B]">
                            <span>{cat.skus} SKUs · {formatKg(cat.stockUnits)} left</span>
                            <span>{cat.sharePercent}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'inventory' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5 text-xs font-semibold text-[#1F2937]">
                    <span>Base Warehouse Stock (kg)</span>
                    <span className="text-[11px] font-normal text-[#64748B]">
                      Sack &amp; retail units synchronized
                    </span>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]/70 text-xs">
                    {inventoryProducts.map((p) => {
                      const pct = Math.min(
                        100,
                        Math.round((p.stockKg / Math.max(1, p.reorderPointKg * 2.5)) * 100)
                      );
                      const isLow = p.stockKg <= p.reorderPointKg;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F0FDF4]/60"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium text-[#1F2937]">{p.name}</span>
                              {isLow && (
                                <Badge variant="warning" className="shrink-0">
                                  Reorder
                                </Badge>
                              )}
                            </div>
                            <div className="mt-0.5 text-[10.5px] text-[#64748B]">
                              {p.warehouseBin} · {p.sackWeightKg} kg/{p.wholesaleUnit} ·{' '}
                              {formatSackEquivalent(p.stockKg, p.sackWeightKg, p.wholesaleUnit)}
                            </div>
                          </div>
                          <div className="w-28 shrink-0 text-right tabular-nums">
                            <div className="font-semibold text-[#1F2937]">
                              {formatKg(p.stockKg)}
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#DCFCE7]">
                              <div
                                className={`h-full rounded-full ${
                                  isLow ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                                }`}
                                style={{ width: `${Math.max(8, pct)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2 font-semibold text-[#1F2937]">
                    <span>Recent Stock Ledger</span>
                    <span className="text-[10.5px] font-normal text-[#64748B]">Audit trail</span>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]/70">
                    {sampleMovements.map((m) => (
                      <div key={m.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2 tabular-nums">
                          <span className="truncate font-medium text-[#1F2937]">
                            {m.productName}
                          </span>
                          <span
                            className={`shrink-0 font-semibold ${
                              m.quantityDelta >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                            }`}
                          >
                            {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} kg
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10.5px] text-[#64748B]">
                          <span className="truncate">{m.reason}</span>
                          <span className="shrink-0 tabular-nums">→ {formatKg(m.newStock)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'purchasing' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5 text-xs font-semibold text-[#1F2937]">
                    <span>Supplier Purchase Orders</span>
                    <span className="text-[11px] font-normal text-[#64748B]">
                      3 active mill orders
                    </span>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]/70 text-xs">
                    {sampleOrders.map((po) => {
                      const orderedKg = po.lines.reduce((sum, l) => {
                        const prod = productMap.get(l.productId);
                        return sum + l.orderedQty * (prod?.sackWeightKg ?? 25);
                      }, 0);
                      const badgeVariant =
                        po.status === 'Received'
                          ? 'success'
                          : po.status === 'Partial'
                          ? 'brand'
                          : 'warning';

                      return (
                        <div
                          key={po.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F0FDF4]/60"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#1F2937]">
                                #{po.poNumber} · {po.supplierName}
                              </span>
                              <Badge variant={badgeVariant}>{po.status}</Badge>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#64748B]">
                              {po.lines
                                .map(
                                  (l) =>
                                    `${l.productName.split(' ')[0]} × ${formatSellingQty(
                                      l.orderedQty,
                                      'sack',
                                      'Wholesale'
                                    )}`
                                )
                                .join(', ')}{' '}
                              · {formatKg(orderedKg)}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <div className="font-semibold text-[#1F2937]">
                              {formatCurrency(po.totalCost)}
                            </div>
                            <div className="text-[10.5px] text-[#64748B]">
                              Due {po.expectedDate}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-[0_1px_2px_rgba(20,83,45,0.03)] lg:col-span-5">
                  <div className="font-semibold text-[#1F2937]">Receiving &amp; Settlement Mix</div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Mill sacks convert automatically to base kg upon inspection
                  </p>

                  <div className="mt-3 space-y-2.5 tabular-nums">
                    {overview.paymentBreakdown.map((item) => (
                      <div key={item.method}>
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium text-[#1F2937]">{item.method}</span>
                          <span className="text-[#64748B]">
                            {formatCurrency(item.amount)} ({item.sharePercent}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#DCFCE7]">
                          <div
                            className="h-full rounded-full bg-[#16A34A]"
                            style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3.5 flex items-center gap-2 rounded-md border border-[#16A34A]/20 bg-[#F0FDF4] px-2.5 py-2 text-[11px] text-[#14532D]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                    <span>PO #4106 verified: +36 sacks (+1,800 kg) added to Bay A-01</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
