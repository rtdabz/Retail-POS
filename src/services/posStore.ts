import { POS_SEED_STATE } from '../data/posSeedData';
import type { DashboardOverviewPayload } from './dashboardService';
import type {
  CategoryReportItem,
  KpiMetric,
  LowStockItem,
  OutOfStockItem,
  PaymentBreakdownItem,
  TopProduct,
} from '../types/dashboard';
import type {
  BirInvoiceSnapshot,
  Customer,
  PaymentMethod,
  PosStoreState,
  PosTransaction,
  PosTransactionLine,
  Product,
  PurchaseOrder,
  SellingType,
  StaffUser,
  StoreSettings,
  Supplier,
  TransactionSellingMode,
} from '../types/pos';
import {
  DEFAULT_BIR_SETTINGS,
  formatOfficialSerial,
  getActiveDocumentMode,
  getTaxClassificationForStatus,
} from '../utils/receiptDocument';
import {
  formatKg,
  formatSellingQty,
  getKgPerSellingUnit,
  getSellingUnit,
  getUnitPrice,
  roundCurrency,
  roundKg,
  toBaseKg,
} from '../utils/unitConversion';

const STORAGE_KEY = 'rfpos_store_v2';
const LEGACY_STORAGE_KEY = 'rfpos_store_v1';

type Listener = () => void;
const listeners = new Set<Listener>();

function normalizeProduct(prod: Product): Product {
  return {
    ...prod,
    baseUnit: 'kg',
    retailUnit: prod.retailUnit || 'kg',
    wholesaleUnit: prod.wholesaleUnit || 'sack',
    sackWeightKg: prod.sackWeightKg > 0 ? prod.sackWeightKg : 25,
    stockKg: Math.max(0, roundKg(prod.stockKg ?? 0)),
    reorderPointKg: Math.max(0, roundKg(prod.reorderPointKg ?? 0)),
    soldKgToday: Math.max(0, roundKg(prod.soldKgToday ?? 0)),
    revenueToday: roundCurrency(prod.revenueToday ?? 0),
  };
}

function loadInitialState(): PosStoreState {
  if (typeof window === 'undefined') return POS_SEED_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return POS_SEED_STATE;
    const parsed = JSON.parse(raw) as Partial<PosStoreState>;
    if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.transactions)) {
      return POS_SEED_STATE;
    }
    return {
      ...POS_SEED_STATE,
      ...parsed,
      products: parsed.products.map(normalizeProduct),
      settings: {
        ...POS_SEED_STATE.settings,
        ...(parsed.settings ?? {}),
        defaultPaperSize:
          parsed.settings?.defaultPaperSize === '58mm' ? '58mm' : '80mm',
        bir: {
          ...DEFAULT_BIR_SETTINGS,
          ...(parsed.settings?.bir ?? {}),
        },
      },
    };
  } catch {
    return POS_SEED_STATE;
  }
}

let currentState: PosStoreState = loadInitialState();

function persistAndNotify(nextState: PosStoreState): void {
  currentState = nextState;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  listeners.forEach((listener) => listener());
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function todayDateLabel(): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());
}

function readActiveCashierName(): string {
  if (typeof window === 'undefined') return 'Elena Santos';
  try {
    const raw =
      window.localStorage.getItem('rfpos_auth_v1') ??
      window.sessionStorage.getItem('rfpos_auth_v1');
    if (!raw) return 'Elena Santos';
    const parsed = JSON.parse(raw) as { name?: unknown };
    return typeof parsed?.name === 'string' && parsed.name.trim()
      ? parsed.name.trim()
      : 'Elena Santos';
  } catch {
    return 'Elena Santos';
  }
}

