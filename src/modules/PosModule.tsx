import {
  LayoutGrid,
  List,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { ProductThumbnail } from '../components/pos/ProductThumbnail';
import { SaleConfirmationModal } from '../components/pos/SaleConfirmationModal';
import { ReceiptDocumentModal } from '../components/receipts/ReceiptDocumentModal';
import { PosCheckoutSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormField, Input, Select } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { authService } from '../services/authService';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { NavItemId } from '../types/dashboard';
import type {
  PaymentMethod,
  PosTransaction,
  Product,
  SellingType,
} from '../types/pos';
import { getActiveDocumentMode } from '../utils/receiptDocument';
import {
  formatKg,
  formatSellingQty,
  getAvailableSellingUnits,
  getKgPerSellingUnit,
  getSellingUnit,
  getUnitPrice,
  roundCurrency,
  roundKg,
  toBaseKg,
} from '../utils/unitConversion';
import {
  getPosViewPreference,
  setPosViewPreference,
  type PosCatalogView,
} from '../utils/posViewPreference';

interface PosModuleProps {
  onNavigate?: (id: NavItemId) => void;
  onNotify?: (message: string) => void;
}

type CategoryFilter = 'All' | 'Rice' | 'Feeds';

const CATEGORY_OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: 'All', label: 'All Items' },
  { id: 'Rice', label: 'Rice' },
  { id: 'Feeds', label: 'Feeds' },
];

const SELLING_MODE_OPTIONS: { id: SellingType; label: string }[] = [
  { id: 'Retail', label: 'Retail (kg)' },
  { id: 'Wholesale', label: 'Wholesale (sack)' },
];

interface PosCartEntry {
  productId: string;
  sellingType: SellingType;
  quantity: number;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Bank Transfer', 'Credit Terms'];
const POS_GRID_PAGE_SIZE = 6;
const POS_TABLE_PAGE_SIZE = 8;
const RETAIL_QUICK_QUANTITIES = [0.5, 1, 1.5] as const;

interface CartQuantityInputProps {
  value: number;
  isRetail: boolean;
  ariaLabel: string;
  onCommit: (nextQty: number) => void;
  onInvalid?: (message: string) => void;
}

function CartQuantityInput({
  value,
  isRetail,
  ariaLabel,
  onCommit,
  onInvalid,
}: CartQuantityInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitDraft = (raw: string) => {
    const trimmed = raw.trim();
    const parsed = Number(trimmed);
    if (!trimmed || !Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(value));
      onInvalid?.('Quantity must be greater than zero.');
      return;
    }

    if (!isRetail && !Number.isInteger(parsed)) {
      const whole = Math.floor(parsed);
      if (whole <= 0) {
        setDraft(String(value));
        onInvalid?.('Wholesale quantity must be at least 1 whole unit.');
        return;
      }
      setDraft(String(whole));
      onCommit(whole);
      return;
    }

    const normalized = roundKg(parsed);
    if (normalized <= 0) {
      setDraft(String(value));
      onInvalid?.('Quantity must be greater than zero.');
      return;
    }
    setDraft(String(normalized));
    onCommit(normalized);
  };

  return (
    <input
      type="number"
      min={isRetail ? '0.5' : '1'}
      step={isRetail ? '0.5' : '1'}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '' || raw.endsWith('.')) return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          if (!isRetail && !Number.isInteger(parsed)) return;
          const normalized = roundKg(parsed);
          if (normalized > 0) {
            onCommit(normalized);
          }
        }
      }}
      onBlur={() => commitDraft(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      className="h-6 w-14 rounded border border-zinc-200 bg-white px-1 text-center text-xs font-semibold text-zinc-900 tabular-nums focus:border-emerald-500 focus:outline-none"
    />
  );
}

