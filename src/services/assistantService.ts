import { periodSales } from './salesMetrics';
import type { NavItemId } from '../types/dashboard';
import type { PosStoreState, StaffRole } from '../types/pos';
import { getActiveDocumentMode } from '../utils/receiptDocument';
import { stockSummary, formatKg, formatSackEquivalent } from '../utils/unitConversion';
import { canAccessNav } from './authService';
import { buildDashboardOverview } from './posStore';

export interface SuggestedAssistantQuestion {
  label: string;
  prompt: string;
}

function fmtMoney(amount: number): string {
  return `₱${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getAuthorizedTopicsForRole(role: StaffRole): string[] {
  const topics: string[] = [];
  if (canAccessNav(role, 'sales-history') || canAccessNav(role, 'pos')) {
    topics.push('Sales & Revenue');
  }
  if (canAccessNav(role, 'products')) {
    topics.push('Products & Pricing');
  }
  if (canAccessNav(role, 'inventory')) {
    topics.push('Inventory & Low Stock');
  }
  if (canAccessNav(role, 'purchases') || canAccessNav(role, 'suppliers')) {
    topics.push('Purchases & Suppliers');
  }
  if (canAccessNav(role, 'customers')) {
    topics.push('Customers & Credit');
  }
  if (canAccessNav(role, 'reports')) {
    topics.push('Reports & Performance');
  }
  return topics;
}

export function getSuggestedQuestionsForRole(
  role: StaffRole
): SuggestedAssistantQuestion[] {
  const suggestions: SuggestedAssistantQuestion[] = [];

  if (canAccessNav(role, 'inventory')) {
    suggestions.push({
      label: 'Low stock alerts',
      prompt: 'Which products are out of stock or below reorder point?',
    });
  }
  if (canAccessNav(role, 'sales-history') || canAccessNav(role, 'pos')) {
    suggestions.push({
      label: "Today's sales & payments",
      prompt: "Summarize today's sales, active transactions, and payment breakdown.",
    });
  }
  if (canAccessNav(role, 'products')) {
    suggestions.push({
      label: 'Product pricing lookup',
      prompt: 'List our top active products with retail and wholesale prices.',
    });
  }
  if (canAccessNav(role, 'purchases') || canAccessNav(role, 'suppliers')) {
    suggestions.push({
      label: 'Pending purchase orders',
      prompt: 'What purchase orders are pending or partially received from suppliers?',
    });
  }
  if (canAccessNav(role, 'customers')) {
    suggestions.push({
      label: 'Customer credit balances',
      prompt: 'Which customers currently have open credit balances or highest spend?',
    });
  }
  if (canAccessNav(role, 'reports')) {
    suggestions.push({
      label: '7-day performance report',
      prompt: 'How are 7-day revenue, category sales mix, and inventory valuation performing?',
    });
  }

  return suggestions;
}

function restrictedMessage(role: StaffRole, area: string): string {
  const allowed = getAuthorizedTopicsForRole(role).join(', ');
  return `Access restricted: Your ${role} role is not authorized to view ${area} data.\n\nAuthorized topics for your role: ${allowed}.`;
}

function hasAny(q: string, keywords: string[]): boolean {
  return keywords.some((kw) => q.includes(kw));
}

function requireAccess(role: StaffRole, ...navs: NavItemId[]): boolean {
  return navs.some((navId) => canAccessNav(role, navId));
}

/**
 * Shared local store assistant query resolver backed strictly by live authorized POS state.
 * Never fabricates external AI claims or unauthorized role data.
 */
export function buildAssistantReply(
  query: string,
  store: PosStoreState,
  role: StaffRole = 'Owner'
): string {
  const q = query.trim().toLowerCase();
  if (!q) {
    return 'Please enter a question about your authorized store operations.';
  }

  // Specific product lookup (if user names a SKU, barcode, or product name)
  const matchedProduct = store.products.find(
    (p) => !p.archivedAt && (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      q
        .split(/\s+/)
        .filter((token) => token.length >= 4)
        .some((token) => p.name.toLowerCase().includes(token)))
  );

  // 1. Unsupported external AI / direct record mutation check
  if (
    hasAny(q, [
      'forecast 2027',
      'predict next year',
      'send email',
      'email customer',
      'delete all',
      'modify stock',
      'change price to',
      'openai',
      'chatgpt',
      'weather',
    ])
  ) {
    return `That capability is not supported in this workspace. I operate read-only using your live authorized Retail POS store data (${getAuthorizedTopicsForRole(role).join(', ')}) and cannot run external web requests, predictive external AI models, or modify records directly.`;
  }

  // 2. Inventory & Low-Stock Products
  if (
    hasAny(q, [
      'low stock',
      'out of stock',
      'reorder',
      'inventory',
      'warehouse',
      'stock',
      'movement',
    ])
  ) {
    if (!requireAccess(role, 'inventory')) {
      return restrictedMessage(role, 'Inventory & Warehouse');
    }

    if (matchedProduct && !hasAny(q, ['low stock', 'out of stock', 'all', 'list'])) {
      const sacks = formatSackEquivalent(
        matchedProduct.stockKg,
        matchedProduct.sackWeightKg,
        matchedProduct.wholesaleUnit
      );
      const status =
        matchedProduct.stockKg <= 0
          ? 'Out of Stock'
          : matchedProduct.stockKg <= matchedProduct.reorderPointKg
          ? 'Low Stock'
          : 'Healthy';
      return `${matchedProduct.name} (${matchedProduct.sku}) — Inventory Status: ${status}\n• Available: ${formatKg(matchedProduct.stockKg, matchedProduct.retailUnit)} (~${sacks})\n• Reorder Threshold: ${formatKg(matchedProduct.reorderPointKg, matchedProduct.retailUnit)}\n• Bin Location: ${matchedProduct.warehouseBin}`;
    }

    const activeProducts = store.products.filter((p) => p.active && !p.archivedAt);
    const outItems = activeProducts.filter((p) => p.stockKg <= 0);
    const lowItems = activeProducts.filter(
      (p) => p.stockKg > 0 && p.stockKg <= p.reorderPointKg
    );

    const lines: string[] = [
      `Warehouse Stock Summary (${activeProducts.length} active SKUs · ${stockSummary(activeProducts)} total):`,
    ];

    if (outItems.length > 0) {
      lines.push(
        `• Out of stock (${outItems.length}): ${outItems
          .map((p) => `${p.name} (${p.sku})`)
          .join(', ')}`
      );
    } else {
      lines.push('• Out of stock: None');
    }

    if (lowItems.length > 0) {
      lines.push(
        `• Low / at reorder (${lowItems.length}): ${lowItems
          .map(
            (p) =>
              `${p.name} — ${formatKg(p.stockKg, p.retailUnit)} (reorder <= ${formatKg(p.reorderPointKg, p.retailUnit)})`
          )
          .join('; ')}`
      );
    } else {
      lines.push('• Low stock: All stocked items are above reorder thresholds.');
    }

    if (store.stockMovements.length > 0) {
      const latest = store.stockMovements[0];
      lines.push(
        `• Latest movement: ${latest.productName} (${latest.quantityDelta >= 0 ? '+' : ''}${formatKg(latest.quantityDelta, latest.unit)}) — ${latest.reason}`
      );
    }

    return lines.join('\n');
  }

  // 3. Purchases & Suppliers
  if (
    hasAny(q, ['purchase', 'supplier', 'vendor', 'mill', 'delivery', 'po #', 'po-'])
  ) {
    if (!requireAccess(role, 'purchases', 'suppliers')) {
      return restrictedMessage(role, 'Purchases & Suppliers');
    }

    const openPOs = store.purchaseOrders.filter((po) => po.status !== 'Received');
    const activeSuppliers = store.suppliers.filter((s) => s.status === 'Active' && !s.archivedAt);
    const lines: string[] = [
      `Purchases & Suppliers Overview (${store.purchaseOrders.length} POs · ${activeSuppliers.length} active suppliers):`,
    ];

    if (canAccessNav(role, 'purchases')) {
      if (openPOs.length === 0) {
        lines.push('• Open purchase orders: None pending or partial.');
      } else {
        openPOs.forEach((po) => {
          lines.push(
            `• PO ${po.poNumber} (${po.status}) — ${po.supplierName} · ${fmtMoney(po.totalCost)} · Expected ${po.expectedDate}`
          );
        });
      }
    }

    if (canAccessNav(role, 'suppliers')) {
      lines.push(
        `• Suppliers: ${activeSuppliers
          .map((s) => `${s.name} (${s.specialty}, ${s.leadTimeDays}d lead)`)
          .join('; ')}`
      );
    }

    return lines.join('\n');
  }

  // 4. Customers
  if (hasAny(q, ['customer', 'credit', 'buyer', 'farm', 'spend', 'receivable'])) {
    if (!requireAccess(role, 'customers')) {
      return restrictedMessage(role, 'Customers');
    }

    const customers = store.customers.filter(c => !c.archivedAt);
    const withCredit = customers.filter((c) => c.creditBalance > 0);
    const totalCredit = withCredit.reduce((s, c) => s + c.creditBalance, 0);
    const topCustomer = [...customers].sort(
      (a, b) => b.totalSpent - a.totalSpent
    )[0];

    const lines: string[] = [
      `Customer Accounts (${customers.length} total · Open credit ${fmtMoney(totalCredit)}):`,
    ];

    if (withCredit.length === 0) {
      lines.push('• Open credit balances: None outstanding.');
    } else {
      withCredit.forEach((c) => {
        lines.push(
          `• ${c.name} (${c.type}): ${fmtMoney(c.creditBalance)} balance / ${fmtMoney(c.creditLimit)} limit`
        );
      });
    }

    if (topCustomer) {
      lines.push(
        `• Top lifetime account: ${topCustomer.name} (${fmtMoney(topCustomer.totalSpent)} across ${topCustomer.ordersCount} orders)`
      );
    }

    return lines.join('\n');
  }

  // 5. Reports & Business Performance
  if (
    hasAny(q, [
      'report',
      'performance',
      'analytics',
      'valuation',
      '7-day',
      '7 day',
      '30-day',
      'trend',
      'target',
      'category sales',
    ])
  ) {
    if (!requireAccess(role, 'reports')) {
      return restrictedMessage(role, 'Reports & Analytics');
    }

    const overview = buildDashboardOverview(store);
    const weekSeries = periodSales(store, '7d').series;
    const weekRevenue = weekSeries.reduce((s, d) => s + d.totalSales, 0);
    const weekTx = weekSeries.reduce((s, d) => s + d.transactions, 0);
    const inventoryValuation = store.products.reduce(
      (s, p) => s + (p.stockKg / (p.sackWeightKg || 1)) * p.wholesalePrice,
      0
    );
    const targetPct =
      store.settings.dailySalesTarget > 0
        ? Math.min(
            999,
            Math.round(
              (overview.todaySales /
                store.settings.dailySalesTarget) *
                100
            )
          )
        : 0;

    const categoryLines = overview.categoryReport
      .map(
        (c) =>
          `${c.category}: ${fmtMoney(c.revenueToday)} today (${c.sharePercent}% share, ${c.skus} SKUs)`
      )
      .join(' · ');

    return [
      `Business Performance & Reports Summary:`,
      `• Today's Sales: ${overview.kpis[0]?.value ?? '₱0.00'} (${targetPct}% of ${fmtMoney(store.settings.dailySalesTarget)} daily target)`,
      `• 7-Day Trend Revenue: ${fmtMoney(weekRevenue)} across ${weekTx.toLocaleString('en-US')} transactions`,
      `• Category Mix: ${categoryLines}`,
      `• Estimated Wholesale Stock Valuation: ${fmtMoney(inventoryValuation)}`,
    ].join('\n');
  }

  // 6. BIR / Tax / Settings
  if (hasAny(q, ['bir', 'tax', 'receipt', 'slip', 'invoice'])) {
    if (!requireAccess(role, 'pos', 'sales-history', 'settings')) {
      return restrictedMessage(role, 'POS & Billing Configuration');
    }
    const docMode = getActiveDocumentMode(store.settings.bir);
    if (docMode === 'TRANSACTION_SLIP') {
      return `Billing & Document Status: BIR registration is "${store.settings.bir.status}". New POS checkouts print temporary "SALES TRANSACTION SLIP" records with 0% assumed tax ("INTERNAL SALES TRANSACTION RECORD – NOT A BIR-REGISTERED SALES INVOICE.").`;
    }
    return `Billing & Document Status: Verified ${store.settings.bir.status} mode active (next official serial #${store.settings.bir.nextSerialNumber}, ATP ${store.settings.bir.atpNumber}).`;
  }

  // 7. Sales & Revenue
  if (
    hasAny(q, [
      'sales',
      'revenue',
      'today',
      'transaction',
      'payment',
      'cash',
      'refund',
      'summary',
    ])
  ) {
    if (!requireAccess(role, 'sales-history', 'pos', 'reports')) {
      return restrictedMessage(role, 'Sales & Transactions');
    }

    const overview = buildDashboardOverview(store);
    const activeTx = store.transactions.filter((t) => t.status !== 'Refunded');
    const pendingTx = activeTx.filter((t) => t.status === 'Pending');
    const canSeeHistory = canAccessNav(role, 'sales-history');

    const lines: string[] = [
      `Sales & Revenue Summary:`,
      `• Today's Revenue KPI: ${overview.kpis[0]?.value ?? '₱0.00'}`,
      `• Active Register Records: ${activeTx.length} (${pendingTx.length} pending settlement)`,
    ];

    if (overview.paymentBreakdown.length > 0) {
      lines.push(
        `• Payment Breakdown: ${overview.paymentBreakdown
          .map((pb) => `${pb.method} ${fmtMoney(pb.amount)} (${pb.sharePercent}%)`)
          .join(', ')}`
      );
    }

    if (canSeeHistory && activeTx.length > 0) {
      lines.push(
        `• Latest Transaction: #${activeTx[0].receiptNo} — ${activeTx[0].customer} (${fmtMoney(activeTx[0].amount)}, ${activeTx[0].paymentMethod})`
      );
    }

    return lines.join('\n');
  }

  // 8. Product Catalog & Pricing (general or matched item)
  if (
    matchedProduct ||
    hasAny(q, ['product', 'price', 'rice', 'grocery', 'sku', 'wholesale', 'retail', 'catalog'])
  ) {
    if (!requireAccess(role, 'products')) {
      return restrictedMessage(role, 'Product Catalog');
    }

    if (matchedProduct) {
      const sacks = formatSackEquivalent(
        matchedProduct.stockKg,
        matchedProduct.sackWeightKg,
        matchedProduct.wholesaleUnit
      );
      return [
        `${matchedProduct.name} (${matchedProduct.sku} · Barcode ${matchedProduct.barcode}):`,
        `• Category: ${matchedProduct.category} · Status: ${matchedProduct.active ? 'Active' : 'Inactive'}`,
        `• Retail Price: ${fmtMoney(matchedProduct.retailPrice)} / ${matchedProduct.retailUnit}`,
        `• Wholesale Price: ${fmtMoney(matchedProduct.wholesalePrice)} / ${matchedProduct.wholesaleUnit} (${matchedProduct.sackWeightKg} ${matchedProduct.retailUnit} capacity)`,
        `• Stock On Hand: ${formatKg(matchedProduct.stockKg, matchedProduct.retailUnit)} (~${sacks})`,
      ].join('\n');
    }

    const active = store.products.filter((p) => p.active && !p.archivedAt);
    const categoryCount = new Set(active.map(p => p.category)).size;
    const sampleList = active
      .slice(0, 5)
      .map(
        (p) =>
          `• ${p.name} (${p.sku}): Retail ${fmtMoney(p.retailPrice)}/${p.retailUnit} · Wholesale ${fmtMoney(p.wholesalePrice)}/${p.wholesaleUnit} (${p.sackWeightKg} ${p.retailUnit})`
      );

    return [
      `Product Catalog (${active.length} active SKUs across ${categoryCount} categories):`,
      ...sampleList,
    ].join('\n');
  }

  // Fallback guiding user to real authorized topics without inventing answers
  const authorizedList = getAuthorizedTopicsForRole(role).join(', ');
  return `I can answer questions using live store data you are authorized to access as ${role}: ${authorizedList}.\nTry asking for "low stock alerts", "today's sales", a product name (e.g. "Jasmine Fragrant Rice"), or select a suggested question.`;
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      globalThis.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Async assistant query entry point for the full-page AI Assistant module,
 * reusing the single shared store-backed assistant service.
 */
export async function queryAiAssistant(params: {
  prompt: string;
  role: StaffRole;
  store: PosStoreState;
  signal?: AbortSignal;
}): Promise<{ reply: string; respondedAt: string }> {
  await waitWithSignal(220, params.signal);
  return {
    reply: buildAssistantReply(params.prompt, params.store, params.role),
    respondedAt: new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }),
  };
}
