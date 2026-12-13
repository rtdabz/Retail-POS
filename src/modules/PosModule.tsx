import { packContents } from '../utils/unitConversion';
import { CashShiftModal } from '../components/layout/RegisterTools';
import { allowsFractions } from '../data/units';
import { quantitySummary } from '../utils/unitConversion';
import { CategoryFilter } from '../components/ui/CategoryFilter';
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
import { DetailsModal, FormModal, SelectionModal } from '../components/ui/modal';
import { readDrafts, saveDrafts, type OrderDraft } from '../services/orderDrafts';
import { FormField, Input } from '../components/ui/FormField';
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


const SELLING_MODE_OPTIONS: { id: SellingType; label: string }[] = [
  { id: 'Retail', label: 'Retail' },
  { id: 'Wholesale', label: 'Wholesale' },
];

interface PosCartEntry {
  productId: string;
  sellingType: SellingType;
  quantity: number;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Bank Transfer', 'Credit Terms'];
const POS_GRID_PAGE_SIZE = 6;
const POS_TABLE_PAGE_SIZE = 8;
const quickQuantities = (unit: string) => unit === 'kg' ? [0.25, 0.5, 1, 1.5] : allowsFractions(unit) ? [0.5, 1, 1.5] : [1, 2, 5];

interface CartQuantityInputProps {
  value: number;
  allowDecimals: boolean;
  ariaLabel: string;
  onCommit: (nextQty: number) => void;
  onInvalid?: (message: string) => void;
}

function CartQuantityInput({
  value,
  allowDecimals,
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

    if (!allowDecimals && !Number.isInteger(parsed)) {
      setDraft(String(value));
      onInvalid?.('Enter a whole number for this unit.');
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
      min={allowDecimals ? '0.01' : '1'}
      step={allowDecimals ? '0.01' : '1'}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '' || raw.endsWith('.')) return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          if (!allowDecimals && !Number.isInteger(parsed)) return;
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
      className="h-10 w-16 rounded border border-zinc-200 bg-white px-1 text-center text-xs font-semibold text-zinc-900 tabular-nums focus:border-emerald-500 focus:outline-none"
    />
  );
}

export default function PosModule({ onNotify }: PosModuleProps) {
  const store = usePosStore();

  const draftKey = JSON.stringify(['pos-order-v2', authService.getSession()?.userId,
    store.branchId, store.settings.registerId]);
  return <Register key={draftKey} draftKey={draftKey} onNotify={onNotify} />;
}

function Register({ draftKey, onNotify }: PosModuleProps & { draftKey: string }) {
  const store = usePosStore();
  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-pos-init',
    fetcher: (signal) => fetchModuleBootstrap('pos', signal),
    keepPreviousData: true,
  });

  const [saved] = useState(() => readDrafts(draftKey));
  const [held, setHeld] = useState(saved.held);
  const [undo, setUndo] = useState<OrderDraft>();
  const [orderOpen, setOrderOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const hasShift = store.shifts?.some(s => !s.closed && s.userId === authService.getSession()?.userId);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sellingMode, setSellingMode] = useState<SellingType>(saved.active?.sellingMode ?? 'Retail');
  const [viewMode, setViewMode] = useState<PosCatalogView>(() => getPosViewPreference());
  const [page, setPage] = useState(1);
  const [customerId, setCustomerId] = useState<string>(saved.active?.customerId ?? 'cust-walkin');
  const [discount, setDiscount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [cashTenderedInput, setCashTenderedInput] = useState<string>('');
  const [cart, setCart] = useState<PosCartEntry[]>(saved.active?.cart ?? []);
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

  useEffect(() => {
    saveDrafts(draftKey, { active: cart.length ? { cart, sellingMode, customerId } : undefined, held });
  }, [draftKey, cart, sellingMode, customerId, held]);

  useEffect(() => {
    setCashTenderedInput('');
    setDiscount('');
    if (!cart.length) setPaymentMethod('Cash');
  }, [cart]);

  const startOrder = (draft?: OrderDraft) => {
    setCart(draft?.cart ?? []);
    setCustomerId(draft?.customerId ?? 'cust-walkin');
    setSellingMode(draft?.sellingMode ?? 'Retail');
    setPaymentMethod('Cash');
    setCashTenderedInput('');
    setCheckoutError(null);
    setPaymentOpen(false);
    setSearch('');
    setPage(1);
    setCategory('All');
    setOrderOpen(Boolean(draft));
    if (!draft) requestAnimationFrame(() => scanRef.current?.focus());
    setUndo(undefined);
  };

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      if (event.key === 'F2') {
        event.preventDefault();
        setOrderOpen(false);
        requestAnimationFrame(() => scanRef.current?.select());
      }
      if (event.key === 'F4' && !event.altKey && cart.length) {
        event.preventDefault();
        setPaymentOpen(true);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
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
        prod.category.toLowerCase().includes(q) ||
        prod.subcategory?.toLowerCase().includes(q) ||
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

  const handleCategoryChange = (nextCategory: string) => {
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
    scanRef.current?.focus({ preventScroll: true });
    if (product.stockKg <= 0) {
      setCheckoutError(product.name + ' is out of stock.');
      return;
    }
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
        `Insufficient stock for ${product.name}: only ${formatKg(remainingKg, product.retailUnit)} remaining (requires ${formatKg(addedKg, product.retailUnit)} for ${formatSellingQty(normalizedQty, unitLabel, mode)}).`
      );
      return;
    }

    setUndo(undefined);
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
    if (cart.length === 1) {
      startOrder();
      setUndo({ cart, customerId, sellingMode });
      setOrderOpen(true);
      return;
    }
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
        )} (${formatKg(remainingKgForLine, product.retailUnit)} unallocated).`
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
          baseUnit: product.retailUnit,
          weightKg,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, productMap]);

  const subtotal = useMemo(
    () => roundCurrency(cartLines.reduce((sum, l) => sum + l.lineTotal, 0)),
    [cartLines]
  );
  const cartSummary = quantitySummary(cartLines);
  const activeDocMode = getActiveDocumentMode(store.settings.bir);
  const effectiveTaxRate =
    activeDocMode === 'VAT_INVOICE' ? Math.max(0, store.settings.taxRatePercent) : 0;
  const discountAmount = roundCurrency(Number(discount) || 0);
  const invalidDiscount = discountAmount < 0 || discountAmount >= subtotal || Number(discount) !== discountAmount;
  const net = invalidDiscount ? subtotal : roundCurrency(subtotal - discountAmount);
  const taxAmount = roundCurrency((net * effectiveTaxRate) / 100);
  const totalAmount = roundCurrency(net + taxAmount);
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
      return only;
    }
    return sellingMode;
  }, [cartLines, sellingMode]);

  const account = store.customers.find(c => c.id === customerId);
  const selectedCustomer = account ?? store.customers.find(c => c.id === 'cust-walkin') ?? store.customers[0];
  const selectedIds = useMemo(() => [customerId], [customerId]);
  const creditIssue = selectedCustomer.type === 'Walk-in'
    ? 'Select a registered account to use credit.'
    : selectedCustomer.creditLimit <= 0 ? 'The Owner must set a credit limit first.' :
      roundCurrency(selectedCustomer.creditBalance + totalAmount) > selectedCustomer.creditLimit
      ? 'This order exceeds the available credit.' : '';
  const cashPresets = [...new Set([50, 100, 200, 500, 1000]
    .map(step => (Math.floor(totalAmount / step) + 1) * step))].slice(0, 3);
  const draftWarning = cart.find(line => {
    const product = productMap.get(line.productId);
    return !product?.active || (usedKgByProduct.get(line.productId) ?? 0) > product.stockKg + 0.001;
  });
  const stockWarning = !account ? 'Customer unavailable. Choose another customer.' : draftWarning
    ? (productMap.get(draftWarning.productId)?.name ?? 'Product') + ' is unavailable in this quantity. Update the order.'
    : null;
  const activeCashierName = authService.getSession()?.name ?? 'Richie Dadubo';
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
      return { ok: false, message: 'Add at least one product to complete checkout.' };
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
      if ((entry.sellingType === 'Wholesale' || !allowsFractions(prod.retailUnit)) && !Number.isInteger(entry.quantity)) {
        return {
          ok: false,
          message: `Quantity for ${prod.name} must be a whole number.`,
        };
      }

      const lineKg = toBaseKg(prod, entry.sellingType, roundKg(entry.quantity));
      const cumulativeKg = roundKg((requestedKgByProduct.get(prod.id) ?? 0) + lineKg);
      if (cumulativeKg > prod.stockKg + 0.001) {
        return {
          ok: false,
          message: `Insufficient stock for ${prod.name}: requested ${formatKg(cumulativeKg, prod.retailUnit)}, only ${formatKg(prod.stockKg, prod.retailUnit)} available.`,
        };
      }
      requestedKgByProduct.set(prod.id, cumulativeKg);

      const price = getUnitPrice(prod, entry.sellingType);
      liveSubtotal = roundCurrency(liveSubtotal + roundCurrency(price * roundKg(entry.quantity)));
    }

    const liveDocMode = getActiveDocumentMode(settingsSource.bir);
    const liveVatRate =
      liveDocMode === 'VAT_INVOICE' ? Math.max(0, settingsSource.taxRatePercent) : 0;
    liveSubtotal = roundCurrency(liveSubtotal - discountAmount);
    const liveTax = roundCurrency((liveSubtotal * liveVatRate) / 100);
    const liveTotal = roundCurrency(liveSubtotal + liveTax);

    if (paymentMethod === 'Cash' && tenderedNumber < liveTotal) {
      return {
        ok: false,
        message: `Cash tendered (${formatCurrency(tenderedNumber)}) is less than total (${formatCurrency(liveTotal)}).`,
      };
    }

    const liveCustomer = customersSource.find((c) => c.id === customerId);
    if (!liveCustomer) return { ok: false, message: 'Choose an available customer.' };
    if (paymentMethod === 'Credit Terms') {
      if (liveCustomer.type === 'Walk-in') {
        return {
          ok: false,
          message: 'Walk-in customers cannot use Credit Terms. Select a registered account.',
        };
      }
      if (
        liveCustomer.creditLimit > 0 &&
        roundCurrency(liveCustomer.creditBalance + liveTotal) > liveCustomer.creditLimit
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
    setPaymentOpen(false);
    setConfirmSaleOpen(true);
  };

  const handleGoBackFromConfirm = () => {
    if (finalizingRef.current || isFinalizingSale) return;
    setConfirmSaleOpen(false);
    setPaymentOpen(true);
    setConfirmModalError(null);
  };

  const handleConfirmSale = async (approval: string) => {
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
        const discounted = roundCurrency(sub - discountAmount);
        const mode = getActiveDocumentMode(liveState.settings.bir);
        const vat =
          mode === 'VAT_INVOICE' ? Math.max(0, liveState.settings.taxRatePercent) : 0;
        return roundCurrency(discounted + roundCurrency((discounted * vat) / 100));
      })();

      if (liveTotal !== totalAmount) {
        setConfirmModalError('The total changed. Go back and review the updated amount.');
        return;
      }
      const receipt = await posStore.completeSale({
        expectedTotal: totalAmount, discountAmount,
        customerId,
        pricingTier: sellingMode,
        paymentMethod,
        amountTendered: paymentMethod === 'Cash' ? tenderedNumber : liveTotal,
        cashierName: activeCashierName,
        items: cart,
      }, approval);

      saveDrafts(draftKey, { held });
      startOrder();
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
      <div className="register-layout" data-order={orderOpen}>
        {/* Catalog and barcode entry */}
        <div className="register-catalog flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/85 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <SearchInput inputRef={scanRef} autoFocus
              value={search}
              onChange={handleSearchChange}
              onKeyDown={handleBarcodeEnter}
              placeholder="F2 · Scan or search, Enter to add"
              className="min-w-0 basis-56 grow"
            />

            <div className="flex flex-wrap items-center gap-2">
              <CategoryFilter value={category} onChange={handleCategoryChange} />
              <SegmentedControl
                options={SELLING_MODE_OPTIONS}
                value={sellingMode}
                onChange={mode => {
                  setSellingMode(mode);
                  scanRef.current?.focus({ preventScroll: true });
                }}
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
                  <p className="text-sm font-medium text-zinc-900">{activeProducts.length ? 'No matching products' : 'No products available'}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {activeProducts.length ? 'Try clearing the search query or switching category filters.' : 'The Owner can add products under Inventory → Products.'}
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
                  className={`register-products grid gap-3 ${
                    pagedProducts.length > 3
                      ? 'min-h-full'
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
                  { stockKg: remainingKg, sackWeightKg: prod.sackWeightKg },
                  sellingMode
                );
                const canAddOne = remainingKg + 0.001 >= unitKg;
                const isOut = remainingKg <= 0;
                const isLow = remainingKg > 0 && remainingKg <= prod.reorderPointKg;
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
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ProductThumbnail category={prod.category} size="md" />
                          <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                            {prod.subcategory || prod.category}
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
                            : `${formatKg(remainingKg, prod.retailUnit)} left`}
                        </Badge>
                      </div>

                      <div className="mt-3">
                        <div className="truncate text-[13.5px] font-semibold text-zinc-900">
                          {prod.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                          {prod.sku} · {packContents(prod)}/{prod.wholesaleUnit} ·{' '}
                          {formatKg(prod.stockKg, prod.retailUnit)} on hand
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex flex-wrap items-center justify-between gap-1 border-t border-zinc-100 pt-3">
                        <div>
                          <div className="text-base font-semibold text-zinc-900 tabular-nums">
                            {formatCurrency(activePrice)}
                            <span className="ml-1 text-xs font-normal text-zinc-500">
                              / {sellingUnit}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {sellingMode === 'Wholesale'
                              ? `Wholesale (${packContents(prod)} ${sellingUnit})`
                              : `Retail (per ${prod.retailUnit})`}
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
                          {quickQuantities(prod.retailUnit).map((quickQty) => {
                            const canAddQuick = remainingKg + 0.001 >= quickQty;
                            return (
                              <button
                                key={quickQty}
                                type="button"
                                disabled={!canAddQuick}
                                onClick={() => addToCart(prod, 'Retail', quickQty)}
                                aria-label={`Add ${quickQty} ${prod.retailUnit} of ${prod.name}`}
                                className="flex-1 rounded-md border border-[#E2E8F0] bg-[#F0FDF4]/65 px-1 py-1 text-[11px] font-medium text-[#14532D] transition-colors hover:border-[#16A34A]/50 hover:bg-[#DCFCE7] disabled:pointer-events-none disabled:opacity-45 cursor-pointer tabular-nums"
                              >
                                +{quickQty} {prod.retailUnit}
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
              <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
                <table className="w-full min-w-[760px] table-fixed flex h-full min-h-0 flex-col border-collapse text-left">
                  <thead className="shrink-0 border-b border-zinc-100 bg-zinc-50">
                    <tr className="grid w-full grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_175px] items-center text-[10.5px] font-semibold uppercase tracking-[0.03em] leading-tight text-zinc-500">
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
                        { stockKg: remainingKg, sackWeightKg: prod.sackWeightKg },
                        sellingMode
                      );
                      const canAddOne = remainingKg + 0.001 >= unitKg;
                      const isOut = remainingKg <= 0;
                      const isLow = remainingKg > 0 && remainingKg <= prod.reorderPointKg;
                      const activePrice = getUnitPrice(prod, sellingMode);

                      return (
                        <tr
                          key={prod.id}
                          className={`grid min-h-[66px] w-full flex-1 grid-cols-[minmax(0,2.6fr)_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_175px] items-center transition-colors ${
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
                                  1 {prod.wholesaleUnit} = {packContents(prod)}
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
                        {prod.subcategory && <span className="block text-xs text-slate-500">{prod.subcategory}</span>}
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
                                ? `${packContents(prod)}/${sellingUnit}`
                                : `Per ${prod.retailUnit}`}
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
                                : formatKg(remainingKg, prod.retailUnit)}
                            </Badge>
                            {sellingMode === 'Wholesale' && !isOut && (
                              <div className="mt-0.5 truncate text-[10px] text-zinc-400 tabular-nums">
                                {formatKg(remainingKg, prod.retailUnit)}
                              </div>
                            )}
                          </td>
                          <td className="flex items-center justify-end py-2 pl-2 pr-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {sellingMode === 'Retail' &&
                                quickQuantities(prod.retailUnit).map((quickQty) => {
                                  const canAddQuick = remainingKg + 0.001 >= quickQty;
                                  return (
                                    <button
                                      key={quickQty}
                                      type="button"
                                      disabled={!canAddQuick}
                                      onClick={() => addToCart(prod, 'Retail', quickQty)}
                                      title={`Add ${quickQty} ${prod.retailUnit}`}
                                      aria-label={`Add ${quickQty} ${prod.retailUnit} of ${prod.name}`}
                                      className="inline-flex h-10 min-w-8 justify-center items-center rounded-md border border-[#E2E8F0] bg-[#F0FDF4]/65 px-1.5 text-[10.5px] font-medium text-[#14532D] transition-colors hover:border-[#16A34A]/50 hover:bg-[#DCFCE7] disabled:pointer-events-none disabled:opacity-45 cursor-pointer tabular-nums"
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
                                className={`h-10 w-10 shrink-0 px-0 ${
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

        <Button variant="primary" className="register-toggle" onClick={() => setOrderOpen(true)}>
          View order ({cart.length}) · {formatCurrency(totalAmount)} {held.length ? ' · Held ' + held.length : ''}
        </Button>
        <div className="register-order min-h-0 min-w-0">
          <Card className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            <CardHeader className="shrink-0 flex-wrap gap-y-1 py-3">
              <div>
                <CardTitle>Current order</CardTitle>
                <CardDescription>{cartModeSummary}</CardDescription>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button className="register-back" size="sm" onClick={() => { setOrderOpen(false); requestAnimationFrame(() => scanRef.current?.focus()); }}>Catalog</Button>
                {held.length > 0 && <Button size="sm" onClick={() => setHeldOpen(true)}>Held ({held.length})</Button>}
                {cart.length > 0 && <Button size="sm" variant="ghost" onClick={() => {
                  startOrder();
                  setUndo({ cart, customerId, sellingMode });
                  setOrderOpen(true);
                }}>Clear</Button>}
                {undo && <Button size="sm" onClick={() => startOrder(undo)}>Undo clear</Button>}
              </div>
            </CardHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-zinc-100 px-4 py-2">
                <button type="button" onClick={() => setCustomerOpen(true)}
                  className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 text-sm hover:bg-slate-50">
                  <span className="truncate">{account?.name ?? 'Customer unavailable'}</span>
                  <span className="text-xs font-medium text-emerald-800">Change customer</span>
                </button>
              </div>

              {/* Internally Scrollable Cart Items */}
              <div
                ref={cartScrollRef}
                className="min-h-0 flex-1 divide-y divide-zinc-100 overflow-y-auto px-4"
              >
                {cart.filter(item => !productMap.has(item.productId)).map(item => (
                  <div key={item.productId + item.sellingType} className="flex items-center justify-between py-2 text-sm text-rose-700">
                    Unavailable product
                    <Button size="sm" onClick={() => removeFromCart(item.productId, item.sellingType)}>Remove</Button>
                  </div>
                ))}
                {cart.length === 0 ? (
                  <div className="flex h-full min-h-[88px] flex-col items-center justify-center py-4 text-center">
                    <ShoppingCart className="h-6 w-6 text-zinc-300" />
                    <p className="mt-2 text-xs font-medium text-zinc-700">Cart is empty</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Select Retail or Wholesale items to begin checkout.
                    </p>
                  </div>
                ) : (
                  cartLines.map((line) => (
                    <div key={line.key} className="space-y-1.5 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-zinc-900">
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
                            {formatKg(line.weightKg, line.product.retailUnit)}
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
                            className="rounded p-3 text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-zinc-400">
                          {line.sellingType === 'Wholesale'
                            ? `${packContents(line.product)} per ${line.sellingUnit}`
                            : allowsFractions(line.sellingUnit) ? 'Decimals allowed' : 'Whole units only'}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                line.product.id,
                                line.sellingType,
                                roundKg(line.quantity - (line.sellingType === 'Retail' && allowsFractions(line.sellingUnit) ? 0.5 : 1)),
                                { allowRemove: true }
                              )
                            }
                            aria-label={`Decrease ${line.product.name} (${line.sellingType})`}
                            className="flex h-10 w-10 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <CartQuantityInput
                            value={line.quantity}
                            allowDecimals={line.sellingType === 'Retail' && allowsFractions(line.sellingUnit)}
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
                                roundKg(line.quantity + (line.sellingType === 'Retail' && allowsFractions(line.sellingUnit) ? 0.5 : 1))
                              )
                            }
                            aria-label={`Increase ${line.product.name} (${line.sellingType})`}
                            className="flex h-10 w-10 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3 tabular-nums">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>{cartSummary} · {cart.length} {cart.length === 1 ? 'line' : 'lines'}</span>
                  {taxAmount > 0 && <span>VAT {formatCurrency(taxAmount)}</span>}
                </div>
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>Total due</span><span className="text-2xl">{formatCurrency(totalAmount)}</span>
                </div>
                <div className="flex gap-2">
                  <Button disabled={!cart.length} onClick={() => {
                    setHeld([...held, { cart, customerId, sellingMode }]);
                    startOrder();
                    onNotify?.('Order held on this register.');
                  }}>Hold</Button>
                  <Button variant="primary" className="flex-1" disabled={!cart.length || Boolean(stockWarning) || isFinalizingSale}
                    onClick={() => setPaymentOpen(true)}>Pay · F4</Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
      {(checkoutError || stockWarning) && !paymentOpen && !confirmSaleOpen && (
        <div role="alert" className="mt-1 flex max-h-20 shrink-0 items-center justify-between overflow-auto rounded-lg bg-rose-50 px-3 text-sm text-rose-800">
          {checkoutError ?? stockWarning}{checkoutError && <Button variant="ghost" onClick={() => setCheckoutError(null)}>Dismiss</Button>}
        </div>
      )}

      <SelectionModal open={customerOpen} onClose={() => setCustomerOpen(false)}
        title="Select customer" items={store.customers} selectedIds={selectedIds}
        getItemId={c => c.id} getSearchText={c => c.name + ' ' + c.phone}
        searchPlaceholder="Search by name or phone" confirmLabel="Select customer"
        renderItem={c => <span>{c.name} · {c.type}</span>}
        onConfirm={([customer]) => {
          if (!customer) return;
          setCustomerId(customer.id);
          setPaymentMethod('Cash');
          setCashTenderedInput('');
          setCheckoutError(null);
          setCustomerOpen(false);
        }} />

      <DetailsModal open={heldOpen} onClose={() => setHeldOpen(false)}
        title="Held orders" description="Resuming uses current prices and stock. Any open order will be held.">
        {held.map((draft, index) => (
          <button key={index} className="block w-full rounded-lg border border-slate-200 p-3 text-left text-sm hover:bg-emerald-50"
            onClick={() => {
              const others = held.filter((_, i) => i !== index);
              if (cart.length) others.push({ cart, sellingMode, customerId });
              setHeld(others);
              startOrder(draft);
              setHeldOpen(false);
            }}>
            <strong>Resume #{index + 1} · {store.customers.find(c => c.id === draft.customerId)?.name ?? 'Unavailable account'}</strong>
            <div>{draft.cart.map(line => productMap.get(line.productId)?.name ?? 'Unavailable item').join(', ')}</div>
          </button>
        ))}
      </DetailsModal>

      {shiftOpen && <CashShiftModal close={() => { setShiftOpen(false); setPaymentOpen(true); }} />}
      <FormModal open={paymentOpen} onClose={() => { setDiscount(''); setCashTenderedInput(''); setPaymentOpen(false); setCheckoutError(null); }}
        title="Payment" description={selectedCustomer.name + ' · ' + cartSummary}
        onSubmit={handleOpenConfirmation} submitLabel="Review sale" cancelLabel="Back to order"
        submitDisabled={invalidDiscount || !cart.length || Boolean(stockWarning) || (paymentMethod === 'Cash' && (tenderedNumber < totalAmount ||
          !Number.isFinite(tenderedNumber) || roundCurrency(tenderedNumber) !== tenderedNumber)) ||
          (paymentMethod === 'Credit Terms' && Boolean(creditIssue))}
        error={checkoutError ?? stockWarning}>
        <div className="space-y-1 text-sm tabular-nums">
          <div className="flex justify-between"><span>Subtotal</span>{formatCurrency(subtotal)}</div>
          {taxAmount > 0 && <div className="flex justify-between"><span>VAT ({effectiveTaxRate}%)</span>{formatCurrency(taxAmount)}</div>}
          <div className="flex items-center justify-between font-semibold"><span>Total due</span>
            <span className="text-2xl">{formatCurrency(totalAmount)}</span></div>
        </div>
        <FormField label="Discount (₱)" htmlFor="sale-discount" error={invalidDiscount ? 'Enter a valid discount below the subtotal.' : undefined}>
          <Input id="sale-discount" type="number" min="0" step="0.01" placeholder="0.00" value={discount}
            onChange={e => { setDiscount(e.target.value); setCashTenderedInput(''); }} />
        </FormField>
        {authService.getSession()?.role !== 'Owner' && (discountAmount > 0 || paymentMethod === 'Credit Terms') &&
          <p className="text-sm text-amber-800">The Owner must approve this sale at confirmation.</p>}
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Payment method</legend>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map(method => (
              <label key={method} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm has-checked:border-emerald-700 has-checked:bg-emerald-50 has-disabled:opacity-60">
                <input type="radio" className="accent-emerald-700" name="payment" checked={paymentMethod === method}
                  disabled={method === 'Credit Terms' && Boolean(creditIssue)}
                  onChange={() => { setPaymentMethod(method); setCashTenderedInput(''); setCheckoutError(null); }} />
                {method}
              </label>
            ))}
          </div>
          {creditIssue && <p className="mt-2 text-xs text-slate-600">{creditIssue}</p>}
        </fieldset>
        {paymentMethod === 'Cash' && <>
          {!hasShift && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
            <p className="min-w-40 flex-1"><strong>No open shift.</strong> This sale will be listed outside the drawer total at closing.</p>
            <Button type="button" size="sm" onClick={() => { setPaymentOpen(false); setShiftOpen(true); }}>Open shift</Button>
          </div>}
          <FormField label="Cash tendered (₱)" htmlFor="pos-cash-tendered">
            <Input id="pos-cash-tendered" type="number" inputMode="decimal" min="0" step="0.01"
              placeholder="0.00" value={cashTenderedInput}
              onChange={e => { setCashTenderedInput(e.target.value); setCheckoutError(null); }} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            {[totalAmount, ...cashPresets].map((amount, i) => (
              <Button key={amount} onClick={() => { setCashTenderedInput(amount.toFixed(2)); setCheckoutError(null); }}>
                {i ? formatCurrency(amount, 0) : 'Exact'}
              </Button>
            ))}
          </div>
          <p role="status" className="font-semibold tabular-nums">
            {tenderedNumber < 0 || roundCurrency(tenderedNumber) !== tenderedNumber
              ? 'Enter a positive amount with up to two decimals.'
              : tenderedNumber < totalAmount ? 'Remaining ' + formatCurrency(totalAmount - tenderedNumber)
              : 'Change due ' + formatCurrency(changeDue)}
          </p>
        </>}
      </FormModal>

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
          baseUnit: l.product.retailUnit,
        }))}
        subtotal={subtotal}
        approvalRequired={authService.getSession()?.role !== 'Owner' && (paymentMethod === 'Credit Terms' || discountAmount > 0)}
        discountAmount={discountAmount}
        taxRatePercent={effectiveTaxRate}
        taxAmount={taxAmount}
        totalAmount={totalAmount}
        amountTendered={effectiveTenderedAmount}
        changeDue={changeDue}
        cartSummary={cartSummary}
      />

      {/* Document Print Preview Modal (Temporary Slip or Verified BIR Invoice) */}
      <ReceiptDocumentModal
        transaction={completedReceipt}
        settings={store.settings}
        onClose={() => { setCompletedReceipt(null); requestAnimationFrame(() => scanRef.current?.focus()); }}
        primaryActionLabel="New Order"
      />
    </AsyncStateBoundary>
  );
}
