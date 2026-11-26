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
    return Math.floor(safeStockKg / cap);
  }
  return roundKg(safeStockKg);
}

export function formatKg(kg: number): string {
  const rounded = roundKg(kg);
  return `${rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })} kg`;
}

export function formatSackEquivalent(
  kg: number,
  sackWeightKg: number,
  wholesaleUnit = 'sack'
): string {
  const cap = sackWeightKg > 0 ? sackWeightKg : 1;
  const sacks = roundKg(kg / cap);
  const unitPlural = sacks === 1 ? wholesaleUnit : `${wholesaleUnit}s`;
  return `${sacks.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unitPlural}`;
}

export function formatSellingQty(
  quantity: number,
  sellingUnit: string,
  sellingType?: SellingType
): string {
  const rounded = roundKg(quantity);
  const label =
    sellingType === 'Retail' || sellingUnit === 'kg'
      ? sellingUnit
      : rounded === 1
      ? sellingUnit
      : `${sellingUnit}s`;
  return `${rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${label}`;
}