export default function PosModule({ onNotify }: PosModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-pos-init',
    fetcher: (signal) => fetchModuleBootstrap('pos', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [sellingMode, setSellingMode] = useState<SellingType>('Retail');
  const [viewMode, setViewMode] = useState<PosCatalogView>(() => getPosViewPreference());
  const [page, setPage] = useState(1);
  const [customerId, setCustomerId] = useState<string>('cust-walkin');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [cashTenderedInput, setCashTenderedInput] = useState<string>('');
  const [cart, setCart] = useState<PosCartEntry[]>([]);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmSaleOpen, setConfirmSaleOpen] = useState(false);
  const [isFinalizingSale, setIsFinalizingSale] = useState(false);
  const [confirmModalError, setConfirmModalError] = useState<string | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<PosTransaction | null>(null);

  const cartScrollRef = useRef<HTMLDivElement>(null);
  const prevCartLenRef = useRef(0);
  const finalizingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (cart.length > prevCartLenRef.current && cartScrollRef.current) {
      cartScrollRef.current.scrollTop = cartScrollRef.current.scrollHeight;
    }
    prevCartLenRef.current = cart.length;
  }, [cart.length]);

  const activeProducts = useMemo(
    () => store.products.filter((p) => p.active),
    [store.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((prod) => {
      const matchCat = category === 'All' || prod.category === category;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.barcode.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, category, search]);

  const catalogPageSize =
    viewMode === 'table' ? POS_TABLE_PAGE_SIZE : POS_GRID_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / catalogPageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const pagedProducts = useMemo(() => {
    const start = (safePage - 1) * catalogPageSize;
    return filteredProducts.slice(start, start + catalogPageSize);
  }, [filteredProducts, safePage, catalogPageSize]);

  const handleSearchChange = (nextSearch: string) => {
    setSearch(nextSearch);
    setPage(1);
  };

  const handleCategoryChange = (nextCategory: CategoryFilter) => {
    setCategory(nextCategory);
    setPage(1);
  };

  const productMap = useMemo(
    () => new Map(store.products.map((p) => [p.id, p])),
    [store.products]
  );

  const usedKgByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of cart) {
      const product = productMap.get(entry.productId);
      if (!product) continue;
      const entryKg = toBaseKg(product, entry.sellingType, entry.quantity);
      map.set(entry.productId, roundKg((map.get(entry.productId) ?? 0) + entryKg));
    }
    return map;
  }, [cart, productMap]);

  const addToCart = (
    product: Product,
    mode: SellingType = sellingMode,
    requestedQty = 1
  ) => {
    if (product.stockKg <= 0) return;
    setCheckoutError(null);

    const normalizedQty =
      mode === 'Wholesale' ? Math.floor(requestedQty) : roundKg(requestedQty);
    if (!Number.isFinite(normalizedQty) || normalizedQty <= 0) {
      setCheckoutError('Quantity must be greater than zero.');
      return;
    }

    const usedKg = usedKgByProduct.get(product.id) ?? 0;
    const remainingKg = Math.max(0, roundKg(product.stockKg - usedKg));
    const addedKg = toBaseKg(product, mode, normalizedQty);
    const unitLabel = getSellingUnit(product, mode);

    if (remainingKg + 0.001 < addedKg) {
      setCheckoutError(
        `Insufficient stock for ${product.name}: only ${formatKg(remainingKg)} remaining (requires ${formatKg(addedKg)} for ${formatSellingQty(normalizedQty, unitLabel, mode)}).`
      );
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.sellingType === mode
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id && item.sellingType === mode
            ? { ...item, quantity: roundKg(item.quantity + normalizedQty) }
            : item
        );
      }
      return [...prev, { productId: product.id, sellingType: mode, quantity: normalizedQty }];
    });
  };

  const removeFromCart = (productId: string, sellingType: SellingType) => {
    setCheckoutError(null);
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.sellingType === sellingType)
      )
    );
  };

  const updateCartQty = (
    productId: string,
    sellingType: SellingType,
    nextQty: number,
    options?: { allowRemove?: boolean }
  ) => {
    setCheckoutError(null);
    const product = productMap.get(productId);
    if (!product) return;

    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      if (options?.allowRemove) {
        removeFromCart(productId, sellingType);
      } else {
        setCheckoutError('Quantity must be greater than zero.');
      }
      return;
    }

    const usedByOtherLines = cart.reduce((sum, item) => {
      if (item.productId === productId && item.sellingType === sellingType) return sum;
      return roundKg(sum + toBaseKg(product, item.sellingType, item.quantity));
    }, 0);

    const remainingKgForLine = Math.max(0, roundKg(product.stockKg - usedByOtherLines));
    const maxAllowed = getAvailableSellingUnits(
      { stockKg: remainingKgForLine, sackWeightKg: product.sackWeightKg },
      sellingType
    );

    const normalized =
      sellingType === 'Wholesale' ? Math.floor(nextQty) : roundKg(nextQty);

    if (normalized <= 0) {
      removeFromCart(productId, sellingType);
      return;
    }

    if (normalized > maxAllowed) {
      const unitLabel = getSellingUnit(product, sellingType);
      setCheckoutError(
        `Maximum available for ${product.name} (${sellingType}) is ${formatSellingQty(
          maxAllowed,
          unitLabel,
          sellingType
        )} (${formatKg(remainingKgForLine)} unallocated).`
      );
    }

    const capped = Math.min(normalized, maxAllowed);
    if (capped <= 0) return;

    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.sellingType === sellingType
          ? { ...item, quantity: capped }
          : item
      )
    );
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;

    const exact = activeProducts.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
    );
    if (exact) {
      addToCart(exact);
      setSearch('');
      setPage(1);
    } else if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearch('');
      setPage(1);
    }
  };

  const cartLines = useMemo(() => {
    return cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product) return null;
        const unitPrice = getUnitPrice(product, item.sellingType);
        const sellingUnit = getSellingUnit(product, item.sellingType);
        const weightKg = toBaseKg(product, item.sellingType, item.quantity);
        return {
          key: `${product.id}::${item.sellingType}`,
          product,
          sellingType: item.sellingType,
          sellingUnit,
          quantity: item.quantity,
          unitPrice,
          lineTotal: roundCurrency(unitPrice * item.quantity),
          weightKg,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, productMap]);

  const subtotal = useMemo(
    () => roundCurrency(cartLines.reduce((sum, l) => sum + l.lineTotal, 0)),
    [cartLines]
  );
  const totalWeightKg = useMemo(
    () => roundKg(cartLines.reduce((sum, l) => sum + l.weightKg, 0)),
    [cartLines]
  );
  const activeDocMode = getActiveDocumentMode(store.settings.bir);
  const effectiveTaxRate =
    activeDocMode === 'VAT_INVOICE' ? Math.max(0, store.settings.taxRatePercent) : 0;
  const taxAmount = roundCurrency((subtotal * effectiveTaxRate) / 100);
  const totalAmount = roundCurrency(subtotal + taxAmount);
  const tenderedNumber = Number(cashTenderedInput) || 0;
  const changeDue =
    paymentMethod === 'Cash'
      ? Math.max(0, roundCurrency(tenderedNumber - totalAmount))
      : 0;

  const cartModeSummary = useMemo(() => {
    const modes = new Set(cartLines.map((l) => l.sellingType));
    if (modes.size > 1) return 'Mixed (Retail & Wholesale)';
    if (modes.size === 1) {
      const only = Array.from(modes)[0];
      return `${only} (${only === 'Wholesale' ? 'sack/bag' : 'kg'})`;
    }
    return `${sellingMode} (${sellingMode === 'Wholesale' ? 'sack/bag' : 'kg'})`;
  }, [cartLines, sellingMode]);

  const selectedCustomer = store.customers.find((c) => c.id === customerId) ?? store.customers[0];
  const activeCashierName = authService.getSession()?.name ?? 'Elena Santos';
  const selectedBranchLabel = `${store.settings.branchName} · ${store.settings.registerId}`;
  const effectiveTenderedAmount =
    paymentMethod === 'Credit Terms'
      ? 0
      : paymentMethod === 'Cash'
      ? tenderedNumber
      : totalAmount;

  const handleChangeViewMode = (nextView: PosCatalogView) => {
    setViewMode(nextView);
    setPosViewPreference(nextView);
  };

  const validateCheckoutState = (
    productsSource = store.products,
    customersSource = store.customers,
    settingsSource = store.settings
  ): { ok: true } | { ok: false; message: string } => {
    if (cart.length === 0) {
      return { ok: false, message: 'Add at least one rice or feed item to complete checkout.' };
    }

    const liveProductMap = new Map(productsSource.map((p) => [p.id, p]));
    const requestedKgByProduct = new Map<string, number>();
    let liveSubtotal = 0;

    for (const entry of cart) {
      const prod = liveProductMap.get(entry.productId);
      if (!prod || !prod.active) {
        return {
          ok: false,
          message: 'One or more products in your order are no longer active or available.',
        };
      }
      if (!Number.isFinite(entry.quantity) || entry.quantity <= 0) {
        return {
          ok: false,
          message: `Invalid quantity specified for ${prod.name}.`,
        };
      }
      if (entry.sellingType === 'Wholesale' && !Number.isInteger(roundKg(entry.quantity))) {
        return {
          ok: false,
          message: `Wholesale quantity for ${prod.name} must be a whole number.`,
        };
      }

      const lineKg = toBaseKg(prod, entry.sellingType, roundKg(entry.quantity));
      const cumulativeKg = roundKg((requestedKgByProduct.get(prod.id) ?? 0) + lineKg);
      if (cumulativeKg > prod.stockKg + 0.001) {
        return {
          ok: false,
          message: `Insufficient stock for ${prod.name}: requested ${formatKg(cumulativeKg)}, only ${formatKg(prod.stockKg)} available.`,
        };
      }
      requestedKgByProduct.set(prod.id, cumulativeKg);

      const price = getUnitPrice(prod, entry.sellingType);
      liveSubtotal = roundCurrency(liveSubtotal + roundCurrency(price * roundKg(entry.quantity)));
    }

    const liveDocMode = getActiveDocumentMode(settingsSource.bir);
    const liveVatRate =
      liveDocMode === 'VAT_INVOICE' ? Math.max(0, settingsSource.taxRatePercent) : 0;
    const liveTax = roundCurrency((liveSubtotal * liveVatRate) / 100);
    const liveTotal = roundCurrency(liveSubtotal + liveTax);

    if (paymentMethod === 'Cash' && tenderedNumber < liveTotal) {
      return {
        ok: false,
        message: `Cash tendered (${formatCurrency(tenderedNumber)}) is less than total (${formatCurrency(liveTotal)}).`,
      };
    }

    const liveCustomer =
      customersSource.find((c) => c.id === customerId) ?? customersSource[0];
    if (paymentMethod === 'Credit Terms') {
      if (liveCustomer.type === 'Walk-in') {
        return {
          ok: false,
          message: 'Walk-in customers cannot use Credit Terms. Select a registered account.',
        };
      }
      if (
        liveCustomer.creditLimit > 0 &&
        liveCustomer.creditBalance + liveTotal > liveCustomer.creditLimit
      ) {
        return {
          ok: false,
          message: `Exceeds ${liveCustomer.name} credit limit (${formatCurrency(liveCustomer.creditLimit)}).`,
        };
      }
    }

    return { ok: true };
  };

  const handleOpenConfirmation = () => {
    const check = validateCheckoutState();
    if (!check.ok) {
      setCheckoutError(check.message);
      return;
    }
    setCheckoutError(null);
    setConfirmModalError(null);
    setConfirmSaleOpen(true);
  };

  const handleGoBackFromConfirm = () => {
    if (finalizingRef.current || isFinalizingSale) return;
    setConfirmSaleOpen(false);
    setConfirmModalError(null);
  };

  const handleConfirmSale = async () => {
    if (finalizingRef.current || isFinalizingSale) return;
    finalizingRef.current = true;
    setIsFinalizingSale(true);
    setConfirmModalError(null);
    setCheckoutError(null);

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 120));
      if (!mountedRef.current) return;

      const liveState = posStore.getState();
      const recheck = validateCheckoutState(
        liveState.products,
        liveState.customers,
        liveState.settings
      );
      if (!recheck.ok) {
        setConfirmModalError(recheck.message);
        setCheckoutError(recheck.message);
        return;
      }

      const liveTotal = (() => {
        const map = new Map(liveState.products.map((p) => [p.id, p]));
        const sub = roundCurrency(
          cart.reduce((sum, item) => {
            const p = map.get(item.productId);
            if (!p) return sum;
            return sum + roundCurrency(getUnitPrice(p, item.sellingType) * roundKg(item.quantity));
          }, 0)
        );
        const mode = getActiveDocumentMode(liveState.settings.bir);
        const vat =
          mode === 'VAT_INVOICE' ? Math.max(0, liveState.settings.taxRatePercent) : 0;
        return roundCurrency(sub + roundCurrency((sub * vat) / 100));
      })();

      const receipt = posStore.completeSale({
        customerId,
        pricingTier: sellingMode,
        paymentMethod,
        amountTendered: paymentMethod === 'Cash' ? tenderedNumber : liveTotal,
        cashierName: activeCashierName,
        items: cart,
      });

      setCart([]);
      setCashTenderedInput('');
      setCheckoutError(null);
      setConfirmModalError(null);
      setConfirmSaleOpen(false);
      setCompletedReceipt(receipt);
      onNotify?.(
        receipt.officialInvoiceNo
          ? `Sale completed · Invoice #${receipt.officialInvoiceNo} (${formatCurrency(receipt.amount)}).`
          : `Sale #${receipt.receiptNo} recorded (${formatCurrency(receipt.amount)}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete sale. Check stock levels.';
      if (mountedRef.current) {
        setConfirmModalError(msg);
        setCheckoutError(msg);
      }
    } finally {
      finalizingRef.current = false;
      if (mountedRef.current) {
        setIsFinalizingSale(false);
      }
    }
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<PosCheckoutSkeleton viewMode={viewMode} />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      className="flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden"
    >
      <div className="flex flex-1 min-h-0 min-w-0 flex-col gap-5 overflow-hidden xl:grid xl:grid-cols-12 xl:grid-rows-[minmax(0,1fr)]">
        {/* Left 8 cols: Product Catalog & Barcode Entry */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 overflow-hidden xl:col-span-8 xl:h-full">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/85 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <SearchInput
              value={search}
              onChange={handleSearchChange}
              onKeyDown={handleBarcodeEnter}
              placeholder="Scan barcode, enter SKU, or search rice & feeds (Enter to add)…"
              className="min-w-[240px] flex-1"
            />

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                options={CATEGORY_OPTIONS}
                value={category}
                onChange={handleCategoryChange}
                size="xs"
                ariaLabel="POS category filter"
              />
              <SegmentedControl
                options={SELLING_MODE_OPTIONS}
                value={sellingMode}
                onChange={setSellingMode}
                size="xs"
                ariaLabel="Selling mode"
              />

              {/* Grid / Table View Switcher */}
              <div
                role="group"
                aria-label="Catalog display mode"
                className="inline-flex items-center rounded-lg border border-zinc-200/80 bg-zinc-50 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => handleChangeViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  title="Grid view"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-zinc-900 shadow-2xs ring-1 ring-zinc-200/75'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  title="Table view"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white text-zinc-900 shadow-2xs ring-1 ring-zinc-200/75'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Table</span>
                </button>
              </div>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
              <Card className="flex min-h-0 flex-1 flex-col">
                <CardContent className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-zinc-900">No matching products</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Try clearing the search query or switching category filters.
                  </p>
                </CardContent>
              </Card>
              <Pagination
                page={safePage}
                pageSize={catalogPageSize}
                totalItems={0}
                onPageChange={setPage}
                itemLabel="products"
                variant="card"
                ariaLabel="POS product catalog pagination"
                className="shrink-0"
              />
            </div>
          ) : viewMode === 'grid' ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <div
                  className={`grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 ${
                    pagedProducts.length > 3
                      ? 'min-h-full lg:grid-rows-[repeat(2,minmax(215px,1fr))]'
                      : ''
                  }`}
                >
                  {pagedProducts.map((prod) => {
                const inModeQty =
                  cart.find(
                    (c) => c.productId === prod.id && c.sellingType === sellingMode
                  )?.quantity ?? 0;
                const usedKg = usedKgByProduct.get(prod.id) ?? 0;
                const remainingKg = Math.max(0, roundKg(prod.stockKg - usedKg));
                const sellingUnit = getSellingUnit(prod, sellingMode);
                const unitKg = getKgPerSellingUnit(prod, sellingMode);
                const availableInMode = getAvailableSellingUnits(
                  { stockKg: prod.stockKg, sackWeightKg: prod.sackWeightKg },
                  sellingMode
                );
                const canAddOne = remainingKg + 0.001 >= unitKg;
                const isOut = prod.stockKg <= 0;
                const isLow = prod.stockKg > 0 && prod.stockKg <= prod.reorderPointKg;
                const activePrice = getUnitPrice(prod, sellingMode);

                return (
                  <div
                    key={prod.id}
                    className={`flex h-full flex-col justify-between rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors ${
                      usedKg > 0
                        ? 'border-emerald-300 ring-1 ring-emerald-500/20'
                        : 'border-zinc-200/85 hover:border-zinc-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ProductThumbnail category={prod.category} size="md" />
                          <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                            {prod.category}
                          </Badge>
                        </div>
                        <Badge
                          variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                          dot
                        >
                          {isOut
                            ? 'Out of Stock'
                            : sellingMode === 'Wholesale'
                            ? `${formatSellingQty(availableInMode, sellingUnit, 'Wholesale')} left`
                            : `${formatKg(prod.stockKg)} left`}
                        </Badge>
                      </div>

                      <div className="mt-3">
                        <div className="truncate text-[13.5px] font-semibold text-zinc-900">
                          {prod.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                          {prod.sku} · {prod.sackWeightKg} kg/{prod.wholesaleUnit} ·{' '}
                          {formatKg(prod.stockKg)} on hand
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
                        <div>
                          <div className="text-base font-semibold text-zinc-900 tabular-nums">
                            {formatCurrency(activePrice)}
                            <span className="ml-1 text-xs font-normal text-zinc-500">
                              / {sellingUnit}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {sellingMode === 'Wholesale'
                              ? `Wholesale (${prod.sackWeightKg} kg ${sellingUnit})`
                              : 'Retail (per kg)'}
                          </div>
                        </div>

                        <Button
                          size="sm"
                          variant={inModeQty > 0 ? 'primary' : 'outline'}
                          disabled={!canAddOne}
                          onClick={() => addToCart(prod, sellingMode)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {inModeQty > 0
                            ? `Added (${formatSellingQty(inModeQty, sellingUnit, sellingMode)})`
                            : `Add ${sellingUnit}`}
                        </Button>
                      </div>

                      {sellingMode === 'Retail' && (
                        <div
                          className="mt-2.5 flex items-center gap-1.5"
                          role="group"
                          aria-label={`Quick quantity options for ${prod.name}`}
                        >
                          {RETAIL_QUICK_QUANTITIES.map((quickQty) => {
                            const canAddQuick = remainingKg + 0.001 >= quickQty;
                            return (
                              <button
                                key={quickQty}
                                type="button"
                                disabled={!canAddQuick}
                                onClick={() => addToCart(prod, 'Retail', quickQty)}
                                aria-label={`Add ${quickQty} kg of ${prod.name}`}
                                className="flex-1 rounded-md border border-[#E2E8F0] bg-[#F0FDF4]/65 px-2 py-1 text-[11px] font-medium text-[#14532D] transition-colors hover:border-[#16A34A]/50 hover:bg-[#DCFCE7] disabled:pointer-events-none disabled:opacity-45 cursor-pointer tabular-nums"
                              >
                                +{quickQty} kg
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
                </div>
              </div>

              <Pagination
                page={safePage}
                pageSize={catalogPageSize}
                totalItems={filteredProducts.length}
                onPageChange={setPage}
                itemLabel="products"
                variant="card"
                ariaLabel="POS product catalog pagination"
                className="shrink-0"
              />
            </div>
          ) : (
            <Card className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <table className="w-full table-fixed flex h-full min-h-0 flex-col border-collapse text-left">
                  <thead className="shrink-0 border-b border-zinc-100 bg-zinc-50">
                    <tr className="grid w-full grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,2.1fr)] items-center text-[10.5px] font-semibold uppercase tracking-[0.03em] leading-tight text-zinc-500">
                      <th className="py-2.5 pl-3 pr-2">Product</th>
                      <th className="px-2 py-2.5">SKU / Barcode</th>
                      <th className="px-2 py-2.5">Category</th>
                      <th className="px-2 py-2.5 text-right">{sellingMode} Price</th>
                      <th className="px-2 py-2.5">Available Stock</th>
                      <th className="py-2.5 pl-2 pr-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="flex min-h-0 flex-1 flex-col divide-y divide-zinc-100 overflow-y-auto overflow-x-hidden text-[12.5px]">
                    {pagedProducts.map((prod) => {
                      const inModeQty =
                        cart.find(
                          (c) => c.productId === prod.id && c.sellingType === sellingMode
                        )?.quantity ?? 0;
                      const usedKg = usedKgByProduct.get(prod.id) ?? 0;
                      const remainingKg = Math.max(0, roundKg(prod.stockKg - usedKg));
                      const sellingUnit = getSellingUnit(prod, sellingMode);
                      const unitKg = getKgPerSellingUnit(prod, sellingMode);
                      const availableInMode = getAvailableSellingUnits(
                        { stockKg: prod.stockKg, sackWeightKg: prod.sackWeightKg },
                        sellingMode
                      );
                      const canAddOne = remainingKg + 0.001 >= unitKg;
                      const isOut = prod.stockKg <= 0;
                      const isLow = prod.stockKg > 0 && prod.stockKg <= prod.reorderPointKg;
                      const activePrice = getUnitPrice(prod, sellingMode);

                      return (
                        <tr
                          key={prod.id}
                          className={`grid min-h-[48px] sm:min-h-[52px] w-full flex-1 grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,2.1fr)] items-center transition-colors ${
                            usedKg > 0 ? 'bg-[#DCFCE7]/50' : 'hover:bg-[#F0FDF4]'
                          }`}
                        >
                          <td className="py-2 pl-3 pr-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="hidden md:inline-flex shrink-0">
                                <ProductThumbnail category={prod.category} size="sm" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div
                                  className="break-words line-clamp-2 font-medium leading-tight text-zinc-900"
                                  title={prod.name}
                                >
                                  {prod.name}
                                </div>
                                <div className="truncate text-[10.5px] text-zinc-500">
                                  1 {prod.wholesaleUnit} = {prod.sackWeightKg} kg
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-[11.5px] tabular-nums">
                            <div className="truncate font-medium text-zinc-800" title={prod.sku}>
                              {prod.sku}
                            </div>
                            <div
                              className="truncate text-[10.5px] text-zinc-400"
                              title={`#${prod.barcode}`}
                            >
                              #{prod.barcode}
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                              {prod.category}
                            </Badge>
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums">
                            <div className="whitespace-nowrap font-semibold text-zinc-900">
                              {formatCurrency(activePrice)}
                              <span className="text-[11px] font-normal text-zinc-500">
                                /{sellingUnit}
                              </span>
                            </div>
                            <div className="truncate text-[10px] text-zinc-400">
                              {sellingMode === 'Wholesale'
                                ? `${prod.sackWeightKg} kg/${sellingUnit}`
                                : 'Per kg'}
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <Badge
                              variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                              dot
                              className="max-w-full truncate"
                            >
                              {isOut
                                ? 'Out'
                                : sellingMode === 'Wholesale'
                                ? formatSellingQty(availableInMode, sellingUnit, 'Wholesale')
                                : formatKg(prod.stockKg)}
                            </Badge>
                            {sellingMode === 'Wholesale' && !isOut && (
                              <div className="mt-0.5 truncate text-[10px] text-zinc-400 tabular-nums">
                                {formatKg(prod.stockKg)}
                              </div>
                            )}
                          </td>
                          <td className="flex items-center justify-end py-2 pl-2 pr-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {sellingMode === 'Retail' &&
                                RETAIL_QUICK_QUANTITIES.map((quickQty) => {
                                  const canAddQuick = remainingKg + 0.001 >= quickQty;
                                  return (
                                    <button
                                      key={quickQty}
                                      type="button"
                                      disabled={!canAddQuick}
                                      onClick={() => addToCart(prod, 'Retail', quickQty)}
                                      title={`Add ${quickQty} kg`}
                                      aria-label={`Add ${quickQty} kg of ${prod.name}`}
                                      className="inline-flex h-7 items-center rounded-md border border-[#E2E8F0] bg-[#F0FDF4]/65 px-1.5 text-[10.5px] font-medium text-[#14532D] transition-colors hover:border-[#16A34A]/50 hover:bg-[#DCFCE7] disabled:pointer-events-none disabled:opacity-45 cursor-pointer tabular-nums"
                                    >
                                      {quickQty}
                                    </button>
                                  );
                                })}
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={!canAddOne}
                                onClick={() => addToCart(prod, sellingMode)}
                                title={
                                  inModeQty > 0
                                    ? `${formatSellingQty(inModeQty, sellingUnit, sellingMode)} in cart — click to add 1 ${sellingUnit}`
                                    : `Add 1 ${sellingUnit}`
                                }
                                aria-label={`Add 1 ${sellingUnit} of ${prod.name}`}
                                className={`h-7 w-7 shrink-0 px-0 ${
                                  inModeQty > 0
                                    ? 'bg-[#14532D] border-[#14532D] ring-2 ring-[#16A34A]/25 hover:bg-[#14532D]'
                                    : ''
                                }`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={safePage}
                pageSize={catalogPageSize}
                totalItems={filteredProducts.length}
                onPageChange={setPage}
                itemLabel="products"
                variant="flush"
                ariaLabel="POS product catalog pagination"
                className="shrink-0"
              />
            </Card>
          )}
        </div>

        {/* Right 4 cols: Fixed-Height Active Cart & Checkout */}
        <div className="flex h-[46dvh] min-h-[290px] max-h-[420px] min-w-0 shrink-0 flex-col overflow-hidden xl:col-span-4 xl:h-full xl:max-h-none">
          <Card className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            <CardHeader className="shrink-0 py-3">
              <div>
                <CardTitle>Current Order</CardTitle>
                <CardDescription>
                  {store.settings.registerId} · {cartModeSummary}
                </CardDescription>
              </div>
              {cart.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCart([]);
                    setCheckoutError(null);
                  }}
                >
                  Clear
                </Button>
              )}
            </CardHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-zinc-100 px-4 py-2.5">
                <FormField label="Customer Account" htmlFor="pos-customer">
                  <Select
                    id="pos-customer"
                    value={customerId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCustomerId(nextId);
                      const nextCust = store.customers.find((c) => c.id === nextId);
                      if (nextCust && nextCust.type !== 'Walk-in') {
                        setSellingMode('Wholesale');
                      }
                    }}
                  >
                    {store.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              {/* Internally Scrollable Cart Items */}
              <div
                ref={cartScrollRef}
                className="min-h-0 flex-1 divide-y divide-zinc-100 overflow-y-auto px-4"
              >
                {cartLines.length === 0 ? (
                  <div className="flex h-full min-h-[88px] flex-col items-center justify-center py-4 text-center">
                    <ShoppingCart className="h-6 w-6 text-zinc-300" />
                    <p className="mt-2 text-xs font-medium text-zinc-700">Cart is empty</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Select Retail (kg) or Wholesale (sack) items to begin checkout.
                    </p>
                  </div>
                ) : (
                  cartLines.map((line) => (
                    <div key={line.key} className="space-y-1.5 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-zinc-900">
                              {line.product.name}
                            </span>
                            <Badge
                              variant={line.sellingType === 'Wholesale' ? 'brand' : 'neutral'}
                            >
                              {line.sellingType}
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                            {formatCurrency(line.unitPrice)} / {line.sellingUnit} ·{' '}
                            {formatKg(line.weightKg)}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                            {formatCurrency(line.lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.product.id, line.sellingType)}
                            aria-label={`Remove ${line.product.name} (${line.sellingType})`}
                            className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-zinc-400">
                          {line.sellingType === 'Wholesale'
                            ? `${line.product.sackWeightKg} kg per ${line.sellingUnit}`
                            : '0.5 kg steps · decimals allowed'}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                line.product.id,
                                line.sellingType,
                                roundKg(line.quantity - (line.sellingType === 'Retail' ? 0.5 : 1)),
                                { allowRemove: true }
                              )
                            }
                            aria-label={`Decrease ${line.product.name} (${line.sellingType})`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <CartQuantityInput
                            value={line.quantity}
                            isRetail={line.sellingType === 'Retail'}
                            ariaLabel={`Quantity for ${line.product.name} (${line.sellingType})`}
                            onCommit={(nextQty) =>
                              updateCartQty(line.product.id, line.sellingType, nextQty)
                            }
                            onInvalid={setCheckoutError}
                          />
                          <span className="text-[11px] font-medium text-zinc-500">
                            {line.sellingUnit}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                line.product.id,
                                line.sellingType,
                                roundKg(line.quantity + (line.sellingType === 'Retail' ? 0.5 : 1))
                              )
                            }
                            aria-label={`Increase ${line.product.name} (${line.sellingType})`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Fixed Checkout Footer: Payment Method, Tendered, Order Summary, Complete Sale */}
              <div className="shrink-0 space-y-2.5 border-t border-zinc-200/80 bg-zinc-50/40 px-4 py-3">
                {/* Payment Method */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-700">Payment Method</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method);
                          setCheckoutError(null);
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          paymentMethod === method
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'Cash' && (
                  <div className="space-y-1.5">
                    <FormField label="Cash Tendered ($)" htmlFor="pos-cash-tendered">
                      <Input
                        id="pos-cash-tendered"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={totalAmount > 0 ? totalAmount.toFixed(2) : '0.00'}
                        value={cashTenderedInput}
                        onChange={(e) => {
                          setCashTenderedInput(e.target.value);
                          setCheckoutError(null);
                        }}
                      />
                    </FormField>
                    {totalAmount > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {[totalAmount, 50, 100, 200].map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setCashTenderedInput(preset.toFixed(2))}
                            className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer tabular-nums"
                          >
                            {idx === 0 ? 'Exact' : formatCurrency(preset, 0)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Order Totals */}
                <div className="space-y-1 rounded-lg border border-zinc-200/60 bg-white p-2.5 text-xs tabular-nums">
                  <div className="flex justify-between text-zinc-500">
                    <span>Dispatch Weight</span>
                    <span>{formatKg(totalWeightKg)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-500">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {effectiveTaxRate > 0 && taxAmount > 0 && (
                    <div className="flex justify-between text-zinc-500">
                      <span>VAT ({effectiveTaxRate}%)</span>
                      <span>{formatCurrency(taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-zinc-200/80 pt-1.5 text-sm font-semibold text-zinc-900">
                    <span>Total Due</span>
                    <span>{formatCurrency(totalAmount)}</span>
                  </div>
                  {paymentMethod === 'Cash' && tenderedNumber >= totalAmount && totalAmount > 0 && (
                    <div className="flex justify-between text-xs font-medium text-emerald-700">
                      <span>Change Due</span>
                      <span>{formatCurrency(changeDue)}</span>
                    </div>
                  )}
                </div>

                {checkoutError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] font-medium text-rose-700">
                    {checkoutError}
                  </div>
                )}

                <Button
                  variant="primary"
                  className="h-9.5 w-full text-sm"
                  disabled={cartLines.length === 0 || isFinalizingSale}
                  onClick={handleOpenConfirmation}
                >
                  Complete Sale · {formatCurrency(totalAmount)}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Pre-Sale Confirmation Modal */}
      <SaleConfirmationModal
        open={confirmSaleOpen}
        onGoBack={handleGoBackFromConfirm}
        onConfirm={handleConfirmSale}
        isSubmitting={isFinalizingSale}
        errorMessage={confirmModalError}
        customerName={selectedCustomer.name}
        cashierName={activeCashierName}
        branchName={selectedBranchLabel}
        paymentMethod={paymentMethod}
        lines={cartLines.map((l) => ({
          key: l.key,
          productName: l.product.name,
          sku: l.product.sku,
          sellingType: l.sellingType,
          sellingUnit: l.sellingUnit,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          lineTotal: l.lineTotal,
          weightKg: l.weightKg,
        }))}
        subtotal={subtotal}
        discountAmount={0}
        taxRatePercent={effectiveTaxRate}
        taxAmount={taxAmount}
        totalAmount={totalAmount}
        amountTendered={effectiveTenderedAmount}
        changeDue={changeDue}
        totalWeightKg={totalWeightKg}
      />

      {/* Document Print Preview Modal (Temporary Slip or Verified BIR Invoice) */}
      <ReceiptDocumentModal
        transaction={completedReceipt}
        settings={store.settings}
        onClose={() => setCompletedReceipt(null)}
        primaryActionLabel="New Order"
      />
    </AsyncStateBoundary>
  );
}