export const posStore = {
  getState(): PosStoreState {
    return currentState;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  resetDemoData(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    persistAndNotify(POS_SEED_STATE);
  },

  completeSale(input: {
    customerId: string;
    pricingTier?: TransactionSellingMode;
    paymentMethod: PaymentMethod;
    amountTendered: number;
    discountAmount?: number;
    cashierName?: string;
    items: { productId: string; sellingType: SellingType; quantity: number }[];
  }): PosTransaction {
    const state = currentState;
    const customer =
      state.customers.find((c) => c.id === input.customerId) ?? state.customers[0];

    const productMap = new Map(state.products.map((p) => [p.id, p]));
    const remainingKgByProduct = new Map<string, number>(
      state.products.map((p) => [p.id, p.stockKg])
    );
    const deductedKgByProduct = new Map<string, number>();
    const addedRevenueByProduct = new Map<string, number>();

    const lines: PosTransactionLine[] = [];
    const sellingTypesUsed = new Set<SellingType>();
    let subtotal = 0;
    let totalWeightKg = 0;

    for (const itemReq of input.items) {
      if (!Number.isFinite(itemReq.quantity) || itemReq.quantity <= 0) {
        throw new Error('Item quantity must be greater than zero.');
      }
      const prod = productMap.get(itemReq.productId);
      if (!prod || !prod.active) {
        throw new Error('One or more products in the cart are unavailable or inactive.');
      }

      const sellingType = itemReq.sellingType;
      const qty = roundKg(itemReq.quantity);
      if (qty <= 0) {
        throw new Error(`Invalid quantity for ${prod.name}.`);
      }
      if (sellingType === 'Wholesale' && !Number.isInteger(qty)) {
        throw new Error(
          `Wholesale quantity for ${prod.name} must be a whole number of ${prod.wholesaleUnit}s.`
        );
      }
      const sellingUnit = getSellingUnit(prod, sellingType);
      const conversionFactorKg = getKgPerSellingUnit(prod, sellingType);
      const unitPrice = getUnitPrice(prod, sellingType);
      const weightKg = toBaseKg(prod, sellingType, qty);

      const availableKg = remainingKgByProduct.get(prod.id) ?? 0;
      if (weightKg > availableKg + 0.001) {
        throw new Error(
          `Insufficient stock for ${prod.name}: requested ${formatKg(weightKg)}, only ${formatKg(availableKg)} remaining.`
        );
      }

      remainingKgByProduct.set(prod.id, Math.max(0, roundKg(availableKg - weightKg)));
      deductedKgByProduct.set(
        prod.id,
        roundKg((deductedKgByProduct.get(prod.id) ?? 0) + weightKg)
      );

      const lineTotal = roundCurrency(unitPrice * qty);
      addedRevenueByProduct.set(
        prod.id,
        roundCurrency((addedRevenueByProduct.get(prod.id) ?? 0) + lineTotal)
      );

      subtotal = roundCurrency(subtotal + lineTotal);
      totalWeightKg = roundKg(totalWeightKg + weightKg);
      sellingTypesUsed.add(sellingType);

      lines.push({
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        packSize: prod.packSize,
        sellingType,
        sellingUnit,
        conversionFactorKg,
        weightKg,
        quantity: qty,
        unitPrice,
        lineTotal,
      });
    }

    if (lines.length === 0) {
      throw new Error('Cannot complete checkout with an empty cart.');
    }

    const updatedProducts = state.products.map((prod) => {
      const deductedKg = deductedKgByProduct.get(prod.id) ?? 0;
      if (deductedKg <= 0) return prod;
      const addedRevenue = addedRevenueByProduct.get(prod.id) ?? 0;
      return {
        ...prod,
        stockKg: Math.max(0, roundKg(prod.stockKg - deductedKg)),
        soldKgToday: roundKg(prod.soldKgToday + deductedKg),
        revenueToday: roundCurrency(prod.revenueToday + addedRevenue),
      };
    });

    const discountAmount = Math.min(
      subtotal,
      Math.max(0, roundCurrency(input.discountAmount ?? 0))
    );
    const netSubtotal = roundCurrency(subtotal - discountAmount);
    const activeDocMode = getActiveDocumentMode(state.settings.bir);
    const effectiveTaxRate =
      activeDocMode === 'VAT_INVOICE' ? Math.max(0, state.settings.taxRatePercent) : 0;
    const taxAmount = roundCurrency((netSubtotal * effectiveTaxRate) / 100);
    const totalAmount = roundCurrency(netSubtotal + taxAmount);
    const receiptNumber = `TXN-${8493 + state.transactions.length - 6}`;
    const changeDue =
      input.paymentMethod === 'Cash'
        ? Math.max(0, roundCurrency(input.amountTendered - totalAmount))
        : 0;

    let officialInvoiceNo: string | undefined;
    let birSnapshot: BirInvoiceSnapshot | undefined;
    let nextSettings = state.settings;

    if (activeDocMode !== 'TRANSACTION_SLIP') {
      const birCfg = state.settings.bir;
      const serialEndNum = Number(birCfg.serialEnd.trim());
      if (Number.isFinite(serialEndNum) && birCfg.nextSerialNumber > serialEndNum) {
        throw new Error(
          `Approved BIR invoice serial range (${birCfg.serialStart}–${birCfg.serialEnd}) is exhausted. Update BIR settings before issuing more official invoices.`
        );
      }

      officialInvoiceNo = formatOfficialSerial(birCfg.nextSerialNumber, birCfg.serialStart);
      birSnapshot = {
        status: birCfg.status === 'VAT Registered' ? 'VAT Registered' : 'Non-VAT Registered',
        businessName: birCfg.registeredBusinessName.trim(),
        tradeName: birCfg.tradeName.trim() || undefined,
        registeredAddress: birCfg.registeredAddress.trim(),
        tin: birCfg.tin.trim(),
        branchCode: birCfg.branchCode.trim(),
        taxClassification: birCfg.status === 'VAT Registered' ? 'VAT' : 'Non-VAT',
        atpNumber: birCfg.atpNumber.trim(),
        atpDateIssued: birCfg.atpDateIssued.trim() || undefined,
        serialRange: `${birCfg.serialStart.trim()} – ${birCfg.serialEnd.trim()}`,
      };
      nextSettings = {
        ...state.settings,
        bir: {
          ...birCfg,
          nextSerialNumber: birCfg.nextSerialNumber + 1,
        },
      };
    }

    const cashierName = input.cashierName?.trim() || readActiveCashierName();

    const resolvedMode: TransactionSellingMode =
      sellingTypesUsed.size > 1
        ? 'Mixed'
        : Array.from(sellingTypesUsed)[0] ?? input.pricingTier ?? 'Retail';

    const summaryText = lines
      .map(
        (l) =>
          `${l.productName.split(' ').slice(0, 2).join(' ')} × ${formatSellingQty(
            l.quantity,
            l.sellingUnit,
            l.sellingType
          )}`
      )
      .join(', ');

    const newTx: PosTransaction = {
      id: `tx-${Date.now()}`,
      receiptNo: receiptNumber,
      customerId: customer.id,
      customer: customer.name,
      customerType: customer.type,
      itemsSummary: summaryText,
      totalWeightKg,
      paymentMethod: input.paymentMethod,
      amount: totalAmount,
      discountAmount,
      subtotal,
      taxAmount,
      amountTendered:
        input.paymentMethod === 'Credit Terms' ? 0 : input.amountTendered || totalAmount,
      changeDue,
      pricingTier: resolvedMode,
      cashier: cashierName,
      registerId: state.settings.registerId,
      status: input.paymentMethod === 'Credit Terms' ? 'Pending' : 'Completed',
      transactionDate: todayDateLabel(),
      timestamp: nowTimeLabel(),
      documentMode: activeDocMode,
      officialInvoiceNo,
      birSnapshot,
      lines,
    };

    const runningStock = new Map<string, number>(
      state.products.map((p) => [p.id, p.stockKg])
    );

    const newMovements = lines.map((line, index) => {
      const prevStock = runningStock.get(line.productId) ?? 0;
      const nextStock = Math.max(0, roundKg(prevStock - line.weightKg));
      runningStock.set(line.productId, nextStock);

      return {
        id: `mov-${Date.now()}-${index}`,
        productId: line.productId,
        sku: line.sku,
        productName: line.productName,
        type: 'Sale' as const,
        quantityDelta: -line.weightKg,
        unit: 'kg' as const,
        sourceQuantity: line.quantity,
        sourceUnit: line.sellingUnit,
        previousStock: prevStock,
        newStock: nextStock,
        reason: `${
          officialInvoiceNo ? `Invoice #${officialInvoiceNo}` : `Txn #${receiptNumber}`
        } · ${line.sellingType} (${formatSellingQty(
          line.quantity,
          line.sellingUnit,
          line.sellingType
        )}) · ${customer.name}`,
        actor: cashierName,
        timestamp: `Today, ${newTx.timestamp}`,
      };
    });

    const updatedCustomers = state.customers.map((c) => {
      if (c.id !== customer.id) return c;
      return {
        ...c,
        ordersCount: c.ordersCount + 1,
        totalSpent: Number((c.totalSpent + totalAmount).toFixed(2)),
        creditBalance:
          input.paymentMethod === 'Credit Terms'
            ? Number((c.creditBalance + totalAmount).toFixed(2))
            : c.creditBalance,
        lastOrderDate: todayDateLabel(),
      };
    });

    const newActivity = {
      id: `act-${Date.now()}`,
      title: officialInvoiceNo
        ? `POS invoice issued (#${officialInvoiceNo} · #${receiptNumber})`
        : `POS sale recorded (#${receiptNumber})`,
      description: `${customer.name} · ${lines.length} SKU(s), $${totalAmount.toFixed(2)} via ${input.paymentMethod}.`,
      category: 'Inventory' as const,
      actor: cashierName,
      timestamp: newTx.timestamp,
    };

    persistAndNotify({
      ...state,
      settings: nextSettings,
      products: updatedProducts,
      customers: updatedCustomers,
      transactions: [newTx, ...state.transactions],
      stockMovements: [...newMovements, ...state.stockMovements],
      activities: [newActivity, ...state.activities],
    });

    return newTx;
  },

  addProduct(
    input: Omit<Product, 'id' | 'baseUnit' | 'soldKgToday' | 'revenueToday'> & {
      baseUnit?: 'kg';
    }
  ): Product {
    const retailUnit = input.retailUnit.trim() || 'kg';
    const wholesaleUnit = input.wholesaleUnit.trim() || 'sack';
    const sackWeightKg = input.sackWeightKg > 0 ? roundKg(input.sackWeightKg) : 25;
    const newProd: Product = normalizeProduct({
      ...input,
      baseUnit: 'kg',
      retailUnit,
      wholesaleUnit,
      sackWeightKg,
      packSize: input.packSize || `${sackWeightKg} kg ${wholesaleUnit}`,
      id: `prod-${Date.now()}`,
      soldKgToday: 0,
      revenueToday: 0,
    });
    persistAndNotify({
      ...currentState,
      products: [newProd, ...currentState.products],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `New SKU added: ${newProd.name}`,
          description: `${newProd.sku} (${newProd.packSize}) added to ${newProd.warehouseBin}.`,
          category: 'Products',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
    return newProd;
  },

  updateProduct(id: string, patch: Partial<Product>): void {
    const existing = currentState.products.find((p) => p.id === id);
    if (!existing) return;

    const updated = currentState.products.map((p) => {
      if (p.id !== id) return p;
      return normalizeProduct({
        ...p,
        ...patch,
        // Never recalculate one tier's price from the other
        retailPrice: patch.retailPrice ?? p.retailPrice,
        wholesalePrice: patch.wholesalePrice ?? p.wholesalePrice,
      });
    });

    persistAndNotify({
      ...currentState,
      products: updated,
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Product updated: ${patch.name ?? existing.name}`,
          description: `Catalog pricing/details updated for ${patch.sku ?? existing.sku}.`,
          category: 'Products',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  adjustStock(input: {
    productId: string;
    mode: 'add' | 'deduct' | 'set';
    quantity: number;
    unit?: 'kg' | 'wholesale';
    reason: string;
  }): void {
    const target = currentState.products.find((p) => p.id === input.productId);
    if (!target) return;

    const inputUnit = input.unit ?? 'kg';
    const conversion = inputUnit === 'wholesale' ? (target.sackWeightKg > 0 ? target.sackWeightKg : 1) : 1;
    const qtyKg = roundKg(input.quantity * conversion);

    const prevKg = target.stockKg;
    let nextKg = prevKg;
    if (input.mode === 'add') nextKg = roundKg(prevKg + qtyKg);
    else if (input.mode === 'deduct') nextKg = Math.max(0, roundKg(prevKg - qtyKg));
    else nextKg = Math.max(0, qtyKg);

    const deltaKg = roundKg(nextKg - prevKg);

    const updatedProducts = currentState.products.map((p) =>
      p.id === target.id ? { ...p, stockKg: nextKg } : p
    );

    const movementType = deltaKg > 0 ? 'Restock' : 'Adjustment';
    const sourceUnit = inputUnit === 'wholesale' ? target.wholesaleUnit : target.baseUnit;

    persistAndNotify({
      ...currentState,
      products: updatedProducts,
      stockMovements: [
        {
          id: `mov-${Date.now()}`,
          productId: target.id,
          sku: target.sku,
          productName: target.name,
          type: movementType,
          quantityDelta: deltaKg,
          unit: 'kg',
          sourceQuantity: roundKg(input.quantity),
          sourceUnit,
          previousStock: prevKg,
          newStock: nextKg,
          reason:
            input.reason ||
            `Manual warehouse adjustment (${formatSellingQty(input.quantity, sourceUnit)})`,
          actor: 'Elena Santos',
          timestamp: `Today, ${nowTimeLabel()}`,
        },
        ...currentState.stockMovements,
      ],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Stock adjusted: ${target.name}`,
          description: `${deltaKg >= 0 ? '+' : ''}${deltaKg} kg (${prevKg} → ${nextKg} kg). ${input.reason}`,
          category: 'Inventory',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  createPurchaseOrder(input: {
    supplierId: string;
    expectedDate: string;
    notes?: string;
    lines: { productId: string; orderedQty: number; unitCost: number }[];
  }): PurchaseOrder {
    const supplier = currentState.suppliers.find((s) => s.id === input.supplierId);
    if (!supplier) {
      throw new Error('Selected supplier does not exist.');
    }

    const poLines = input.lines
      .map((line) => {
        const prod = currentState.products.find((p) => p.id === line.productId);
        if (!prod) return null;
        return {
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          orderedQty: line.orderedQty,
          receivedQty: 0,
          unitCost: line.unitCost,
        };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);

    const totalCost = Number(
      poLines.reduce((sum, l) => sum + l.orderedQty * l.unitCost, 0).toFixed(2)
    );

    const poNumber = `PO-${4109 + currentState.purchaseOrders.length - 3}`;

    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber,
      supplierId: supplier.id,
      supplierName: supplier.name,
      status: 'Pending',
      orderDate: todayDateLabel(),
      expectedDate: input.expectedDate,
      lines: poLines,
      totalCost,
      notes: input.notes,
    };

    persistAndNotify({
      ...currentState,
      purchaseOrders: [newPo, ...currentState.purchaseOrders],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Purchase order created (#${poNumber})`,
          description: `${supplier.name} · $${totalCost.toFixed(2)} expected ${input.expectedDate}.`,
          category: 'Inventory',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });

    return newPo;
  },

  receivePurchaseOrder(poId: string): void {
    const po = currentState.purchaseOrders.find((p) => p.id === poId);
    if (!po || po.status === 'Received') return;

    const movements: PosStoreState['stockMovements'] = [];
    const qtyByProd = new Map<string, number>();

    const updatedLines = po.lines.map((line) => {
      const remaining = Math.max(0, line.orderedQty - line.receivedQty);
      if (remaining > 0) {
        qtyByProd.set(line.productId, remaining);
      }
      return { ...line, receivedQty: line.orderedQty };
    });

    const updatedProducts = currentState.products.map((prod) => {
      const addedSacks = qtyByProd.get(prod.id) ?? 0;
      if (addedSacks <= 0) return prod;

      const addedKg = toBaseKg(prod, 'Wholesale', addedSacks);
      const nextStockKg = roundKg(prod.stockKg + addedKg);

      movements.push({
        id: `mov-${Date.now()}-${prod.id}`,
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        type: 'Restock',
        quantityDelta: addedKg,
        unit: 'kg',
        sourceQuantity: addedSacks,
        sourceUnit: prod.wholesaleUnit,
        previousStock: prod.stockKg,
        newStock: nextStockKg,
        reason: `${po.poNumber} receiving (${formatSellingQty(
          addedSacks,
          prod.wholesaleUnit,
          'Wholesale'
        )}) from ${po.supplierName}`,
        actor: 'Elena Santos',
        timestamp: `Today, ${nowTimeLabel()}`,
      });

      return { ...prod, stockKg: nextStockKg };
    });

    const updatedOrders = currentState.purchaseOrders.map((order) =>
      order.id === po.id
        ? { ...order, status: 'Received' as const, lines: updatedLines }
        : order
    );

    persistAndNotify({
      ...currentState,
      products: updatedProducts,
      purchaseOrders: updatedOrders,
      stockMovements: [...movements, ...currentState.stockMovements],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Purchase order received (#${po.poNumber})`,
          description: `Received remaining items from ${po.supplierName} into warehouse.`,
          category: 'Inventory',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  addSupplier(input: Omit<Supplier, 'id'>): Supplier {
    const newSupplier: Supplier = { ...input, id: `sup-${Date.now()}` };
    persistAndNotify({
      ...currentState,
      suppliers: [newSupplier, ...currentState.suppliers],
    });
    return newSupplier;
  },

  updateSupplier(id: string, patch: Partial<Supplier>): void {
    persistAndNotify({
      ...currentState,
      suppliers: currentState.suppliers.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    });
  },

  addCustomer(
    input: Omit<Customer, 'id' | 'totalSpent' | 'ordersCount' | 'lastOrderDate'>
  ): Customer {
    const newCust: Customer = {
      ...input,
      id: `cust-${Date.now()}`,
      totalSpent: 0,
      ordersCount: 0,
      lastOrderDate: 'New Account',
    };
    persistAndNotify({
      ...currentState,
      customers: [newCust, ...currentState.customers],
    });
    return newCust;
  },

  updateCustomer(id: string, patch: Partial<Customer>): void {
    persistAndNotify({
      ...currentState,
      customers: currentState.customers.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  },

  settleTransactionCredit(txId: string): void {
    const tx = currentState.transactions.find((t) => t.id === txId);
    if (!tx || tx.status !== 'Pending') return;

    persistAndNotify({
      ...currentState,
      transactions: currentState.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'Completed' } : t
      ),
      customers: currentState.customers.map((c) =>
        c.id === tx.customerId
          ? {
              ...c,
              creditBalance: Math.max(0, Number((c.creditBalance - tx.amount).toFixed(2))),
            }
          : c
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Credit invoice settled (#${tx.receiptNo})`,
          description: `${tx.customer} settled $${tx.amount.toFixed(2)}.`,
          category: 'System',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  refundTransaction(txId: string): void {
    const tx = currentState.transactions.find((t) => t.id === txId);
    if (!tx || tx.status === 'Refunded') return;

    const restoredMovements: PosStoreState['stockMovements'] = [];
    const updatedProducts = currentState.products.map((prod) => {
      const matchingLines = tx.lines.filter((l) => l.productId === prod.id);
      if (matchingLines.length === 0) return prod;

      let runningStockKg = prod.stockKg;
      let restoredKg = 0;
      let reversedRevenue = 0;

      matchingLines.forEach((line, idx) => {
        const lineKg = roundKg(line.weightKg);
        const nextStockKg = roundKg(runningStockKg + lineKg);

        restoredMovements.push({
          id: `mov-${Date.now()}-${prod.id}-${idx}`,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          type: 'Return',
          quantityDelta: lineKg,
          unit: 'kg',
          sourceQuantity: line.quantity,
          sourceUnit: line.sellingUnit,
          previousStock: runningStockKg,
          newStock: nextStockKg,
          reason: `Refund for receipt #${tx.receiptNo} (${formatSellingQty(
            line.quantity,
            line.sellingUnit,
            line.sellingType
          )})`,
          actor: 'Elena Santos',
          timestamp: `Today, ${nowTimeLabel()}`,
        });

        runningStockKg = nextStockKg;
        restoredKg = roundKg(restoredKg + lineKg);
        reversedRevenue = roundCurrency(reversedRevenue + line.lineTotal);
      });

      return {
        ...prod,
        stockKg: runningStockKg,
        soldKgToday: Math.max(0, roundKg(prod.soldKgToday - restoredKg)),
        revenueToday: Math.max(0, roundCurrency(prod.revenueToday - reversedRevenue)),
      };
    });

    persistAndNotify({
      ...currentState,
      products: updatedProducts,
      transactions: currentState.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'Refunded' } : t
      ),
      customers: currentState.customers.map((c) =>
        c.id === tx.customerId
          ? {
              ...c,
              creditBalance:
                tx.status === 'Pending'
                  ? Math.max(0, Number((c.creditBalance - tx.amount).toFixed(2)))
                  : c.creditBalance,
            }
          : c
      ),
      stockMovements: [...restoredMovements, ...currentState.stockMovements],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Receipt refunded (#${tx.receiptNo})`,
          description: `Returned items to warehouse stock · $${tx.amount.toFixed(2)}.`,
          category: 'Inventory',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  addStaffUser(input: Omit<StaffUser, 'id' | 'initials' | 'lastActive'>): StaffUser {
    const initials = input.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

    const newUser: StaffUser = {
      ...input,
      id: `usr-${Date.now()}`,
      initials: initials || 'ST',
      lastActive: 'Just invited',
    };

    persistAndNotify({
      ...currentState,
      users: [newUser, ...currentState.users],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Staff user added: ${newUser.name}`,
          description: `Role ${newUser.role} assigned to ${newUser.assignedRegister}.`,
          category: 'System',
          actor: 'Elena Santos',
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });

    return newUser;
  },

  updateStaffUser(id: string, patch: Partial<StaffUser>): void {
    persistAndNotify({
      ...currentState,
      users: currentState.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    });
  },

  updateSettings(patch: Partial<StoreSettings>): void {
    const mergedBir = {
      ...DEFAULT_BIR_SETTINGS,
      ...(currentState.settings.bir ?? {}),
      ...(patch.bir ?? {}),
    };
    mergedBir.taxClassification = getTaxClassificationForStatus(mergedBir.status);
    if (mergedBir.status === 'Unverified') {
      mergedBir.authorizationVerified = false;
    }

    const mergedSettings: StoreSettings = {
      ...currentState.settings,
      ...patch,
      bir: mergedBir,
    };

    if (getActiveDocumentMode(mergedSettings.bir) !== 'VAT_INVOICE') {
      mergedSettings.taxRatePercent = 0;
    }

    persistAndNotify({
      ...currentState,
      settings: mergedSettings,
      activities: [
        {
          id: `act-${Date.now()}`,
          title: 'Store settings updated',
          description: 'Branch, receipt layout, or BIR invoice registration settings saved.',
          category: 'System',
          actor: readActiveCashierName(),
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },
};

export function buildDashboardOverview(state: PosStoreState): DashboardOverviewPayload {
  const activeTransactions = state.transactions.filter((t) => t.status !== 'Refunded');
  const recentRevenue = activeTransactions.reduce((sum, t) => sum + t.amount, 0);
  const todaySales = state.baselineRevenueOffset + recentRevenue;
  const totalTxCount = state.baselineTransactionsOffset + activeTransactions.length;
  const totalWeightKg =
    state.baselineWeightOffsetKg +
    activeTransactions.reduce((sum, t) => sum + t.totalWeightKg, 0);

  const totalStockKg = roundKg(state.products.reduce((sum, p) => sum + p.stockKg, 0));
  const outOfStockProducts = state.products.filter((p) => p.stockKg <= 0);
  const lowStockProducts = state.products.filter(
    (p) => p.stockKg > 0 && p.stockKg <= p.reorderPointKg
  );

  const healthyPct =
    state.products.length > 0
      ? (
          ((state.products.length - outOfStockProducts.length - lowStockProducts.length) /
            state.products.length) *
          100
        ).toFixed(1)
      : '100.0';

  const riceRevenueToday = state.products
    .filter((p) => p.category === 'Rice')
    .reduce((sum, p) => sum + p.revenueToday, 0);
  const feedRevenueToday = state.products
    .filter((p) => p.category === 'Feeds')
    .reduce((sum, p) => sum + p.revenueToday, 0);

  const kpis: KpiMetric[] = [
    {
      id: 'today-sales',
      label: "Today's Sales",
      value: `$${todaySales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sublabel: `Rice $${Math.round(riceRevenueToday).toLocaleString()} · Feeds $${Math.round(feedRevenueToday).toLocaleString()}`,
      delta: '+12.4% vs yesterday',
      trend: 'up',
      tone: 'emerald',
    },
    {
      id: 'total-transactions',
      label: 'Total Transactions',
      value: String(totalTxCount),
      sublabel: `Avg. ticket $${(todaySales / Math.max(1, totalTxCount)).toFixed(2)} · ${totalWeightKg.toLocaleString()} kg moved`,
      delta: '+8.2% vs yesterday',
      trend: 'up',
      tone: 'zinc',
    },
    {
      id: 'products-in-stock',
      label: 'Inventory on Hand',
      value: formatKg(totalStockKg),
      sublabel: `Across ${state.products.length} active SKUs · ${healthyPct}% healthy`,
      delta: '+1,800 kg received',
      trend: 'up',
      tone: 'zinc',
    },
    {
      id: 'low-stock-items',
      label: 'Low & Out of Stock',
      value: String(lowStockProducts.length + outOfStockProducts.length),
      sublabel: `${outOfStockProducts.length} out of stock · ${lowStockProducts.length} low`,
      delta:
        lowStockProducts.length + outOfStockProducts.length > 0 ? 'Action needed' : 'Healthy',
      trend: lowStockProducts.length + outOfStockProducts.length > 0 ? 'down' : 'up',
      tone: lowStockProducts.length + outOfStockProducts.length > 0 ? 'amber' : 'emerald',
    },
  ];

  const sortedByRevenue = [...state.products]
    .map((p) => ({
      product: p,
      revenue: p.revenueToday,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const maxProdRevenue = Math.max(1, sortedByRevenue[0]?.revenue ?? 1);
  const topProducts: TopProduct[] = sortedByRevenue.map(({ product, revenue }) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category,
    packSize: product.packSize,
    unitsSold: product.soldKgToday,
    unitLabel: 'kg',
    revenue,
    sharePercent: Math.round((revenue / maxProdRevenue) * 100),
    stockRemaining: product.stockKg,
  }));

  const supplierMap = new Map(state.suppliers.map((s) => [s.id, s.name]));

  const lowStockAlerts: LowStockItem[] = lowStockProducts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    currentStock: p.stockKg,
    reorderPoint: p.reorderPointKg,
    unitLabel: 'kg',
    supplier: supplierMap.get(p.supplierId) ?? 'Primary Supplier',
    severity: p.stockKg <= roundKg(p.reorderPointKg * 0.3) ? 'Critical' : 'Low',
  }));

  const outOfStockItems: OutOfStockItem[] = outOfStockProducts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    reorderPoint: p.reorderPointKg,
    unitLabel: 'kg',
    supplier: supplierMap.get(p.supplierId) ?? 'Primary Supplier',
    lastSold: 'Today',
  }));

  const methodTotals: Record<PaymentMethod, { count: number; amount: number }> = {
    Cash: { count: 76, amount: 2063.0 },
    'Bank Transfer': { count: 32, amount: 649.0 },
    Card: { count: 21, amount: 362.0 },
    'Credit Terms': { count: 7, amount: 95.0 },
  };

  activeTransactions.forEach((tx) => {
    methodTotals[tx.paymentMethod].count += 1;
    methodTotals[tx.paymentMethod].amount += tx.amount;
  });

  const paymentSum = Math.max(
    1,
    Object.values(methodTotals).reduce((s, m) => s + m.amount, 0)
  );
  const paymentBreakdown: PaymentBreakdownItem[] = (
    ['Cash', 'Bank Transfer', 'Card', 'Credit Terms'] as PaymentMethod[]
  ).map((method) => ({
    method,
    count: methodTotals[method].count,
    amount: Number(methodTotals[method].amount.toFixed(2)),
    sharePercent: Math.round((methodTotals[method].amount / paymentSum) * 100),
  }));

  const riceSkus = state.products.filter((p) => p.category === 'Rice');
  const feedSkus = state.products.filter((p) => p.category === 'Feeds');
  const riceUnits = roundKg(riceSkus.reduce((s, p) => s + p.stockKg, 0));
  const feedUnits = roundKg(feedSkus.reduce((s, p) => s + p.stockKg, 0));
  const totalCatRev = Math.max(1, riceRevenueToday + feedRevenueToday);

  const categoryReport: CategoryReportItem[] = [
    {
      category: 'Rice Varieties (10kg–50kg)',
      skus: riceSkus.length,
      stockUnits: riceUnits,
      revenueToday: riceRevenueToday,
      sharePercent: Math.round((riceRevenueToday / totalCatRev) * 100),
    },
    {
      category: 'Animal & Aqua Feeds',
      skus: feedSkus.length,
      stockUnits: feedUnits,
      revenueToday: feedRevenueToday,
      sharePercent: Math.round((feedRevenueToday / totalCatRev) * 100),
    },
  ];

  return {
    kpis,
    topProducts,
    recentTransactions: state.transactions.slice(0, 6),
    lowStockAlerts,
    outOfStockItems,
    inventoryWarnings: state.warnings,
    paymentBreakdown,
    categoryReport,
    activityLog: state.activities.slice(0, 8),
  };
}
