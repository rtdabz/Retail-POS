import { packContents } from '../utils/unitConversion';
import type { ReactNode } from 'react';
import { formatCurrency } from '../components/analytics/formatters';
import { ProgressBar } from '../components/progress';
import { Badge } from '../components/ui/Badge';
import type { Product } from '../types/pos';
import {
  formatKg, formatSackEquivalent, getAvailableSellingUnits, roundKg, toBaseKg,
} from '../utils/unitConversion';

export function availability(product: Product) {
  if (product.stockKg <= 0) return 'Out of stock';
  return product.stockKg <= product.reorderPointKg ? 'Low stock' : 'In stock';
}

function packBreakdown(product: Product) {
  if (product.netWeightKg) return formatKg(product.stockKg * product.netWeightKg);
  const packs = getAvailableSellingUnits(product, 'Wholesale');
  const loose = roundKg(product.stockKg - toBaseKg(product, 'Wholesale', packs));
  const full = formatKg(packs, product.wholesaleUnit);
  if (loose <= 0) return full;
  return packs ? full + ' + ' + formatKg(loose, product.retailUnit) : 'Less than 1 ' + product.wholesaleUnit;
}

interface StockTableProps {
  view: 'management' | 'lookup';
  products: Product[];
  empty: ReactNode;
  action: (product: Product) => ReactNode;
}

export function StockTable({ view, products, empty, action }: StockTableProps) {
  const lookup = view === 'lookup';
  return (
    <table aria-label={lookup ? 'Stock lookup results' : 'Warehouse stock levels'} className="w-full border-collapse text-left">
      <thead>
        <tr className="whitespace-nowrap border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
          <th scope="col" className="hidden py-2.5 pl-5 pr-3 xl:table-cell">SKU</th>
          <th scope="col" className="px-3 py-2.5">Item &amp; Bin</th>
          <th scope="col" className="hidden px-3 py-2.5 xl:table-cell">Category</th>
          <th scope="col" className="px-3 py-2.5">{lookup ? 'Available stock' : 'Stock vs Reorder'}</th>
          <th scope="col" className="px-3 py-2.5">{lookup ? 'Status' : 'Health'}</th>
          {lookup ? <>
            <th scope="col" className="px-3 py-2.5 text-right">Retail</th>
            <th scope="col" className="px-3 py-2.5 text-right">Wholesale</th>
          </> : <th scope="col" className="px-3 py-2.5 text-right">Wholesale Equiv.</th>}
          <th scope="col" className="py-2.5 pl-3 pr-5 text-right">Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
        {!products.length && <tr><td colSpan={lookup ? 8 : 7}>{empty}</td></tr>}
        {products.map(product => {
          const status = availability(product);
          const out = status === 'Out of stock';
          const low = status === 'Low stock';
          const category = [product.category, product.subcategory].filter(Boolean).join(' · ');
          const pack = '1 ' + product.wholesaleUnit + ' = ' + packContents(product);
          return (
            <tr key={product.id} className="transition-colors hover:bg-[#F0FDF4]">
              <td className="hidden whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums xl:table-cell">
                {product.sku}
                {lookup && <div className="text-xs font-normal text-slate-500">{product.barcode}</div>}
              </td>
              <th scope="row" className="min-w-40 px-3 py-3 font-normal">
                <div className="font-medium text-zinc-900">{product.name}</div>
                <div className="text-xs text-slate-500 xl:hidden">
                  {[product.sku, lookup && product.barcode, category].filter(Boolean).join(' · ')}
                </div>
                <div className="text-[11px] text-zinc-500">{[product.warehouseBin, pack].filter(Boolean).join(' · ')}</div>
              </th>
              <td className="hidden px-3 py-3 xl:table-cell">
                <Badge variant={product.category === 'Rice' ? 'brand' : 'neutral'}>{product.category}</Badge>
                {product.subcategory && <span className="block text-xs text-slate-500">{product.subcategory}</span>}
              </td>
              {lookup ? (
                <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">
                  {formatKg(product.stockKg, product.retailUnit)}
                  <div className="text-xs font-normal text-slate-500">{packBreakdown(product)}</div>
                </td>
              ) : (
                <td className="w-48 px-3 py-3">
                  <ProgressBar value={product.stockKg} max={Math.max(1, product.reorderPointKg * 2)}
                    supportingText={formatKg(product.stockKg, product.retailUnit) + ' / min ' + formatKg(product.reorderPointKg, product.retailUnit)}
                    size="sm" tone={out ? 'danger' : low ? 'warning' : 'brand'} />
                </td>
              )}
              <td className="whitespace-nowrap px-3 py-3">
                <Badge variant={out ? 'danger' : low ? 'warning' : 'success'} dot>
                  {lookup ? status : out ? 'Out of Stock' : low ? 'Low Stock' : 'Healthy'}
                </Badge>
              </td>
              {lookup ? <>
                <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">
                  {formatCurrency(product.retailPrice)}
                  <div className="text-xs font-normal text-slate-500">per {product.retailUnit}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">
                  {formatCurrency(product.wholesalePrice)}
                  <div className="text-xs font-normal text-slate-500">per {product.wholesaleUnit}</div>
                </td>
              </> : (
                <td className="px-3 py-3 text-right text-xs text-zinc-600 tabular-nums">
                  {formatSackEquivalent(product.stockKg, product.sackWeightKg, product.wholesaleUnit)}
                </td>
              )}
              <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">{action(product)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
