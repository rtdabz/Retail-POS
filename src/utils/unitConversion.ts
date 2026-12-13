import type { Product, SellingType } from '../types/pos';

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundKg(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getSellingUnit(
  product: Pick<Product, 'retailUnit' | 'wholesaleUnit'>,
  sellingType: SellingType
): string {
  return sellingType === 'Wholesale' ? product.wholesaleUnit : product.retailUnit;
}

export function getUnitPrice(
  product: Pick<Product, 'retailPrice' | 'wholesalePrice'>,
  sellingType: SellingType
): number {
  return sellingType === 'Wholesale' ? product.wholesalePrice : product.retailPrice;
}

export function getKgPerSellingUnit(
  product: Pick<Product, 'sackWeightKg'>,
  sellingType: SellingType
): number {
  if (sellingType === 'Wholesale') {
    return product.sackWeightKg > 0 ? product.sackWeightKg : 1;
  }
  return 1;
}

export function toBaseKg(
  product: Pick<Product, 'sackWeightKg'>,
  sellingType: SellingType,
  quantity: number
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  return roundKg(quantity * getKgPerSellingUnit(product, sellingType));
}

export function getAvailableSellingUnits(
  product: Pick<Product, 'stockKg' | 'sackWeightKg'>,
  sellingType: SellingType
): number {
  const safeStockKg = Math.max(0, product.stockKg);
  if (sellingType === 'Wholesale') {
    const cap = product.sackWeightKg > 0 ? product.sackWeightKg : 1;
    // Stock and pack sizes use hundredths. Avoid losing a full pack to 0.3 / 0.1 rounding.
    const capacity = Math.round(cap * 100);
    return capacity > 0 ? Math.floor(Math.round(safeStockKg * 100) / capacity) : 0;
  }
  return roundKg(safeStockKg);
}

export function formatKg(quantity: number, unit = 'kg'): string {
  const roundedQuantity = roundKg(quantity);
  return `${roundedQuantity.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${plural(unit, roundedQuantity)}`;
}

export function quantitySummary(lines: { weightKg: number; baseUnit?: string }[]) {
  const totals = new Map<string, number>();
  for (const { weightKg, baseUnit = 'kg' } of lines) {
    totals.set(baseUnit, (totals.get(baseUnit) ?? 0) + weightKg);
  }
  return Array.from(totals, ([unit, value]) => formatKg(value, unit)).join(' · ') || '0';
}

export function stockSummary(products: Pick<Product, 'stockKg' | 'retailUnit'>[]) {
  return quantitySummary(products.map(p => ({ weightKg: p.stockKg, baseUnit: p.retailUnit })));
}

function plural(unit: string, quantity: number) {
  if (Math.abs(quantity) === 1 || ['kg', 'g', 'L', 'mL', 'dozen'].includes(unit)) return unit;
  return unit === 'box' ? 'boxes' : unit + 's';
}

export function formatSackEquivalent(
  kg: number,
  sackWeightKg: number,
  wholesaleUnit = 'sack'
): string {
  const cap = sackWeightKg > 0 ? sackWeightKg : 1;
  const sacks = roundKg(kg / cap);
  const unitPlural = plural(wholesaleUnit, sacks);
  return `${sacks.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unitPlural}`;
}

export function formatSellingQty(
  quantity: number,
  sellingUnit: string,
  sellingType?: SellingType
): string {
  const rounded = roundKg(quantity);
  const label = sellingType === 'Retail' ? sellingUnit : plural(sellingUnit, rounded);
  return `${rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${label}`;
}

/** Physical contents for display only. Sealed SKUs still sell in whole units. */
export function packContents(product: Product) {
  return product.netWeightKg
    ? formatKg(product.netWeightKg)
    : formatKg(product.sackWeightKg, product.retailUnit);
}
