import { isLooseRice, riceWeights, ricePackaging, repackAmounts } from './rice.ts';
import { planReturn, remainingSale } from './returns.ts';
import { allowsFractions, units } from '../data/units.ts';
import type {
  ArchiveKind,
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
} from '../utils/receiptDocument.ts';
import {
  formatKg,
  formatSellingQty,
  getKgPerSellingUnit,
  getSellingUnit,
  getUnitPrice,
  roundCurrency,
  roundKg,
  toBaseKg,
} from '../utils/unitConversion.ts';

import { categories, subcategoriesFor } from '../data/categories.ts';

function normalizeProduct(prod: Product, products: Product[], existing?: Product): Product {
  if (existing && (prod.looseRiceId !== existing.looseRiceId || prod.netWeightKg !== existing.netWeightKg)) {
    throw new Error('Create a new SKU to change the rice or net weight.');
  }
  if (existing && prod.category !== existing.category && products.some(p => p.looseRiceId === existing.id)) {
    throw new Error('This rice has linked pack sizes and must stay in Rice.');
  }
  if (prod.looseRiceId !== undefined || prod.netWeightKg !== undefined) {
    const loose = products.find(p => p.id === prod.looseRiceId);
    // A branch may carry only the sealed SKU. Its saved link is immutable.
    if ((!existing && (!loose || !isLooseRice(loose) || !loose.active || loose.archivedAt)) ||
        prod.category !== 'Rice' || !prod.netWeightKg || !riceWeights.includes(prod.netWeightKg)) {
      throw new Error('Choose a loose rice SKU and a valid pack weight.');
    }
    const pack = ricePackaging(prod.netWeightKg);
    if (prod.retailUnit !== pack.retailUnit || prod.wholesaleUnit !== pack.wholesaleUnit || prod.sackWeightKg !== 1) {
      throw new Error('Track packaged rice in individual packs or sacks.');
    }
    prod = { ...prod, ...pack };
    if (![prod.unitCost, prod.retailPrice, prod.wholesalePrice].every(n =>
      typeof n === 'number' && Number.isFinite(n) && n > 0 && roundCurrency(n) === n)) {
      throw new Error('Enter positive pack cost and prices with up to two decimals.');
    }
  }
  if (existing && prod.retailUnit !== existing.retailUnit) {
    throw new Error('A saved product must keep its original stock unit.');
  }
  for (const field of ['retailUnit', 'wholesaleUnit'] as const) {
    if (prod[field] !== existing?.[field] && !units.some(u => u.abbreviation === prod[field])) {
      throw new Error('Select a valid selling unit.');
    }
  }
  if (prod.sackWeightKg <= 0 || [prod.sackWeightKg, prod.stockKg, prod.reorderPointKg].some(n =>
    !Number.isFinite(n) || n < 0 || n !== roundKg(n) || (!allowsFractions(prod.retailUnit) && !Number.isInteger(n)))) {
    throw new Error('Invalid stock quantity, reorder threshold or pack capacity for this unit.');
  }
  if (!categories.some(c => c.name === prod.category)) {
    throw new Error('Choose a valid product category.');
  }
  if (prod.subcategory !== undefined && prod.subcategory !== '' &&
      !subcategoriesFor(prod.category).includes(prod.subcategory)) {
    throw new Error('Choose a subcategory that belongs to this category.');
  }
  return {
    ...prod,
    subcategory: prod.subcategory || undefined,
    baseUnit: prod.retailUnit,
    stockKg: Math.max(0, roundKg(prod.stockKg ?? 0)),
    reorderPointKg: Math.max(0, roundKg(prod.reorderPointKg ?? 0)),
    soldKgToday: Math.max(0, roundKg(prod.soldKgToday ?? 0)),
    revenueToday: roundCurrency(prod.revenueToday ?? 0),
  };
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


export function createEngine(initial: PosStoreState, operator: Pick<StaffUser, 'id' | 'name'>) {
  let currentState = initial;
  const persistAndNotify = (next: PosStoreState) => { currentState = next; };
  const readActiveCashierName = () => operator.name;
  return {
  getState: () => currentState,
  setArchived(kind: ArchiveKind, id: string, archived: boolean): void {
    if (!['products', 'customers', 'suppliers', 'users'].includes(kind) || typeof archived !== 'boolean') {
      throw new Error('Choose a valid archive action.');
    }
    const record = currentState[kind].find(item => item.id === id);
    if (!record || Boolean(record.archivedAt) === archived) {
      throw new Error('Record changed. Refresh the list and try again.');
    }
    if (kind === 'users') {
      if (currentState.users.find(user => user.id === id)?.role === 'Owner') {
        throw new Error('The owner account cannot be archived.');
      }
      if (currentState.shifts?.some(s => s.userId === id && !s.closed)) {
        throw new Error('Close this cashier’s shift before archiving.');
      }
    }
    if (kind === 'customers') {
      if (id === 'cust-walkin') throw new Error('The default walk-in customer is required for checkout.');
      if (archived && (currentState.customers.find(c => c.id === id)?.creditBalance ||
          currentState.transactions.some(tx => tx.customerId === id && tx.status === 'Pending'))) {
        throw new Error('Settle outstanding credit before archiving this customer.');
      }
    }
    if (archived && (kind === 'suppliers' || kind === 'products')) {
      const open = currentState.purchaseOrders.find(po => po.status !== 'Received' &&
        (kind === 'suppliers' ? po.supplierId === id :
          po.lines.some(line => line.productId === id && line.receivedQty < line.orderedQty)));
      if (open) throw new Error('Complete purchase order ' + open.poNumber + ' before archiving.');
    }
    const archivedAt = archived ? new Date().toISOString() : undefined;
    const records = currentState[kind].map(item => item.id !== id ? item : {
      ...item, archivedAt, ...(kind === 'users' ? { status: 'Inactive' } : {}),
    });
    persistAndNotify({ ...currentState, [kind]: records });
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
      state.customers.find((c) => c.id === input.customerId);
    if (!customer || customer.archivedAt) throw new Error('Select an available customer.');
    if (!input.items.length) throw new Error('Add an item before checkout.');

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
      if (!prod || prod.archivedAt || !prod.active) {
        throw new Error('One or more products in the cart are unavailable or inactive.');
      }

      if (!['Retail', 'Wholesale'].includes(itemReq.sellingType)) throw new Error('Invalid selling mode.');
      const sellingType = itemReq.sellingType;
      const qty = roundKg(itemReq.quantity);
      if (qty <= 0) {
        throw new Error(`Invalid quantity for ${prod.name}.`);
      }
      if ((sellingType === 'Wholesale' || !allowsFractions(prod.retailUnit)) && !Number.isInteger(itemReq.quantity)) {
        throw new Error(
          `Quantity for ${prod.name} must be a whole number.`
        );
      }
      const sellingUnit = getSellingUnit(prod, sellingType);
      const conversionFactorKg = getKgPerSellingUnit(prod, sellingType);
      const unitPrice = getUnitPrice(prod, sellingType);
      const weightKg = toBaseKg(prod, sellingType, qty);

      const availableKg = remainingKgByProduct.get(prod.id) ?? 0;
      if (weightKg > availableKg + 0.001) {
        throw new Error(
          `Insufficient stock for ${prod.name}: requested ${formatKg(weightKg, prod.retailUnit)}, only ${formatKg(availableKg, prod.retailUnit)} remaining.`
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
      if (prod.retailUnit === 'kg') totalWeightKg += weightKg;
      if (prod.retailUnit === 'g') totalWeightKg += weightKg / 1000;
      sellingTypesUsed.add(sellingType);

      lines.push({
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        packSize: prod.packSize,
        sellingType,
        sellingUnit,
        baseUnit: prod.retailUnit,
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

    if (input.discountAmount !== undefined && (!Number.isFinite(input.discountAmount) ||
        input.discountAmount < 0 || input.discountAmount >= subtotal)) {
      throw new Error('Discount must be less than the subtotal.');
    }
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
    if (input.paymentMethod === 'Cash' && (!Number.isFinite(input.amountTendered) ||
        roundCurrency(input.amountTendered) !== input.amountTendered || input.amountTendered < totalAmount)) {
      throw new Error('Enter sufficient cash with up to two decimal places.');
    }
    if (input.paymentMethod === 'Credit Terms' && (customer.type === 'Walk-in' ||
        (customer.creditLimit > 0 && roundCurrency(customer.creditBalance + totalAmount) > customer.creditLimit))) {
      throw new Error('This account cannot use credit for this amount.');
    }
    let sequence = Math.max(state.receiptFloor ?? 0,8487 + state.transactions.length);
    while (state.transactions.some(tx => tx.receiptNo === 'TXN-' + sequence)) sequence++;
    const receiptNumber = 'TXN-' + sequence;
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

    const cashierName = operator.name;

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
      id: `tx-${crypto.randomUUID()}`,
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
      cashierId: operator.id,
      registerId: state.settings.registerId,
      status: input.paymentMethod === 'Credit Terms' ? 'Pending' : 'Completed',
      transactionDate: todayDateLabel(),
      soldAt: new Date().toISOString(),
      branchName: state.settings.branchName,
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
        unit: line.baseUnit ?? 'kg',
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
      description: `${customer.name} · ${lines.length} SKU(s), ₱${totalAmount.toFixed(2)} via ${input.paymentMethod}.`,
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
      baseUnit?: string;
    }
  ): Product {
    const { retailUnit, wholesaleUnit, sackWeightKg } = input;
    if (currentState.products.some(p => p.archivedAt && (p.sku.toLowerCase() === input.sku.trim().toLowerCase() ||
        (input.barcode && p.barcode === input.barcode)))) {
      throw new Error('This SKU or barcode is archived. Restore the product from Products → Archived.');
    }
    if (currentState.suppliers.some(s => s.id === input.supplierId && s.archivedAt)) throw new Error('Choose a current supplier.');
    const newProd: Product = normalizeProduct({
      ...input,
      archivedAt: undefined,
      baseUnit: retailUnit,
      retailUnit,
      wholesaleUnit,
      sackWeightKg,
      packSize: input.packSize || `${sackWeightKg} ${retailUnit} ${wholesaleUnit}`,
      id: `prod-${crypto.randomUUID()}`,
      soldKgToday: 0,
      revenueToday: 0,
    }, currentState.products);
    persistAndNotify({
      ...currentState,
      products: [newProd, ...currentState.products],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `New SKU added: ${newProd.name}`,
          description: `${newProd.sku} (${newProd.packSize}) added to ${newProd.warehouseBin}.`,
          category: 'Products',
          actor: operator.name,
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
    if (existing.archivedAt) throw new Error('Restore the archived product before editing.');
    if (patch.supplierId !== existing.supplierId && currentState.suppliers.some(s => s.id === patch.supplierId && s.archivedAt)) {
      throw new Error('Choose a current supplier.');
    }
    if (currentState.products.some(p => p.archivedAt && (p.sku.toLowerCase() === patch.sku?.trim().toLowerCase() ||
        (patch.barcode && p.barcode === patch.barcode)))) throw new Error('This SKU or barcode belongs to an archived product.');

    const updated = currentState.products.map((p) => {
      if (p.id !== id) return p;
      return normalizeProduct({
        ...p,
        ...patch,
        id: p.id, archivedAt: undefined,
        // Never recalculate one tier's price from the other
        retailPrice: patch.retailPrice ?? p.retailPrice,
        wholesalePrice: patch.wholesalePrice ?? p.wholesalePrice,
      }, currentState.products, p);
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
          actor: operator.name,
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  repackRice(input: { productId: string; destinationId: string; kg: number }): void {
    const from = currentState.products.find(p => p.id === input.productId);
    const to = currentState.products.find(p => p.id === input.destinationId);
    if (!from || !to) throw new Error('Choose both rice products.');
    const { deduct, add } = repackAmounts(from, to, input.kg);
    const reason = 'Repack ' + input.kg + ' kg from ' + from.sku + ' to ' + to.sku;
    const movement = (p: Product, delta: number) => ({
      id: crypto.randomUUID(), productId: p.id, sku: p.sku, productName: p.name,
      type: 'Adjustment' as const, quantityDelta: delta, unit: p.retailUnit,
      previousStock: p.stockKg, newStock: roundKg(p.stockKg + delta),
      reason, actor: operator.name, timestamp: 'Today, ' + nowTimeLabel(),
    });
    const out = movement(from, -deduct);
    const incoming = movement(to, add);
    persistAndNotify({
      ...currentState,
      products: currentState.products.map(p => {
        if (p === from) return { ...p, stockKg: out.newStock };
        if (p === to) return { ...p, stockKg: incoming.newStock };
        return p;
      }),
      stockMovements: [incoming, out, ...currentState.stockMovements],
    });
  },

  adjustStock(input: {
    productId: string;
    mode: 'add' | 'deduct' | 'set';
    expectedStock?: number;
    quantity: number;
    unit?: 'kg' | 'wholesale';
    reason: string;
  }): void {
    const target = currentState.products.find((p) => p.id === input.productId);
    if (!target || target.archivedAt) throw new Error('Select an existing product.');
    if (!['set', 'add', 'deduct'].includes(input.mode) || !input.reason?.trim()) {
      throw new Error('Choose an adjustment and enter a reason.');
    }
    if (input.expectedStock !== undefined && input.expectedStock !== target.stockKg) {
      throw new Error('Stock changed. Reopen the adjustment and check the count.');
    }

    const inputUnit = input.unit ?? 'kg';
    if (!Number.isFinite(input.quantity) || input.quantity < 0 ||
        ((inputUnit === 'wholesale' || !allowsFractions(target.retailUnit)) && !Number.isInteger(input.quantity))) {
      throw new Error('Enter a valid quantity for this unit.');
    }
    const conversion = inputUnit === 'wholesale' ? (target.sackWeightKg > 0 ? target.sackWeightKg : 1) : 1;
    const qtyKg = roundKg(input.quantity * conversion);

    const prevKg = target.stockKg;
    if (!Number.isFinite(qtyKg) || (input.mode !== 'set' && qtyKg <= 0)) throw new Error('Enter a positive quantity.');
    if (input.mode === 'deduct' && qtyKg > prevKg) throw new Error('Cannot deduct more than available stock.');
    let nextKg = prevKg;
    if (input.mode === 'add') nextKg = roundKg(prevKg + qtyKg);
    else if (input.mode === 'deduct') nextKg = Math.max(0, roundKg(prevKg - qtyKg));
    else nextKg = Math.max(0, qtyKg);

    const deltaKg = roundKg(nextKg - prevKg);

    const updatedProducts = currentState.products.map((p) =>
      p.id === target.id ? { ...p, stockKg: nextKg } : p
    );

    const movementType = deltaKg > 0 ? 'Restock' : 'Adjustment';
    const sourceUnit = inputUnit === 'wholesale' ? target.wholesaleUnit : target.retailUnit;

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
          unit: target.retailUnit,
          sourceQuantity: roundKg(input.quantity),
          sourceUnit,
          previousStock: prevKg,
          newStock: nextKg,
          reason:
            input.reason ||
            `Manual warehouse adjustment (${formatSellingQty(input.quantity, sourceUnit)})`,
          actor: operator.name,
          timestamp: `Today, ${nowTimeLabel()}`,
        },
        ...currentState.stockMovements,
      ],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Stock adjusted: ${target.name}`,
          description: `${deltaKg >= 0 ? '+' : ''}${deltaKg} ${target.retailUnit} (${prevKg} → ${nextKg} ${target.retailUnit}). ${input.reason}`,
          category: 'Inventory',
          actor: operator.name,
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
    if (!supplier || supplier.archivedAt) {
      throw new Error('Selected supplier does not exist.');
    }

    if (!input.lines.length) throw new Error('Select a product.');
    const poLines = input.lines
      .map((line) => {
        const prod = currentState.products.find((p) => p.id === line.productId);
        if (!prod || prod.archivedAt) throw new Error('Product unavailable.');
        if (!Number.isFinite(line.unitCost) || line.unitCost <= 0) throw new Error('Enter a positive pack cost.');
        if (!Number.isSafeInteger(line.orderedQty) || line.orderedQty <= 0) throw new Error('Order whole wholesale units.');
        return {
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          wholesaleUnit: prod.wholesaleUnit,
          capacity: prod.sackWeightKg,
          orderedQty: line.orderedQty,
          receivedQty: 0,
          unitCost: line.unitCost,
        };
      });

    const totalCost = Number(
      poLines.reduce((sum, l) => sum + l.orderedQty * l.unitCost, 0).toFixed(2)
    );

    let nextPO = Math.max(currentState.orderFloor ?? 0,4106 + currentState.purchaseOrders.length);
    while (currentState.purchaseOrders.some(po=>po.poNumber==='PO-'+nextPO)) nextPO++;
    const poNumber = `PO-${nextPO}`;

    const newPo: PurchaseOrder = {
      id: `po-${crypto.randomUUID()}`,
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
          description: `${supplier.name} · ₱${totalCost.toFixed(2)} expected ${input.expectedDate}.`,
          category: 'Inventory',
          actor: operator.name,
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });

    return newPo;
  },

  receivePurchaseOrder(poId: string, quantities?: number[], previous?: number[]): void {
    const po = currentState.purchaseOrders.find((p) => p.id === poId);
    if (!po || po.status === 'Received') throw new Error('This order is no longer open.');
    if (previous && po.lines.some((line, i) => line.receivedQty !== previous[i])) {
      throw new Error('This delivery changed. Reopen the order to review the balance.');
    }
    if (quantities !== undefined && (!Array.isArray(quantities) || quantities.length !== po.lines.length ||
        !quantities.some(q => q > 0))) throw new Error('Enter the quantities delivered.');

    const movements: PosStoreState['stockMovements'] = [];
    const qtyByProd = new Map<string, { quantity: number; capacity?: number; unit?: string }>();

    const updatedLines = po.lines.map((line, index) => {
      const remaining = line.orderedQty - line.receivedQty;
      const delivered = quantities === undefined ? remaining : quantities[index];
      if (!Number.isSafeInteger(delivered) || delivered < 0 || delivered > remaining) {
        throw new Error('Enter whole packs within the remaining balance.');
      }
      if (delivered > 0) {
        if (!currentState.products.some(p => p.id === line.productId)) throw new Error('Product unavailable.');
        qtyByProd.set(line.productId, {
          quantity: delivered + (qtyByProd.get(line.productId)?.quantity ?? 0),
          capacity: line.capacity, unit: line.wholesaleUnit,
        });
      }
      return { ...line, receivedQty: line.receivedQty + delivered };
    });

    const updatedProducts = currentState.products.map((prod) => {
      const order = qtyByProd.get(prod.id);
      if (!order) return prod;
      const unit = order.unit ?? prod.wholesaleUnit;
      const addedKg = roundKg(order.quantity * (order.capacity ?? prod.sackWeightKg));
      const nextStockKg = roundKg(prod.stockKg + addedKg);

      movements.push({
        id: `mov-${Date.now()}-${prod.id}`,
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        type: 'Restock',
        quantityDelta: addedKg,
        unit: prod.retailUnit,
        sourceQuantity: order.quantity,
        sourceUnit: unit,
        previousStock: prod.stockKg,
        newStock: nextStockKg,
        reason: `${po.poNumber} receiving (${formatSellingQty(
          order.quantity,
          unit,
          'Wholesale'
        )}) from ${po.supplierName}`,
        actor: operator.name,
        timestamp: `Today, ${nowTimeLabel()}`,
      });

      return { ...prod, stockKg: nextStockKg };
    });

    const status: PurchaseOrder['status'] = updatedLines.every(line => line.receivedQty === line.orderedQty) ? 'Received' : 'Partial';
    const updatedOrders = currentState.purchaseOrders.map((order) =>
      order.id === po.id
        ? { ...order, status, lines: updatedLines }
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
          description: `Recorded ${status.toLowerCase()} delivery from ${po.supplierName} into warehouse.`,
          category: 'Inventory',
          actor: operator.name,
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  addSupplier(input: Omit<Supplier, 'id'>): Supplier {
    const newSupplier: Supplier = { ...input, archivedAt: undefined, id: `sup-${Date.now()}` };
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
    const balance = remainingSale(tx).amount;

    persistAndNotify({
      ...currentState,
      transactions: currentState.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'Completed' } : t
      ),
      customers: currentState.customers.map((c) =>
        c.id === tx.customerId
          ? {
              ...c,
              creditBalance: Math.max(0, Number((c.creditBalance - balance).toFixed(2))),
            }
          : c
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Credit invoice settled (#${tx.receiptNo})`,
          description: `${tx.customer} settled ₱${balance.toFixed(2)}.`,
          category: 'System',
          actor: operator.name,
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
  },

  refundTransaction(txId: string, voided = false, quantities?: number[]): number {
    const tx = currentState.transactions.find((t) => t.id === txId);
    if (!tx || tx.status === 'Refunded') return 0;
    const {lines,amount:balance,returns,full} = planReturn(tx,quantities);

    const restoredMovements: PosStoreState['stockMovements'] = [];
    const updatedProducts = currentState.products.map((prod) => {
      const matchingLines = lines.filter((l) => l.productId === prod.id);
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
          unit: prod.retailUnit,
          sourceQuantity: line.quantity,
          sourceUnit: line.sellingUnit,
          previousStock: runningStockKg,
          newStock: nextStockKg,
          reason: `${voided ? 'Void' : 'Refund'} for receipt #${tx.receiptNo} (${formatSellingQty(
            line.quantity,
            line.sellingUnit,
            line.sellingType
          )})`,
          actor: operator.name,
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
        t.id === txId ? { ...t, returns, status: full ? 'Refunded' : t.status, voided } : t
      ),
      customers: currentState.customers.map((c) =>
        c.id === tx.customerId
          ? {
              ...c,
              totalSpent: Math.max(0, roundCurrency(c.totalSpent - balance)),
              ordersCount: Math.max(0, c.ordersCount - (full ? 1 : 0)),
              creditBalance:
                tx.status === 'Pending'
                  ? Math.max(0, Number((c.creditBalance - balance).toFixed(2)))
                  : c.creditBalance,
            }
          : c
      ),
      stockMovements: [...restoredMovements, ...currentState.stockMovements],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Receipt ${voided ? 'voided' : full ? 'refunded' : 'partially refunded'} (#${tx.receiptNo})`,
          description: `Returned items to warehouse stock · ₱${balance.toFixed(2)}.`,
          category: 'Inventory',
          actor: operator.name,
          timestamp: nowTimeLabel(),
        },
        ...currentState.activities,
      ],
    });
    return balance;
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
          description: `Created ${newUser.role} account.`,
          category: 'System',
          actor: operator.name,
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

}
